"""Convert a locally supplied Chisa 1.03 PMX ZIP for LinkiTown's night clerk."""

import argparse
from io import BytesIO
import json
from pathlib import Path
import posixpath
import re
import struct
import sys
import tempfile
import zipfile

try:
    import numpy as np
    from PIL import Image, features
except ImportError as error:
    raise SystemExit("请先安装转换依赖：python -m pip install -r scripts/requirements-chisa.txt") from error


OUTPUT = Path(__file__).resolve().parents[1] / "local" / "chisa.glb"
EXPRESSIONS = ["まばたき", "笑い", "笑い目", "にこり", "口角上げ", "あ", "い", "う", "え", "お", "上", "困る"]
# These material slots belong to 1.03. The renderer uses their exported names.
GROUPS = {
    "Iris": [0, 3], "Catchlight": [2], "Face": [4, 5, 6, 7, 8, 9, 10, 11],
    "Clothes": [14, 15, 16, 17, 18, 22], "Skin": [19], "Mark": [20], "Neck": [21],
    "Coat": [23, 24, 27], "Collar": [25, 26], "Lace": [28, 29],
    "Fringe": [30], "Hair": [31],
}
WIDTHS = {0: 768, 2: 512, 14: 1536, 20: 512, 21: 2048, 31: 1536}


class Reader:
    def __init__(self, data):
        self.data = memoryview(data)
        self.pos = 0
        if self.read(4) != b"PMX ":
            raise ValueError("不是 PMX 模型")
        version, n = self.get("fB")
        if not 1.99 <= version < 2.2 or n != 8:
            raise ValueError("需要 PMX 2.0 或 2.1")
        enc, self.extra, *sizes = self.read(n)
        if enc > 1 or self.extra > 4 or any(i not in (1, 2, 4) for i in sizes):
            raise ValueError("PMX 头部参数无效")
        self.enc = ("utf-16le", "utf-8")[enc]
        self.v, self.tex, self.mat, self.bone, self.morph, self.body = [
            {1: "b", 2: "h", 4: "i"}[size] for size in sizes]
        self.v = self.v.upper()

    def read(self, n):
        start = self.pos
        if n < 0 or start + n > len(self.data):
            raise ValueError("PMX 数据长度无效或文件不完整")
        self.pos += n
        return self.data[start:self.pos]

    def get(self, fmt="i"):
        fmt = "<" + fmt
        fields = struct.unpack(fmt, self.read(struct.calcsize(fmt)))
        return fields[0] if len(fields) == 1 else fields

    def count(self, maximum=65535):
        n = self.get()
        if not 0 <= n <= maximum:
            raise ValueError("PMX 记录数量超出范围")
        return n

    def string(self):
        return self.read(self.get()).tobytes().decode(self.enc)

    def name(self):
        name = self.string()
        self.read(self.get())  # English name
        return name


