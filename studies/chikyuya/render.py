"""Optional high-quality stills of the exported GLB. Run with Blender's bpy installed."""
import argparse
import json
import math
import os
from pathlib import Path

here = Path(__file__).resolve().parent
out = here.parents[1] / 'output/chikyuya'
os.environ['BLENDER_USER_RESOURCES'] = str(out / 'render-cache')
import bpy
from mathutils import Vector

views = json.loads((here / 'views.json').read_text(encoding='utf8'))
parser = argparse.ArgumentParser()
parser.add_argument('shots', nargs='+', choices=views)
parser.add_argument('--width', type=int, default=1600)
parser.add_argument('--samples', type=int, default=32)
parser.add_argument('--night', action='store_true')
parser.add_argument('--save', action='store_true')
args = parser.parse_args()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(out / 'chikyuya.glb'), import_pack_images=True)
bpy.ops.import_scene.gltf(filepath=str(out / 'outlook.glb'), import_pack_images=True)
scene.render.engine = 'CYCLES'
cycles = scene.cycles
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.get_devices()
if any(d.type == 'OPTIX' for d in prefs.devices):
    prefs.compute_device_type = 'OPTIX'
    for device in prefs.devices:
        device.use = device.type == 'OPTIX'
    cycles.device = 'GPU'
cycles.samples = args.samples
cycles.max_bounces = 7
cycles.transparent_max_bounces = 14
cycles.diffuse_bounces = 4
cycles.glossy_bounces = 3
cycles.use_denoising = True
cycles.sample_clamp_indirect = 6
scene.render.use_persistent_data = True
scene.render.resolution_percentage = 100
scene.render.resolution_x = args.width
scene.render.resolution_y = round(args.width * .625)
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
objects = bpy.data.objects
def xyz(a):
    x,y,z = a
    return Vector((x,-z,y))
def direct(obj, where, target):
    obj.location = xyz(where)
    obj.rotation_euler = (xyz(target) - obj.location).to_track_quat('-Z','Y').to_euler()
def light(name, p, power, size, color=(1,.619,.312), target=None, sun=False):
    light_data = bpy.data.lights.new(name, 'SUN' if sun else 'AREA' if target else 'POINT')
    light_data.energy = power
    light_data.color = color
    obj = objects.new(name,light_data)
    scene.collection.objects.link(obj)
    if sun:
        light_data.angle = size
    elif target:
        obj.visible_glossy = False
        light_data.shape = 'DISK'
        light_data.size = size
    else:
        light_data.shadow_soft_size = size
    if target:
        direct(obj,p,target)
    else:
        obj.location = xyz(p)
    return obj

def world():
    world = scene.world = bpy.data.worlds.new('Hillside')
    world.use_nodes = True
    t = world.node_tree
    n = t.nodes
    t.nodes.clear()
    wire = t.links.new
    outnode = n.new('ShaderNodeOutputWorld')
    bg = n.new('ShaderNodeBackground')
    mix = n.new('ShaderNodeMixRGB')
    coord = n.new('ShaderNodeTexCoord')
    axis = n.new('ShaderNodeSeparateXYZ')
    wire(coord.outputs['Normal'],axis.inputs[0])
    remap = n.new('ShaderNodeMapRange')
    remap.inputs['From Min'].default_value = -.49
    remap.inputs['From Max'].default_value = .014
    wire(axis.outputs[2],remap.inputs[0])
    ramp = n.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (.025,.063,.186,1) if args.night else (.075,.375,.973,1)
    ramp.color_ramp.elements[1].color = (.467,.243,.193,1) if args.night else (1.613,1.82,1.83,1)
    wire(remap.outputs[0],ramp.inputs[0])
    wire(n.new('ShaderNodeLightPath').outputs['Is Camera Ray'],mix.inputs[0])
    mix.inputs[1].default_value = (.099,.162,.311,1) if args.night else (.568,.73,1,1)
    cloud = n.new('ShaderNodeTexNoise')
    wire(coord.outputs['Normal'],cloud.inputs[0])
    cloud.inputs['Scale'].default_value=5.015
    cloud.inputs['Detail'].default_value=7
    cloud.inputs['Roughness'].default_value=.61
    cloud.inputs['Distortion'].default_value=.21
    cover = n.new('ShaderNodeValToRGB')
    cover.color_ramp.elements[0].position=.474
    cover.color_ramp.elements[1].position=.705
    wire(cloud.outputs[0],cover.inputs[0])
    patches = n.new('ShaderNodeMixRGB')
    wire(cover.outputs[0],patches.inputs[0])
    wire(ramp.outputs[0],patches.inputs[1])
    patches.inputs[2].default_value=(.325,.322,.427,1) if args.night else (2.315,2.528,2.67,1)
    wire(patches.outputs[0],mix.inputs[2])
    wire(mix.outputs[0],bg.inputs[0])
    bg.inputs[1].default_value = .88 if args.night else 1.16
    wire(bg.outputs[0],outnode.inputs[0])
