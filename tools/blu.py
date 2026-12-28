#!/usr/bin/env python3
"""Everyday work on the BLU site.

  python tools/blu.py add PHOTO      put a new photo on the site
  python tools/blu.py where NAME     list every place a photo is used
  python tools/blu.py remove NAME    take a photo off the site
  python tools/blu.py build          make site/index.html from source/
  python tools/blu.py check          find mistakes before visitors do
  python tools/blu.py serve          look at the site on this computer

Building and checking need only Python 3.9 or newer.
Adding photos also needs Pillow: pip install -r tools/requirements.txt
"""
import argparse
import hashlib
import html
import io
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE, SITE = ROOT / 'source', ROOT / 'site'
COLORS = ['Red', 'Yellow', 'Blue', 'Green', 'Earth', 'White', 'Dark']  # the filters in Every picture

BIG, THUMB = (2000, 2000), (520, 900)  # a photo fits inside these, in pixels
SOFT = 1200  # a photo smaller than this looks soft as a full page


class Problem(Exception):
    """Something the person has to fix. The message says what and where."""


# ---------------------------------------------------------------- reading and writing

def read(name):
    try:
        return json.loads((SOURCE / name).read_text('utf-8'))
    except json.JSONDecodeError as e:
        raise Problem(f'source/{name} has a typing mistake on line {e.lineno}: {e.msg}. Look for a missing comma or quote just above it.')


def write(path, text):
    path.write_bytes(text.encode('utf-8'))  # as bytes, so Windows keeps the line endings


def tidy(value, indent=0, width=150):
    """JSON the way the source files keep it: one line for anything short, one item per line otherwise."""
    plain = lambda v: not isinstance(v, (dict, list)) or (isinstance(v, list) and not any(isinstance(x, (dict, list)) for x in v))
    if not isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    pad, items = ' ' * (indent + 2), []
    if isinstance(value, dict):
        line = '{ ' + ', '.join(f'{json.dumps(k, ensure_ascii=False)}: {tidy(v, 0, 10**9)}' for k, v in value.items()) + ' }' if value else '{}'
        if width >= 10**9 or (all(map(plain, value.values())) and len(line) + indent <= width):
            return line
        items = [f'{pad}{json.dumps(k, ensure_ascii=False)}: {tidy(v, indent + 2, width)}' for k, v in value.items()]
        return '{\n' + ',\n'.join(items) + '\n' + ' ' * indent + '}'
    line = '[' + ', '.join(tidy(v, 0, 10**9) for v in value) + ']'
    if width >= 10**9 or (plain(value) and len(line) + indent <= width):
        return line
    return '[\n' + ',\n'.join(pad + tidy(v, indent + 2, width) for v in value) + '\n' + ' ' * indent + ']'


def save(name, value):
    write(SOURCE / name, tidy(value) + '\n')


# ---------------------------------------------------------------- addresses

def asset(path):
    """The address of a file in site/, ending in a short code made from what is in the file.

    Browsers and Cloudflare keep files for hours or days. When a file changes, its code and so its address change too,
    and everybody gets the new one on their next visit, instead of a new page with last week's scripts.
    """
    file = SITE / path
    if file.suffix == '.woff2' or not file.is_file():  # fonts.css asks for the fonts by their plain names. check() reports what is missing
        return path
    body = file.read_bytes()
    if file.suffix not in ('.jpg', '.png', '.webp'):
        body = body.replace(b'\r\n', b'\n')  # so Windows makes the same code
    return f'{path}?v={hashlib.sha256(body).hexdigest()[:6]}'


def with_codes(text):
    return re.sub(r'\b(src|href)="([\w./-]+\.(?:js|css|jpg|png|webp))"', lambda m: f'{m[1]}="{asset(m[2])}"', text)


def codes():
    """The code of everything the scripts load by name. asset() in source/page.html looks them up."""
    files = [f.relative_to(SITE).as_posix() for d in ('cl', 'cut', 'fab', 'img', 'm', 'th') for f in sorted((SITE / d).iterdir())
             if f.suffix in ('.jpg', '.png', '.webp', '.json')]
    return {f: asset(f).split('?v=')[1] for f in files}


