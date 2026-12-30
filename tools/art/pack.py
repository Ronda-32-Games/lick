# Turns the renders in out/ into the small WebP sprites the game loads (../../src/client/assets/img).
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import os
os.makedirs('../../src/client/assets/img', exist_ok=True)
for n in ('idle', 'left', 'right', 'open', 'smirk', 'ouch'):
    im = Image.open(f'out/{n}.png').convert('RGBA')
    # Cut the neck with a rounded waterline.
    m = Image.new('L', im.size, 0); d = ImageDraw.Draw(m); d.rectangle((0, 0, 640, 440), fill=255); d.ellipse((190, 405, 450, 475), fill=255)
    im.putalpha(ImageChops.multiply(im.getchannel('A'), m.filter(ImageFilter.GaussianBlur(2))))
    im.crop((90, 60, 550, 490)).save(f'../../src/client/assets/img/{n}.webp', quality=80)
for n in ('fly0', 'fly1', 'wasp0', 'wasp1', 'gold0', 'gold1', 'chili'): Image.open(f'out/{n}.png').resize((192, 192), Image.LANCZOS).save(f'../../src/client/assets/img/{n}.webp', quality=80)
Image.open('out/pond.png').convert('RGB').save('../../src/client/assets/img/pond.webp', quality=70)
# Idle loop: 32 frames, 8 x 4, same crop as the faces at 3/4 size.
W, H = 381, 322; sheet = Image.new('RGBA', (W * 8, H * 4))
m = Image.new('L', (480, 480), 0); d = ImageDraw.Draw(m); d.rectangle((0, 0, 480, 330), fill=255); d.ellipse((142, 304, 338, 356), fill=255); m = m.filter(ImageFilter.GaussianBlur(1.5))
for i in range(32):
    im = Image.open(f'out/groove{i:02d}.png').convert('RGBA'); im.putalpha(ImageChops.multiply(im.getchannel('A'), m)); sheet.paste(im.crop((49, 45, 49 + W, 45 + H)), (i % 8 * W, i // 8 * H))
sheet.save('../../src/client/assets/img/groove.webp', quality=58, alpha_quality=80, method=6)
bg = Image.new('RGBA', sheet.size, (110, 180, 165, 255)); bg.alpha_composite(sheet); bg.convert('RGB').resize((1524, 644)).save('out/groove.png')
