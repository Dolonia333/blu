#!/usr/bin/env python3
"""Cuts a person or a piece of clothing out of a photo, for the scrapbook and the cutting table.

  a whole figure, with a white paper edge like a magazine clipping:
  python tools/cutout.py flowers p-flowers --person

  one piece: a box around it, points that are on it, points that are not
  python tools/cutout.py court ruff --box .30,.22,.55,.33 --keep .36,.28 .42,.30 --drop .42,.20

  the best edge: trace it by hand, in order, around the outside
  python tools/cutout.py patch boot --outline ".33,.80 .36,.79 .40,.82 .41,.90 .34,.92"

PHOTO is a name from source/photos.json, or a picture file. A bigger original gives a finer cut.
Positions are fractions of the photo: 0,0 is the top left corner and 1,1 the bottom right.
Use --outline more than once for separate parts, and --hole for a gap you can see through.

The cut-out is saved as site/cut/NAME.webp. Open shots/cut-NAME.jpg to judge the edge: it shows
the cut on white, blue and black. Fringe, lace and loose threads have to survive. If they don't, trace it.

Needs: pip install -r tools/requirements-craft.txt
The first --person downloads a 180 MB model, and the first --box or --keep another 375 MB.
"""
import argparse
import sys
from pathlib import Path

import blu

LONGEST = 1400  # work at this size at most, in pixels. Bigger only makes it slower


def spots(text):
    return [tuple(float(v) for v in p.split(',')) for p in text.split()]


def load(photo):
    import numpy as np
    file = blu.SITE / 'img' / f'{photo}.jpg'
    return np.array(blu.open_photo(file if file.is_file() else Path(photo)))


def round_brush(size):
    import cv2
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (size, size))


def polygons(shape, shapes):
    """Traced outlines as a soft mask."""
    import cv2
    import numpy as np
    h, w = shape[:2]
    big = np.zeros((h * 4, w * 4), np.uint8)
    for points in shapes:
        cv2.fillPoly(big, [np.int32(np.array(points) * (w * 4, h * 4))], 255)
    return cv2.resize(big, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def find(rgb, box=None, keep=(), drop=()):
    """Where the subject is, as a mask of 0 to 1. With no box and no points it finds the main figure by itself."""
    import cv2
    import numpy as np
    from PIL import Image
    from rembg import new_session, remove
    h, w = rgb.shape[:2]
    if not box and not keep:
        mask = remove(Image.fromarray(rgb), session=new_session('isnet-general-use'), only_mask=True)
        return np.array(mask.convert('L')).astype(np.float32) / 255
    px = lambda p: [round(p[0] * w), round(p[1] * h)]
    marks = [{'type': 'point', 'data': px(p), 'label': 1} for p in keep] + [{'type': 'point', 'data': px(p), 'label': 0} for p in drop]
    if box:
        marks.append({'type': 'rectangle', 'data': px(box[:2]) + px(box[2:])})
    mask = np.array(remove(Image.fromarray(rgb), session=new_session('sam'), sam_prompt=marks, only_mask=True).convert('L')) > 127
    if box:  # nothing outside the box belongs to it
        inside = np.zeros_like(mask)
        inside[max(0, round(box[1] * h) - 3):round(box[3] * h) + 4, max(0, round(box[0] * w) - 3):round(box[2] * w) + 4] = True
        mask &= inside
    # drop specks, fill pinholes
    count, parts, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8))
    if count > 1:
        biggest = stats[1:, 4].max()
        mask = np.isin(parts, [i for i in range(1, count) if stats[i, 4] > biggest * .03])
    count, parts, stats, _ = cv2.connectedComponentsWithStats((~mask).astype(np.uint8))
    mask |= np.isin(parts, [i for i in range(1, count) if stats[i, 4] < 60])
    return mask.astype(np.float32)


def matte(rgb, mask, inner=3, outer=5):
    """Works out the true edge, hair by hair, and takes the background color out of it. Returns (color, alpha)."""
    import cv2
    import numpy as np
    from pymatting import estimate_alpha_cf, estimate_foreground_ml
    solid = (mask > .5).astype(np.uint8)
    guide = np.full(mask.shape, .5)
    guide[cv2.erode(solid, round_brush(inner * 2 + 1)) > 0] = 1
    guide[cv2.dilate(solid, round_brush(outer * 2 + 1)) == 0] = 0
    pad = 8
    image = np.pad(rgb.astype(np.float64) / 255, ((pad, pad), (pad, pad), (0, 0)), mode='edge')
    alpha = estimate_alpha_cf(image, np.pad(guide, pad))
    color = estimate_foreground_ml(image, alpha)
    cut = (slice(pad, -pad), slice(pad, -pad))
    return np.clip(color[cut] * 255, 0, 255), np.clip((alpha[cut] - .04) / .92, 0, 1)


def paper_edge(color, alpha, width):
    """A clean white border around a figure, as if somebody had cut it out with scissors."""
    import cv2
    import numpy as np
    pad = width + 6
    alpha, color = np.pad(alpha, pad), np.pad(color, ((pad, pad), (pad, pad), (0, 0)))
    edge = cv2.GaussianBlur(cv2.dilate((alpha > .35).astype(np.float32), round_brush(width * 2 + 1)), (0, 0), 1.1)
    return color * alpha[..., None] + 255 * (1 - alpha[..., None]), np.maximum(edge, alpha)