def modules():
    """The import map: where to find each script that another script imports."""
    at = {'three': 'vendor/three/three.module.min.js'}
    for f in sorted(SITE.rglob('*.js')):
        path = f.relative_to(SITE).as_posix()
        at['./' + path] = path
        if path.startswith('vendor/three/addons/'):
            at[path[len('vendor/'):]] = path
    return json.dumps({'imports': {name: './' + asset(path) for name, path in at.items()}}, separators=(',', ':'))


# ---------------------------------------------------------------- the pages

def esc(text):
    return html.escape(str(text), quote=False).replace('"', '&quot;')


def attrs(**values):
    return ''.join(f' {k.strip("_").replace("_", "-")}="{esc(v)}"' for k, v in values.items() if v not in ('', None))


class Issue:
    """Lays the magazine out: turns source/issue.json into numbered spreads of two pages."""

    def __init__(self):
        self.issue = read('issue.json')
        self.photos = {p['name']: p for p in read('photos.json')}
        self.number, self.spreads, self.left = 0, [], None

    def photo(self, name, where):
        if name not in self.photos:
            raise Problem(f'{where} uses the photo "{name}", which is not in source/photos.json. Add it with: python tools/blu.py add FILE --name {name}')
        return self.photos[name]

    def img(self, name, where, style=''):
        p = self.photo(name, where)
        return f'<img{attrs(loading="lazy", src=f"img/{name}.jpg", alt=p["alt"], style=style)}>'

    # one function for each kind of page. Each returns (class, inside, style)
    def make(self, page, where):
        words = ' k' if page.get('words') == 'dark' else ''
        if 'photo' in page:
            title, place = page.get('title'), {'one line': ' one', 'top': ' top'}.get(page.get('titleStyle'), '')
            inside = self.img(page['photo'], where, 'object-position:' + page.get('focus', '50% 30%'))
            inside += f'<h2>{esc(title)}</h2>' if title else ''
            inside += f'<p class="cap">{esc(page["caption"])}</p>' if page.get('caption') else ''
            return 'ph' + words + place, inside, ''
        if 'wide' in page:
            layout = {'tall': ' tall', 'left': ' lft'}.get(page.get('layout'), '')
            inside = self.img(page['wide'], where, '--pos:' + page.get('focus', '50% 50%'))
            inside += f'<div class="wt"><h2>{esc(page["title"])}</h2><p>{esc(page["text"])}</p></div>'
            return 'wide' + words + layout, inside, '--bg:' + page.get('background', '#0a0e10')
        if 'heading' in page:
            picture, kind = page.get('picture'), ''
            if not picture:
                kind = ' story'
            elif not page.get('body'):
                w, h = self.photo(picture, where)['size']
                kind = ' pic land' if w > h else ' pic'
            inside = f'<div class="in"><h2>{esc(page["heading"])}</h2><p class="st">{esc(page["intro"])}</p>'
            inside += f'<p class="body">{esc(page["body"])}</p>' if page.get('body') else ''
            if picture:
                inside += f'<figure class="sm">{self.img(picture, where)}<figcaption>{esc(page.get("caption", ""))}</figcaption></figure>'
            if page.get('link'):
                inside += f'<a class="go" href="{esc(page["link"]["to"])}" target="_blank" rel="noopener">{esc(page["link"]["label"])}</a>'
            return 'tx scr' + kind, inside + '</div>', ''
        if 'four' in page:
            if len(page['four']) != 4:
                raise Problem(f'{where}: a page of four needs exactly four photos, and this one has {len(page["four"])}.')
            inside = ''.join(f'<figure>{self.img(p["photo"], where)}<figcaption>{esc(p["caption"])}</figcaption></figure>' for p in page['four'])
            return 'grid4', f'<div class="four">{inside}</div>', ''
        if 'part' in page:
            return page['class'], part(page['part'], self.issue['site']), ''
        if 'contents' in page:
            return 'tx con scr', self.contents(), ''
        raise Problem(f'{where}: a page needs one of "photo", "wide", "heading", "four" or "part". This one has only: {", ".join(page) or "nothing"}.')

    def contents(self):
        rows = []
        for c in self.issue['chapters']:
            self.photo(c['photo'], f'The contents entry for "{c["name"]}"')
            links = ''.join(f'<li><a href="#{s["id"]}">{esc(s["title"])}</a></li>' for s in c['stories'] if s.get('inContents', True))
            rows.append(f'<li><a class="im" href="#{opens(c)}" tabindex="-1" aria-hidden="true"><img src="th/{c["photo"]}.jpg" alt=""></a>'
                        f'<div><h3><a href="#{opens(c)}">{esc(c["name"])}</a></h3><p>{esc(c["about"])}</p><ul>{links}</ul></div></li>')
        return '<div class="in"><h2>Contents</h2><ol>\n' + '\n'.join(rows) + '\n</ol></div>'

    def add(self, page, where, id='', chapter=None, title=''):
        try:
            kind, inside, style = self.make(page, where)
        except KeyError as e:
            raise Problem(f'{where}: a page is missing its {e}. It has: {", ".join(page)}.')
        wide, first = 'wide' in kind.split(), self.number + 1
        if wide and self.left:
            raise Problem(f'{where} has a two-page picture that would start on a right-hand page. Add one single page before it, or take one away. The odd one out is page {self.number}.')
        self.number += 2 if wide else 1
        extra = ' ' + page['attributes'] if page.get('attributes') else ''
        tags = attrs(class_=f'page {kind}', id=id, data_p=first, data_c=chapter, data_t=title, style=style) + extra
        section = f'<section{tags}>{inside}\n<footer><b>BLU</b> <span>{first}</span></footer></section>'
        if wide:
            self.spreads.append(f'<div class="spread">{section}</div>')
        elif self.left:
            self.spreads.append(f'<div class="spread">{self.left}\n{section}</div>')
            self.left = None
        else:
            self.left = section

    def alone(self, name, id=''):  # the two covers stand on their own
        self.number += 1
        tags = attrs(class_=f'page {name}', id=id, data_p=self.number)
        self.spreads.append(f'<div class="spread one"><section{tags}>{part(name, self.issue["site"])}</section></div>')

    def lay_out(self):
        self.alone('cover', 'cover')
        for page in self.issue['front']:
            self.add(page, 'A page before the first chapter', 'contents' if 'contents' in page else '')
        for n, chapter in enumerate(self.issue['chapters']):
            for story in chapter['stories']:
                where, at = f'The story "{story.get("title", story.get("id", "with no title"))}"', story.get('opensOn', 1)
                for key in ('id', 'title', 'pages'):
                    if not story.get(key):
                        raise Problem(f'{where} in source/issue.json needs an "{key}".' if key == 'id' else f'{where} in source/issue.json needs "{key}".')
                if not 1 <= at <= len(story['pages']):
                    raise Problem(f'{where} opens on page {at}, but it has {len(story["pages"])}.')
                for i, page in enumerate(story['pages'], 1):
                    self.add(page, where, story['id'] if i == at else '', n, story['title'])
        if self.left:
            raise Problem(f'The magazine has a left-hand page with nothing beside it: page {self.number}. Add one more single page, or take one away.')
        self.alone('back')
        return '\n'.join(self.spreads)


