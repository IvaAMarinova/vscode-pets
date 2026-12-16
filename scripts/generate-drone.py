#!/usr/bin/env python3
"""Generate the Drone pet GIFs (media/drone/*.gif + icon.png).

Pure pixel art drawn with Pillow on a 68x59 canvas (same frame size as the
other pets). The drone faces right; the panel mirrors it for leftward motion.

    python3 scripts/generate-drone.py
"""
import math
import os

from PIL import Image, ImageDraw

W, H = 68, 59
# GIFs are saved at SCALE x so the panel can show the drone large and crisp
SCALE = 4
OUT_DIR = os.path.join(os.path.dirname(__file__), '..', 'media', 'drone')

# Palette
T = (0, 0, 0, 0)
OUTLINE = (34, 32, 52, 255)
BODY = (236, 240, 248, 255)
BODY_SH = (182, 192, 212, 255)
BODY_HI = (255, 255, 255, 255)
ACCENT = (84, 156, 255, 255)
ACCENT_SH = (52, 108, 204, 255)
VISOR = (26, 34, 62, 255)
VISOR_HI = (52, 66, 110, 255)
EYE = (120, 240, 255, 255)
EYE_HI = (235, 255, 255, 255)
BLUSH = (255, 128, 170, 255)
ARM = (88, 96, 122, 255)
MOTOR = (60, 66, 88, 255)
BLADE = (210, 220, 236, 255)
BLADE_BLUR = (210, 220, 236, 120)
LED_ON = (255, 76, 96, 255)
LED_OFF = (130, 50, 70, 255)
LED_GREEN = (90, 240, 120, 255)
SHADOW = (20, 20, 32, 255)
BALL = (80, 180, 80, 255)
BALL_SH = (50, 130, 56, 255)
BALL_HI = (150, 224, 140, 255)
HEART = (255, 92, 132, 255)
ZZZ = (200, 214, 255, 255)
SPEED = (200, 220, 255, 150)

# Drone local sprite (drawn on its own small canvas so it can be tilted)
DW, DH = 64, 36
# Body box inside the local sprite
BX0, BY0, BX1, BY1 = 17, 9, 47, 29


def px(d, x, y, c):
    d.point((x, y), fill=c)


def rect(d, x0, y0, x1, y1, c):
    d.rectangle((x0, y0, x1, y1), fill=c)


def draw_blade(d, cx, y, phase, stopped=False):
    """Rotor blade above a motor at (cx, y). phase 0..3 animates the spin."""
    if stopped:
        rect(d, cx - 7, y, cx + 7, y, OUTLINE)
        rect(d, cx - 6, y, cx + 6, y, BLADE)
        return
    half = [9, 5, 1, 5][phase % 4]
    # faint full-disc blur so it reads as spinning
    rect(d, cx - 9, y, cx + 9, y, BLADE_BLUR)
    rect(d, cx - half, y, cx + half, y, BLADE)
    if half > 1:
        px(d, cx - half, y, OUTLINE)
        px(d, cx + half, y, OUTLINE)


def draw_eyes(d, mood, blink=False):
    # eyes sit to the right of the visor (facing right)
    ex = [32, 40]
    ey = 15
    for x in ex:
        if blink or mood == 'closed':
            rect(d, x, ey + 3, x + 2, ey + 3, EYE)
        elif mood == 'happy':
            # ^ shape
            px(d, x - 1, ey + 3, EYE)
            px(d, x, ey + 2, EYE)
            px(d, x + 1, ey + 1, EYE)
            px(d, x + 2, ey + 2, EYE)
            px(d, x + 3, ey + 3, EYE)
        elif mood == 'focus':
            rect(d, x, ey + 2, x + 2, ey + 4, EYE)
            px(d, x + 2, ey + 2, EYE_HI)
        else:
            rect(d, x, ey, x + 2, ey + 4, EYE)
            rect(d, x + 1, ey, x + 2, ey + 1, EYE_HI)
    # blush under the eyes
    if mood != 'closed':
        rect(d, ex[0] - 3, ey + 6, ex[0] - 2, ey + 6, BLUSH)
        rect(d, ex[1] + 4, ey + 6, ex[1] + 5, ey + 6, BLUSH)


