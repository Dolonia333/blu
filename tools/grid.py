#!/usr/bin/env python3
"""Draws a numbered grid over a photo, to read positions from.

  python tools/grid.py flowers
  python tools/grid.py flowers --box .4,.1,.8,.5      closer

The numbers are fractions of the whole photo, the kind the other tools and the files in source/ use:
0,0 is the top left corner and 1,1 the bottom right. Open shots/grid-PHOTO.jpg and read them off.

Use it for cut-outs, for the details in Head to toe, and to find the part of a photo to keep in view.

Needs: pip install -r tools/requirements.txt
"""
import argparse
from pathlib import Path

import blu


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('photo', help='a name from source/photos.json, or a picture file')
    p.add_argument('--box', default='0,0,1,1', metavar='L,T,R,B', help='look closer at this part')
    p.add_argument('--bright', type=float, default=1, help='lift a dark photo. Try 2')
    a = p.parse_args()
    from PIL import Image, ImageDraw, ImageFont
    file = blu.SITE / 'img' / f'{a.photo}.jpg'
    im = blu.open_photo(file if file.is_file() else Path(a.photo))
    x0, y0, x1, y1 = (float(v) for v in a.box.split(','))
    part = im.crop((round(x0 * im.width), round(y0 * im.height), round(x1 * im.width), round(y1 * im.height)))
    if a.bright != 1:
        part = part.point(lambda v: round(255 * (v / 255) ** (1 / a.bright)))
    s = 1400 / max(part.size)
    part = part.resize((round(part.width * s), round(part.height * s)), Image.LANCZOS)
    step = next(v for v in (.005, .01, .02, .05, .1) if max(x1 - x0, y1 - y0) / v <= 20)
    lines = Image.new('RGBA', part.size)
    pen, font = ImageDraw.Draw(lines), ImageFont.load_default(15)
    for across, low, high, size, other in ((True, x0, x1, *part.size), (False, y0, y1, part.height, part.width)):
        for i in range(round(low / step), round(high / step) + 1):
            v, at = i * step, (i * step - low) / (high - low) * size
            if not 0 <= at <= size:
                continue
            strong = i % 5 == 0
            pen.line([(at, 0), (at, other)] if across else [(0, at), (other, at)], fill=(255, 255, 0, 210 if strong else 90), width=2 if strong else 1)
            text, spot = f'{v:.3f}'.rstrip('0').rstrip('.') or '0', (at + 3, 2) if across else (3, at + 2)
            box = pen.textbbox(spot, text, font=font)
            pen.rectangle((box[0] - 2, box[1] - 1, box[2] + 2, box[3] + 1), fill=(0, 0, 0, 170))
            pen.text(spot, text, font=font, fill='#ffff66')
    (blu.ROOT / 'shots').mkdir(exist_ok=True)
    name = Path(a.photo).stem
    Image.alpha_composite(part.convert('RGBA'), lines).convert('RGB').save(blu.ROOT / 'shots' / f'grid-{name}.jpg', quality=88)
    print(f'Open shots/grid-{name}.jpg. Lines are {step:g} apart.')


if __name__ == '__main__':
    main()
