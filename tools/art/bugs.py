# Procedural realistic fly, wasp (seen from above, facing up) and pond. Run: blender -b --factory-startup -P bugs.py
import bpy, os, math, random
from mathutils import Vector
D = os.path.dirname(os.path.abspath(__file__)); S = bpy.context.scene
def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def mat(name, col, rough=.4, metal=0, noise=None, alpha=1, coat=0, bump=0, scale=8):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Alpha'].default_value = alpha; b.inputs['Coat Weight'].default_value = coat
    if noise or bump:
        t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
        if noise:
            r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*col, 1); r.color_ramp.elements[1].color = (*noise, 1); r.color_ramp.elements[0].position = .42; r.color_ramp.elements[1].position = .62
            L.new(t.outputs['Fac'], r.inputs['Fac']); L.new(r.outputs['Color'], b.inputs['Base Color'])
        if bump:
            u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; L.new(t.outputs['Fac'], u.inputs['Height']); L.new(u.outputs['Normal'], b.inputs['Normal'])
    if alpha < 1: m.surface_render_method = 'BLENDED'
    return m
def ball(loc, scale, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=loc, rotation=rot); o = bpy.context.object; o.scale = scale; o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def tube(pts, w, m, taper=True):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = w; c.bevel_resolution = 2; s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = 1 - .6 * i / len(pts) if taper else 1
    o = bpy.data.objects.new('t', c); c.materials.append(m); S.collection.objects.link(o); return o
def hair(center, scale, n, length, m, seed=1):
    rnd = random.Random(seed); V = []; F = []
    for _ in range(n):
        d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), abs(rnd.gauss(0, 1)))).normalized(); p = Vector(center) + Vector((d.x * scale[0], d.y * scale[1], d.z * scale[2]))
        t = d.cross(Vector((0, 0, 1))).normalized() * .009; e = p + d * length * rnd.uniform(.5, 1.2) + Vector((0, -length * .4, 0)); i = len(V); V += [p - t, p + t, e]; F.append((i, i + 1, i + 2))
    me = bpy.data.meshes.new('h'); me.from_pydata(V, [], F); me.materials.append(m); S.collection.objects.link(bpy.data.objects.new('h', me))
def wing(side, root, length, width, sweep, m, vein, z=.42):
    pts = []; n = 40
    for i in range(n):
        a = 2 * math.pi * i / n; u = (1 - math.cos(a)) / 2; v = math.sin(a) * (u ** .45) * (1 - .25 * u); pts.append((u * length, v * width))
    def tr(u, v):
        a = math.radians(sweep); x = u * math.cos(a) - v * math.sin(a); y = u * math.sin(a) + v * math.cos(a); return (side * (root[0] + x), root[1] + y, z + u * .06)
    me = bpy.data.meshes.new('w'); me.from_pydata([tr(*p) for p in pts], [], [list(range(n))]); me.materials.append(m); S.collection.objects.link(bpy.data.objects.new('w', me))
    for k in (-.55, -.2, .15, .5, .9): tube([tr(length * t, k * width * .9 * (t ** .5) * (1 - .3 * t * t)) for t in [j / 10 for j in range(10)]], .008, vein)
    tube([tr(*p) for p in pts[:21]], .013, vein, False)
def legs(m, spread, w):
    for s in (-1, 1):
        for y, dy in ((.45, .55), (.12, -.05), (-.2, -.7)): tube([(s * .25, y, 0), (s * spread * .6, y + dy * .5, .12), (s * spread, y + dy, -.2), (s * spread * 1.1, y + dy * 1.4, -.25)], w, m)
