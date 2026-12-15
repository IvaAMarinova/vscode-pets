#!/usr/bin/env python3
"""Generate the Night Sky theme (media/backgrounds/nightsky/*.png).

Pixel art drawn on a 512x128 logical grid, then scaled with nearest-neighbour
to the four pet sizes. The art tiles seamlessly horizontally (repeat-x).
"dark" = deep night, "light" = dusk.

    python3 scripts/generate-nightsky.py
"""
import math
import os
import random

from PIL import Image, ImageDraw

LW, LH = 512, 128
FLOOR = 11  # logical px of ground the pets stand on
OUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'media', 'backgrounds',
                       'nightsky')
SIZES = {'nano': 1.5, 'small': 2, 'medium': 3, 'large': 4}

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]

PALETTES = {
    'dark': {
        'sky': [(10, 10, 30), (14, 16, 44), (20, 22, 62), (30, 30, 82),
                (46, 40, 104), (70, 52, 122)],
        'milky': (120, 120, 190),
        'star': [(255, 255, 255), (200, 210, 255), (255, 236, 190)],
        'stars': 260,
        'moon': (250, 240, 200), 'moon_sh': (214, 200, 160),
        'moon_glow': (60, 60, 120),
        'mount_far': (40, 36, 88), 'mount_far_hi': (56, 50, 112),
        'mount_near': (26, 24, 60), 'snow': (120, 120, 170),
        'trees': (14, 16, 38), 'trees_hi': (22, 26, 52),
        'ground': (18, 30, 40), 'grass': (26, 48, 52), 'grass_hi': (40, 70, 66),
        'window': (255, 196, 92), 'cabin': (34, 26, 40), 'roof': (22, 18, 30),
        'firefly': (220, 255, 140),
    },
    'light': {
        'sky': [(46, 50, 120), (70, 66, 150), (110, 84, 170), (168, 104, 170),
                (228, 136, 150), (250, 184, 140)],
        'milky': (170, 160, 220),
        'star': [(255, 255, 255), (255, 240, 220)],
        'stars': 70,
        'moon': (255, 250, 230), 'moon_sh': (236, 220, 210),
        'moon_glow': (130, 110, 190),
        'mount_far': (130, 90, 160), 'mount_far_hi': (160, 110, 176),
        'mount_near': (90, 64, 130), 'snow': (230, 200, 230),
        'trees': (50, 40, 86), 'trees_hi': (66, 54, 104),
        'ground': (52, 52, 90), 'grass': (64, 74, 104), 'grass_hi': (86, 100, 124),
        'window': (255, 210, 120), 'cabin': (70, 50, 80), 'roof': (52, 38, 64),
        'firefly': (255, 250, 180),
    },
}


def wrap_point(px, x, y, c):
    if 0 <= y < LH:
        px[x % LW, y] = c


def sky(im, pal):
    px = im.load()
    bands = pal['sky']
    n = len(bands)
    horizon = LH - FLOOR
    for y in range(LH):
        t = min(1.0, y / horizon) * (n - 1)
        for x in range(LW):
            i = int(t)
            frac = t - i
            th = (BAYER[y % 4][x % 4] + 0.5) / 16
            c = bands[min(n - 1, i + (1 if frac > th else 0))]
            px[x, y] = c + (255,)


def milky_way(im, pal, rng):
    px = im.load()
    # diagonal band; wraps horizontally
    for x in range(LW):
        for y in range(LH - 40):
            u = (x - y * 1.6) % LW
            d = abs(u - LW * 0.55) / 40.0  # distance from band centre
            dens = math.exp(-d * d) * (0.9 + 0.3 * math.sin(x * 0.07 + y))
            if rng.random() < dens * 0.22:
                base = px[x, y]
                c = pal['milky']
                mix = 0.35 if rng.random() < 0.8 else 0.7
                px[x, y] = tuple(int(base[k] * (1 - mix) + c[k] * mix)
                                 for k in range(3)) + (255,)


def stars(im, pal, rng):
    px = im.load()
    for _ in range(pal['stars']):
        x = rng.randrange(LW)
        y = int(rng.random() ** 1.4 * (LH - 46))
        c = rng.choice(pal['star']) + (255,)
        r = rng.random()
        if r < 0.06:
            # bright 4-point star
            dim = tuple(int(v * 0.6) for v in c[:3]) + (255,)
            wrap_point(px, x, y, c)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                wrap_point(px, x + dx, y + dy, dim)
        else:
            if r < 0.5:
                c = tuple(int(v * 0.65 + px[x % LW, y][k] * 0.35)
                          for k, v in enumerate(c[:3])) + (255,)
            wrap_point(px, x, y, c)


