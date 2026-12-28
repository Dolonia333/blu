#!/usr/bin/env python3
"""Separates the look from the set, for "Setting the scene". Also prepares a new cover.

  python tools/scene.py flowers
  python tools/scene.py crown --box .20,.17,.74,1 --keep .50,.25 .48,.50 .62,.78 --drop .90,.85 .08,.50
  python tools/scene.py path/to/new-cover.jpg --cover

It finds the figure and saves it alone, in exactly the same framing as the photo, as
site/img/fig-PHOTO.webp. The page lays that over the photo to show the picture, the set or the look.
Without --box and --keep it finds the figure by itself, which is right most of the time.
Open shots/scene-PHOTO.jpg and check that nothing of the set came along and nothing of the look is missing.

--cover saves the photo as the cover, and the figure as the layer that stands in front of the letters.

Needs: pip install -r tools/requirements-craft.txt
"""
import argparse
import sys
from pathlib import Path

import blu
import cutout


def palette(rgb, where, count):
    """The colors that matter in part of a picture, the largest first."""
    import cv2
    import numpy as np
    spots = cv2.cvtColor(rgb[where][None], cv2.COLOR_RGB2LAB)[0].astype(np.float32)
    rng = np.random.default_rng(1)
    spots = spots[rng.choice(len(spots), min(len(spots), 30000), False)]
    weight = np.array([.55, 1.25, 1.25], np.float32)  # hue counts for more than lightness
    _, label, mid = cv2.kmeans(spots * weight, 9, None, (3, 40, .2), 4, cv2.KMEANS_PP_CENTERS)
    share, mid = np.bincount(label.ravel(), minlength=9) / len(spots), mid / weight
    score = np.sqrt(share) * (12 + np.hypot(mid[:, 1] - 128, mid[:, 2] - 128)) * (.35 + mid[:, 0] / 255)
    chosen = []
    for i in np.argsort(-score):
        if share[i] > .012 and all(np.linalg.norm((mid[i] - mid[j]) * weight) > 17 for j in chosen):
            chosen.append(i)
        if len(chosen) == count:
            break
    chosen.sort(key=lambda i: -share[i])
    colors = cv2.cvtColor(mid[chosen][None].round().clip(0, 255).astype(np.uint8), cv2.COLOR_LAB2RGB)[0]
    return ['#%02x%02x%02x' % tuple(int(v) for v in c) for c in colors]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('photo', help='a name from source/photos.json. With --cover, a picture file')
    p.add_argument('--box', default='', metavar='L,T,R,B')
    p.add_argument('--keep', nargs='*', default=[], metavar='X,Y')
    p.add_argument('--drop', nargs='*', default=[], metavar='X,Y')
    p.add_argument('--soft', type=int, default=7, help='how far out to look for loose hair, in pixels. Try 14 for big hair')
    p.add_argument('--cover', action='store_true', help='make this photo the cover')
    a = p.parse_args()
    try:
        import cv2
        import numpy as np
        import pymatting  # noqa: F401
        import rembg  # noqa: F401
    except ImportError as e:
        sys.exit(f'This needs more packages ({e.name}). Run: pip install -r tools/requirements-craft.txt')
    from PIL import Image

    full = cutout.load(a.photo)
    tall = 1536 if a.cover else 1200
    s = tall / full.shape[0]
    rgb = cv2.resize(full, None, fx=s, fy=s, interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_CUBIC)
    box = cutout.spots(a.box)[0] if a.box else None
    mask = cutout.find(rgb, box, [cutout.spots(t)[0] for t in a.keep], [cutout.spots(t)[0] for t in a.drop])
    color, alpha = cutout.matte(rgb, mask, 3, a.soft)
    alpha[cv2.dilate((mask > .5).astype(np.uint8), cutout.round_brush(21)) == 0] = 0
    figure = Image.fromarray(np.dstack([color, alpha * 255]).round().clip(0, 255).astype(np.uint8), 'RGBA')

    if a.cover:
        name = 'cover'
        whole = Image.fromarray(full)
        whole.thumbnail((2400, 2400), Image.LANCZOS)
        whole.save(blu.SITE / 'img' / 'cover.jpg', quality=86, progressive=True, optimize=True)
        front = figure.resize(whole.size, Image.LANCZOS)
        front.save(blu.SITE / 'img' / 'cover-front.webp', quality=88, method=6)
        Image.new('RGB', (256, round(256 * whole.height / whole.width))).save(blu.SITE / 'img' / 'cover-mask.png')
        print(f'Made the cover, {whole.width} x {whole.height} pixels, and the layer in front of the letters.')
        print('Nothing moves on it yet. To bring it to life, paint site/img/cover-mask.png: see docs/pages.md.')
        print('Then change the description of the photo in source/parts/cover.html, and run tools/card.py for the link preview.')
    else:
        name = a.photo
        file = blu.SITE / 'img' / f'fig-{name}.webp'
        figure.save(file, quality=84, method=6)
        look, set_ = palette(rgb, alpha > .8, 4), palette(rgb, alpha < .08, 5)
        entry = {'photo': name, 'name': 'A few words', 'text': 'What she built, in one or two sentences.', 'look': look, 'set': set_}
        print(f'Saved site/img/fig-{name}.webp, {file.stat().st_size // 1024} KB.')
        print('When it looks right, add this to source/scenes.json and write the words:')
        print('  ' + blu.tidy(entry, 2))
        print('On a phone the picture is cropped to a strip. If it cuts a face, add "phoneFocus": "50% 20%", or another height.')

    gone = Image.composite(Image.new('RGB', figure.size, 'white'), Image.fromarray(rgb), figure.getchannel('A'))
    alone = Image.alpha_composite(Image.new('RGBA', figure.size, '#1437c4'), figure).convert('RGB')
    page = Image.new('RGB', (figure.width * 3, figure.height))
    for i, im in enumerate((Image.fromarray(rgb), gone, alone)):
        page.paste(im, (i * figure.width, 0))
    page.thumbnail((2100, 1000), Image.LANCZOS)
    (blu.ROOT / 'shots').mkdir(exist_ok=True)
    page.save(blu.ROOT / 'shots' / f'scene-{Path(name).stem}.jpg', quality=90)
    print(f'Look at shots/scene-{Path(name).stem}.jpg: the picture, the set, the look.')


if __name__ == '__main__':
    main()
