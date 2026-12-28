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
def paper(): return mat('paper', (.83, .8, .74), .95, bump=.007, bump_scale=130)
def slab(size, at, m, r=.012):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = size; o.location = at; bpy.ops.object.transform_apply(scale=True); b = o.modifiers.new('b', 'BEVEL'); b.width = r; b.segments = 3; o.data.materials.append(m); return o
def wax(at, r=.2):   # a poured pool, then a round stamp pressed into it
    m = mat('wax', (.21, .012, .009), .36, bump=.004, bump_scale=16); n = 160; me = bpy.data.meshes.new('wax'); vs, fs = [], []
    ring = [(0, .052), (.35, .052), (.62, .052), (.665, .056), (.69, .088), (.74, .1), (.82, .098), (.9, .078), (.965, .045), (1, 0)]
    for k, (d, z) in enumerate(ring):
        for i in range(n):
            t = 2*math.pi*i/n; edge = max(0, (d - .7)/.3); wob = noise.noise(Vector((math.cos(t)*1.5, math.sin(t)*1.5, 4.2)))*.13 + noise.noise(Vector((math.cos(t)*3.4, math.sin(t)*3.4, 9)))*.045
            q = r*d*(1 + edge*wob); vs.append((q*math.cos(t), q*math.sin(t), r*z*3*(1 + edge*wob*.8)))
    for k in range(len(ring)-1):
        for i in range(n): j = (i+1) % n; fs.append((k*n+i, (k+1)*n+i, (k+1)*n+j, k*n+j))
    me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new('wax', me); bpy.context.scene.collection.objects.link(o); o.location = at; me.materials.append(m)
    for f in me.polygons: f.use_smooth = True
    sub = o.modifiers.new('s', 'SUBSURF'); sub.levels = sub.render_levels = 2
    for w, y in ((.98, -.3), (.72, 0), (.42, .3)):   # the cairn, barely raised
        slab((w*r, .19*r, .05*r), (at[0], at[1] + y*r, at[2] + r*.168), m, .09*r)
if want('envelope'):   # the same, before it is sealed
    fresh(1200, 820, 2.7, 96); p = paper(); slab((2.3, 1.5, .035), (0, 0, 0), p)
    me = bpy.data.meshes.new('f'); me.from_pydata([(-1.15, .75, .02), (1.15, .75, .02), (.05, -.12, .055), (-.05, -.12, .055)], [], [(0, 3, 2, 1)]); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; me.materials.append(paper()); look(math.radians(89.9)); save(out + '/envelope.png')
if want('wax'):
    fresh(400, 400, .6, 128); wax((0, 0, 0)); look(math.radians(89.9)); save(out + '/wax.png')
if want('letter'):   # an envelope from above
    fresh(1200, 820, 2.7, 128); p = paper(); slab((2.3, 1.5, .035), (0, 0, 0), p)
    me = bpy.data.meshes.new('f'); me.from_pydata([(-1.15, .75, .02), (1.15, .75, .02), (.05, -.12, .055), (-.05, -.12, .055)], [], [(0, 3, 2, 1)]); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; me.materials.append(paper()); wax((0, -.08, .07)); look(math.radians(89.9)); save(out + '/letter.png')
if want('letter-side'):   # tucked under a plate
    fresh(900, 300, 2.7, 96); p = paper(); slab((2.3, 1.5, .03), (0, 0, 0), p); wax((.8, -.34, .02), .19); look(E); save(out + '/letter-side.png')
if want('book'):   # the logbook under a plate, closed, at the same angle as the plates
    fresh(1000, 380, 2.9, 128); c = mat('cloth', (.085, .012, .01), .82, bump=.012, bump_scale=210); pg = mat('pages', (.85, .81, .72), .95, bump=.004, bump_scale=80)
    slab((2.3, 1.55, .04), (0, 0, .02), c, .015); slab((2.2, 1.47, .2), (-.02, 0, .14), pg, .008); slab((2.3, 1.55, .04), (0, 0, .26), c, .015); b = mat('band', (.02, .02, .022), .7); slab((.09, 1.57, .3), (.8, 0, .14), b, .008); look(E, .14); save(out + '/book.png')
# An envelope in the parts it opens in. Same size and camera, so they lie exactly on each other.
def sheet(points, tip, z, m, bend=.1, lift=.03):   # a folded flap: straight sides and one rounded tip
    a, b = points[-1], points[0]; t = Vector(tip); pa, pb = t + (Vector(a)-t).normalized()*bend, t + (Vector(b)-t).normalized()*bend
    arc = [tuple(pa*(1-k)**2 + t*2*k*(1-k) + pb*k**2) for k in [i/14 for i in range(15)]]; vs = [(*p, z) for p in points] + [(*p, z+lift) for p in arc]
    me = bpy.data.meshes.new('f'); me.from_pydata(vs, [], [tuple(range(len(vs)))]); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .012; q.offset = 1
    b = o.modifiers.new('b', 'BEVEL'); b.width = .004; b.segments = 2; me.materials.append(m); return o
def pocket(m):
    sheet([(-1.15, .75), (-1.15, -.75)][::-1], (.07, 0), .02, m); sheet([(1.15, .75), (1.15, -.75)], (-.07, 0), .024, m); sheet([(1.15, -.75), (-1.15, -.75)][::-1], (0, .1), .04, m, .16)
def flap(m, z=.075): sheet([(-1.15, .75), (1.15, .75)][::-1], (0, -.17), z, m, .16, .02)
def flat(n, parts):
    if want(n): fresh(1200, 820, 2.7, 128); m = paper(); [p(m) for p in parts]; look(math.radians(89.9)); save(f'{out}/{n}.png')
back = lambda m: slab((2.3, 1.5, .02), (0, 0, 0), m, .006)
flat('env-back', [back]); flat('env-pocket', [pocket]); flat('env-flap', [flap]); flat('env-shut', [back, pocket, flap])
if want('open-book'):   # a logbook lying open, from above
    fresh(1400, 1000, 3.5, 160); slab((3.12, 2.12, .05), (0, 0, 0), mat('cloth', (.085, .012, .01), .82, bump=.012, bump_scale=210), .03)
    pg = mat('pages', (.86, .83, .76), .95, bump=.003, bump_scale=140)
    for side in (-1, 1):
        for k in range(5, -1, -1):   # a few leaves, each a little shorter than the one below
            n = 60; w = 1.5 - (5-k)*.0; h = 1.0; vs, fs = [], []
            for i in range(n+1):
                x = i/n; z = .06 + (5-k)*.012 + .13*math.exp(-((x-.16)/.2)**2)*min(1, x/.05) ; X = side*(x*(1.5 - (5-k)*.007))
                vs += [(X, -h, z), (X, h, z)]
            for i in range(n): f = (2*i, 2*i+2, 2*i+3, 2*i+1); fs.append(f if side > 0 else f[::-1])
            me = bpy.data.meshes.new('l'); me.from_pydata(vs, [], fs); o = bpy.data.objects.new('l', me); bpy.context.scene.collection.objects.link(o); me.materials.append(pg)
            for f in me.polygons: f.use_smooth = True
    look(math.radians(89.9)); save(out + '/open-book.png')
