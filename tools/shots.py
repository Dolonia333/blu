#!/usr/bin/env python3
"""Photographs every page of the site and looks for trouble.

  python tools/shots.py                 every page, on a phone and on a computer
  python tools/shots.py --page queen    one story, at full size
  python tools/shots.py --compare       only the pages that changed since the last commit

The first and last take two or three minutes. It reports words that are cut off or sit on top of each other, buttons out of reach, files that
fail to load, and script errors. The pictures land in shots/. Open them and look: the report
cannot tell whether a page is beautiful, or whether somebody's face is behind the title.

Needs: pip install -r tools/requirements.txt, and Chrome or Edge on the computer.
Without either: python -m playwright install chromium
"""
import argparse
import io
import json
import subprocess
import sys
import tarfile
import tempfile
import threading
from pathlib import Path

import blu

OUT = blu.ROOT / 'shots'
# the space a page really gets, with the browser's own bars taken off
SIZES = {'phone': (393, 659), 'computer': (1440, 800), 'small-phone': (375, 553), 'laptop': (1280, 640)}

AUDIT = r'''() => {
  const out = [], notes = [], pen = document.createElement('canvas').getContext('2d');
  const seen = e => { for (let a = e; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05) return false; } return true; };
  const scrolls = (e, end) => { for (let a = e; a && a !== end; a = a.parentElement) { const s = getComputedStyle(a); if (/auto|scroll/.test(s.overflowY) && a.scrollHeight > a.clientHeight + 1 || /auto|scroll/.test(s.overflowX) && a.scrollWidth > a.clientWidth + 1) return true; } return false; };
  for (const page of document.querySelectorAll('.page')) {
    const P = page.getBoundingClientRect(); if (!P.width) continue;
    const name = `page ${page.dataset.p}${page.id ? ` (${page.id})` : ''}`, words = [];
    const walk = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      const e = n.parentElement; if (!n.data.trim() || e.closest('option,script,style,pre,[hidden]') || !seen(e)) continue;
      // measure the ink, because the big letters sit in boxes much taller than they are. A Q may let its tail hang
      const s = getComputedStyle(e), text = s.textTransform === 'uppercase' ? n.data.trim().toUpperCase() : n.data.trim();
      pen.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const m = pen.measureText(text.replace(/Q/g, 'O')), full = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
      const r = document.createRange(); r.selectNodeContents(n);
      for (const b of r.getClientRects()) {
        if (b.width < 2 || b.height < 2 || b.height > full * 1.4) continue; // the last one is a drop cap
        const top = b.top - P.top + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent;
        words.push({ e, t: n.data.trim().replace(/\s+/g, ' ').slice(0, 34), x0: b.left - P.left, x1: b.right - P.left, y0: top, y1: b.top - P.top + m.fontBoundingBoxAscent + m.actualBoundingBoxDescent, free: scrolls(e, page.parentElement) });
      }
    }
    const masthead = w => w.e.closest('h1,.mh,.back'); // these run off the paper on purpose
    for (const w of words) if (!w.free && !masthead(w)) { const off = [[w.y1 - P.height, 'bottom'], [-w.y0, 'top'], [w.x1 - P.width, 'right'], [-w.x0, 'left']].filter(o => o[0] > 2); if (off.length) out.push(`${name}: "${w.t}" is cut off at the ${off[0][1]}`); }
    const said = new Set();
    words.forEach((a, i) => words.slice(i + 1).forEach(b => {
      if (a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e) || a.free || b.free || masthead(a) && masthead(b)) return;
      const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0), k = `${name}: "${a.t}" and "${b.t}" are on top of each other`;
      if (w > 3 && h > 3 && !said.has(k)) { said.add(k); out.push(k); }
    }));
    for (const b of page.querySelectorAll('button,a,input,select,textarea')) {
      const r = b.getBoundingClientRect(); if (!r.width || b.closest('#co-art') || !seen(b) || scrolls(b.parentElement, page.parentElement)) continue;
      if (r.bottom - P.top > P.height + 2 || r.right - P.left > P.width + 2 || r.left < P.left - 2) out.push(`${name}: the button "${(b.textContent.trim() || b.getAttribute('aria-label') || b.id).slice(0, 30)}" is partly out of reach`);
    }
    const long = page.id !== 'pictures' && [...page.querySelectorAll('.scr')].concat(page.matches('.scr') ? page : []).find(s => s.scrollHeight > s.clientHeight + 2);
    if (long) notes.push(`${name} is ${long.scrollHeight - long.clientHeight} pixels longer than the screen, so people have to scroll it`);
  }
  return [out, notes];
}'''

