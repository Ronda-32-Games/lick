# Renders Ranuli's idle loop: four beats of a small 3D head sway, with one blink. Run like ranuli.py.
import bpy, os, sys, math
D = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(D, '../../../promo/mascot/3d'))
from shots import face
S = bpy.context.scene
for n in ('jacket', 'armL', 'armR'): bpy.data.objects[n].hide_render = True
S.render.film_transparent = True; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.resolution_x = S.render.resolution_y = 480; S.eevee.taa_render_samples = 16
N = 32; blink = {21: .5, 22: 1, 23: .85, 24: .3}
for i in range(N):
    u = 2 * math.pi * i / N; lid = blink.get(i, 0)
    # one sway left-right per loop, one nod per beat, so it starts and ends at the neutral pose
    face(yaw=7 * math.sin(u), roll=4.5 * math.sin(u), pitch=2.6 * (1 - math.cos(4 * u)), gx=5 * math.sin(u), lidL=lid, lidR=lid, puff=.35 * (1 - math.cos(2 * u)) / 2)
    S.render.filepath = f'{D}/out/groove{i:02d}.png'; bpy.ops.render.render(write_still=True)