def load_pmx(data):
    r = Reader(data)
    r.name()
    r.name()  # model comment
    count = r.count(500000)
    vertices = np.empty((count, 8), np.float32)
    ids = np.zeros((count, 4), np.int32)
    weights = np.zeros((count, 4), np.float32)
    for i in range(count):
        vertices[i] = r.get("8f")
        r.read(16 * r.extra)
        mode = r.get("B")
        if mode == 0:
            ids[i, 0] = r.get(r.bone)
            weights[i, 0] = 1
        elif mode in (1, 3):
            ids[i, :2] = r.get(2 * r.bone)
            weights[i, 0] = r.get("f")
            weights[i, 1] = 1 - weights[i, 0]
            if mode == 3:
                r.read(36)
        elif mode in (2, 4):
            ids[i] = r.get(4 * r.bone)
            weights[i] = r.get("4f")
        else:
            raise ValueError("不支持的 PMX 蒙皮方式")
        r.read(4)
    # PMX is left-handed. Mirror Z and reverse the triangle winding together.
    vertices[:, [2, 5]] *= -1
    nf = r.count(6000000)
    faces = np.frombuffer(r.read(nf * struct.calcsize(r.v)), dtype="<" + r.v)
    if not nf or nf % 3 or faces.max() >= count or not np.isfinite(vertices).all():
        raise ValueError("PMX 顶点或三角形无效")
    faces = faces.reshape(-1, 3)[:, ::-1]
    textures = [r.string().replace("\\", "/") for _ in range(r.count())]
    mats = []
    for _ in range(r.count()):
        name = r.name()
        r.read(44)  # diffuse, specular, ambient
        flags = r.get("B")
        r.read(20)  # edge
        tex, _, _ = r.get(2 * r.tex + "B")
        r.get("B" if r.get("B") else r.tex)
        r.read(r.get())  # memo
        length = r.count(nf)
        if length % 3 or not -1 <= tex < len(textures):
            raise ValueError("PMX 材质索引无效")
        mats.append(dict(name=name, tex=textures[tex] if tex >= 0 else None, flags=flags, n=length))
    if sum(m["n"] for m in mats) != nf:
        raise ValueError("PMX 材质与三角形数量不符")
    bones = []
    for _ in range(r.count()):
        name = r.name()
        x, y, z = r.get("3f")
        parent = r.get(r.bone)
        _, flags = r.get("iH")
        r.read(struct.calcsize(r.bone) if flags & 1 else 12)
        inherit = r.get(r.bone + "f") if flags & 768 else None
        if flags & 1024:
            r.read(12)
        if flags & 2048:
            r.read(24)
        if flags & 8192:
            r.read(4)
        if flags & 32:
            r.get(r.bone + "if")
            for _ in range(r.count()):
                r.get(r.bone)
                if r.get("B"):
                    r.read(24)
        bones.append((name, parent, [x, y, -z], inherit))
    shapes = {}
    formats = [r.morph + "f", r.v + "3f", r.bone + "7f", *[r.v + "4f"] * 5,
               r.mat + "B28f", r.morph + "f", r.body + "B6f"]
    for _ in range(r.count()):
        name = r.name()
        _, kind = r.get("BB")
        n = r.count(1000000)
        if kind >= len(formats):
            raise ValueError("未知的 PMX 表情类型")
        record = "<" + formats[kind]
        raw = r.read(struct.calcsize(record) * n)
        if kind == 1 and name in EXPRESSIONS:
            changes = np.frombuffer(raw, dtype=[("id", "<" + r.v), ("delta", "<f4", 3)])
            if np.any(changes["id"] >= count) or not np.isfinite(changes["delta"]).all():
                raise ValueError("PMX 表情顶点无效")
            shapes[name] = changes
    return vertices, ids, weights, faces, mats, bones, shapes


def pack_name(item):
    name = item.filename
    if not item.flag_bits & 0x800:
        name = name.encode("cp437").decode("gbk", errors="replace")
    return posixpath.normpath(name.replace("\\", "/")).casefold()


def read_member(archive, info):
    if info.file_size > 128 * 1024 * 1024 or info.flag_bits & 1:
        raise ValueError(f"压缩包内的文件过大或已加密：{info.filename}")
    return archive.read(info)


def read_model(path):
    # No extraction or filesystem paths supplied by the archive.
    try:
        archive = zipfile.ZipFile(path)
    except zipfile.BadZipFile as error:
        raise ValueError("请提供包含千咲 1.03 的原始 ZIP 压缩包") from error
    try:
        files = {pack_name(f): f for f in archive.infolist() if not f.is_dir()}
        models = [name for name in files if "1.03" in name and name.endswith(".pmx")
                  and not name.startswith("__macosx/")]
        if not models:
            raise ValueError("压缩包中未找到千咲 1.03 的 PMX 文件")
        pmx = next((name for name in models if "1.03" in posixpath.basename(name)), models[0])
        model = load_pmx(read_member(archive, files[pmx]))
        for mat in model[4]:
            if mat["tex"]:
                name = posixpath.normpath(mat["tex"]).casefold()
                relative = posixpath.normpath(posixpath.join(posixpath.dirname(pmx), name))
                mat["tex"] = relative if relative in files else name
        return archive, files, model
    except Exception:
        archive.close()
        raise


def transcode(data, size):
    if not features.check("webp"):
        raise ValueError("Pillow 需要支持 WebP 编码")
    with Image.open(BytesIO(data)) as source:
        if source.width * source.height > 8192 * 8192:
            raise ValueError("贴图分辨率过高")
        image = source.convert("RGBA")
        if image.width > size:
            height = max(1, round(image.height * size / image.width))
            image = image.resize((size, height), Image.Resampling.LANCZOS)
        out = BytesIO()
        image.save(out, "WEBP", quality=93, alpha_quality=97)
        return out.getvalue()


