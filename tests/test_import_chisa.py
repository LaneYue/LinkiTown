"""Exercise the importer with a generated triangle, without any private assets."""
import io
import json
import struct
import tempfile
import unittest
import zipfile
from pathlib import Path

from PIL import Image

from scripts.import_chisa import export


def pmx_text(value):
    data = value.encode('utf-8')
    return struct.pack('<i', len(data)) + data


def triangle_pmx(joint='頭'):
    # PMX 2.0, UTF-8, no extra UVs, one-byte indices.
    data = bytearray(struct.pack('<4sf9B', b'PMX ', 2.0, 8, 1, 0, 1, 1, 1, 1, 1, 1))
    data += pmx_text('三角形') + pmx_text('') * 3
    data += struct.pack('<i', 3)
    for x, y in ((0, 0), (1, 0), (0, 1)):
        data += struct.pack('<8fBBf', x, y, 0, 0, 0, 1, x, y, 0, 0, 1)

    # Each material uses the same triangle and references one relative texture.
    names = {0: 'EYE', 11: 'face', 27: '外套', 31: 'MI_Hair'}
    data += struct.pack('<i', 32 * 3) + bytes([0, 1, 2]) * 32
    data += struct.pack('<i', 1) + pmx_text(r'贴图\sample.png')
    data += struct.pack('<i', 32)
    for i in range(32):
        data += pmx_text(names.get(i, str(i))) + pmx_text('')
        data += bytes(11 * 4 + 1 + 5 * 4)  # shading, flags, edge
        data += struct.pack('<bbBBB', 0, -1, 0, 1, 0) + pmx_text('') + struct.pack('<i', 3)

    data += struct.pack('<i', 1) + pmx_text(joint) + pmx_text('')
    data += struct.pack('<3fbiH3f', 0, 0, 0, -1, 0, 0, 0, 1, 0)
    expressions = 'まばたき 笑い 笑い目 にこり 口角上げ あ い う え お 上 困る'.split()
    data += struct.pack('<i', len(expressions))
    for name in expressions:
        data += pmx_text(name) + pmx_text('') + struct.pack('<BBiB3f', 1, 1, 1, 0, 0, 0, 0.1)
    return data + bytes(12)  # empty display frames, rigid bodies and joints


class TestImportChisa(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.archive = Path(folder.name) / '模型.zip'
        self.output = Path(folder.name) / 'local' / 'chisa.glb'

    def write_package(self, data, name='模型1.03.pmx', texture=True):
        with zipfile.ZipFile(self.archive, 'w') as z:
            z.writestr('素材/' + name, data)
            if texture:
                png = io.BytesIO()
                Image.new('RGBA', (1024, 8), (30, 40, 50, 128)).save(png, 'PNG')
                z.writestr('素材/贴图/sample.png', png.getvalue())

    def test_nested_zip_to_self_contained_glb(self):
        self.write_package(triangle_pmx())
        export(self.archive, self.output)
        glb = self.output.read_bytes()
        magic, version, size, length, tag = struct.unpack_from('<4sIII4s', glb)
        self.assertEqual((magic, version, size, tag), (b'glTF', 2, len(glb), b'JSON'))
        model = json.loads(glb[20:20 + length])
        binary = glb[28 + length:]
        self.assertEqual(struct.unpack_from('<I4s', glb, 20 + length), (len(binary), b'BIN\0'))
        self.assertEqual(model['buffers'], [{'byteLength': len(binary)}])
        joint = model['skins'][0]['joints'][0]
        self.assertEqual(model['nodes'][joint]['name'], '頭')
        self.assertEqual(len(model['meshes']), 12)
        face = next(m for m in model['meshes'] if m['name'] == 'Face')
        self.assertIn('まばたき', face['extras']['targetNames'])
        self.assertEqual(len(face['primitives'][0]['targets']), 12)

        image, = model['images']
        self.assertEqual(image['mimeType'], 'image/webp')
        view = model['bufferViews'][image['bufferView']]
        start = view['byteOffset']
        with Image.open(io.BytesIO(binary[start:start + view['byteLength']])) as decoded:
            self.assertEqual((decoded.format, decoded.size), ('WEBP', (768, 6)))
            self.assertEqual(decoded.getpixel((0, 0))[3], 128)

    def test_invalid_package_preserves_previous_model(self):
        self.output.parent.mkdir()
        self.output.write_bytes(b'previous')
        for error, options in [
            ('未找到.*PMX', dict(data=triangle_pmx(), name='模型1.02.pmx')),
            ('不完整', dict(data=b'PMX ')),
            ('贴图', dict(data=triangle_pmx(), texture=False)),
            ('骨架', dict(data=triangle_pmx(joint='other'))),
        ]:
            with self.subTest(error=error):
                self.write_package(**options)
                with self.assertRaisesRegex(ValueError, error):
                    export(self.archive, self.output)
                self.assertEqual(self.output.read_bytes(), b'previous')
