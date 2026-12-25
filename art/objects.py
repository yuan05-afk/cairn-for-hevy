import sys, os; sys.path.insert(0, os.path.dirname(__file__)); from kit import *; from mathutils import Vector, noise
out, only = sys.argv[1], sys.argv[2:]
want = lambda n: not only or n in only
def rock(at, size, seed, colour=(.33, .32, .3)):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=1); o = bpy.context.object; random.seed(seed); off = Vector((seed*7.1, seed*3.3, seed))
    for v in o.data.vertices:
        d = noise.fractal(v.co*1.1 + off, 1, 2, 4)*.2 + noise.noise(v.co*4 + off)*.03; v.co *= 1 + d
    o.scale = size; o.location = at
    for f in o.data.polygons: f.use_smooth = True
    o.data.materials.append(mat('rock', colour, .9, bump=.05, bump_scale=9, wear=tuple(c*.55 for c in colour))); return o
if want('stones'):   # what a hiker leaves on top
    fresh(700, 560, 2.3, 96); rock((0, 0, .27), (.78, .7, .27), 3); rock((.05, 0, .7), (.52, .48, .2), 8, (.42, .4, .37)); rock((-.03, 0, 1.02), (.3, .28, .15), 12, (.27, .27, .27)); look(E, .68); save(out + '/stones.png')
if want('seal-stone'):   # lies on a letter, seen from above
    s = fresh(1000, 1000, 2.5, 128); m = mat('granite', (.36, .35, .33), .9, bump=.05, bump_scale=70, flecks=(.1, .1, .1)); area((-7, 4, 2), 2, 900, (1, .88, .74))
    lathe([(.17, 0), (1.16, 0), (1.2, .05), (1.2, .2), (1.14, .27), (.98, .27), (.95, .22), (.34, .22), (.31, .27), (.17, .27)], m); look(math.radians(89.9)); save(out + '/seal-stone.png')
def paper(): return mat('paper', (.86, .82, .73), .9, bump=.004, bump_scale=40)
def slab(size, at, m, r=.012):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = size; o.location = at; bpy.ops.object.transform_apply(scale=True); b = o.modifiers.new('b', 'BEVEL'); b.width = r; b.segments = 3; o.data.materials.append(m); return o
def wax(at, r=.2):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=96, ring_count=48); o = bpy.context.object; o.scale = (1, 1, .28); o.location = at; m = mat('wax', (.72, .09, .015), .32, bump=.01, bump_scale=14); o.data.materials.append(m)
    for v in o.data.vertices: a = math.atan2(v.co.y, v.co.x); v.co.x *= 1 + .06*math.sin(a*5+1) + .03*math.sin(a*9); v.co.y *= 1 + .06*math.sin(a*5+1)
    for f in o.data.polygons: f.use_smooth = True
    for h, w, y in ((.0, .22, -.075), (.0, .16, 0), (.0, .1, .07)): slab((w, .042, .03), (at[0], at[1]+y, at[2]+r*.27), m, .01)
if want('envelope'):   # the same, before it is sealed
    fresh(1200, 820, 2.7, 96); p = paper(); slab((2.3, 1.5, .035), (0, 0, 0), p)
    me = bpy.data.meshes.new('f'); me.from_pydata([(-1.15, .75, .02), (1.15, .75, .02), (.05, -.12, .055), (-.05, -.12, .055)], [], [(0, 3, 2, 1)]); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; me.materials.append(paper()); look(math.radians(89.9)); save(out + '/envelope.png')
if want('wax'):
    fresh(400, 400, .6, 128); wax((0, 0, 0)); look(math.radians(89.9)); save(out + '/wax.png')
if want('letter'):   # an envelope from above
    fresh(1200, 820, 2.7, 128); p = paper(); slab((2.3, 1.5, .035), (0, 0, 0), p)
    me = bpy.data.meshes.new('f'); me.from_pydata([(-1.15, .75, .02), (1.15, .75, .02), (.05, -.12, .055), (-.05, -.12, .055)], [], [(0, 3, 2, 1)]); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; me.materials.append(paper()); wax((0, -.08, .07)); look(math.radians(89.9)); save(out + '/letter.png')
if want('letter-side'):   # tucked under a plate
    fresh(900, 300, 2.7, 96); p = paper(); slab((2.3, 1.5, .03), (0, 0, 0), p); wax((.78, -.3, .03), .17); look(E); save(out + '/letter-side.png')
if want('book'):   # the logbook under a plate, closed, at the same angle as the plates
    fresh(1000, 380, 2.9, 128); c = mat('cloth', (.62, .075, .015), .8, bump=.006, bump_scale=90); pg = mat('pages', (.85, .81, .72), .95, bump=.004, bump_scale=80)
    slab((2.3, 1.55, .04), (0, 0, .02), c, .015); slab((2.2, 1.47, .2), (-.02, 0, .14), pg, .008); slab((2.3, 1.55, .04), (0, 0, .26), c, .015); b = mat('band', (.02, .02, .022), .7); slab((.09, 1.57, .3), (.8, 0, .14), b, .008); look(E, .14); save(out + '/book.png')