def drone_sprite(phase=0, mood='open', blink=False, stopped=False,
                 led=True, claw=False):
    im = Image.new('RGBA', (DW, DH), T)
    d = ImageDraw.Draw(im)

    # arms (behind body)
    for (ax0, ax1) in ((8, BX0 + 2), (BX1 - 2, DW - 9)):
        rect(d, ax0, 11, ax1, 13, OUTLINE)
        rect(d, ax0 + 1, 12, ax1 - 1, 12, ARM)
    # motors
    for mx in (10, DW - 11):
        rect(d, mx - 2, 6, mx + 2, 13, OUTLINE)
        rect(d, mx - 1, 7, mx + 1, 12, MOTOR)
        px(d, mx - 1, 7, ARM)
        rect(d, mx, 4, mx, 6, OUTLINE)  # shaft
        draw_blade(d, mx, 3, phase + (0 if mx < DW // 2 else 2), stopped)

    # landing skids
    for lx in (BX0 + 6, BX1 - 7):
        rect(d, lx, BY1, lx + 1, BY1 + 3, OUTLINE)
    rect(d, BX0 + 2, BY1 + 3, BX1 - 2, BY1 + 4, OUTLINE)
    rect(d, BX0 + 3, BY1 + 3, BX1 - 3, BY1 + 3, ARM)

    # claw (holding ball)
    if claw:
        cx = (BX0 + BX1) // 2
        rect(d, cx - 1, BY1, cx, BY1 + 3, OUTLINE)

    # body: rounded box with outline
    d.rounded_rectangle((BX0, BY0, BX1, BY1), radius=8, fill=OUTLINE)
    d.rounded_rectangle((BX0 + 1, BY0 + 1, BX1 - 1, BY1 - 1), radius=7,
                        fill=BODY)
    # bottom shading + accent stripe
    d.rounded_rectangle((BX0 + 1, BY1 - 6, BX1 - 1, BY1 - 1), radius=5,
                        fill=BODY_SH)
    rect(d, BX0 + 2, BY1 - 6, BX1 - 2, BY1 - 6, ACCENT)
    rect(d, BX0 + 3, BY1 - 5, BX1 - 3, BY1 - 5, ACCENT_SH)
    # top highlight
    rect(d, BX0 + 6, BY0 + 2, BX0 + 12, BY0 + 2, BODY_HI)
    rect(d, BX0 + 3, BY0 + 5, BX0 + 3, BY0 + 7, BODY_HI)

    # visor (face screen), offset to the right = front
    d.rounded_rectangle((26, 12, BX1 - 2, 23), radius=4, fill=OUTLINE)
    d.rounded_rectangle((27, 13, BX1 - 3, 22), radius=3, fill=VISOR)
    rect(d, 29, 13, 33, 13, VISOR_HI)
    draw_eyes(d, mood, blink)

    # LED on top
    lx = (BX0 + BX1) // 2 - 4
    rect(d, lx - 1, BY0 - 2, lx + 2, BY0, OUTLINE)
    if stopped:
        rect(d, lx, BY0 - 1, lx + 1, BY0 - 1, LED_OFF)
    else:
        rect(d, lx, BY0 - 1, lx + 1, BY0 - 1, LED_ON if led else LED_GREEN)
    return im


def shadow(d, cx, y, half):
    if half <= 0:
        return
    for x in range(cx - half, cx + half + 1):
        for yy in (y - 1, y, y + 1):
            dx = (x - cx) / (half + 0.5)
            dy = (yy - y) / 1.5
            if dx * dx + dy * dy <= 1 and (x + yy) % 2 == 0:
                d.point((x, yy), fill=SHADOW)


def draw_ball(d, cx, cy):
    d.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=OUTLINE)
    d.ellipse((cx - 3, cy - 3, cx + 3, cy + 3), fill=BALL)
    d.ellipse((cx - 1, cy, cx + 3, cy + 3), fill=BALL_SH)
    d.point((cx - 1, cy - 2), fill=BALL_HI)
    d.point((cx - 2, cy - 1), fill=BALL_HI)


def draw_heart(d, x, y):
    for (dx, dy) in [(0, 0), (1, 0), (3, 0), (4, 0), (-1, 1), (0, 1), (1, 1),
                     (2, 1), (3, 1), (4, 1), (5, 1), (0, 2), (1, 2), (2, 2),
                     (3, 2), (4, 2), (1, 3), (2, 3), (3, 3), (2, 4)]:
        d.point((x + dx, y + dy), fill=HEART)


def draw_z(d, x, y, s):
    rect(d, x, y, x + s, y, ZZZ)
    for i in range(1, s):
        d.point((x + s - i, y + i), fill=ZZZ)
    rect(d, x, y + s, x + s, y + s, ZZZ)


def compose(sprite, x_off=0, y_off=0, tilt=0.0, shadow_half=10,
            extras=None):
    """Place the drone sprite on a 68x59 frame. y_off = height above ground."""
    frame = Image.new('RGBA', (W, H), T)
    d = ImageDraw.Draw(frame)
    ground = H - 2
    shadow(d, W // 2 + x_off, ground, shadow_half)
    spr = sprite
    if tilt:
        spr = sprite.rotate(tilt, resample=Image.NEAREST, expand=True)
    x = (W - spr.width) // 2 + x_off
    # sprite's lowest opaque pixel sits y_off px above the ground line
    bottom = spr.getbbox()[3]
    y = ground - y_off - bottom + 1
    frame.alpha_composite(spr, (x, y))
    if extras:
        extras(d, x, y)
    return frame


# hover height (px above frame bottom); leaves room for the carried ball
HOVER = 13


def bob(i, n, amp):
    return round(amp * math.sin(2 * math.pi * i / n))


def idle_frames():
    n = 8
    out = []
    for i in range(n):
        h = HOVER + bob(i, n, 2)
        spr = drone_sprite(phase=i, blink=(i == 5), led=(i % 4 < 2))
        out.append(compose(spr, y_off=h, shadow_half=0))
    return out


def walk_frames(tilt, amp, lines=0):
    n = 8
    out = []
    for i in range(n):
        h = HOVER + bob(i, n, amp)

        def extras(d, x, y, i=i):
            for k in range(lines):
                ly = y + 10 + k * 6
                lx = x - 2 - ((i * 3 + k * 4) % 8)
                rect(d, lx - 6, ly, lx, ly, SPEED)

        spr = drone_sprite(phase=i * (2 if lines else 1),
                           mood='focus' if lines else 'open',
                           led=(i % 2 == 0))
        out.append(compose(spr, y_off=h, tilt=tilt, shadow_half=0,
                           extras=extras if lines else None))
    return out


def lie_frames():
    n = 8
    out = []
    for i in range(n):
        spr = drone_sprite(mood='closed', stopped=True)

        def extras(d, x, y, i=i):
            # floating z's
            if i >= 2:
                draw_z(d, x + 44, y - 2 - (i - 2) // 2, 2)
            if i >= 5:
                draw_z(d, x + 49, y - 8 - (i - 5) // 2, 3)

        out.append(compose(spr, y_off=0, shadow_half=13, extras=extras))
    return out


def swipe_frames():
    # happy wiggle with a little heart when petted
    tilts = [0, 8, 14, 8, 0, -8, -14, -8]
    out = []
    for i, t in enumerate(tilts):
        spr = drone_sprite(phase=i, mood='happy', led=(i % 2 == 0))

        def extras(d, x, y, i=i):
            draw_heart(d, W // 2 + 12, max(0, y - 4 - i // 2))

        out.append(compose(spr, y_off=HOVER, tilt=t, shadow_half=0,
                           extras=extras))
    return out


def with_ball_frames():
    n = 8
    out = []
    for i in range(n):
        h = HOVER + bob(i, n, 1)
        spr = drone_sprite(phase=i, mood='happy', claw=True,
                           led=(i % 4 < 2))

        def extras(d, x, y):
            cx = x + (BX0 + BX1) // 2
            draw_ball(d, cx, y + BY1 + 8)

        out.append(compose(spr, y_off=h, shadow_half=0, extras=extras))
    return out


def carry_frames():
    # claw out, carrying something (the chicken is a separate sprite)
    n = 8
    out = []
    for i in range(n):
        h = HOVER + bob(i, n, 1)
        spr = drone_sprite(phase=i * 2, mood='happy', claw=True,
                           led=(i % 2 == 0))

        def extras(d, x, y):
            cx = x + (BX0 + BX1) // 2
            # open claw prongs
            rect(d, cx - 3, y + BY1 + 3, cx + 2, y + BY1 + 3, OUTLINE)
            rect(d, cx - 3, y + BY1 + 4, cx - 3, y + BY1 + 5, OUTLINE)
            rect(d, cx + 2, y + BY1 + 4, cx + 2, y + BY1 + 5, OUTLINE)

        out.append(compose(spr, y_off=h, shadow_half=0, extras=extras))
    return out


def save_gif(frames, path, ms=120):
    # Pillow handles alpha via a transparency index; keep it on index 0
    pal_frames = []
    for f in frames:
        # flatten partial alpha onto nothing: GIF has 1-bit alpha
        f = f.copy()
        px_ = f.load()
        for yy in range(H):
            for xx in range(W):
                r, g, b, a = px_[xx, yy]
                if a < 100:
                    px_[xx, yy] = (0, 0, 0, 0)
                else:
                    px_[xx, yy] = (r, g, b, 255)
        pal_frames.append(f.resize((W * SCALE, H * SCALE), Image.NEAREST))
    pal_frames[0].save(path, save_all=True, append_images=pal_frames[1:],
                       duration=ms, loop=0, disposal=2, transparency=0,
                       optimize=False)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    color = 'white'
    walk = walk_frames(tilt=-6, amp=1)
    run = walk_frames(tilt=-12, amp=1, lines=3)
    gifs = {
        'idle': idle_frames(),
        'walk': walk,
        'walk_fast': walk_frames(tilt=-9, amp=1, lines=2),
        'run': run,
        'lie': lie_frames(),
        'swipe': swipe_frames(),
        'with_ball': with_ball_frames(),
        'carry': carry_frames(),
    }
    for name, frames in gifs.items():
        save_gif(frames, os.path.join(OUT_DIR, f'{color}_{name}_8fps.gif'))

    # 32x32 icon: idle frame cropped around the drone
    icon_src = idle_frames()[0]
    bbox = icon_src.getbbox()
    crop = icon_src.crop(bbox)
    scale = min(30 / crop.width, 30 / crop.height)
    crop = crop.resize((max(1, int(crop.width * scale)),
                        max(1, int(crop.height * scale))), Image.NEAREST)
    icon = Image.new('RGBA', (32, 32), T)
    icon.alpha_composite(crop, ((32 - crop.width) // 2,
                                (32 - crop.height) // 2))
    icon.save(os.path.join(OUT_DIR, 'icon.png'))
    print('wrote', OUT_DIR)


if __name__ == '__main__':
    main()