world()
for m in bpy.data.materials:
    if not m.node_tree:
        continue
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    shader = next((n for n in nodes if n.type=='BSDF_PRINCIPLED'),None)
    if not shader:
        continue
    if m.name in ('Timber','Lime','Slate','Stone','Brick courses'):
        bump = nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value = .29
        bump.inputs['Distance'].default_value = .009 if m.name=='Timber' else .024
        tex = next(n for n in nodes if n.type=='TEX_IMAGE')
        links.new(tex.outputs['Color'],bump.inputs['Height'])
        links.new(bump.outputs[0],shader.inputs['Normal'])
    if m.name=='Filament':
        shader.inputs['Emission Strength'].default_value = 8
    if m.name=='Glazing':
        shader.inputs['Roughness'].default_value = .08
        shader.inputs['Metallic'].default_value = .48
# Aerial perspective is applied to the distant set, never to the small model.
for part in objects['Town'].children:
    for slot in part.material_slots:
        m=slot.material=slot.material.copy()
        t=m.node_tree
        n=t.nodes
        wire=t.links.new
        path=n.new('ShaderNodeLightPath')
        rng=n.new('ShaderNodeMapRange')
        wire(path.outputs['Ray Length'],rng.inputs[0])
        rng.inputs['From Min'].default_value=8
        rng.inputs['From Max'].default_value=157
        rng.inputs['To Min'].default_value=.075
        rng.inputs['To Max'].default_value=.887
        mix=n.new('ShaderNodeMixShader')
        air=n.new('ShaderNodeEmission')
        air.inputs[0].default_value=(.23,.19,.151,1) if args.night else (.741,.977,1.178,1)
        shader=next(v for v in n if v.type=='BSDF_PRINCIPLED')
        dst=next(v for v in n if v.type=='OUTPUT_MATERIAL')
        wire(rng.outputs[0],mix.inputs[0])
        wire(shader.outputs[0],mix.inputs[1])
        wire(air.outputs[0],mix.inputs[2])
        wire(mix.outputs[0],dst.inputs[0])
sun = light('Sun', [8,12,7], .88 if args.night else 4.3, .095,
            (.39,.58,1) if args.night else (1,.816,.616), [0,0,0], True)
light('Porch', [1.22,2.49,5.14], 29 if args.night else 14,.24)
light('Upper gallery', [2.422,2.181,-5.055], 58 if args.night else 7,.2)
light('Lower gallery', [-.217,-1.313,-5.079], 52 if args.night else 8,.2)
if args.night:
    light('Bay', [-1.219,1.83,-5.039], 68,1.622,(1,.56,.28),[-1.082,.128,-6.612])
    light('Door', [0,1.85,4.472], 52,1.1,(1,.584,.256),[-.659,.033,6.662])
    light('Street west', [-8.275,2.894,5.313], 159,.316)
    light('Street east', [7.865,2.699,5.341], 147,.311)
    light('Street below', [7.948,-3.682,-9.253], 178,.312)
    light('Window lantern', [0,5.38,3.44], 111,.466,(1,.434,.123))
light('Showroom', [-.81,2.55,1.59], 97,.442)
light('Glass', [-1.246,1.243,1.918], 9,.129)
light('Shop window', [-2.496,2.023,4.133], 18 if args.night else 93,1.354, (.86,.937,1), [-1.893,.94,-.215])
light('Sideboard', [-3.408,1.455,.526], 19,.217)
light('Bentwood', [2.66,1.078,3.027], 32,.273)
light('Tea', [-.612,2.024,-2.717], 66,.3)
light('Hearth', [-2.978,.492,-1.674], 27,.303, (1,.224,.043))
light('Sconce', [-3.104,1.23,-3.93], 18,.19)
light('Window', [-1.42,1.86,-4.24], 8 if args.night else 64,1.82, (.84,.932,1), [-.59,.9,-1.15])
light('Atelier', [-.521,-1.195,-1.24], 69,.41)
light('Piano', [.29,-1.217,2.217], 52,.34)
light('Deck door', [1.171,-1.485,-4.241], 24 if args.night else 112,1.722, (.741,.855,1), [.249,-2.039,-1.134])
for sign in [-1,1]:
    light('Workbench', [-3.32,-1.17,-.14-1.488*sign], 26,.421)
    light('Adjustable', [-3.39,-1.907,-.14-.459*sign], 12,.194)
light('Etude', [3.1,-1.779,-1.437], 22,.195)
light('Stairs', [2.24,-.94,3.09], 67,.24)
light('Garret', [0,5.56,2], 107,.48)
cam = scene.camera = objects.new('Camera',bpy.data.cameras.new('Lens'))
scene.collection.objects.link(cam)
cam.data.clip_start = .035