# touches everything that loads something, so a missing file shows itself
TRY = r'''async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), $ = i => document.getElementById(i), all = s => [...document.querySelectorAll(s)];
  goPage('headtotoe', true); for (const b of all('#lk-picks button')) { b.click(); await wait(120); for (const d of all('#lk-list button')) d.click(); }
  goPage('scenes', true); for (const b of all('#sc-picks button')) { b.click(); await wait(120); }
  goPage('collage', true); for (let i = 0; i < 4; i++) { $('co-mix').click(); await wait(120); }
  goPage('yourturn', true); for (const t of all('#sb-tabs button')) { t.click(); await wait(200); for (const im of all('#sb-bits img')) im.loading = 'eager'; } $('sb-luck').click(); await wait(500);
  goPage('pictures', true); for (const im of all('#grid img')) im.loading = 'eager'; $('grid').querySelector('button').click(); for (let i = 0; i < PHOTOS.length; i++) { $('bn').click(); await wait(25); } $('bx').click(); await wait(400);
}'''

ROUND = r'''async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)); goPage('round', true);
  for (let i = 0; i < 100 && !document.querySelector('#rd-picks button'); i++) await wait(200);
  for (const b of document.querySelectorAll('#rd-picks button')) { b.click(); await wait(500); }
}'''


def browser(play):
    flags = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    for channel in ('chrome', 'msedge', None):
        try:
            return play.chromium.launch(channel=channel, args=flags)
        except Exception:
            pass
    sys.exit('No browser found. Install Chrome, or run: python -m playwright install chromium')


def host(folder):
    s = blu.server(folder=folder)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{s.server_address[1]}/index.html'


def open_page(b, url, size, trouble, at=''):
    w, h = size
    c = b.new_context(viewport={'width': w, 'height': h}, has_touch=w < 900, is_mobile=w < 900, reduced_motion='reduce')
    g, home = c.new_page(), url.rsplit('/', 1)[0]
    g.add_init_script("try{localStorage.setItem('blu-loupe',1)}catch{}")  # no "press and hold" hint in the pictures
    g.on('pageerror', lambda e: trouble.append(f'script error: {str(e)[:200]}'))
    g.on('response', lambda r: r.status >= 400 and trouble.append(f'missing file: {r.url.replace(home, "site")}'))

    def gate(route):
        u = route.request.url
        if u.startswith((home, 'data:', 'blob:')):
            return route.continue_()
        trouble.append(f'the page asked another website for {u[:120]}')
        route.abort()
    g.route('**/*', gate)
    g.goto(url + at)
    g.evaluate('document.fonts.ready')
    g.wait_for_timeout(700)
    return g


def shoot(g, wanted=''):
    """One picture for each screenful: a page on a phone, a spread on a computer."""
    from PIL import Image, ImageChops
    look = lambda: Image.open(io.BytesIO(g.screenshot())).convert('RGB')
    stops = g.evaluate('''() => { const two = matchMedia('(min-width:900px) and (min-aspect-ratio:11/10)').matches;
      return [...document.querySelectorAll(two ? '.spread' : '.page')].map((e, i) => { const p = e.matches('.page') ? [e] : [...e.children]; return { i, n: p.map(x => x.dataset.p).join('-'), t: p.map(x => x.dataset.t || x.id).filter(Boolean)[0] || '', ids: p.map(x => x.id).filter(Boolean),
        what: p.map(x => (x.querySelector('h2')?.textContent || '') + (x.querySelector('img')?.getAttribute('src') || '').split('?')[0]).join() }; }); }''')
    if wanted:
        title = g.evaluate('id => document.getElementById(id)?.closest(".page")?.dataset.t || ""', wanted)
        stops = [s for s in stops if wanted in s['ids'] or (title and s['t'] == title) or wanted in s['n'].split('-')]
        if not stops:
            sys.exit(f'There is no page or story called "{wanted}". Use an id from source/issue.json, or a page number.')
    out = []
    for s in stops:
        g.evaluate('i => { const m = document.getElementById("mag"); m.scrollTo({ left: i * m.clientWidth, behavior: "instant" }); }', s['i'])
        g.wait_for_timeout(150)
        g.evaluate('''() => Promise.all([...document.querySelectorAll('.page.on img')].filter(i => i.src).map(i => i.decode().catch(() => {})))''')
        g.wait_for_timeout(60)
        im = look()
        if {'round', 'runway'} & set(s['ids']):  # 3D takes a moment to load, and moves before it rests
            g.wait_for_timeout(2500)
            for _ in range(20):
                before, im = im, look()
                if max(high for _, high in ImageChops.difference(before, im).getextrema()) < 12:
                    break
                g.wait_for_timeout(700)
        out.append((f'{s["n"]} {s["t"]}'.strip(), im, s['what']))
    return out