def opens(chapter):
    return chapter.get('opens') or chapter['stories'][0]['id']


def part(name, site):
    file = SOURCE / 'parts' / f'{name}.html'
    if not file.exists():
        raise Problem(f'source/issue.json asks for the page source/parts/{name}.html, which does not exist.')
    text = re.sub(r'<!--.*?-->\n?', '', file.read_text('utf-8'), flags=re.S).strip()
    return text.replace('{{email}}', esc(site['email']))


def data(issue, photos):
    """What the scripts in site/ need to know, in the short form they read."""
    shown = [p for p in photos if p.get('index', True)]
    looks = [{'k': l['photo'], 'n': l['name'], 'bg': l['background'], 'd': [[d['name'], d['note'], d['x'], d['y'], d['zoom']] for d in l['details']]} for l in read('looks.json')]
    scenes = [{'k': s['photo'], 'n': s['name'], 't': s['text'], 'look': s['look'], 'set': s['set'], 'pos': s.get('focus'), 'phone': s.get('phoneFocus')} for s in read('scenes.json')]
    row = lambda r: [r['photo'], r['shape'], r['left'], r['top'], r['width'], r['ratio'], r['turn'], r['focus']] if 'photo' in r else [r['cutout'], 0, r['left'], r['top'], r['width'], 0, r['turn']]
    table, cut = read('collage.json'), read('cutouts.json')
    tables = {
        'EMAIL': issue['site']['email'],
        'CHAPTERS': [[c['name'], opens(c)] for c in issue['chapters']],
        'PHOTOS': [[p['name'], p['label'], p['color']] + ([p['credit']] if p.get('credit') else []) for p in shown],
        'LOOKS': looks,
        'SCENES': scenes,
        'ROUND': [[r['model'], r['photo'], r['name'], r['text'], r['thumb']] for r in read('round.json')],
        'COLLAGE': {'wide': [row(r) for r in table['computer']], 'tall': [row(r) for r in table['phone']],
                    'deal': [p['name'] for p in shown if p.get('shuffle', True)], 'focus': {p['name']: p['focus'] for p in shown if p.get('focus')}},
        'CUTOUTS': {k: [[c['file'], c['name'], c['size']] for c in cut[k]] for k in ('pieces', 'people')},
        'FILES': codes(),
    }
    return '\n'.join(f'const {k} = {json.dumps(v, ensure_ascii=False, separators=(",", ":"))};' for k, v in tables.items()).replace('</', '<\\/')