def light():
    for loc, e, sz, c in (((-4, 4, 7), 520, 3, (1, .97, .9)), ((5, -2, 4), 200, 3, (.8, .93, 1)), ((0, -6, 3), 120, 2, (1, .9, .7))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; l.color = c; o = bpy.data.objects.new('l', l); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
    w = S.world or bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.75, .85, .85, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .7
def cam(size, rx, ry, name, transparent=True):
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = size; o = bpy.data.objects.new('c', c); o.location = (0, 0, 20); S.collection.objects.link(o); S.camera = o
    S.render.film_transparent = transparent; S.render.resolution_x = rx; S.render.resolution_y = ry; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.view_settings.view_transform = 'Standard'
    S.render.filepath = f'{D}/out/{name}.png'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(o)
S.render.engine = 'BLENDER_EEVEE'; S.eevee.taa_render_samples = 32
for f, sweep in enumerate((-38, -8)):
    clear(); light()
    grey = mat('g', (.045, .05, .055), .35, noise=(.22, .24, .24), bump=.25, scale=5, coat=.3); green = mat('ab', (.02, .06, .055), .22, .55, noise=(.12, .2, .15), scale=3, coat=.5)
    eye = mat('e', (.22, .018, .01), .16, bump=.35, scale=55, coat=1); black = mat('k', (.012, .012, .012), .5); wg = mat('w', (.75, .85, .9), .15, alpha=.32); ve = mat('v', (.09, .06, .04), .5)
    ball((0, .12, .15), (.42, .5, .4), grey); ball((0, -.68, .1), (.46, .66, .36), green); ball((0, .72, .12), (.34, .2, .26), grey)
    for s in (-1, 1): ball((s * .25, .76, .17), (.22, .26, .25), eye); tube([(s * .05, .92, .1), (s * .07, 1.04, .15)], .02, black)
    for x in (-.2, -.07, .07, .2): tube([(x, .5, .46 - abs(x) * .5), (x, .1, .57 - abs(x) * .4), (x, -.3, .44 - abs(x) * .5)], .022, black, False)
    for i in range(3): bpy.ops.mesh.primitive_torus_add(location=(0, -.5 - i * .24, .1), rotation=(math.pi / 2, 0, 0), major_radius=.45 - i * .05, minor_radius=.018); bpy.context.object.scale = (1, .8, 1); bpy.context.object.data.materials.append(black)
    hair((0, .12, .15), (.42, .5, .4), 260, .16, black); hair((0, -.72, .1), (.44, .64, .36), 260, .14, black, 2); legs(black, .8, .03)
    for s in (-1, 1): wing(s, (.24, .15), 1.5, .5, sweep, wg, ve)
    cam(3.7, 256, 256, f'fly{f}')
    clear(); light()
    yel = mat('y', (.95, .5, .01), .28, coat=.5, bump=.1); blk = mat('b', (.015, .012, .01), .25, coat=.6); eye = mat('e2', (.05, .02, .01), .12, coat=1); wa = mat('wa', (.85, .55, .2), .15, alpha=.38); leg = mat('lg', (.85, .38, .01), .35)
    ball((0, .35, .15), (.36, .48, .36), blk); ball((0, .95, .12), (.34, .22, .26), yel); ball((0, -.22, .1), (.1, .16, .1), blk)
    for s in (-1, 1): ball((s * .27, .98, .15), (.13, .2, .2), eye); tube([(s * .1, 1.12, .2), (s * .3, 1.4, .3), (s * .5, 1.55, .2)], .035, blk); ball((s * .2, .45, .4), (.09, .22, .07), yel)
    prof = [.2, .36, .42, .4, .33, .22, .1]
    for i, r in enumerate(prof): ball((0, -.42 - i * .2, .1), (r, .15, r * .85), yel if i % 2 else blk); 
    for i, r in enumerate(prof[:-1]): ball((0, -.52 - i * .2, .1), ((r + prof[i + 1]) / 2 * 1.01, .06, (r + prof[i + 1]) / 2 * .86), yel)
    tube([(0, -1.65, .1), (0, -1.98, .1)], .04, blk); hair((0, .35, .15), (.36, .48, .36), 200, .1, yel, 3); legs(leg, .95, .04)
    for s in (-1, 1): wing(s, (.22, .5), 1.55, .3, sweep - 6, wa, ve); wing(s, (.2, .2), 1.05, .22, sweep - 26, wa, ve)
    cam(4.2, 256, 256, f'wasp{f}')
# Pond: pale water with lily pads pushed to the edges.
clear(); light()
S.world.node_tree.nodes['Background'].inputs[1].default_value = 1
bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(mat('water', (.13, .34, .31), .75, noise=(.24, .48, .42), bump=.1, scale=.5))
rnd = random.Random(4)
for x, y, r in ((-3.3, 6.3, 1.5), (3.4, 5.6, 1.1), (3.6, -5.9, 1.7), (-3.5, -5.3, 1.2), (-2.0, -7.4, 1.3), (1.9, 7.5, 1.1), (4.3, 1.2, .8), (-4.3, -1.4, .75)):
    a0 = rnd.uniform(0, 6.28); n = 60; V = [(x, y, .06)] + [(x + math.cos(a0 + .25 + (2 * math.pi - .5) * i / n) * r * rnd.uniform(.985, 1.015), y + math.sin(a0 + .25 + (2 * math.pi - .5) * i / n) * r, .1) for i in range(n + 1)]
    me = bpy.data.meshes.new('pad'); me.from_pydata(V, [], [(0, i, i + 1) for i in range(1, n + 1)]); me.materials.append(mat('pad', (.09, .24, .05), .35, noise=(.17, .36, .08), bump=.3, scale=2.5)); S.collection.objects.link(bpy.data.objects.new('pad', me))
    vm = mat('pv', (.24, .42, .13), .5)
    for i in range(3, n, 6): p = V[i]; tube([(x, y, .08), (x + (p[0] - x) * .92, y + (p[1] - y) * .92, .1)], .018, vm)
cam(17.3, 780, 1688, 'pond', False)
