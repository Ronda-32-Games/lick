# The golden fly and the chili, seen from above like the other bugs. Run: blender -b --factory-startup -P moments.py
import os, pathlib
HERE = pathlib.Path(os.path.abspath(__file__)).parent
# the shapes, light and camera of bugs.py, without its renders
exec((HERE / 'bugs.py').read_text().split("S.render.engine = 'BLENDER_EEVEE'")[0])
S.render.engine = 'BLENDER_EEVEE'; S.eevee.taa_render_samples = 32
for f, sweep in enumerate((-38, -8)):
    clear(); light()
    gold = mat('g', (1, .55, .06), .3, .55, noise=(1, .78, .25), bump=.15, scale=5, coat=.6); belly = mat('ab', (1, .6, .05), .2, .7, noise=(1, .85, .35), scale=3, coat=.8)
    eye = mat('e', (.3, .02, .01), .16, bump=.35, scale=55, coat=1); dark = mat('k', (.3, .13, .01), .4); wg = mat('w', (1, .93, .65), .15, alpha=.45); ve = mat('v', (.6, .33, .05), .5)
    ball((0, .12, .15), (.42, .5, .4), gold); ball((0, -.68, .1), (.46, .66, .36), belly); ball((0, .72, .12), (.34, .2, .26), gold)
    for s in (-1, 1): ball((s * .25, .76, .17), (.22, .26, .25), eye); tube([(s * .05, .92, .1), (s * .07, 1.04, .15)], .02, dark)
    for i in range(3): bpy.ops.mesh.primitive_torus_add(location=(0, -.5 - i * .24, .1), rotation=(math.pi / 2, 0, 0), major_radius=.45 - i * .05, minor_radius=.018); bpy.context.object.scale = (1, .8, 1); bpy.context.object.data.materials.append(dark)
    hair((0, .12, .15), (.42, .5, .4), 160, .12, dark); legs(dark, .8, .03)
    for s in (-1, 1): wing(s, (.24, .15), 1.5, .5, sweep, wg, ve)
    cam(3.7, 256, 256, f'gold{f}')
clear(); light()
red = mat('r', (.8, .02, .01), .16, coat=1, bump=.05, scale=3); green = mat('s', (.12, .32, .03), .4, coat=.3)
# a bent, tapering row of overlapping balls makes the pepper
for i in range(90):
    u = i / 89; ball((math.sin(u * 2.4) * .55 - .3, .75 - u * 1.9, .2), [(.46 * (1 - u) ** .55 + .02) * min(1, .72 + u * 3)] * 3, red)
ball((-.3, .98, .25), (.34, .2, .34), green); tube([(-.3, 1.05, .3), (-.27, 1.3, .35), (-.12, 1.52, .4)], .1, green)
cam(3.3, 256, 256, 'chili')
