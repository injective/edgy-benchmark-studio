"""Trusted GPU scene template. Input is a validated spec in a JSON file; nothing is executed from it.

Usage: blender -b --factory-startup --disable-autoexec --python gpu_template.py -- job.json
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

with open(sys.argv[sys.argv.index('--') + 1]) as handle:
    job = json.load(handle)
spec, mode, out = job['spec'], job['mode'], job['out']
FPS = 24
MM = 0.001
L, H, T = (spec[k] * MM for k in ('lengthMm', 'heightMm', 'thicknessMm'))
fans = spec['fans']
R = fans['diameterMm'] * MM / 2

scene = bpy.context.scene
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj)


def linear(hex_color):
    values = [int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values]


def material(name, hex_color, metallic=0.0, roughness=0.5):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    shader = result.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*linear(hex_color), 1)
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Roughness'].default_value = roughness
    return result


colors = spec['colors']
M = {
    'shroud': material('shroud', colors['shroud'], 0.2, 0.42),
    'accent': material('accent', colors['accent'], 0.3, 0.35),
    'pcb': material('pcb', colors['pcb'], 0.1, 0.55),
    'backplate': material('backplate', colors['backplate'], 0.7, 0.38),
    'metal': material('metal', colors['metal'], 1.0, 0.3),
    'fan': material('fan', '#0d0e11', 0.1, 0.35),
    'chip': material('chip', '#101114', 0.2, 0.3),
    'gold': material('gold', '#d4a640', 1.0, 0.3),
}


def collection(name):
    result = bpy.data.collections.new(name)
    scene.collection.children.link(result)
    return result


def link(obj, group, parent):
    group.objects.link(obj)
    obj.parent = parent
    return obj


def empty(name, group, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    return link(obj, group, parent)


def mesh_object(name, verts, faces, mat, group, parent, location=(0, 0, 0)):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(mat)
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    return link(obj, group, parent)


FACES = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]


def cuboid(size, center=(0, 0, 0)):
    x, y, z = (s / 2 for s in size)
    cx, cy, cz = center
    return [(cx + a, cy + b, cz + c) for c in (-z, z) for a, b in ((-x, -y), (x, -y), (x, y), (-x, y))]


def box(name, size, location, mat, group, parent, bevel=0.0):
    obj = mesh_object(name, cuboid(size), FACES, mat, group, parent, location)
    if bevel:
        modifier = obj.modifiers.new('bevel', 'BEVEL')
        modifier.width, modifier.segments = bevel, 2
    return obj


def boxes(name, items, mat, group, parent):
    """Many boxes as one mesh, so each component stays a single named object."""
    verts, faces = [], []
    for size, center in items:
        start = len(verts)
        verts += cuboid(size, center)
        faces += [tuple(start + i for i in face) for face in FACES]
    return mesh_object(name, verts, faces, mat, group, parent)


def disc(name, radius, depth, location, mat, group, parent, inner=0.0, segments=64):
    """A cylinder, or a ring when inner > 0, with its axis along Y."""
    verts, faces = [], []
    radii = [radius, inner] if inner else [radius]
    for y in (-depth / 2, depth / 2):
        for r in radii:
            verts += [(r * math.cos(a), y, r * math.sin(a))
                      for a in (2 * math.pi * i / segments for i in range(segments))]
    n = segments
    for i in range(n):
        j = (i + 1) % n
        if inner:
            of, inf, ob, inb = 0, n, 2 * n, 3 * n
            faces += [(of + i, of + j, ob + j, ob + i), (inf + j, inf + i, inb + i, inb + j),
                      (of + j, of + i, inf + i, inf + j), (ob + i, ob + j, inb + j, inb + i)]
        else:
            faces.append((i, j, n + j, n + i))
    if not inner:
        faces += [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces = [face[::-1] for face in faces]  # outward normals, required by the boolean cut
    return mesh_object(name, verts, faces, mat, group, parent, location)


# Card: length along X, height along Z, thickness along Y. Fans face -Y.
assembly = collection('GPU')
card = empty('card', assembly)
groups = {name: empty(name, assembly, card) for name in
          ('fans', 'shroud', 'heatsink', 'pcb', 'backplate', 'bracket')}
if fans.get('positions'):
    centers = [-L / 2 + position * L for position in fans['positions']]
else:
    spacing = (L - 0.016) / fans['count']
    centers = [spacing * (i - (fans['count'] - 1) / 2) for i in range(fans['count'])]
front = -T / 2
corner = spec.get('cornerRadiusMm', 1.5) * MM


def rounded_plate(name, width, height, depth, radius, location, mat, group, parent):
    """A plate in the XZ plane with rounded corners, extruded along Y."""
    radius = max(radius, 0.0005)
    outline = []
    for cx, cz, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for step in range(9):
            angle = math.radians(start + step * 90 / 8)
            outline.append((cx * (width / 2 - radius) + radius * math.cos(angle),
                            cz * (height / 2 - radius) + radius * math.sin(angle)))
    n = len(outline)
    verts = [(x, y, z) for y in (-depth / 2, depth / 2) for x, z in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    faces += [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    return mesh_object(name, verts, faces, mat, group, parent, location)

# Shroud: a plate with real openings for the fans, plus rails and accent strips.
plate = rounded_plate('shroud_front', L, H, T * 0.3, corner, (0, front + T * 0.15, 0),
                      M['shroud'], assembly, groups['shroud'])
for index, x in enumerate(centers):
    cutter = disc(f'cutter{index}', R + 0.003, T, (x, front + T * 0.15, 0), M['shroud'], assembly,
                  None)
    cut = plate.modifiers.new(f'hole{index}', 'BOOLEAN')
    cut.operation, cut.solver, cut.object = 'DIFFERENCE', 'EXACT', cutter
bpy.context.view_layer.objects.active = plate
for modifier in list(plate.modifiers):
    bpy.ops.object.modifier_apply(modifier=modifier.name)
for obj in [o for o in bpy.data.objects if o.name.startswith('cutter')]:
    bpy.data.objects.remove(obj)
bevel = plate.modifiers.new('bevel', 'BEVEL')
bevel.width, bevel.segments, bevel.limit_method = 0.0015, 2, 'ANGLE'
for index, x in enumerate(centers):
    disc(f'fan_trim{index + 1}', R + 0.0045, 0.0016, (x, front - 0.0008, 0), M['accent'], assembly,
         groups['shroud'], inner=R + 0.003)
for side in (-1, 1):
    box(f'shroud_rail{side}', (L * 0.92, T * 0.34, 0.004), (0, front + T * 0.45, side * (H / 2 - 0.002)),
        M['shroud'], assembly, groups['shroud'], 0.001)
    if spec.get('accentStrips', True):
        box(f'accent_strip{side}', (L * 0.3, 0.003, 0.005),
            (side * L * 0.28, front - 0.001, side * (H / 2 - 0.006)), M['accent'], assembly,
            groups['shroud'], 0.0008)

brand = spec.get('brand')
if brand:
    curve = bpy.data.curves.new('brand', 'FONT')
    curve.body = brand['text']
    curve.align_x, curve.align_y = 'CENTER', 'CENTER'
    curve.size, curve.shear, curve.offset = 1, 0.35, 0.018
    curve.extrude = 0.0006
    curve.materials.append(material('brand', '#08080a', 0.4, 0.2))
    label = bpy.data.objects.new('brand_text', curve)
    link(label, assembly, groups['shroud'])
    bpy.context.view_layer.update()
    # Stretched across the card height and read from the bracket side, like a vertical card.
    wide, tall = label.dimensions.x, label.dimensions.y
    label.scale = (H * 0.72 / wide, L * 0.085 / tall, 1)
    label.rotation_euler = (math.radians(90), math.radians(90), 0)
    label.location = (-L / 2 + brand['position'] * L, front - 0.0007, 0)

# Fans: each is its own assembly that spins around Y.
rotors = []
for index, x in enumerate(centers):
    rotor = empty(f'fan{index + 1}', assembly, groups['fans'], (x, front + T * 0.14, 0))
    rotors.append(rotor)
    disc(f'fan{index + 1}_hub', R * 0.34, T * 0.18, (0, 0, 0), M['fan'], assembly, rotor)
    disc(f'fan{index + 1}_cap', R * 0.33, 0.002, (0, -T * 0.1, 0), M['metal'], assembly, rotor)
    disc(f'fan{index + 1}_label', R * 0.27, 0.001, (0, -T * 0.1 - 0.0016, 0), M['fan'], assembly, rotor)
    disc(f'fan{index + 1}_ring', R, T * 0.08, (0, 0, 0), M['fan'], assembly, rotor, inner=R * 0.94)
    step = 2 * math.pi / fans['blades']
    for blade in range(fans['blades']):
        verts, faces, rows = [], [], 24
        for row in range(rows + 1):
            t = row / rows
            radius = R * (0.28 + 0.67 * t)
            angle = blade * step + 0.32 * t * t + 0.08 * t
            half = step * (0.18 + 0.23 * math.sin(math.pi / 2 * min(t * 1.4, 1)))
            for side, depth in ((-1, -0.055), (1, 0.055)):
                a = angle + side * half
                verts.append((radius * math.cos(a), depth * T, radius * math.sin(a)))
        for row in range(rows):
            a = row * 2
            faces.append((a, a + 1, a + 3, a + 2))
        obj = mesh_object(f'fan{index + 1}_blade{blade + 1}', verts, faces, M['fan'], assembly, rotor)
        obj.data.polygons.foreach_set('use_smooth', [True] * len(obj.data.polygons))
        obj.modifiers.new('solid', 'SOLIDIFY').thickness = 0.0009

# Heatsink: thin fins and heat pipes.
fin_depth = T * 0.4
count = int((L - 0.03) / 0.0045)
boxes('heatsink_fins', [((0.0011, fin_depth, H * 0.86), (-(L - 0.03) / 2 + i * 0.0045, 0, 0))
                        for i in range(count)], M['metal'], assembly, groups['heatsink'])
for index, z in enumerate((-0.3, -0.1, 0.1, 0.3)):
    box(f'heatpipe{index + 1}', (L * 0.9, 0.006, 0.006), (0, fin_depth / 2 - 0.004, z * H),
        M['accent'] if index == 0 else M['metal'], assembly, groups['heatsink'], 0.0025)

# PCB with chips and the PCIe edge connector.
pcb_y = T * 0.3
box('pcb_board', (L * 0.86, 0.0018, H * 0.92), (-L * 0.05, pcb_y, 0), M['pcb'], assembly, groups['pcb'])
box('gpu_die', (0.036, 0.003, 0.036), (-L * 0.1, pcb_y - 0.0024, 0), M['metal'], assembly,
    groups['pcb'], 0.0005)
boxes('memory_chips', [((0.014, 0.0022, 0.012), (-L * 0.1 + dx, pcb_y - 0.002, dz))
                       for dx in (-0.034, 0.034) for dz in (-0.024, 0, 0.024)],
      M['chip'], assembly, groups['pcb'])
boxes('power_stages', [((0.008, 0.007, 0.009), (L * 0.14 + i * 0.012, pcb_y - 0.004, dz))
                       for i in range(5) for dz in (-0.028, 0.028)], M['chip'], assembly, groups['pcb'])
boxes('pcie_fingers', [((0.0022, 0.0022, 0.009), (-L * 0.28 + i * 0.0035, pcb_y, -H * 0.46 - 0.0045))
                       for i in range(24)], M['gold'], assembly, groups['pcb'])
box('power_connector', (0.026, 0.01, 0.009), (L * 0.2, pcb_y - 0.004, H * 0.46), M['chip'],
    assembly, groups['pcb'], 0.001)

if spec['backplate']:
    rounded_plate('backplate_plate', L * 0.97, H * 0.97, 0.003, corner, (0, T / 2 - 0.0015, 0),
                  M['backplate'], assembly, groups['backplate'])
    boxes('backplate_slots', [((0.004, 0.0008, H * 0.34), (L * 0.22 + i * 0.012, T / 2 + 0.0004, H * 0.18))
                              for i in range(7)], M['chip'], assembly, groups['backplate'])
    box('backplate_badge', (L * 0.2, 0.001, 0.008), (-L * 0.18, T / 2 + 0.0005, -H * 0.2), M['accent'],
        assembly, groups['backplate'])

# Display bracket at the left end.
bx = -L / 2 - 0.004
box('bracket_plate', (0.002, T * 1.05, H * 1.08), (bx, 0, -H * 0.02), M['metal'], assembly,
    groups['bracket'], 0.0006)
boxes('bracket_ports', [((0.004, T * 0.34, 0.012), (bx - 0.001, T * 0.18, -H * 0.3 + i * 0.026))
                        for i in range(4)], M['chip'], assembly, groups['bracket'])

# Animation. Exploded offsets are along Y only, so parts never cross each other.
seconds = spec['animation']['seconds']
kind = spec['animation']['type']
last = seconds * FPS
scene.render.fps = FPS
scene.frame_start, scene.frame_end = 1, last
EXPLODE = {'fans': -0.17, 'shroud': -0.11, 'heatsink': -0.035, 'pcb': 0.05, 'backplate': 0.11,
           'bracket': 0.0}
yaw = math.radians(-38)


def smooth(t):
    t = min(max(t, 0), 1)
    return t * t * (3 - 2 * t)


def explosion(progress):
    return smooth((progress - 0.1) / 0.28) - smooth((progress - 0.68) / 0.24)


def pose(amount, turn):
    card.rotation_euler.z = turn
    for name, obj in groups.items():
        obj.location.y = EXPLODE[name] * amount


# Keep the blade advance below half a blade gap per frame to avoid the wagon-wheel effect.
spin = 2 * math.pi / fans['blades'] * 0.3
for frame in range(1, last + 1):
    progress = (frame - 1) / last
    if kind == 'turntable':
        pose(0, 2 * math.pi * progress)
    else:
        pose(explosion(progress), yaw)
        for obj in groups.values():
            obj.keyframe_insert('location', frame=frame)
    card.keyframe_insert('rotation_euler', frame=frame)
    for rotor in rotors:
        rotor.rotation_euler.y = spin * (frame - 1)
        rotor.keyframe_insert('rotation_euler', frame=frame)

# Camera, lights, background.
camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
camera.data.lens = 70
scene.collection.objects.link(camera)
scene.camera = camera


def aim(obj, position):
    obj.location = position
    obj.rotation_euler = (-Vector(position)).to_track_quat('-Z', 'Y').to_euler()


def frame_camera(spread):
    distance = L * spread / (2 * math.tan(camera.data.angle_x / 2))
    elevation = math.radians(14)
    aim(camera, (0, -distance * math.cos(elevation), distance * math.sin(elevation)))


for name, position, energy, size in (('key', (-0.5, -0.6, 0.6), 14, 0.5),
                                     ('fill', (0.7, -0.4, 0.1), 7, 0.8),
                                     ('rim', (0.2, 0.6, 0.5), 12, 0.3),
                                     ('back', (-0.4, 0.7, 0.0), 8, 0.5)):
    light = bpy.data.lights.new(name, 'AREA')
    light.energy, light.size = energy, size
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    aim(obj, position)
world = bpy.data.worlds.new('studio')
scene.world = world
world.use_nodes = True
background = world.node_tree.nodes['Background']
background.inputs['Color'].default_value = (*linear('#43555d'), 1)

scene.render.engine = 'BLENDER_EEVEE'
scene.render.resolution_x, scene.render.resolution_y = 1280, 720
scene.render.image_settings.file_format = 'PNG'
spread = 1.4 if kind == 'turntable' else 1.6

if mode == 'preview':
    frame_camera(spread)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, 'scene.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'asset.glb'), export_apply=True)
    # Stills are posed directly, so drop the keyframes after saving the editable scene.
    for obj in [card, *groups.values()]:
        obj.animation_data_clear()
    stills = [('front', 0, 0, 1.4), ('angle', 0, yaw, 1.4), ('back', 0, math.pi + yaw, 1.4),
              ('exploded', 1, yaw, 1.6)]
    for index, (name, amount, turn, zoom) in enumerate(stills):
        pose(amount, turn)
        frame_camera(zoom)
        scene.render.filepath = os.path.join(out, f'preview-{name}.png')
        bpy.ops.render.render(write_still=True)
        print(f'PROGRESS {index + 1} {len(stills)}', flush=True)
    manifest = {
        'blender': bpy.app.version_string,
        'engine': scene.render.engine,
        'fans': len(rotors),
        'components': {name: sorted(o.name for o in obj.children_recursive) for name, obj in groups.items()},
        'note': 'Generic illustrative template; shapes are not vendor specific.',
    }
    with open(os.path.join(out, 'manifest.json'), 'w') as handle:
        json.dump(manifest, handle, indent=2)
else:
    frame_camera(spread)
    for frame in range(1, last + 1):
        scene.frame_set(frame)
        scene.render.filepath = os.path.join(out, f'frame-{frame:04d}.png')
        bpy.ops.render.render(write_still=True)
        print(f'PROGRESS {frame} {last}', flush=True)