def moon(im, pal, mode):
    d = ImageDraw.Draw(im)
    cx, cy, r = 380, 26, 9
    px = im.load()
    # dithered glow
    for y in range(cy - 22, cy + 23):
        for x in range(cx - 22, cx + 23):
            dist = math.hypot(x - cx, y - cy)
            if r < dist < 22:
                t = 1 - (dist - r) / (22 - r)
                if (BAYER[y % 4][x % 4] + 0.5) / 16 < t * 0.55:
                    base = px[x, y]
                    g = pal['moon_glow']
                    px[x, y] = tuple(int(base[k] * 0.5 + g[k] * 0.5)
                                     for k in range(3)) + (255,)
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=pal['moon'])
    # craters
    for (ox, oy, rr) in ((-3, -2, 2), (3, 3, 2), (2, -4, 1), (-4, 4, 1)):
        d.ellipse((cx + ox - rr, cy + oy - rr, cx + ox + rr, cy + oy + rr),
                  fill=pal['moon_sh'])
    if mode == 'dark':
        # a shooting star far from the moon
        sx, sy = 120, 14
        for i in range(14):
            a = 255 - i * 16
            c = tuple(min(255, int(v)) for v in (255, 255, 230))
            if a > 60:
                base = px[sx - i, sy + i // 2]
                f = a / 255
                px[sx - i, sy + i // 2] = tuple(
                    int(base[k] * (1 - f) + c[k] * f) for k in range(3)) + (255,)


def ridge(x, parts, base):
    y = base
    for amp, period, phase in parts:
        y += amp * math.sin(2 * math.pi * (x / period) + phase)
    return y


def mountains(im, pal):
    px = im.load()
    far = [(9, LW, 0.3), (5, LW / 3, 1.7), (2.5, LW / 8, 0.6)]
    near = [(6, LW / 2, 2.1), (3, LW / 5, 0.2), (1.5, LW / 16, 1.1)]
    for x in range(LW):
        top = int(ridge(x, far, 76))
        for y in range(top, LH):
            c = pal['mount_far']
            if y == top:
                c = pal['mount_far_hi']
            if top < 70 and y < top + (70 - top) // 2 + 1:
                c = pal['snow']
            px[x, y] = c + (255,)
        top2 = int(ridge(x, near, 92))
        for y in range(top2, LH):
            px[x, y] = pal['mount_near'] + (255,)


def pine(d, x, base, h, col, hi):
    # layered pine: three stacked triangles that get narrower towards the top
    w = max(3, h // 3)
    for i in range(h):
        y = base - i
        t = i / h
        tier = (i * 3 // h)
        local = (i - tier * h / 3) / (h / 3)  # 0..1 inside a tier
        half = int(w * (1 - t * 0.6) * (1 - local * 0.65))
        for xx in range(x - half, x + half + 1):
            d.point((xx % LW, y), fill=col)
        if half > 2 and local < 0.2:
            d.point(((x - half) % LW, y), fill=hi)


def forest(im, pal, rng):
    d = ImageDraw.Draw(im)
    gtop = LH - FLOOR
    # tree line silhouette
    x = 0
    while x < LW:
        h = rng.randint(10, 22)
        if not (300 <= x <= 330):  # clearing for the cabin
            pine(d, x, gtop + 1, h, pal['trees'], pal['trees_hi'])
        x += rng.randint(4, 9)
    # cabin with a lit window
    cx, cy = 306, gtop
    d.rectangle((cx, cy - 8, cx + 16, cy), fill=pal['cabin'])
    d.polygon([(cx - 2, cy - 8), (cx + 8, cy - 15), (cx + 18, cy - 8)],
              fill=pal['roof'])
    d.rectangle((cx + 12, cy - 16, cx + 13, cy - 11), fill=pal['roof'])
    d.rectangle((cx + 3, cy - 5, cx + 6, cy - 2), fill=pal['window'])
    d.rectangle((cx + 10, cy - 5, cx + 12, cy), fill=pal['roof'])
    # ground
    d.rectangle((0, gtop, LW, LH), fill=pal['ground'])
    for x in range(LW):
        if rng.random() < 0.5:
            d.point((x, gtop), fill=pal['grass'])
    # fireflies
    for _ in range(14):
        fx = rng.randrange(LW)
        fy = rng.randint(gtop - 16, gtop - 3)
        if not (300 <= fx <= 326):
            d.point((fx, fy), fill=pal['firefly'])


def foreground(pal, rng):
    im = Image.new('RGBA', (LW, FLOOR), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # bottom band of grass in front of the pets, ragged top edge
    d.rectangle((0, 4, LW, FLOOR), fill=pal['ground'])
    for x in range(LW):
        top = 4 - (rng.random() < 0.45) - (rng.random() < 0.2) * 2
        d.line((x, top, x, 5), fill=pal['grass'])
        if rng.random() < 0.15:
            d.point((x, top), fill=pal['grass_hi'])
    for x in range(0, LW, 3):
        if rng.random() < 0.3:
            d.point((x, rng.randint(6, FLOOR - 1)), fill=pal['grass'])
    return im


def scale(im, f):
    return im.resize((int(im.width * f), round(im.height * f)), Image.NEAREST)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for mode, pal in PALETTES.items():
        rng = random.Random(42)
        bg = Image.new('RGBA', (LW, LH))
        sky(bg, pal)
        milky_way(bg, pal, rng)
        stars(bg, pal, rng)
        moon(bg, pal, mode)
        mountains(bg, pal)
        forest(bg, pal, rng)
        fg = foreground(pal, random.Random(7))
        for name, f in SIZES.items():
            scale(bg, f).convert('RGB').save(
                os.path.join(OUT_DIR, f'background-{mode}-{name}.png'),
                optimize=True)
            scale(fg, f).save(
                os.path.join(OUT_DIR, f'foreground-{mode}-{name}.png'),
                optimize=True)
    print('wrote', OUT_DIR)


if __name__ == '__main__':
    main()