def sheet(shots, name, across, scale):
    from PIL import Image, ImageDraw
    w, h = (round(v * scale) for v in shots[0][1].size)
    cell, tall = w + 10, h + 26
    rows = -(-len(shots) // across)
    page = Image.new('RGB', (cell * min(across, len(shots)) + 10, tall * rows + 10), '#d4d5d3')
    pen = ImageDraw.Draw(page)
    for i, (label, im, *_) in enumerate(shots):
        x, y = 10 + i % across * cell, 10 + i // across * tall
        page.paste(im.resize((w, h), Image.LANCZOS), (x, y))
        pen.text((x, y + h + 3), label[:max(6, w // 6)], fill='#0b0b0c')
    OUT.mkdir(exist_ok=True)
    page.save(OUT / f'{name}.jpg', quality=88)
    print(f'  shots/{name}.jpg')


def compare(b, a):
    """Photograph the last commit and the site as it is now, and show the pages that differ."""
    from difflib import SequenceMatcher
    from PIL import Image, ImageChops
    pack = subprocess.run(['git', 'archive', a.since, 'site'], cwd=blu.ROOT, capture_output=True)
    if pack.returncode:
        sys.exit(f'git could not read the version called {a.since}.')
    with tempfile.TemporaryDirectory() as t:
        tarfile.open(fileobj=io.BytesIO(pack.stdout)).extractall(t, **({'filter': 'data'} if hasattr(tarfile, 'data_filter') else {}))
        for size in ('phone', 'computer'):
            old, new = [], []
            for shots, folder in ((old, Path(t) / 'site'), (new, blu.SITE)):
                g = open_page(b, host(folder), SIZES[size], [], a.at)
                g.add_style_tag(content='.page > footer, #line { visibility: hidden } *, *::before { animation: none !important }')  # page numbers move when a page is added
                shots += shoot(g)
                g.context.close()
            pairs, names, blank = [], [], Image.new('RGB', SIZES[size], '#888')

            def differs(x, y):
                diff = ImageChops.difference(x[1], y[1]).convert('L').point(lambda v: 255 if v > 24 else 0)
                return diff.histogram()[255] / (diff.width * diff.height) > .0005

            # line the two versions up by what is on each page, so a new story doesn't count every page after it
            for kind, a0, a1, b0, b1 in SequenceMatcher(None, [x[2] for x in old], [y[2] for y in new], False).get_opcodes():
                for k in range(max(a1 - a0, b1 - b0)):
                    x = old[a0 + k] if a0 + k < a1 else ('nothing', blank)
                    y = new[b0 + k] if b0 + k < b1 else ('nothing', blank)
                    if kind != 'equal' or differs(x, y):
                        pairs += [('was ' + x[0], x[1]), ('now ' + y[0], y[1])]
                        names.append(f'new: {y[0]}' if x[1] is blank else f'gone: {x[0]}' if y[1] is blank else y[0])
            print(f'{size}: {len(names)} changed, out of {len(new)}' + (': ' + ', '.join(names[:12]) + (' ...' if len(names) > 12 else '') if names else ''))
            if pairs:
                sheet(pairs[:48], f'changed-{size}', 8 if size == 'phone' else 4, .55 if size == 'phone' else .36)


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding='utf-8', errors='replace')
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('--page', default='', help='a story id from source/issue.json, or a page number')
    p.add_argument('--compare', action='store_true', help='show only what changed since the last commit')
    p.add_argument('--since', default='HEAD', help='with --compare: an older version to compare with, like HEAD~3 or v1')
    p.add_argument('--at', default='', help='an address ending to open the site with, like #queen')
    a = p.parse_args()
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        sys.exit('This needs Playwright. Run: pip install -r tools/requirements.txt')
    bad = []
    with sync_playwright() as play:
        b = browser(play)
        if a.compare:
            return compare(b, a)
        url = host(blu.SITE)
        for name in (('phone', 'computer') if a.page else SIZES):
            trouble = []
            g = open_page(b, url, SIZES[name], trouble, a.at)
            print(f'{name}, {SIZES[name][0]} x {SIZES[name][1]}')
            found, notes = g.evaluate(AUDIT)
            if name in ('phone', 'computer'):
                shots, phone = shoot(g, a.page), name == 'phone'
                if a.page:
                    sheet(shots, f'{a.page}-{name}', 5 if phone else 2, 1 if phone else .7)
                else:
                    sheet(shots, name, 12 if phone else 5, .42 if phone else .3)
            if name == 'phone' and not a.page:
                g.evaluate(TRY)
                g.evaluate(ROUND)
                g.wait_for_timeout(2500)
            if a.page:
                mine = {n for label, *_ in shots for n in label.split()[0].split('-')}
                found, notes = ([line for line in lines if line.split()[1].rstrip(':') in mine] for lines in (found, notes))
            trouble = list(dict.fromkeys(trouble + found))
            for line in trouble:
                print('  -', line)
            for line in notes:
                print('  (note)', line)
            bad += trouble
            g.context.close()
        b.close()
    print(f'{len(bad)} to look at.' if bad else 'Nothing cut off, nothing missing, no errors. Now look at the pictures.')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
