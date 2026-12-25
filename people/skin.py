"""Makes the skin pictures in assets/people/ out of the glorious-intersection game's painted skin.

    pip install pillow numpy
    python people/skin.py ../glorious-intersection

The painting there was made by code, not from photographs. Here it is turned into "how much lighter or
redder than the plain skin", so one picture fits every color of skin, and made smaller and softer.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

SRC = os.path.join(sys.argv[1] if len(sys.argv) > 1 else '../glorious-intersection', 'public/assets/conductor_')
OUT = os.path.join(os.path.dirname(__file__), '../assets/people/')
SIZE, SIDE = 1024, 256
# The plain skin the source was painted on, and how much head room is left above it in the picture.
PLAIN, ROOM = np.array([0.6, 0.405, 0.315]), 0.72


def linear(a):
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def coded(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def sheet(kind, blank):
    page = Image.new('RGB', (SIZE + SIDE, SIZE), blank)
    face = Image.open(f'{SRC}face_{kind}.webp').convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
    back = Image.open(f'{SRC}back_{kind}.webp').convert('RGB').resize((SIDE, SIDE), Image.LANCZOS)
    page.paste(face, (0, 0))
    page.paste(back, (SIZE, SIZE - SIDE))
    return page


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    plain = tuple(int(round(v * 255)) for v in coded(PLAIN))
    color = linear(np.asarray(sheet('color', plain), np.float64) / 255) / PLAIN
    # A cartoon has fewer spots than a passport photo.
    soft = np.asarray(Image.fromarray(np.uint8(coded(color * ROOM) * 255)).filter(ImageFilter.GaussianBlur(1.6)))
    Image.fromarray(soft).save(OUT + 'skin.webp', quality=86, method=6)
    sheet('normal', (128, 128, 255)).filter(ImageFilter.GaussianBlur(1.0)).save(OUT + 'skin-bumps.webp', quality=84, method=6)
    for f in ('skin.webp', 'skin-bumps.webp'):
        print(f, os.path.getsize(OUT + f) // 1024, 'KB', 'mean', np.asarray(Image.open(OUT + f)).reshape(-1, 3).mean(0).round())
