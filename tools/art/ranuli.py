# Renders Ranuli's head sprites (transparent) from the shared 3D model. Run: blender -b ../../../promo/mascot/3d/ranuli_head.blend -P ranuli.py
import bpy, os, sys
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(D, '../../../promo/mascot/3d'))
from shots import face
S = bpy.context.scene
for o in bpy.data.objects: print('OBJ', o.name, o.type, tuple(round(v, 2) for v in o.location), tuple(round(v, 2) for v in o.dimensions), o.parent and o.parent.name, 'hidden' if o.hide_render else '')
for n in ('jacket', 'armL', 'armR'): bpy.data.objects[n].hide_render = True
S.render.film_transparent = True; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'
S.render.resolution_x = S.render.resolution_y = 640; S.eevee.taa_render_samples = 24
P = {'idle': {}, 'left': dict(gx=-22, yaw=-8), 'right': dict(gx=22, yaw=8), 'open': dict(jaw=1), 'smirk': dict(smirk=1, lidL=.35, lidR=.35), 'ouch': dict(lidL=.85, lidR=.85, puff=.6, roll=6)}
for n, k in P.items():
    face(**k); S.render.filepath = f'{D}/out/{n}.png'; bpy.ops.render.render(write_still=True)