def preview(picture, name):
    from PIL import Image
    s = min(1, 900 / picture.height)
    small = picture.resize((max(1, round(picture.width * s)), max(1, round(picture.height * s))), Image.LANCZOS)
    page = Image.new('RGB', (small.width * 3, small.height))
    for i, back in enumerate(('#ffffff', '#1437c4', '#0b0b0c')):
        tile = Image.new('RGBA', small.size, back)
        page.paste(Image.alpha_composite(tile, small).convert('RGB'), (i * small.width, 0))
    (blu.ROOT / 'shots').mkdir(exist_ok=True)
    page.save(blu.ROOT / 'shots' / f'{name}.jpg', quality=92)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('photo')
    p.add_argument('name', help='the file name for the cut-out. Whole figures start with p-')
    p.add_argument('--person', action='store_true', help='the whole figure, with a white paper edge')
    p.add_argument('--box', default='', metavar='L,T,R,B')
    p.add_argument('--keep', nargs='*', default=[], metavar='X,Y')
    p.add_argument('--drop', nargs='*', default=[], metavar='X,Y')
    p.add_argument('--outline', action='append', default=[], metavar='"X,Y X,Y ..."')
    p.add_argument('--hole', action='append', default=[], metavar='"X,Y X,Y ..."')
    p.add_argument('--soft', type=int, default=5, help='how far out to look for loose threads and fur, in pixels. Try 12 for fur')
    p.add_argument('--paper', action='store_true', help='add the white paper edge to a piece too')
    p.add_argument('--height', type=int, default=975, help='the tallest it may be, in pixels')
    a = p.parse_args()
    if not (a.person or a.box or a.keep or a.outline):
        p.error('say what to cut out: --person, --box with --keep, or --outline')
    try:
        import cv2
        import numpy as np
        import pymatting  # noqa: F401
        import rembg  # noqa: F401
    except ImportError as e:
        sys.exit(f'This needs more packages ({e.name}). Run: pip install -r tools/requirements-craft.txt')
    from PIL import Image

    rgb = load(a.photo)
    h, w = rgb.shape[:2]
    outlines, holes = [spots(t) for t in a.outline], [spots(t) for t in a.hole]
    box = spots(a.box)[0] if a.box else None
    keep, drop = [spots(t)[0] for t in a.keep], [spots(t)[0] for t in a.drop]
    around = [box[:2], box[2:]] if box else [q for s in outlines for q in s]
    x0, y0, x1, y1 = 0, 0, w, h
    if around:  # work on the piece and a margin, at full size, instead of the whole photo
        xs, ys = [q[0] * w for q in around], [q[1] * h for q in around]
        m = .15 * max(max(xs) - min(xs), max(ys) - min(ys)) + 12
        x0, y0, x1, y1 = (round(v) for v in (max(0, min(xs) - m), max(0, min(ys) - m), min(w, max(xs) + m), min(h, max(ys) + m)))
    move = lambda q: ((q[0] * w - x0) / (x1 - x0), (q[1] * h - y0) / (y1 - y0))
    rgb = rgb[y0:y1, x0:x1]
    s = min(1, LONGEST / max(rgb.shape[:2]))
    if s < 1:
        rgb = cv2.resize(rgb, None, fx=s, fy=s, interpolation=cv2.INTER_AREA)

    if outlines:
        mask = polygons(rgb.shape, [[move(q) for q in o] for o in outlines])
    else:
        mask = find(rgb, move(box[:2]) + move(box[2:]) if box else None, [move(q) for q in keep], [move(q) for q in drop])
    if holes:
        mask = mask * (1 - polygons(rgb.shape, [[move(q) for q in o] for o in holes]))
    if (mask > .5).sum() < 50:
        sys.exit('Nothing was found there. Check the box and the points: they are fractions of the whole photo.')
    color, alpha = matte(rgb, mask, inner=2 if outlines else 3, outer=2 if outlines else a.soft)

    shrink = min(1, a.height / max(1, np.ptp(np.where(alpha > .08)[0]) + 1))
    if shrink < 1:
        # shrink with the color weighted by the alpha, so no background comes back at the edge
        both = cv2.resize(np.dstack([color * alpha[..., None], alpha]), None, fx=shrink, fy=shrink, interpolation=cv2.INTER_AREA)
        alpha = both[..., 3]
        color = both[..., :3] / np.maximum(alpha, 1e-3)[..., None]
    if a.person or a.paper:
        color, alpha = paper_edge(color, alpha, max(5, round(min(1, max(color.shape[:2]) / 975) * 7)))
    ys, xs = np.where(alpha > .04)
    trim = (slice(max(0, ys.min() - 1), ys.max() + 2), slice(max(0, xs.min() - 1), xs.max() + 2))
    out = Image.fromarray(np.dstack([color[trim], alpha[trim] * 255]).round().clip(0, 255).astype(np.uint8), 'RGBA')
    file = blu.SITE / 'cut' / f'{a.name}.webp'
    out.save(file, quality=86, method=6)
    preview(out, f'cut-{a.name}')

    print(f'Saved site/cut/{a.name}.webp, {out.width} x {out.height} pixels, {file.stat().st_size // 1024} KB.')
    print(f'Look at shots/cut-{a.name}.jpg first. When the edge is right, add this line to "{"people" if a.person else "pieces"}" in source/cutouts.json:')
    print(f'  {{ "file": "{a.name}", "name": "What it is", "size": {.36 if a.person else .28} }}')


if __name__ == '__main__':
    main()
