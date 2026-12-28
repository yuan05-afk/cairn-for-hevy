import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from kit import *; from mathutils import Matrix
"""A barbell seen a little from the right, level with it. Bar and plates are separate pictures from one camera, so plates slide on in the page.
Along the bar: shaft to 2.5, collar to 2.72, sleeve to 5.2. 1 unit is 180 px in every picture."""
out, only = sys.argv[1], sys.argv[2:]
want = lambda n: not only or n in only
YAW, U = math.radians(24), 180
AIM = Matrix.Rotation(-YAW, 4, 'Z') @ Matrix.Rotation(math.pi/2, 4, 'Y')      # what was up now runs along the bar, towards us
def turn():
    for o in bpy.context.scene.objects:
        if o.type in ('MESH', 'FONT'): o.matrix_world = AIM @ o.matrix_world
def shoot(n, cx=0):
    c = bpy.context.scene.camera; c.location = (cx, -20, 0); c.rotation_euler = (math.pi/2, 0, 0); turn(); save(f'{out}/{n}.png')
def scene(w, h, samples=128):
    s = fresh(int(w*U), int(h*U), max(w, h), samples); area((3, -7, 3), 3, 260, (1, .95, .9)); return s
steel = lambda: mat('steel', (.56, .58, .6), .3, 1, bump=.0012, bump_scale=60)
def rod(r, a, b, m, e=.02): return lathe([(.0005, a), (r-e, a), (r, a+e), (r, b-e), (r-e, b), (.0005, b)], m, 128)
def collar(a, b, m): return lathe([(.0005, a), (.31, a), (.34, a+.03), (.34, b-.03), (.31, b), (.0005, b)], m, 128)
if want('bar'):
    scene(10, .9); m = steel(); k = mat('knurl', (.42, .44, .46), .42, 1, bump=.012, bump_scale=95)
    rod(.112, -2.5, 2.5, m, .001)
    for a, b in ((-2.2, -.75), (.75, 2.2)): rod(.1145, a, b, k, .001)
    collar(-2.72, -2.5, m); collar(2.5, 2.72, m); rod(.2, 2.72, 5.2, m); shoot('bar')
if want('bar-left'):
    scene(10, .9); rod(.2, -5.2, -2.72, steel()); shoot('bar-left')
DISCS = {20: (1.8, .56), 10: (1.38, .44)}
for kg, (R, T) in DISCS.items():
    if not want(f'disc-{kg}'): continue
    scene(2.2, 3.8); h = .206; bpy.context.scene.camera.data.ortho_scale = 3.8
    m = mat('rubber', (.02, .023, .026), .58, bump=.006, bump_scale=60, flecks=(.13, .15, .17))
    lathe([(h, -T), (R-.05, -T), (R, -T+.05), (R, -.05), (R-.05, 0), (R*.86, 0), (R*.82, -.05), (.56, -.05), (.52, 0), (h, 0)], m)
    lathe([(h, -.04), (h, .008), (.36, .008), (.37, -.04)], steel())
    ink = mat('paint', (.62, .64, .65), .7, bump=.002)
    for text, y in ((str(kg), 1), ('KG', -1)):
        c = bpy.data.curves.new('t', 'FONT'); c.body = text; c.size = R*.3; c.extrude = .012; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.space_character = 1.1; c.offset = .006
        o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); o.data.materials.append(ink)
        o.matrix_world = Matrix.Translation((0, 0, -.045)) @ Matrix.Rotation(math.pi/2, 4, 'Z') @ Matrix.Translation((0, y*R*.6, 0))
    bpy.context.view_layer.update(); shoot(f'disc-{kg}', -.25)