def build():
    """The whole of site/index.html, as text."""
    maker = Issue()
    site, page = maker.issue['site'], with_codes((SOURCE / 'page.html').read_text('utf-8'))
    slots = {
        'title': esc(site['title']),
        'description': esc(site['description']),
        'spreads': with_codes(maker.lay_out()),
        'hold': (SOURCE / 'hold.js').read_text('utf-8').strip(),  # has to run before the first page is painted, so it sits in the page itself
        'data': data(maker.issue, list(maker.photos.values())),
        'modules': modules(),
    }
    return re.sub(r'\{\{(\w+)\}\}', lambda m: slots[m.group(1)], page)


# ---------------------------------------------------------------- checking

def jpeg_size(path):
    b = path.read_bytes()
    i = 2
    while i < len(b) - 9:
        if b[i] != 0xFF:
            i += 1
        elif 0xC0 <= b[i + 1] <= 0xCF and b[i + 1] not in (0xC4, 0xC8, 0xCC):
            return [int.from_bytes(b[i + 7:i + 9], 'big'), int.from_bytes(b[i + 5:i + 7], 'big')]
        else:
            i += 2 + int.from_bytes(b[i + 2:i + 4], 'big')
    return None


def check():
    """Every mistake found, as a list of sentences."""
    bad = []
    try:
        page = build()
    except Problem as e:
        return [str(e)]
    except KeyError as e:
        return [f'Something in source/ is missing its {e}. Compare it with a similar entry in the same file.']
    made = SITE / 'index.html'
    if not made.exists() or made.read_text('utf-8').replace('\r\n', '\n') != page:
        bad.append('site/index.html is older than the files it is made from. Run: python tools/blu.py build')

    exists = lambda f: (SITE / f).is_file()
    photos = read('photos.json')
    names = [p['name'] for p in photos]
    for n in sorted({n for n in names if names.count(n) > 1}):
        bad.append(f'source/photos.json lists "{n}" more than once.')
    for p in photos:
        n, file = p['name'], SITE / 'img' / f'{p["name"]}.jpg'
        if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', n):
            bad.append(f'The photo name "{n}" should be lowercase letters, numbers and dashes only.')
        if not p.get('label') or not p.get('alt'):
            bad.append(f'The photo "{n}" needs both a label and an alt description in source/photos.json.')
        if p.get('index', True):
            if p.get('color') not in COLORS:
                bad.append(f'The photo "{n}" needs a color from this list: {", ".join(COLORS)}.')
            if not exists(f'th/{n}.jpg'):
                bad.append(f'The small version site/th/{n}.jpg is missing.')
        if not file.is_file():
            bad.append(f'The photo site/img/{n}.jpg is missing.')
            continue
        if jpeg_size(file) != p.get('size'):
            bad.append(f'site/img/{n}.jpg is {jpeg_size(file)} pixels, but source/photos.json says {p.get("size")}.')
    for f in [*(SITE / 'img').glob('*.jpg'), *(SITE / 'th').glob('*.jpg')]:
        if b'Exif\0\0' in f.read_bytes()[:65536]:
            bad.append(f'site/{f.parent.name}/{f.name} still carries camera data, which can include where it was taken. Put it through: python tools/blu.py add')
        if f.stat().st_size > 1_200_000:
            bad.append(f'site/{f.parent.name}/{f.name} is {f.stat().st_size / 1e6:.1f} MB, which is slow on a phone. Put it through: python tools/blu.py add')

    known = set(names)
    for l in read('looks.json'):
        if l['photo'] not in known:
            bad.append(f'source/looks.json uses the photo "{l["photo"]}", which is not in source/photos.json.')
        for d in l['details']:
            if not (0 <= d['x'] <= 1 and 0 <= d['y'] <= 1 and d['zoom'] >= 1):
                bad.append(f'"{d["name"]}" in the look "{l["name"]}" points outside the photo. x and y run from 0 to 1, and zoom starts at 1.')
    for s in read('scenes.json'):
        if s['photo'] not in known:
            bad.append(f'source/scenes.json uses the photo "{s["photo"]}", which is not in source/photos.json.')
        if not exists(f'img/fig-{s["photo"]}.webp'):
            bad.append(f'The scene "{s["name"]}" needs site/img/fig-{s["photo"]}.webp. Make it with tools/scene.py.')
    for r in read('round.json'):
        if r['photo'] not in known:
            bad.append(f'source/round.json uses the photo "{r["photo"]}", which is not in source/photos.json.')
        for f in (f'm/{r["model"]}.js', r['thumb']):
            if not exists(f):
                bad.append(f'The 3D piece "{r["name"]}" needs site/{f}, which is missing.')
    table, cut = read('collage.json'), read('cutouts.json')
    for r in table['computer'] + table['phone']:
        if 'photo' in r and r['photo'] not in known:
            bad.append(f'source/collage.json uses the photo "{r["photo"]}", which is not in source/photos.json.')
        if 'cutout' in r and not exists(f'cut/{r["cutout"]}.webp'):
            bad.append(f'source/collage.json uses site/cut/{r["cutout"]}.webp, which is missing.')
    for c in cut['pieces'] + cut['people']:
        if not exists(f'cut/{c["file"]}.webp'):
            bad.append(f'The cut-out "{c["name"]}" needs site/cut/{c["file"]}.webp, which is missing.')

    ids = re.findall(r'\sid="([\w-]+)"', page)
    for i in sorted({i for i in ids if ids.count(i) > 1}):
        bad.append(f'Two things on the page are both called "{i}". Every story id has to be different.')
    for i in sorted(set(re.findall(r'href="#([\w-]+)"', page)) - set(ids)):
        bad.append(f'A link goes to "#{i}", but no page has that id.')
    for f in sorted({f.split('?')[0] for f in re.findall(r'(?:src|href)="(?!https?:|mailto:|data:|#)([^"]+)"', page)}):
        if not exists(f):
            bad.append(f'The page uses site/{f}, which is missing.')
    css = (SITE / 'magazine.css').read_text('utf-8')
    if css.count('{') != css.count('}'):
        bad.append('site/magazine.css has a { without its }, or the other way round.')
    for f in sorted(SITE.glob('*.js')):
        for quote, address in re.findall(r"""(?<!asset\()(["'`])((?:cl|cut|fab|img|m|th)/[^"'`\n]*\.(?:jpg|png|webp|json))\1""", f.read_text('utf-8')):
            bad.append(f'site/{f.name} loads {address} by its plain name, so visitors could be left with an old copy. Write asset({quote}{address}{quote}).')
    # everything has to load from the site itself, so it keeps working for years
    for f in ['index.html', 'magazine.css', *sorted(p.name for p in SITE.glob('*.js'))]:
        text = page if f == 'index.html' else (SITE / f).read_text('utf-8')
        for address in sorted(set(re.findall(r'https?://[^\s"\'`<>)]+', text))):
            if not re.match(r'https?://(www\.instagram\.com/blusview_/|www\.w3\.org/)', address):
                bad.append(f'site/{f} points at {address}. Fonts, scripts and pictures have to be files in site/. If it is a link for people, add it to the list in check().')
    if shutil.which('node'):
        for f in sorted(SITE.glob('*.js')):
            module = re.search(r'^(import|export)\b', f.read_text('utf-8'), re.M)
            run = subprocess.run(['node', '--input-type=module' if module else '--input-type=commonjs', '--check', '-'], input=f.read_bytes(), capture_output=True)
            if run.returncode:
                lines = [l for l in run.stderr.decode('utf-8', 'replace').splitlines() if 'Error' in l]
                bad.append(f'site/{f.name} has a coding mistake: {lines[0] if lines else "node could not read it"}')
    return bad


