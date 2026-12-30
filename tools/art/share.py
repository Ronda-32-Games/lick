"""Share card (640x360) and story (1080x1920), drawn from the game's own sprites. No network.
Run: python tools/art/share.py"""
import pathlib
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
IMG, OUT = ROOT / 'src/client/assets/img', ROOT / 'src/client/pages'
DEEP, INK, LIME = '#0B2A25', '#F4FFE8', '#C5F04A'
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


def curve(x0, y0, x1, y1, t):
    """Point of the tongue at t (0 mouth, 1 tip): it leaves the mouth flat and bends up."""
    bx, by = x0 + (x1 - x0) * .55, y0 + (y1 - y0) * .12
    return tuple((1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c for a, b, c in ((x0, bx, x1), (y0, by, y1)))


def tongue(im, x0, y0, x1, y1, wide):
    """Round slices from edge to centre, lighter towards the upper side, so it looks like a soft tube."""
    lo, mid, hi = (124, 36, 62), (221, 95, 124), (247, 163, 180)
    mix = lambda a, b, k: tuple(round(p + (q - p) * k) for p, q in zip(a, b))
    d = ImageDraw.Draw(im)
    for step in range(24):
        k = step / 23
        color = mix(lo, mid, k / .55) if k < .55 else mix(mid, hi, (k - .55) / .45)
        for n in range(301):
            t = n / 300
            x, y = curve(x0, y0, x1, y1, t)
            full = wide / 2 * (1.1 - .3 * t + (.28 if t > .97 else .28 * max(0, (t - .88) / .09)))
            r = full * (1 - k * .93)
            d.ellipse([x - r, y - full * .34 * k - r, x + r, y - full * .34 * k + r], fill=color)


def scene(im, x, y, head, dx, dy):
    """Ranuli with four flies on his tongue. (x, y) is his mouth; the tip is at (x + dx, y + dy)."""
    frog = sprite('open')
    k = head / frog.width
    paste(im, frog, x + (frog.width / 2 - 230) * k, y + (frog.height / 2 - 263) * k, head)
    tongue(im, x, y + head * .03, x + dx, y + dy, head * .1)
    for i, t in enumerate((.52, .69, .85, 1)):
        paste(im, sprite(f'fly{i % 2}'), *curve(x, y + head * .03, x + dx, y + dy, t), head * .34, 40 * i - 30)


def text(im, s, x, y, size, fill, anchor='la'):
    ImageDraw.Draw(im).text((x, y), s, font=ImageFont.truetype(FONT, size), fill=fill, anchor=anchor, stroke_width=round(size * .09), stroke_fill=DEEP)


def save(im, name, w, h):
    im.convert('RGB').resize((w, h), Image.LANCZOS).save(OUT / name, quality=88)


im = pond(640 * S, 360 * S)
scene(im, 385 * S, 240 * S, 215 * S, 205 * S, -150 * S)
paste(im, sprite('wasp0'), 575 * S, 285 * S, 80 * S, 25)
text(im, 'Lick!', 28 * S, 40 * S, 82 * S, LIME)
text(im, 'Line up the flies.', 30 * S, 176 * S, 22 * S, INK)
text(im, 'One lick. 60 seconds.', 30 * S, 210 * S, 22 * S, INK)
save(im, 'share-card.jpg', 640, 360)

im = pond(1080, 1920)
scene(im, 400, 1230, 620, 540, -480)
paste(im, sprite('wasp0'), 860, 1420, 210, 25)
text(im, 'Lick!', 540, 200, 230, LIME, 'ma')
text(im, 'Line up the flies. One lick.', 540, 520, 54, INK, 'ma')
save(im, 'share-story.jpg', 1080, 1920)
