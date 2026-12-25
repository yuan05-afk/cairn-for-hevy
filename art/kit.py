"""Shared materials, light and camera. Orthographic, so every plate fits every other at any size."""
import bpy, math, sys, random
E = math.radians(15)                      # how far above the plates we stand
def fresh(px_w, px_h, width, samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = d.type == 'OPTIX'
        s.cycles.device = 'GPU'
    except Exception as e: print('cpu', e)
    s.render.film_transparent = True; s.render.resolution_x = px_w; s.render.resolution_y = px_h
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam
    cam.data.type = 'ORTHO'; cam.data.ortho_scale = width if px_w >= px_h else width * px_h / px_w
    look(E); w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .74, .84, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .42
    area((-6, -5, 3.4), 4, 760, (1, .86, .70)); area((6, -4, 2.4), 3, 150, (.70, .84, 1)); area((-2, 6, 3.2), 5, 230, (1, .90, .80))
    return s
def look(e, z=0):
    c = bpy.context.scene.camera; d = 20; c.location = (0, -d*math.cos(e), z + d*math.sin(e)); c.rotation_euler = (math.pi/2 - e, 0, 0)
def area(at, size, power, colour):
    l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = colour
    o = bpy.data.objects.new('l', l); bpy.context.scene.collection.objects.link(o); o.location = at
    from mathutils import Vector; o.rotation_euler = (Vector((0,0,0)) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
def mat(name, base, rough, metal=0, bump=.02, bump_scale=120, flecks=None, wear=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    co = n.new('ShaderNodeTexCoord'); t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = bump_scale; t.inputs['Detail'].default_value = 8; l.new(co.outputs['Object'], t.inputs['Vector'])
    bp = n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = bump; l.new(t.outputs['Fac'], bp.inputs['Height']); l.new(bp.outputs['Normal'], b.inputs['Normal'])
    if flecks:
        v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 34; l.new(co.outputs['Object'], v.inputs['Vector'])
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; r.color_ramp.elements[0].color = (*flecks, 1); r.color_ramp.elements[1].position = .13; r.color_ramp.elements[1].color = (*base, 1)
        l.new(v.outputs['Distance'], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color'])
    if wear:
        t2 = n.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value = 5; t2.inputs['Detail'].default_value = 10; l.new(co.outputs['Object'], t2.inputs['Vector'])
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .38; r.color_ramp.elements[0].color = (*base, 1); r.color_ramp.elements[1].position = .66; r.color_ramp.elements[1].color = (*wear, 1)
        l.new(t2.outputs['Fac'], r.inputs[0]); l.new(r.outputs[0], b.inputs['Base Color'])
    return m
def lathe(profile, m, seg=256):
    """Spins a closed outline of (radius, height) points."""
    vs, fs, k = [], [], len(profile)
    for i in range(seg):
        a = 2*math.pi*i/seg; vs += [(r*math.cos(a), r*math.sin(a), z) for r, z in profile]
    for i in range(seg):
        for j in range(k): a, b = i*k+j, i*k+(j+1)%k; c, d = ((i+1)%seg)*k+(j+1)%k, ((i+1)%seg)*k+j; fs.append((a, d, c, b))
    me = bpy.data.meshes.new('p'); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o)
    bv = o.modifiers.new('b', 'BEVEL'); bv.width = .018; bv.segments = 4; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(25)
    for f in me.polygons: f.use_smooth = True
    me.materials.append(m); o.modifiers.new('w', 'WEIGHTED_NORMAL'); return o
def plate(R, T, kind):
    h = .11
    if kind == 'rubber':
        m = mat('rubber', (.018, .021, .024), .62, bump=.006, bump_scale=60, flecks=(.16, .19, .21))
        o = lathe([(h, 0), (R-.03, 0), (R, .03), (R, T-.03), (R-.03, T), (R-.16, T), (R-.2, T-.035), (.42, T-.035), (.38, T-.01), (h, T-.01)], m)
        s = mat('steel', (.55, .57, .58), .28, 1, bump=.001); lathe([(h, T-.03), (h, T+.004), (.3, T+.004), (.31, T-.03)], s)
    elif kind == 'iron':
        m = mat('iron', (.055, .062, .068), .5, .55, bump=.012, bump_scale=26, wear=(.12, .105, .092))
        o = lathe([(h, 0), (R-.02, 0), (R, .025), (R, T-.025), (R-.02, T), (R-.13, T), (R-.19, T-.09), (.5, T-.09), (.44, T-.02), (h, T-.02)], m)
    return o
def save(path): bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)