# ---------------------------------------------------------------- photos

def pillow():
    try:
        from PIL import Image, ImageCms, ImageOps
    except ImportError:
        raise Problem('Working with photos needs Pillow. Run: pip install -r tools/requirements.txt')
    try:
        import pillow_heif
        pillow_heif.register_heif_opener()
    except ImportError:
        pass
    return Image, ImageCms, ImageOps


def open_photo(path):
    """A photo the right way up, in web colors, with nothing the camera wrote into it."""
    Image, ImageCms, ImageOps = pillow()
    try:
        im = Image.open(path)
        im.load()
    except FileNotFoundError:
        raise Problem(f'There is no file at {path}.')
    except Exception:
        extra = ' iPhone HEIC photos need one more package: pip install pillow-heif' if str(path).lower().endswith(('.heic', '.heif')) else ''
        raise Problem(f'{path} could not be opened as a picture.{extra}')
    im, profile = ImageOps.exif_transpose(im), im.info.get('icc_profile')
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        im = Image.alpha_composite(Image.new('RGBA', im.size, 'white'), im)
    if profile and im.mode in ('RGB', 'RGBA', 'CMYK', 'L'):
        try:
            im = ImageCms.profileToProfile(im.convert('RGB') if im.mode == 'RGBA' else im, ImageCms.ImageCmsProfile(io.BytesIO(profile)), ImageCms.createProfile('sRGB'), outputMode='RGB')
        except ImageCms.PyCMSError:
            pass
    clean = Image.new('RGB', im.size)
    clean.paste(im.convert('RGB'))
    return clean


