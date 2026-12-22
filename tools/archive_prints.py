"""The five old craft exist only as small pictures, so the site prints them as dots of one colour.

Usage: python3 tools/archive_prints.py         reads assets/ships/<name>.webp, writes <name>-dots.webp beside it
"""
import os
from collections import deque

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageOps

HERE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets", "ships")
WIDTH, PITCH, FINE, LINE = 1040, 11, 3, 5


def cut_out(im):
    """mask of the craft: everything but the white paper that touches the edge of the picture"""
    near = np.asarray(im).min(axis=2) > 236
    h, w = near.shape
    paper = np.zeros_like(near)
    todo = deque([(y, x) for y in range(h) for x in (0, w - 1)] + [(y, x) for x in range(w) for y in (0, h - 1)])
    while todo:
        y, x = todo.popleft()
        if 0 <= y < h and 0 <= x < w and near[y, x] and not paper[y, x]:
            paper[y, x] = True
            todo.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    return Image.fromarray((~paper * 255).astype("uint8"))


for name in ("ls5600", "f5000", "f7200", "ls59", "fx300"):
    im = Image.open(os.path.join(HERE, name + ".webp")).convert("RGB")
    mask = cut_out(im)
    box = mask.getbbox()
    size = (WIDTH, round(WIDTH * (box[3] - box[1]) / (box[2] - box[0])))
    light = ImageOps.autocontrast(im.crop(box).resize(size, Image.LANCZOS).convert("L"), cutoff=1)
    light = .1 + .9 * (np.asarray(light) / 255) ** 1.1            # the darkest part keeps a small dot, so the shape stays whole
    # the small picture has a stepped edge: blurred and cut again at half, it becomes a clean outline
    pad = 24
    big = Image.new("L", (size[0] + pad * 2, size[1] + pad * 2))
    big.paste(mask.crop(box).resize(size, Image.BICUBIC), (pad, pad))
    soft = np.asarray(big.filter(ImageFilter.GaussianBlur(6)), dtype=float) / 255
    shape = np.clip((soft - .5) * 14 + .5, 0, 1)
    core = np.asarray(Image.fromarray((shape * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(LINE)), dtype=float) / 255
    line = shape * np.clip((.86 - core) * 8, 0, 1)
    shape, line = shape[pad:-pad, pad:-pad], line[pad:-pad, pad:-pad]
    ink = Image.new("L", (size[0] * FINE, size[1] * FINE))
    pen = ImageDraw.Draw(ink)
    reach = int(sum(size) / PITCH) + 2
    for i in range(-reach, reach):
        for j in range(-reach, reach):
            x, y = (i - j) * PITCH * .7071, (i + j) * PITCH * .7071
            if 0 <= x < size[0] and 0 <= y < size[1]:
                r = PITCH * .66 * light[int(y), int(x)] ** .5
                pen.ellipse([(x - r) * FINE, (y - r) * FINE, (x + r) * FINE, (y + r) * FINE], fill=255)
    out = Image.new("RGBA", size, (255, 255, 255, 0))
    dots = np.asarray(ink.resize(size, Image.LANCZOS), dtype=float) / 255
    out.putalpha(Image.fromarray((np.maximum(dots * shape, line) * 255).astype("uint8")))
    out.save(os.path.join(HERE, name + "-dots.webp"), quality=60, alpha_quality=60, method=6)
    print(name, size)
