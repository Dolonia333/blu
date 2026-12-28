#!/usr/bin/env python3
"""Makes the picture people see when the link is shared, and the icons for the browser tab and home screen.

  python tools/card.py

Run it after the cover changes. It uses the cover photo and the site's own fonts.
Saved as site/img/share.jpg and site/icons/. Apps keep an old preview for days after it changes.

Needs: pip install -r tools/requirements.txt, and Chrome or Edge
"""
import argparse
import io

import blu
import shots

CARD = '''<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="fonts/fonts.css"><style>
* { margin: 0; box-sizing: border-box }
body { width: 1200px; height: 630px; display: flex; background: #1437c4; color: #fff; font-family: Jost; overflow: hidden }
.words { width: 640px; display: flex; flex-direction: column; justify-content: space-between; padding: 44px 0 46px 54px }
p { font-size: 27px; font-weight: 500 }
h1 { font: 600 302px/.74 "Bodoni Moda"; letter-spacing: -.05em; margin-left: -14px; white-space: nowrap }
i { font: italic 400 43px/1.15 "Bodoni Moda"; display: block }
.photo { width: 560px; background: url(img/cover.jpg) {focus}/{zoom} }
</style><div class="words"><p>Oklahoma City</p><h1>BLU</h1><i>The portfolio issue</i></div><div class="photo"></div>'''

ICON = '''<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="fonts/fonts.css"><style>
* { margin: 0 }
body { width: 512px; height: 512px; background: #1437c4; color: #fff; display: grid; place-items: center; overflow: hidden }
b { font: 600 440px/1 "Bodoni Moda"; transform: translate(-2px, -8px) }
</style><b>B</b>'''


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--focus', default='50% 27.5%', help='which part of the cover photo to show')
    p.add_argument('--zoom', default='118%', help='how large the cover photo is in its half')
    a = p.parse_args()
    from PIL import Image
    from playwright.sync_api import sync_playwright
    home = shots.host(blu.SITE).rsplit('/', 1)[0]
    with sync_playwright() as play:
        b = shots.browser(play)

        def draw(page, w, h):
            g = b.new_page(viewport={'width': w, 'height': h})
            text = page.replace('{focus}', a.focus).replace('{zoom}', a.zoom)
            g.route(home + '/_card', lambda r: r.fulfill(content_type='text/html', body=text))  # as if it were a page of the site
            g.goto(home + '/_card')
            g.evaluate('document.fonts.ready')
            g.wait_for_timeout(700)
            return Image.open(io.BytesIO(g.screenshot())).convert('RGB')
        draw(CARD, 1200, 630).save(blu.SITE / 'img' / 'share.jpg', quality=88, optimize=True)
        icon = draw(ICON, 512, 512)
        for size in (32, 180, 192, 512):
            icon.resize((size, size), Image.LANCZOS).save(blu.SITE / 'icons' / f'icon-{size}.png', optimize=True)
        b.close()
    print('Made site/img/share.jpg and site/icons/. Open share.jpg and check that the crop is good.')


if __name__ == '__main__':
    main()