def cutaway():
    import bmesh
    # Open a longitudinal section on the west flank. The GLB and full scene stay uncut.
    for obj in list(objects):
        if obj.type != 'MESH' or obj.hide_render:
            continue
        m = obj.matrix_world
        x = [(m @ Vector(v)).x for v in obj.bound_box]
        if max(x)<-2.151:
            obj.hide_render=True
            continue
        if min(x)>-2.151:
            continue
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),
            dist=.00003,plane_co=m.inverted()@Vector((-2.151,0,0)),
            plane_no=m.to_3x3().transposed()@Vector((-1,0,0)),clear_outer=True)
        bm.to_mesh(obj.data)
        bm.free()
    def cap(name, spans, col):
        mat=bpy.data.materials.new(name)
        mat.use_nodes=True
        next(q for q in mat.node_tree.nodes if q.type=='BSDF_PRINCIPLED').inputs['Base Color'].default_value=(*col,1)
        verts, faces=[],[]
        for z1,z2,y1,y2 in spans:
            faces.append(tuple(range(len(verts),len(verts)+4)))
            verts.extend([xyz((-2.154,y,z)) for y,z in [(y1,z1),(y1,z2),(y2,z2),(y2,z1)]])
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(verts,[],faces)
        mesh.materials.append(mat)
        scene.collection.objects.link(objects.new(name,mesh))
    cap('Cut earth',[(4.65,12.5,-6.656,-.243),(-11.78,-4.65,-6.656,-6.06)],(.236,.163,.102))
    cap('Cut concrete',[(-4.65,4.65,-6.656,-3.675)],(.263,.249,.224))
    cap('Sawn boards',[(-4.65,4.65,y-.218,y) for y in [-3.42,0,3.625]],(.282,.136,.067))
    cap('Cut brick',[(4.43,4.65,-3.42,-.25),(-4.65,-4.43,0,.799),(-4.65,-4.43,2.53,3.40),
                     (-4.65,-4.43,-3.42,-2.55),(-4.65,-4.43,-.915,-.255)],(.466,.248,.159))
    light('Section fill',[-6,1.24,1.175],280,8,(1,.94,.834),[1.7,0,0])
    light('Attic fill',[-3,4.75,-.38],155,5,(1,.94,.88),[2,4.64,0])

def levels(key):
    omit={'Trees'} if key in ('side','site') else set()
    if key in ('site','section','plan','lower','side'):
        omit.update(['Town','Context'])
    if key in ('section','plan','lower'):
        omit.update(['Trees','Garden'])
    if key in ('plan','lower'):
        omit.update(['Roof','Ceiling','Attic','Hillside','Footings','Roundabout','GardenSteps','Gate','GableTrim'])
        if key=='plan':
            omit.update(['MusicRoom','Luthier','LowerBalcony'])
        if key=='lower':
            omit.update(['UpperBalcony','ShopFloor','ShopWalls','AntiqueShop','Parlour','Porch'])
    for obj in objects:
        if obj.type=='MESH' and obj.parent:
            obj.hide_render=obj.parent.name in omit
    if key=='section':
        cutaway()

def shot(key):
    _,pos,target,vfov = views[key]
    levels(key)
    direct(cam,pos,target)
    cam.data.clip_end=340
    cam.data.type = 'ORTHO' if key in ('section','plan','lower','side') else 'PERSP'
    cam.data.ortho_scale = 30.6 if key in ('section','side') else 22.86
    cam.data.lens = 18 * (scene.render.resolution_y / scene.render.resolution_x) / math.tan(math.radians(vfov/2))
    inside = key in ('shop','tea','salon','clock','atelier','stairs','landing','bench','violin')
    direct(sun,[-7,10,-8] if key in ('slope','rear','veranda','site') else [7,10,7],[0,0,0])
    if key in ('section','plan','lower'):
        sun.data.energy=.86
        direct(sun,[-6,10,4],[0,0,0])
    else:
        sun.data.energy=.88 if args.night else 4.3
    scene.view_settings.exposure = (.88 if inside else .47) if args.night else (.59 if inside else -.13)
    dest=out / (key+('-night' if args.night else '')+'.png')
    scene.render.filepath = str(dest)
    print('Rendering',key,cycles.device,flush=True)
    bpy.ops.render.render(write_still=True)
    assert dest.stat().st_size > 15000
    print('Completed',dest,flush=True)

if 'section' in args.shots and args.save:
    raise ValueError('Save the intact scene in a separate render')
for key in sorted(args.shots, key=lambda k: k=='section'):
    shot(key)
if args.save:
    # Retain named interior viewpoints when the user opens the editable scene.
    collection = bpy.data.collections.new('Views')
    scene.collection.children.link(collection)
    for code, (label,p,t,angle) in views.items():
        if code in ('section','lower','plan',args.shots[-1]):
            continue
        other = objects.new(code+' · '+label,bpy.data.cameras.new(code+' lens'))
        collection.objects.link(other)
        direct(other,p,t)
        other.data.lens=11.25/math.tan(math.radians(angle/2))
        if code=='side':
            other.data.type='ORTHO'
            other.data.ortho_scale=30.6
        other.data.clip_start=.035
        other.data.clip_end=340
        other.data.display_size=.25
        other.hide_set(True)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.region_3d.view_perspective='CAMERA'
            space.region_3d.view_camera_zoom=5
            space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
            space.clip_start=.025
            space.clip_end=400
    scene.render.use_persistent_data=False
    bpy.context.preferences.filepaths.save_version=0
    bpy.context.preferences.filepaths.use_file_compression=True
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(out / 'chikyuya.blend'),compress=True)