def fingerprint(im):
    small = list(im.convert('L').resize((9, 8)).tobytes())
    return [small[r * 9 + c] > small[r * 9 + c + 1] for r in range(8) for c in range(8)]


def guess_color(im):
    """Which filter a photo most likely belongs under. A suggestion only."""
    import colorsys
    weight = dict.fromkeys(COLORS, 0)
    small = im.resize((40, 40)).tobytes()
    for i in range(0, len(small), 3):
        h, s, v = colorsys.rgb_to_hsv(*(c / 255 for c in small[i:i + 3]))
        h *= 360
        if v < .22:
            weight['Dark'] += .7
        elif s < .16:
            weight['White' if v > .62 else 'Dark'] += 1
        elif h < 18 or h > 335:
            weight['Red'] += s
        elif h < 48 and s < .55:
            weight['Earth'] += 1
        elif h < 68:
            weight['Yellow' if v > .5 else 'Earth'] += s
        elif h < 165:
            weight['Green'] += s
        else:
            weight['Blue'] += s
    return max(weight, key=weight.get)


def ask(label, given, hint=''):
    if given:
        return given.strip()
    if not sys.stdin.isatty():
        return ''
    return input(f'{label}{f" [{hint}]" if hint else ""}: ').strip() or hint


def add(a):
    im = open_photo(a.photo)
    photos = read('photos.json')
    byname = {p['name']: p for p in photos}
    Image, _, _ = pillow()
    mark, twins = fingerprint(im), []
    for p in photos:
        file = SITE / 'th' / f'{p["name"]}.jpg'
        if file.is_file() and p['name'] != a.name and sum(x != y for x, y in zip(mark, fingerprint(Image.open(file)))) <= 6:
            twins.append(p['name'])
    if twins and not a.replace:
        print(f'This looks like a photo that is already on the site: {", ".join(twins)}.')
        if not a.anyway:
            raise Problem('Nothing was added. If it really is a different photo, run it again with --anyway.')

    name = ask('Short name, one or two words', a.name)
    name = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    if a.replace:
        if name not in byname:
            raise Problem(f'There is no photo called "{name}" to replace.')
        entry = byname[name]
    else:
        if name in byname:
            raise Problem(f'There is already a photo called "{name}". Choose another name, or add --replace to swap the picture and keep its words.')
        label = ask('Label shown under it in Every picture, about four words', a.label)
        alt = ask('What is in the photo, for people who cannot see it', a.alt)
        color = ask(f'Color group ({", ".join(COLORS)})', a.color, guess_color(im) if sys.stdin.isatty() else '') or guess_color(im)
        if not (name and label and alt):
            raise Problem('A photo needs --name, --label and --alt. See docs/photos.md for how to write them.')
        if color.capitalize() not in COLORS:
            raise Problem(f'"{color}" is not one of the color groups: {", ".join(COLORS)}.')
        entry = dict(name=name, label=label, color=color.capitalize(), alt=alt)
        if a.credit:
            entry['credit'] = a.credit
        if a.focus:
            entry['focus'] = a.focus
        at = 0 if a.first else [p['name'] for p in photos].index(a.after) + 1 if a.after in byname else len([p for p in photos if p.get('index', True)])
        photos.insert(at, entry)

    big, small = im.copy(), im.copy()
    big.thumbnail(BIG, Image.LANCZOS)
    small.thumbnail(THUMB, Image.LANCZOS)
    big.save(SITE / 'img' / f'{name}.jpg', quality=82, progressive=True, optimize=True)
    small.save(SITE / 'th' / f'{name}.jpg', quality=80, optimize=True)
    entry['size'] = list(big.size)
    save('photos.json', photos)
    write(SITE / 'index.html', build())

    print(f'{"Replaced" if a.replace else "Added"} "{name}", {big.size[0]} x {big.size[1]} pixels.')
    if max(big.size) < SOFT:
        print(f'It is small, so it will look soft as a full page. Ask for the original file, or use it in a small picture.')
    if not a.replace:
        guess = '' if a.color else ' That color is a guess: change it in source/photos.json if it is wrong.'
        print(f'It is in Every picture, under {entry["color"]}, and in the collage shuffle.{guess}')
        print('To give it a page of its own, see docs/pages.md.')
    print('Next: python tools/blu.py check')