def skeleton(bones):
    # Collapse the PMX physics chains to their nearest animated ancestor.
    keep = [i for i, (name, *_) in enumerate(bones) if i < 142 or i >= 1106 or
            re.fullmatch(r"[左右](?:侧发|发[A-D])[1357]|缎带[AB][14]", name)]
    if not 0 < len(keep) <= 256:
        raise ValueError("千咲 1.03 骨架不匹配")
    if not any(bones[i][0] == "頭" for i in keep):
        raise ValueError("千咲 1.03 骨架不匹配，缺少頭骨骼")
    slots = {index: slot for slot, index in enumerate(keep)}
    checked = {-1}
    for i in range(len(bones)):
        chain = set()
        while i not in checked:
            if i in chain or not 0 <= i < len(bones):
                raise ValueError("PMX 父骨骼循环或越界")
            chain.add(i)
            i = bones[i][1]
        checked.update(chain)
    for i in range(len(bones)):
        if i not in slots:
            j = bones[i][1]
            while j != -1 and j not in slots:
                j = bones[j][1]
            if j == -1:
                raise ValueError("缺少关联的骨骼")
            slots[i] = slots[j]
    return keep, np.array([slots[i] for i in range(len(bones))])


def build_glb(archive, files, model):
    v, idx, weights, faces, mats, bones, shapes = model
    if len(mats) < 32 or [mats[i]["name"] for i in (0, 11, 27, 31)] != ["EYE", "face", "外套", "MI_Hair"]:
        raise ValueError("材质不匹配，请选择千咲 1.03 原版模型")
    if any(key not in shapes for key in EXPRESSIONS):
        raise ValueError("千咲 1.03 的表情数据不完整")
    buf = bytearray()
    copyright = "鸣潮 / 1010浣 · 千咲 1.03 · 广州库洛科技有限公司 · 仅限本地非商业使用，禁止再配布"
    g = dict(asset=dict(version="2.0", generator="Tsukimi PMX import", copyright=copyright),
             extensionsUsed=["EXT_texture_webp", "KHR_materials_unlit"], extensionsRequired=["EXT_texture_webp"],
             scenes=[dict(nodes=[0])], scene=0, materials=[], images=[], textures=[],
             meshes=[], nodes=[dict(name="Chisa", children=[])], bufferViews=[], accessors=[])

    def view(data):
        n = len(g["bufferViews"])
        g["bufferViews"].append(dict(buffer=0, byteOffset=len(buf), byteLength=len(data)))
        buf.extend(data)
        buf.extend(bytes(-len(buf) % 4))
        return n

    def accessor(x, dtype, limit=False, normalized=False):
        x = np.asarray(x, dtype="<" + dtype)
        length = 1 if x.ndim == 1 else x.shape[1]
        a = dict(bufferView=view(x.tobytes()), componentType={"f": 5126, "H": 5123, "B": 5121}[dtype],
                 type={1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4", 16: "MAT4"}[length], count=len(x))
        if limit:
            a.update(min=x.min(0).tolist(), max=x.max(0).tolist())
        if normalized:
            a.update(normalized=True)
        g["accessors"].append(a)
        return len(g["accessors"]) - 1

    keep, remap = skeleton(bones)
    idx[weights == 0] = 0
    if (idx.min() < 0 or idx.max() >= len(bones) or not np.isfinite(weights).all()
            or weights.min() < 0 or weights.max() > 1 or np.any(weights.sum(1) == 0)):
        raise ValueError("PMX 蒙皮权重无效")
    ids = remap[idx]
    inv = []
    for i in keep:
        name, p, pos, inherit = bones[i]
        parent = 0 if p < 0 else int(remap[p]) + 1
        t = np.array(pos) - (np.array(bones[keep[parent - 1]][2]) if parent else 0)
        node = dict(name=name, translation=t.tolist())
        if inherit and 0 <= inherit[0] < len(bones):
            node.update(extras=dict(inherit=[bones[inherit[0]][0], inherit[1]]))
        g["nodes"].append(node)
        mat = np.eye(4)
        mat[3, :3] = -np.array(pos)
        inv.append(mat.flatten())
    for child, i in enumerate(keep, 1):
        p = bones[i][1]
        parent = 0 if p < 0 else int(remap[p]) + 1
        g["nodes"][parent].setdefault("children", []).append(child)
    g["skins"] = [dict(inverseBindMatrices=accessor(inv, "f"), skeleton=0, joints=list(range(1, len(keep) + 1)))]

    images = {}

    def tex(i):
        name = mats[i]["tex"]
        if name not in files:
            raise ValueError(f"缺少材质 {i} 的贴图：{name}")
        if name not in images:
            k = images[name] = len(images)
            data = transcode(read_member(archive, files[name]), WIDTHS.get(i, 1024))
            g["images"].append(dict(bufferView=view(data), mimeType="image/webp"))
            g["textures"].append(dict(extensions=dict(EXT_texture_webp=dict(source=k))))
        return images[name]

    sections = np.split(faces, np.cumsum([m["n"] // 3 for m in mats[:-1]]))
    # Cull the concealed section of the arms to prevent clipping through the coat.
    arms = v[sections[19], :3].mean(axis=1)
    sections[19] = sections[19][~((np.abs(arms[:, 0]) > 1.8) & (np.abs(arms[:, 0]) < 4.68) & (arms[:, 1] > 12))]
    for name, parts in GROUPS.items():
        i = parts[0]
        mat = dict(name=name, doubleSided=bool(mats[i]["flags"] & 1), extensions=dict(KHR_materials_unlit={}),
                   pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex(i)), metallicFactor=0, roughnessFactor=1))
        if name in ["Catchlight", "Mark"]:
            mat.update(alphaMode="BLEND")
        if name == "Lace":
            mat.update(alphaMode="MASK", alphaCutoff=.23)
        points, tri = np.unique(np.concatenate([sections[k] for k in parts]).flatten(), return_inverse=True)
        if not 0 < len(points) <= 65535:
            raise ValueError(f"{name} 的顶点数量不匹配")
        vertices = v[points]
        normals = vertices[:, 3:6]
        normals /= np.maximum(np.linalg.norm(normals, axis=1, keepdims=True), 1e-6)
        joints = ids[points]
        w = weights[points]
        for a in range(3):
            for b in range(a + 1, 4):
                same = joints[:, a] == joints[:, b]
                w[same, a] += w[same, b]
                w[same, b] = 0
        w /= w.sum(axis=1, keepdims=True)
        w = np.round(w * 255).astype(int)
        w[np.arange(len(w)), w.argmax(axis=1)] += 255 - w.sum(axis=1)
        joints[w == 0] = 0
        attrs = dict(POSITION=accessor(vertices[:, :3], "f", True), NORMAL=accessor(normals, "f"),
                     TEXCOORD_0=accessor(vertices[:, 6:8], "f"), JOINTS_0=accessor(joints, "B"),
                     WEIGHTS_0=accessor(w, "B", normalized=True))
        primitive = dict(attributes=attrs, indices=accessor(tri.flatten(), "H"), material=len(g["materials"]))
        g["materials"].append(mat)
        mesh = dict(name=name, primitives=[primitive])
        if name in ("Face", "Iris", "Catchlight"):
            primitive["targets"] = []
            for key in EXPRESSIONS:
                change = shapes[key]
                dv = np.zeros_like(v[:, :3])
                dv[change["id"]] = change["delta"]
                dv[:, 2] *= -1
                primitive["targets"].append(dict(POSITION=accessor(dv[points], "f", True)))
            mesh.update(weights=[0] * len(EXPRESSIONS), extras=dict(targetNames=EXPRESSIONS))
        g["nodes"][0]["children"].append(len(g["nodes"]))
        g["nodes"].append(dict(name=name + "Mesh", mesh=len(g["meshes"]), skin=0))
        g["meshes"].append(mesh)
    g["buffers"] = [dict(byteLength=len(buf))]
    meta = json.dumps(g, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf8")
    meta += b" " * (-len(meta) % 4)
    header = struct.pack("<4sIII4s", b"glTF", 2, 28 + len(meta) + len(buf), len(meta), b"JSON")
    return header + meta + struct.pack("<I4s", len(buf), b"BIN\0") + buf


def export(path, output=None):
    output = OUTPUT if output is None else Path(output)
    archive, files, model = read_model(path)
    with archive:
        glb = build_glb(archive, files, model)
    output.parent.mkdir(exist_ok=True, parents=True)
    temp = tempfile.NamedTemporaryFile(dir=output.parent, delete=False)
    tmp = Path(temp.name)
    try:
        with temp:
            temp.write(glb)
        tmp.replace(output)
    finally:
        tmp.unlink(missing_ok=True)
    return output


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="将千咲 1.03 ZIP 转为本地店员模型，不上传素材，不解压到磁盘。")
    parser.add_argument("zip", help="本地千咲 1.03 原始 ZIP 文件路径")
    args = parser.parse_args()
    try:
        print("已导入本地模型：", export(args.zip))
    except (OSError, ValueError, zipfile.BadZipFile, Image.DecompressionBombError, NotImplementedError) as error:
        sys.exit(f"千咲导入失败：{error}")
