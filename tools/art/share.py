"""Share card (640x360) and story (1080x1920), drawn from the game's own sprites. No network.
Run: python tools/art/share.py"""
import math, pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
IMG, OUT = ROOT / 'src/client/assets/img', ROOT / 'src/client/pages'
DEEP, INK, LIME, PINK = '#0B2A25', '#F4FFE8', '#C5F04A', '#DD5F7C'
FONT = 'C:/Windows/Fonts/ariblk.ttf'
S = 2  # the card is drawn at twice the size, then reduced


def sprite(name):
    return Image.open(IMG / f'{name}.webp').convert('RGBA')


def pond(w, h):
    p = sprite('pond')
    k = max(w / p.width, h / p.height)
    p = p.resize((round(p.width * k), round(p.height * k)), Image.LANCZOS)
    x, y = (p.width - w) // 2, (p.height - h) // 2
    return p.crop((x, y, x + w, y + h))


def paste(im, sp, x, y, size, angle=0):
    sp = sp.resize((round(size), round(size * sp.height / sp.width)), Image.LANCZOS).rotate(angle, Image.BICUBIC, expand=True)
    shadow = Image.new('RGBA', sp.size, (4, 32, 28, 0))
    shadow.putalpha(sp.getchannel('A').point(lambda a: int(a * .3)).filter(ImageFilter.GaussianBlur(4)))
    at = (round(x - sp.width / 2), round(y - sp.height / 2))
    im.paste(shadow, (at[0] + 8, at[1] + 14), shadow)
    im.paste(sp, at, sp)


def tongue(im, x0, y0, x1, y1, wide):
    a = math.atan2(y1 - y0, x1 - x0)
    nx, ny = -math.sin(a), math.cos(a)
    d = ImageDraw.Draw(im)
    for color, k, shift in (('#96304C', 1, 0), (PINK, .8, -.08), ('#F7A3B4', .2, -.24)):
        w, dx, dy = wide * k / 2, nx * wide * shift, ny * wide * shift
        d.polygon([(x0 + nx * w + dx, y0 + ny * w + dy), (x1 + nx * w + dx, y1 + ny * w + dy), (x1 - nx * w + dx, y1 - ny * w + dy), (x0 - nx * w + dx, y0 - ny * w + dy)], fill=color)
        d.ellipse([x1 - w + dx, y1 - w + dy, x1 + w + dx, y1 + w + dy], fill=color)


def scene(im, x, y, head, angle, reach):
    """Ranuli with four flies on his tongue. (x, y) is his mouth."""
    a = math.radians(angle)
    at = lambda r: (x + math.cos(a) * r, y + math.sin(a) * r)
    frog = sprite('open')
    k = head / frog.width
    paste(im, frog, x + (frog.width / 2 - 230) * k, y + (frog.height / 2 - 263) * k, head)
    tongue(im, x, y, *at(reach), head * .1)
    for i, r in enumerate((.46, .64, .82, 1)):
        paste(im, sprite(f'fly{i % 2}'), *at(reach * r), head * .36, 40 * i - 30)


def text(im, s, x, y, size, fill, anchor='la'):
    ImageDraw.Draw(im).text((x, y), s, font=ImageFont.truetype(FONT, size), fill=fill, anchor=anchor, stroke_width=round(size * .09), stroke_fill=DEEP)


def save(im, name, w, h):
    im.convert('RGB').resize((w, h), Image.LANCZOS).save(OUT / name, quality=88)


im = pond(640 * S, 360 * S)
scene(im, 395 * S, 240 * S, 215 * S, -40, 230 * S)
paste(im, sprite('wasp0'), 575 * S, 285 * S, 80 * S, 25)
text(im, 'Lick!', 28 * S, 40 * S, 82 * S, LIME)
text(im, 'Line up the flies.', 30 * S, 176 * S, 22 * S, INK)
text(im, 'One lick. 60 seconds.', 30 * S, 210 * S, 22 * S, INK)
save(im, 'share-card.jpg', 640, 360)

im = pond(1080, 1920)
scene(im, 440, 1200, 620, -58, 640)
paste(im, sprite('wasp0'), 880, 1330, 210, 25)
text(im, 'Lick!', 540, 200, 230, LIME, 'ma')
text(im, 'Line up the flies. One lick.', 540, 520, 54, INK, 'ma')
save(im, 'share-story.jpg', 1080, 1920)