def places(name):
    """Every place a photo is used, as sentences."""
    out, issue = [], read('issue.json')
    uses = lambda page: name in (page.get('photo'), page.get('wide'), page.get('picture')) or any(p['photo'] == name for p in page.get('four', []))
    if any(uses(p) for p in issue['front']):
        out.append('a page before the first chapter (source/issue.json)')
    for c in issue['chapters']:
        if c['photo'] == name:
            out.append(f'the contents entry for "{c["name"]}" (source/issue.json)')
        for s in c['stories']:
            count = sum(uses(p) for p in s['pages'])
            if count:
                out.append(f'the story "{s["title"]}"{f", {count} pages" if count > 1 else ""} (source/issue.json)')
    for file, what in (('looks.json', 'Head to toe'), ('scenes.json', 'Setting the scene'), ('round.json', 'In the round')):
        out += [f'{what}: "{e["name"]}" (source/{file})' for e in read(file) if e['photo'] == name]
    table = read('collage.json')
    out += [f'The cutting table on a {k} (source/collage.json)' for k in ('computer', 'phone') if any(r.get('photo') == name for r in table[k])]
    for f in sorted([*(SOURCE / 'parts').glob('*.html'), SOURCE / 'page.html', *SITE.glob('*.js'), SITE / 'magazine.css']):
        if re.search(rf'(img|th)/{re.escape(name)}\.jpg', f.read_text('utf-8')):
            out.append(str(f.relative_to(ROOT)).replace('\\', '/'))
    return out


def where(a):
    photos = {p['name']: p for p in read('photos.json')}
    if a.name not in photos:
        near = [n for n in photos if a.name.lower() in n or a.name.lower() in photos[n]['label'].lower()]
        raise Problem(f'There is no photo called "{a.name}".' + (f' Did you mean: {", ".join(near)}?' if near else ''))
    p, found = photos[a.name], places(a.name)
    print(f'{a.name}: {p["label"]}')
    if p.get('index', True):
        found.insert(0, 'Every picture (source/photos.json)')
    for line in found:
        print('  -', line)


