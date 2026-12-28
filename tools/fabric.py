#!/usr/bin/env python3
"""Turns a patch of cloth in a photo into a fabric that repeats without a seam, for the scrapbook.

  python tools/fabric.py patch gingham --box .41,.50,.53,.56
  python tools/fabric.py zips zipper --box .18,.15,.25,.22 --turn -14

Choose a flat, evenly lit patch with a few whole repeats of the pattern in it, and no skin, folds or seams.
Positions are fractions of the photo: 0,0 is the top left corner and 1,1 the bottom right.
--turn straightens a pattern that runs at an angle, in degrees.

The tile is saved as site/fab/NAME.jpg. shots/fabric-NAME.jpg shows it repeated: if you can spot the join, move the box.

Needs: pip install -r tools/requirements-craft.txt
"""
import argparse
import sys

import blu
import cutout

SIZE = 384  # pixels on each side


def seam(cost):
    """The path from top to bottom where two overlapping edges differ least."""
    import numpy as np
    h, w = cost.shape
    total = cost.copy()
    for y in range(1, h):
        left, right = np.r_[np.inf, total[y - 1, :-1]], np.r_[total[y - 1, 1:], np.inf]
        total[y] += np.minimum(np.minimum(left, total[y - 1]), right)
    path = np.zeros(h, int)
    path[-1] = total[-1].argmin()
    for y in range(h - 2, -1, -1):
        a = max(0, path[y + 1] - 1)
        path[y] = a + total[y, a:min(w, path[y + 1] + 2)].argmin()
    return path


def seamless(im, overlap=.24):
    """Laps the right edge over the left and the bottom over the top, and joins them along the least visible line."""
    import numpy as np
    for flip in (False, True):
        a = im.transpose(1, 0, 2) if flip else im
        w = a.shape[1]
        k = int(w * overlap)
        left, right = a[:, :k], a[:, w - k:]
        path = seam(((left - right) ** 2).sum(-1) + 1e-3)
        blend = np.clip((np.arange(k)[None] - path[:, None]) / 6 + .5, 0, 1)[..., None]
        joined = np.concatenate([right * (1 - blend) + left * blend, a[:, k:w - k]], 1)
        im = joined.transpose(1, 0, 2) if flip else joined
    return im


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('photo')
    p.add_argument('name')
    p.add_argument('--box', required=True, metavar='L,T,R,B')
    p.add_argument('--turn', type=float, default=0, metavar='DEGREES')
    p.add_argument('--even', type=float, default=.6, help='how much to even out the lighting, 0 to 1. Use .9 for velvet and satin')
    a = p.parse_args()
    try:
        import cv2
        import numpy as np
    except ImportError as e:
        sys.exit(f'This needs more packages ({e.name}). Run: pip install -r tools/requirements-craft.txt')
    from PIL import Image

    rgb = cutout.load(a.photo)
    h, w = rgb.shape[:2]
    x0, y0, x1, y1 = cutout.spots(a.box)[0]
    if a.turn:
        spin = cv2.getRotationMatrix2D(((x0 + x1) / 2 * w, (y0 + y1) / 2 * h), a.turn, 1)
        rgb = cv2.warpAffine(rgb, spin, (w, h), flags=cv2.INTER_CUBIC)
    patch = rgb[round(y0 * h):round(y1 * h), round(x0 * w):round(x1 * w)].astype(np.float32)
    if min(patch.shape[:2]) < 60:
        sys.exit(f'That patch is only {patch.shape[1]} x {patch.shape[0]} pixels. Choose a bigger one, or use a larger original.')

    light = cv2.GaussianBlur(patch.mean(-1), (0, 0), max(patch.shape[:2]) * .28, borderType=cv2.BORDER_REFLECT)
    patch = patch * (1 + a.even * (light.mean() / np.maximum(light, 8) - 1))[..., None].clip(.5, 2.4)
    s = 640 / max(patch.shape[:2])
    patch = cv2.resize(patch, None, fx=s, fy=s, interpolation=cv2.INTER_LANCZOS4 if s > 1 else cv2.INTER_AREA)
    if s > 1:
        patch = np.clip(patch * 1.35 - cv2.GaussianBlur(patch, (0, 0), max(1, s)) * .35, 0, 255)
    patch = np.clip(patch * np.clip(108 / patch.mean(), 1, 2.1), 0, 255)  # dark cloth would read as a black square
    tile = seamless(patch)
    ratio = tile.shape[0] / tile.shape[1]
    if ratio > 1.4:
        tile = np.tile(tile, (1, round(ratio), 1))
    elif ratio < .7:
        tile = np.tile(tile, (round(1 / ratio), 1, 1))
    tile = cv2.resize(tile.clip(0, 255).astype(np.uint8), (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    Image.fromarray(tile).save(blu.SITE / 'fab' / f'{a.name}.jpg', quality=80, optimize=True)
    (blu.ROOT / 'shots').mkdir(exist_ok=True)
    Image.fromarray(np.tile(tile, (3, 3, 1))).save(blu.ROOT / 'shots' / f'fabric-{a.name}.jpg', quality=88)
    print(f'Saved site/fab/{a.name}.jpg. Look at shots/fabric-{a.name}.jpg first.')
    print('When you cannot see the join, add this line to FABRICS at the top of site/fabric.js:')
    print(f"  ['{a.name}', 'What it is', 0.2, {{ r: 0.8, b: 0.8 }}],")


if __name__ == '__main__':
    main()