def remove(a):
    photos = read('photos.json')
    if a.name not in [p['name'] for p in photos]:
        raise Problem(f'There is no photo called "{a.name}".')
    used = places(a.name)
    if used:
        raise Problem(f'"{a.name}" is still used in:\n  - ' + '\n  - '.join(used) + '\nPut another photo there, or take the page out, then run this again.')
    save('photos.json', [p for p in photos if p['name'] != a.name])
    for folder in ('img', 'th'):
        (SITE / folder / f'{a.name}.jpg').unlink(missing_ok=True)
    write(SITE / 'index.html', build())
    left = [f'site/{f}' for f in (f'img/fig-{a.name}.webp', f'cut/p-{a.name}.webp') if (SITE / f).is_file()]
    print(f'Removed "{a.name}".')
    if left:
        print(f'Cut-outs made from it are still here: {", ".join(left)}')
    print('If it was ever pushed to GitHub, the older versions there still have it.')


# ---------------------------------------------------------------- looking at it

def server(port=0, host='127.0.0.1', folder=SITE):
    from functools import partial
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

    class Quiet(SimpleHTTPRequestHandler):
        extensions_map = {**SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'}

        def end_headers(self):
            self.send_header('Cache-Control', 'no-store')
            super().end_headers()

        def log_message(self, *_):
            pass

    return ThreadingHTTPServer((host, port), partial(Quiet, directory=str(folder)))


def serve(a):
    s = server(a.port, '0.0.0.0' if a.phone else '127.0.0.1')
    print(f'The site is at http://localhost:{a.port}')
    if a.phone:
        import socket
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as k:
            k.connect(('10.255.255.255', 1))
            print(f'On a phone on the same Wi-Fi: http://{k.getsockname()[0]}:{a.port}')
    print('Press Ctrl+C to stop.')
    try:
        s.serve_forever()
    except KeyboardInterrupt:
        pass


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding='utf-8', errors='replace')
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='job', required=True, metavar='JOB')
    q = sub.add_parser('add', help='put a new photo on the site')
    q.add_argument('photo', type=Path, help='the picture file')
    q.add_argument('--name', default='', help='short name used for its files, like velvet or red-cape')
    q.add_argument('--label', default='', help='what Every picture calls it, about four words')
    q.add_argument('--alt', default='', help='one sentence for people who cannot see it')
    q.add_argument('--color', default='', help=f'one of {", ".join(COLORS)}. Guessed if left out')
    q.add_argument('--credit', default='', help='who made it, shown in the picture viewer')
    q.add_argument('--focus', default='', help='the part to keep in view when it is cropped, like "50%% 20%%"')
    q.add_argument('--first', action='store_true', help='put it first in Every picture instead of last')
    q.add_argument('--after', default='', metavar='NAME', help='put it after this photo in Every picture')
    q.add_argument('--replace', action='store_true', help='swap the picture of a photo that is already there')
    q.add_argument('--anyway', action='store_true', help='add it even if it looks like one that is already there')
    q.set_defaults(run=add)
    q = sub.add_parser('where', help='list every place a photo is used')
    q.add_argument('name')
    q.set_defaults(run=where)
    q = sub.add_parser('remove', help='take a photo off the site')
    q.add_argument('name')
    q.set_defaults(run=remove)
    q = sub.add_parser('build', help='make site/index.html from source/')
    q.set_defaults(run=lambda a: (write(SITE / 'index.html', build()), print('Made site/index.html. Next: python tools/blu.py check')))
    q = sub.add_parser('check', help='find mistakes before visitors do')

    def run_check(a):
        bad = check()
        for line in bad:
            print('-', line)
        print(f'{len(bad)} to fix.' if bad else 'Everything checks out.')
        sys.exit(1 if bad else 0)
    q.set_defaults(run=run_check)
    q = sub.add_parser('serve', help='look at the site on this computer')
    q.add_argument('--port', type=int, default=8490)
    q.add_argument('--phone', action='store_true', help='also let a phone on the same Wi-Fi open it')
    q.set_defaults(run=serve)
    a = p.parse_args()
    try:
        a.run(a)
    except Problem as e:
        sys.exit(str(e))


if __name__ == '__main__':
    main()
