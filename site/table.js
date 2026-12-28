// The cutting table: a collage of her photos cut into shapes, and a scrapbook page people make themselves.
{
  const $ = i => document.getElementById(i),
    phone = matchMedia('not all and (min-width:900px) and (min-aspect-ratio:11/10)');
  const svg = (w, h, p) =>
    `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${p.replace(/'/g, '"')}</svg>`)}')`;
  const ring = (n, a, b, f) => Array.from({ length: n }, (_, i) => f((i / n) * Math.PI * 2, i % 2 ? a : b));
  const zig = (nx, ny, d) => {
    const P = [];
    for (let i = 0; i < nx * 2; i++) P.push([(i / nx) * 50, i % 2 ? d : 0]);
    for (let i = 0; i < ny * 2; i++) P.push([100 - (i % 2 ? d : 0), (i / ny) * 50]);
    for (let i = 0; i < nx * 2; i++) P.push([100 - (i / nx) * 50, 100 - (i % 2 ? d : 0)]);
    for (let i = 0; i < ny * 2; i++) P.push([i % 2 ? d : 0, 100 - (i / ny) * 50]);
    return P;
  };
  const poly = P => 'polygon(' + P.map(p => p.map(v => v.toFixed(2) + '%').join(' ')).join() + ')';
  const HEART = 'M50 96C20 72 2 53 2 30C2 13 14 3 28 3C38 3 46 9 50 18C54 9 62 3 72 3C86 3 98 13 98 30C98 53 80 72 50 96Z';
  const SPADE =
    'M50 2C62 22 98 38 98 62C98 78 84 86 72 82C64 80 58 75 54 69C55 82 60 92 68 98H32C40 92 45 82 46 69C42 75 36 80 28 82C16 86 2 78 2 62C2 38 38 22 50 2Z';
  const stamp = (() => {
    let c = '';
    for (let i = 0; i <= 10; i++) for (const y of [0, 100]) c += `<ellipse cx='${i * 10}' cy='${y}' rx='3' ry='2.4'/>`;
    for (let i = 0; i <= 13; i++) for (const x of [0, 100]) c += `<ellipse cx='${x}' cy='${i * 7.69}' rx='3' ry='2.4'/>`;
    return svg(
      100,
      100,
      `<mask id='m'><rect width='100' height='100' fill='#fff'/>${c}</mask><rect width='100' height='100' mask='url(#m)'/>`
    );
  })();
  const mask = m => `-webkit-mask:${m} 0 0/100% 100% no-repeat;mask:${m} 0 0/100% 100% no-repeat`;
  const SHAPE = {
    circle: 'border-radius:50%',
    pill: 'border-radius:999px',
    arch: 'border-radius:999px 999px 0 0',
    drop: 'border-radius:50% 50% 50% 0',
    plain: '',
    heart: mask(svg(100, 98, `<path d='${HEART}'/>`)),
    spade: mask(svg(100, 100, `<path d='${SPADE}'/>`)),
    diamond: 'clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%)',
    button: mask(
      svg(
        100,
        100,
        `<path fill-rule='evenodd' d='M50 0a50 50 0 1 0 .1 0ZM38 31a7 7 0 1 1-.1 0ZM62 31a7 7 0 1 1-.1 0ZM38 55a7 7 0 1 1-.1 0ZM62 55a7 7 0 1 1-.1 0Z'/>`
      )
    ),
    burst: 'clip-path:' + poly(ring(32, 42, 50, (a, r) => [50 + Math.sin(a) * r, 50 - Math.cos(a) * r])),
    pinked: 'clip-path:' + poly(zig(16, 13, 2.6)),
    tall: 'clip-path:' + poly(zig(6, 20, 2)),
    stamp: mask(stamp)
  };

  // the collage. Its layout is COLLAGE, from source/collage.json: [photo or cut-out, shape, left %, top %, width %, width over height, turn, object-position]
  const col = $('co-art');
  let dealt = null;
  const collage = () => {
    const A = phone.matches ? COLLAGE.tall : COLLAGE.wide;
    let n = 0;
    col.innerHTML = A.map(([k, s, x, y, w, ar, r, pos], i) => {
      if (!s) return `<img class="st" src="${asset(`cut/${k}.webp`)}" alt="" style="left:${x}%;top:${y}%;width:${w}%;--r:${r}deg;--d:${1 + (i % 3)}">`;
      const p = dealt ? dealt[n++ % dealt.length] : k,
        f = p === k ? pos : COLLAGE.focus[p] || '50% 25%';
      return `<button class="sh" data-k="${p}" aria-label="Open picture" style="left:${x}%;top:${y}%;width:${w}%;aspect-ratio:${ar};--r:${r}deg;--d:${(i % 3) * 0.4}"><img loading="lazy" src="${asset(`img/${p}.jpg`)}" alt="" style="object-position:${f};${SHAPE[s]}"></button>`;
    }).join('');
  };
  collage();
  phone.addEventListener('change', collage);
  $('co-mix').onclick = () => {
    dealt = [...COLLAGE.deal].sort(() => Math.random() - 0.5);
    collage();
    col.classList.remove('deal');
    col.offsetWidth;
    col.classList.add('deal');
  };
  col.onclick = e => {
    const b = e.target.closest('.sh');
    if (b) window.openPicture?.(b.dataset.k);
  };
  $('collage').addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const b = $('collage').getBoundingClientRect();
    col.style.setProperty('--mx', (e.clientX - b.x) / b.width - 0.5);
    col.style.setProperty('--my', (e.clientY - b.y) / b.height - 0.5);
  });

  // the scrapbook. An item is {t: piece p, fabric f, letter l or trim x, k, x, y, w, r, m mirrored}; sizes are fractions of the paper's width
  const AR = 0.76,
    board = $('sb'),
    bits = $('sb-bits'),
    store = {
      get(k) {
        try {
          return JSON.parse(localStorage.getItem(k));
        } catch {
          return null;
        }
      },
      set(k, v) {
        try {
          localStorage.setItem(k, JSON.stringify(v));
        } catch {}
      }
    };
  const PIECES = CUTOUTS.pieces,
    PEOPLE = CUTOUTS.people; // [file, name, size], from source/cutouts.json
  const CUTS = [
    ['pinked', 'Square'],
    ['round', 'Circle'],
    ['strip', 'Strip'],
    ['heart', 'Heart'],
    ['flag', 'Triangle'],
    ['torn', 'Torn'],
    ['burst', 'Star']
  ];
  const TRIMS = [
    ['tape', 'Tape', 0.26],
    ['pin-r', 'Red pin', 0.14],
    ['pin-b', 'Blue pin', 0.14],
    ['heartpin', 'Heart pin', 0.1],
    ['safety', 'Safety pin', 0.15],
    ['button-r', 'Red button', 0.08],
    ['button-k', 'Black button', 0.08],
    ['button-w', 'Pearl button', 0.08],
    ['stitch-w', 'White stitches', 0.4],
    ['stitch-r', 'Red stitches', 0.4],
    ['thread', 'Loose thread', 0.4],
    ['bow', 'Black bow', 0.2],
    ['bow-g', 'Green bow', 0.2],
    ['arrow', 'Arrow', 0.2]
  ];
  const PAPERS = ['#ffffff', '#f3ead9', '#c9a87c', '#1437c4', '#c42a1c', '#e7b52c', '#eec5cd', '#14514b', '#101012'];
  let cut = 'pinked',
    tab = 'Pieces',
    items = [],
    paper = '#ffffff',
    head = true,
    sel = null,
    past = [],
    uid = 1;

  // everything that is not a photo cut-out is drawn once on a small canvas
  const cache = new Map(),
    W = 420;
  const drawn = async it => {
    const key = JSON.stringify([it.t, it.k, it.c, it.q]);
    if (cache.has(key)) return cache.get(key);
    const c = document.createElement('canvas'),
      g = c.getContext('2d');
    let w = W,
      h = W;
    if (it.t === 'f') {
      const im = await Cloth.get(it.k, 512),
        r = Cloth.rnd((it.q || 1) * 977),
        P = [];
      if (it.c === 'strip') {
        w = 460;
        h = 120;
      }
      c.width = w;
      c.height = h;
      g.beginPath();
      if (it.c === 'round') g.arc(w / 2, h / 2, w / 2 - 6, 0, 7);
      else if (it.c === 'heart') {
        g.save();
        g.scale(w / 100, h / 98);
        const p = new Path2D(HEART),
          q = new Path2D();
        q.addPath(p, new DOMMatrix().scale(w / 100, h / 98));
        g.restore();
        c._p = q;
      } else if (it.c === 'burst')
        ring(36, w * 0.43, w * 0.49, (a, s) => [w / 2 + Math.sin(a) * s, h / 2 - Math.cos(a) * s]).forEach((p, i) =>
          g[i ? 'lineTo' : 'moveTo'](...p)
        );
      else if (it.c === 'torn') {
        const e = 26;
        for (let i = 0; i <= 34; i++) P.push([(i / 34) * w, 6 + r() * 14]);
        for (let i = 0; i <= e; i++) P.push([w - 5 - r() * 12, (i / e) * h]);
        for (let i = 0; i <= 34; i++) P.push([w - (i / 34) * w, h - 8 - r() * 22]);
        for (let i = 0; i <= e; i++) P.push([5 + r() * 12, h - (i / e) * h]);
        P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p));
      } else if (it.c === 'flag') {
        const n = 17;
        for (let i = 0; i <= n * 2; i++) P.push([(i / (n * 2)) * w, i % 2 ? 11 : 0]);
        for (let i = 1; i <= n * 2; i++) {
          const f = i / (n * 2);
          P.push([w - (f * w) / 2 - (i % 2 ? 10 : 0), f * h]);
        }
        for (let i = 1; i < n * 2; i++) {
          const f = i / (n * 2);
          P.push([w / 2 - (f * w) / 2 + (i % 2 ? 10 : 0), h - f * h]);
        }
        P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p));
      } else
        zig(it.c === 'strip' ? 24 : 18, it.c === 'strip' ? 6 : 18, it.c === 'strip' ? 0 : 3).forEach((p, i) => {
          const y = it.c === 'strip' && i % 2 ? (p[1] < 50 ? 9 : 91) : p[1];
          g[i ? 'lineTo' : 'moveTo']((p[0] / 100) * w, (y / 100) * h);
        });
      g.closePath();
      g.save();
      c._p ? g.clip(c._p) : g.clip();
      const p = g.createPattern(im, 'repeat');
      p.setTransform(
        new DOMMatrix()
          .translate(r() * 300, r() * 300)
          .rotate(r() * 50 - 25)
          .scale(0.62)
      );
      g.fillStyle = p;
      g.fillRect(0, 0, w, h);
      const s = g.createLinearGradient(0, 0, w, h);
      s.addColorStop(0, '#fff2');
      s.addColorStop(0.5, '#0000');
      s.addColorStop(1, '#0003');
      g.fillStyle = s;
      g.fillRect(0, 0, w, h);
      g.restore();
    } else if (it.t === 'l') {
      const im = await Cloth.get(it.c, 512);
      c.width = 400;
      c.height = 440;
      g.font = '700 400px "Bodoni Moda",Didot,serif';
      g.textAlign = 'center';
      const m = g.measureText(it.k),
        wd = Math.ceil(m.width) + 50;
      c.width = wd;
      g.font = '700 400px "Bodoni Moda",Didot,serif';
      g.textAlign = 'center';
      const y = 350;
      g.lineJoin = 'round';
      g.lineWidth = 34;
      g.strokeStyle = '#fff';
      g.strokeText(it.k, wd / 2, y);
      const o = document.createElement('canvas');
      o.width = wd;
      o.height = 440;
      const q = o.getContext('2d');
      q.font = g.font;
      q.textAlign = 'center';
      q.lineWidth = 7;
      q.lineJoin = 'round';
      q.strokeText(it.k, wd / 2, y);
      q.fillText(it.k, wd / 2, y);
      q.globalCompositeOperation = 'source-in';
      const p = q.createPattern(im, 'repeat');
      p.setTransform(new DOMMatrix().rotate(((it.q || 0) % 40) - 20).scale(0.6));
      q.fillStyle = p;
      q.fillRect(0, 0, wd, 440);
      g.drawImage(o, 0, 0);
    } else {
      const [k, v] = it.k.split('-'),
        C = { r: '#c42a1c', b: '#1437c4', k: '#17171a', w: '#f4efe6', g: '#5f8a52' }[v] || '#17171a';
      if (k === 'tape') {
        c.width = 460;
        c.height = 120;
        g.fillStyle = '#f0e3bfd0';
        g.beginPath();
        for (let i = 0; i <= 14; i++) g.lineTo(i % 2 ? 9 : 0, (i / 14) * 120);
        for (let i = 14; i >= 0; i--) g.lineTo(460 - (i % 2 ? 9 : 0), (i / 14) * 120);
        g.fill();
        g.fillStyle = '#fff3';
        g.fillRect(0, 20, 460, 16);
      }
      if (k === 'pin' || k === 'heartpin') {
        c.width = 300;
        c.height = k === 'pin' ? 60 : 100;
        const y = c.height / 2,
          s = g.createLinearGradient(0, y - 4, 0, y + 4);
        s.addColorStop(0, '#fff');
        s.addColorStop(1, '#6b6b70');
        g.fillStyle = s;
        g.beginPath();
        g.moveTo(30, y - 3.5);
        g.lineTo(298, y);
        g.lineTo(30, y + 3.5);
        g.fill();
        if (k === 'pin') {
          const b = g.createRadialGradient(24, y - 9, 2, 28, y, 24);
          b.addColorStop(0, '#fff');
          b.addColorStop(0.25, C);
          b.addColorStop(1, '#0008');
          g.fillStyle = C;
          g.beginPath();
          g.arc(28, y, 23, 0, 7);
          g.fill();
          g.globalAlpha = 0.7;
          g.fillStyle = b;
          g.fill();
        } else {
          g.save();
          g.translate(92, 3);
          g.rotate(Math.PI / 2);
          g.scale(0.92, 0.92);
          g.fillStyle = '#c42a1c';
          g.fill(new Path2D(HEART));
          g.fillStyle = '#fff6';
          g.beginPath();
          g.ellipse(28, 24, 9, 13, 0.6, 0, 7);
          g.fill();
          g.restore();
        }
      }
      if (k === 'safety') {
        c.width = 340;
        c.height = 130;
        g.lineWidth = 9;
        g.lineCap = 'round';
        for (const [d, col] of [
          [2, '#6d6d72'],
          [0, '#e9e9ee']
        ]) {
          g.strokeStyle = col;
          g.beginPath();
          g.moveTo(292, 34 + d);
          g.lineTo(62, 30 + d);
          g.bezierCurveTo(4, 26 + d, 4, 104 + d, 62, 100 + d);
          g.bezierCurveTo(86, 98 + d, 84, 66 + d, 62, 68 + d);
          g.moveTo(62, 100 + d);
          g.lineTo(296, 98 + d);
          g.stroke();
        }
        const s = g.createLinearGradient(280, 0, 334, 0);
        s.addColorStop(0, '#f4f4f8');
        s.addColorStop(1, '#8c8c92');
        g.fillStyle = s;
        g.beginPath();
        g.roundRect(278, 18, 56, 94, 24);
        g.fill();
      }
      if (k === 'button') {
        c.width = c.height = 200;
        const s = g.createRadialGradient(70, 60, 10, 100, 100, 100);
        s.addColorStop(0, '#fff');
        s.addColorStop(0.2, C);
        s.addColorStop(1, C);
        g.fillStyle = C;
        g.beginPath();
        g.arc(100, 100, 98, 0, 7);
        g.fill();
        g.globalAlpha = 0.55;
        g.fillStyle = s;
        g.fill();
        g.globalAlpha = 1;
        g.lineWidth = 7;
        g.strokeStyle = '#0004';
        g.beginPath();
        g.arc(100, 100, 76, 0, 7);
        g.stroke();
        g.globalCompositeOperation = 'destination-out';
        for (const [x, y] of [
          [80, 80],
          [120, 80],
          [80, 120],
          [120, 120]
        ]) {
          g.beginPath();
          g.arc(x, y, 10, 0, 7);
          g.fill();
        }
        g.globalCompositeOperation = 'source-over';
        g.lineWidth = 8;
        g.strokeStyle = v === 'w' ? '#c42a1c' : '#f4efe6';
        g.beginPath();
        g.moveTo(80, 80);
        g.lineTo(120, 120);
        g.moveTo(120, 80);
        g.lineTo(80, 120);
        g.stroke();
      }
      if (k === 'stitch') {
        c.width = 560;
        c.height = 30;
        g.lineWidth = 9;
        g.lineCap = 'round';
        g.setLineDash([34, 24]);
        g.strokeStyle = '#0005';
        g.beginPath();
        g.moveTo(12, 18);
        g.lineTo(548, 18);
        g.stroke();
        g.strokeStyle = C;
        g.beginPath();
        g.moveTo(12, 14);
        g.lineTo(548, 14);
        g.stroke();
      }
      if (k === 'thread') {
        c.width = 560;
        c.height = 200;
        g.lineWidth = 5;
        g.strokeStyle = '#c42a1c';
        g.beginPath();
        g.moveTo(6, 120);
        g.bezierCurveTo(120, -40, 170, 260, 250, 110);
        g.bezierCurveTo(300, 10, 210, -10, 220, 90);
        g.bezierCurveTo(240, 240, 400, 140, 420, 70);
        g.bezierCurveTo(440, 0, 520, 60, 552, 160);
        g.stroke();
      }
      if (k === 'bow') {
        c.width = 420;
        c.height = 300;
        const f = (P, d) => {
          const s = g.createLinearGradient(0, 0, 420, 200);
          const B = v ? ['#9dbb86', '#4f7a45', '#89a873'] : ['#4a4a52', '#0c0c0f', '#33333a'];
          B.forEach((b, i) => s.addColorStop(i / 2, b));
          g.fillStyle = s;
          g.fill(new Path2D(P));
          g.strokeStyle = '#0005';
          g.lineWidth = 2;
          g.stroke(new Path2D(P));
        };
        f('M200 118C150 170 120 230 96 292L132 270L154 298C176 230 200 170 216 126Z');
        f('M220 118C262 170 290 226 318 288L278 272L262 298C246 230 226 170 206 126Z');
        f('M208 104C150 20 60 0 24 34C-4 64 14 150 44 164C90 184 160 140 208 116Z');
        f('M212 104C270 20 360 0 396 34C424 64 406 150 376 164C330 184 260 140 212 116Z');
        f('M186 82C200 74 222 74 236 82C244 100 244 124 236 140C222 150 200 150 186 140C178 124 178 100 186 82Z');
      }
      if (k === 'arrow') {
        c.width = 320;
        c.height = 180;
        g.lineWidth = 8;
        g.lineCap = g.lineJoin = 'round';
        g.strokeStyle = '#1437c4';
        g.beginPath();
        g.moveTo(12, 150);
        g.bezierCurveTo(60, 20, 200, 10, 292, 92);
        g.moveTo(236, 98);
        g.lineTo(296, 96);
        g.lineTo(290, 34);
        g.stroke();
      }
    }
    cache.set(key, c);
    return c;
  };
  const image = async it => {
    if (it.t !== 'p') return drawn(it);
    const i = new Image();
    i.src = asset(`cut/${it.k}.webp`);
    await i.decode().catch(() => {});
    return i;
  };
  const label = it =>
    it.t === 'p'
      ? [...PIECES, ...PEOPLE].find(p => p[0] === it.k)[1]
      : it.t === 'f'
        ? Cloth.look(it.k).name + ' swatch'
        : it.t === 'l'
          ? 'Letter ' + it.k
          : TRIMS.find(t => t[0] === it.k)[1];
  const snap = () => JSON.stringify({ items: items.map(({ el, ...o }) => o), paper, head });
  const keep = () => {
    store.set('blu-scrapbook', JSON.parse(snap()));
    $('sb-undo').disabled = !past.length;
  };
  const mark = () => {
    past.push(snap());
    if (past.length > 40) past.shift();
  };
  const place = it => {
    const e = it.el;
    e.style.left = it.x * 100 + '%';
    e.style.top = it.y * 100 + '%';
    e.style.width = it.w * 100 + '%';
    e.style.transform = `translate(-50%,-50%) rotate(${it.r}deg)`;
    e.firstChild.style.transform = it.m ? 'scaleX(-1)' : '';
    e.style.setProperty('--inv', -it.r + 'deg');
  };
  const choose = it => {
    sel = it;
    for (const o of items) o.el.classList.toggle('on', o === it);
    $('sb-tools').hidden = !it;
  };
  const mount = async it => {
    const e = document.createElement('div');
    e.className = 'it ' + it.t;
    e.tabIndex = 0;
    e.setAttribute('role', 'button');
    e.setAttribute('aria-label', label(it));
    it.el = e;
    const pic = await image(it);
    if (pic instanceof HTMLCanvasElement) {
      const c = document.createElement('canvas');
      c.width = pic.width;
      c.height = pic.height;
      c.getContext('2d').drawImage(pic, 0, 0);
      e.append(c);
    } else e.append(pic);
    e.insertAdjacentHTML('beforeend', '<i class="h" aria-hidden="true"></i>');
    e._it = it;
    place(it);
    return e;
  };
  const back = async () => {
    board.style.background = '';
    board.querySelector('.bg').style.cssText = paper[0] === '#' ? `background:${paper}` : '';
    if (paper[0] !== '#') {
      const c = await Cloth.get(paper, 512);
      board.querySelector('.bg').style.background = `url(${c.toDataURL('image/jpeg', 0.8)}) 0 0/46%`;
    }
    const dark = ['#1437c4', '#c42a1c', '#14514b', '#101012'].includes(paper);
    board.classList.toggle('dark', dark || paper[0] !== '#');
    board.querySelector('.mh').hidden = !head;
  };
  const redraw = async () => {
    const layer = board.querySelector('.items'),
      E = await Promise.all(items.map(mount));
    layer.replaceChildren(...E);
    choose(null);
    back();
  };
  const load = s => {
    items = s.items;
    paper = s.paper;
    head = s.head;
    uid = Math.max(0, ...items.map(i => i.id || 0)) + 1;
    return redraw();
  };
  const add = async (o, at) => {
    mark();
    const it = {
      id: uid++,
      x: 0.5 + (Math.random() - 0.5) * 0.3,
      y: 0.52 + (Math.random() - 0.5) * 0.3,
      w: 0.3,
      r: (Math.random() * 16 - 8) | 0,
      ...o,
      ...at
    };
    items.push(it);
    board.querySelector('.items').append(await mount(it));
    choose(it);
    it.el.classList.add('new');
    it.el.focus({ preventScroll: true });
    keep();
  };

  // moving, turning and sizing: one finger drags, the corner or two fingers turn and size
  const pts = new Map();
  let act = null;
  const pos = e => {
    const b = board.getBoundingClientRect();
    return [(e.clientX - b.x) / b.width, (e.clientY - b.y) / b.height / 1, b];
  };
  const polar = (it, e) => {
    const [x, y] = pos(e),
      dx = x - it.x,
      dy = (y - it.y) / AR;
    return [Math.hypot(dx, dy), (Math.atan2(dy, dx) * 180) / Math.PI];
  };
  board.addEventListener('pointerdown', e => {
    const el = e.target.closest('.it');
    if (e.target.closest('button')) return;
    pts.set(e.pointerId, e);
    if (pts.size === 2 && sel) {
      const [a, b] = [...pts.values()];
      act = {
        two: 1,
        d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        a: Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX),
        w: sel.w,
        r: sel.r
      };
      return;
    }
    if (!el) {
      choose(null);
      return;
    }
    e.preventDefault();
    el.focus({ preventScroll: true });
    const it = el._it;
    if (sel !== it) choose(it);
    board.setPointerCapture(e.pointerId);
    mark();
    const [x, y] = pos(e);
    if (e.target.classList.contains('h')) {
      const [d, a] = polar(it, e);
      act = { turn: 1, d, a, w: it.w, r: it.r };
    } else act = { x: it.x - x, y: it.y - y };
  });
  board.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !act || !sel) return;
    pts.set(e.pointerId, e);
    act.moved = 1;
    if (act.two) {
      const [a, b] = [...pts.values()];
      if (!b) return;
      sel.w = Math.max(0.04, Math.min(1.6, (act.w * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)) / act.d));
      sel.r = act.r + ((Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) - act.a) * 180) / Math.PI;
    } else if (act.turn) {
      const [d, a] = polar(sel, e);
      sel.w = Math.max(0.04, Math.min(1.6, (act.w * d) / act.d));
      sel.r = act.r + a - act.a;
    } else {
      const [x, y] = pos(e);
      sel.x = Math.max(-0.1, Math.min(1.1, x + act.x));
      sel.y = Math.max(-0.1, Math.min(1.1, y + act.y));
    }
    place(sel);
  });
  const up = e => {
    if (!pts.delete(e.pointerId)) return;
    if (act) {
      if (act.moved) keep();
      else if (!act.two) past.pop();
      act = null;
    }
    $('sb-undo').disabled = !past.length;
  };
  for (const t of ['pointerup', 'pointercancel']) board.addEventListener(t, up);
  const TOOL = {
    flip: it => {
      it.m = !it.m;
      place(it);
    },
    copy: it => {
      past.pop();
      const { el, id, ...o } = it;
      add({ ...o, x: it.x + 0.06, y: it.y + 0.05 });
    },
    front: it => {
      items.push(...items.splice(items.indexOf(it), 1));
      it.el.parentNode.append(it.el);
    },
    back: it => {
      items.unshift(...items.splice(items.indexOf(it), 1));
      it.el.parentNode.prepend(it.el);
    },
    bin: it => {
      items.splice(items.indexOf(it), 1);
      it.el.remove();
      choose(null);
    }
  };
  $('sb-tools').onclick = e => {
    const a = e.target.closest('button')?.dataset.a;
    if (a && sel) {
      mark();
      TOOL[a](sel);
      keep();
    }
  };
  board.addEventListener('keydown', e => {
    const it = e.target._it;
    if (!it) return;
    const d = {
      ArrowLeft: ['x', -0.02],
      ArrowRight: ['x', 0.02],
      ArrowUp: ['y', -0.02],
      ArrowDown: ['y', 0.02],
      '+': ['w', 0.02],
      '=': ['w', 0.02],
      '-': ['w', -0.02],
      '[': ['r', -5],
      ']': ['r', 5]
    }[e.key];
    if (d) {
      e.preventDefault();
      e.stopPropagation();
      mark();
      choose(it);
      it[d[0]] += d[1];
      it.w = Math.max(0.04, it.w);
      place(it);
      keep();
    } else if (/Delete|Backspace/.test(e.key)) {
      e.preventDefault();
      mark();
      TOOL.bin(it);
      keep();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      choose(it);
    }
  });

  // the tray
  const thumb = async (b, o) => {
    const c = await drawn(o);
    const t = document.createElement('canvas'),
      k = 104 / Math.max(c.width, c.height);
    t.width = c.width * k;
    t.height = c.height * k;
    t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
    b.append(t);
  };
  const tile = (name, fn) => {
    const b = document.createElement('button');
    b.setAttribute('aria-label', name);
    b.title = name;
    b.onclick = fn;
    bits.append(b);
    return b;
  };
  const mixes = () => store.get('blu-mixes') || [];
  const show = t => {
    tab = t;
    [...$('sb-tabs').children].forEach(b => b.setAttribute('aria-selected', b.textContent === t));
    bits.replaceChildren();
    bits.scrollTo(0, 0);
    $('sb-cuts').hidden = t !== 'Fabrics';
    bits.className = 'bits ' + t.toLowerCase();
    if (t === 'Pieces' || t === 'People')
      for (const [k, n, w] of t === 'Pieces' ? PIECES : PEOPLE)
        tile(n, () => add({ t: 'p', k, w })).innerHTML = `<img loading="lazy" src="${asset(`cut/${k}.webp`)}" alt="">`;
    if (t === 'Fabrics') {
      const m = tile('Piece two fabrics together', () => {
        const f = [...FABRICS]
            .sort(() => Math.random() - 0.5)
            .slice(0, 2 + ((Math.random() * 2) | 0))
            .map(f => f[0]),
          s = { how: MIXES[(Math.random() * 5) | 0][0], f, seed: (Math.random() * 1e6) | 0 };
        add({ t: 'f', k: s, c: cut, q: (Math.random() * 1e6) | 0, w: cut === 'strip' ? 0.5 : 0.36 });
      });
      m.className = 'say';
      m.textContent = 'Mix me one';
      for (const k of [...mixes(), ...FABRICS.map(f => f[0])])
        thumb(
          tile(Cloth.look(k).name, () => add({ t: 'f', k, c: cut, q: (Math.random() * 1e6) | 0, w: cut === 'strip' ? 0.5 : 0.32 })),
          { t: 'f', k, c: cut === 'strip' ? 'pinked' : cut, q: 3 }
        );
    }
    if (t === 'Letters')
      for (const k of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ&!?') {
        const b = tile('Letter ' + k, () => {
          const c = FABRICS[(Math.random() * FABRICS.length) | 0][0];
          add({ t: 'l', k, c, q: (Math.random() * 100) | 0, w: 0.2 });
        });
        b.textContent = k;
      }
    if (t === 'Trims')
      for (const [k, n, w] of TRIMS)
        thumb(
          tile(n, () => add({ t: 'x', k, w, ...(k === 'tape' ? { r: (Math.random() * 60 - 30) | 0 } : {}) })),
          { t: 'x', k }
        );
    if (t === 'Paper') {
      const h = tile('Masthead on or off', () => {
        mark();
        head = !head;
        back();
        keep();
        h.textContent = head ? 'Hide BLU' : 'Show BLU';
      });
      h.className = 'say';
      h.textContent = head ? 'Hide BLU' : 'Show BLU';
      for (const p of PAPERS)
        tile('Paper color', () => {
          mark();
          paper = p;
          back();
          keep();
        }).style.background = p;
      for (const [k, n] of FABRICS)
        tile(n + ' background', () => {
          mark();
          paper = k;
          back();
          keep();
        }).innerHTML = `<img loading="lazy" src="${asset(`fab/${k}.jpg`)}" alt="">`;
    }
  };
  $('sb-tabs').innerHTML = ['Pieces', 'People', 'Fabrics', 'Letters', 'Trims', 'Paper']
    .map(t => `<button role="tab">${t}</button>`)
    .join('');
  $('sb-tabs').onclick = e => {
    if (e.target.role === 'tab' || e.target.getAttribute('role') === 'tab') show(e.target.textContent);
  };
  $('sb-cuts').innerHTML = CUTS.map(([k, n]) => `<button data-k="${k}" aria-pressed="${k === cut}">${n}</button>`).join('');
  $('sb-cuts').onclick = e => {
    if (e.target.dataset.k) {
      cut = e.target.dataset.k;
      for (const b of $('sb-cuts').children) b.setAttribute('aria-pressed', b.dataset.k === cut);
      show('Fabrics');
    }
  };
  $('sb-undo').onclick = () => {
    if (past.length) load(JSON.parse(past.pop())).then(keep);
  };
  $('sb-clear').onclick = () => {
    mark();
    items = [];
    redraw();
    keep();
  };
  const pick = a => a[(Math.random() * a.length) | 0],
    any = () => pick(FABRICS)[0];
  $('sb-luck').onclick = () => {
    mark();
    const who = pick(PEOPLE),
      P = [...PIECES].sort(() => Math.random() - 0.5).slice(0, 3),
      J = () => Math.random() - 0.5,
      q = () => (Math.random() * 1e6) | 0;
    let i = uid;
    paper = Math.random() < 0.3 ? any() : pick(PAPERS);
    head = true;
    items = [
      {
        t: 'f',
        k: { how: pick(MIXES)[0], f: [any(), any()], seed: q() },
        c: pick(['pinked', 'torn', 'round', 'heart', 'burst']),
        w: 0.7,
        x: 0.5 + J() * 0.2,
        y: 0.56 + J() * 0.1
      },
      { t: 'f', k: any(), c: 'strip', w: 0.7, x: 0.5 + J() * 0.5, y: 0.3 + Math.random() * 0.6 },
      { t: 'p', k: who[0], w: who[2] * 1.35, x: 0.5 + J() * 0.1, y: 0.58 },
      ...P.map((p, n) => ({ t: 'p', k: p[0], w: p[2] * 0.72, x: [0.17, 0.84, 0.2][n] + J() * 0.08, y: [0.38, 0.5, 0.85][n] + J() * 0.1 })),
      { t: 'x', k: 'tape', w: 0.24, x: pick([0.17, 0.83]) + J() * 0.08, y: 0.34 },
      { t: 'x', k: pick(['pin-r', 'pin-b', 'heartpin', 'safety']), w: 0.13, x: 0.8 + J() * 0.1, y: 0.4 },
      { t: 'x', k: pick(['stitch-w', 'stitch-r', 'thread']), w: 0.4, x: 0.5 + J() * 0.6, y: 0.9 }
    ].map(o => ({ id: i++, r: (J() * 26) | 0, q: q(), ...o }));
    items[2].r = J() * 8;
    uid = i;
    redraw();
    keep();
  };
  const picture = async (w = 1520) => {
    // the finished page as one image
    const c = document.createElement('canvas'),
      h = Math.round(w / AR);
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (paper[0] === '#') {
      g.fillStyle = paper;
      g.fillRect(0, 0, w, h);
    } else {
      const p = g.createPattern(await Cloth.get(paper, 512), 'repeat');
      p.setTransform(new DOMMatrix().scale((w * 0.46) / 512));
      g.fillStyle = p;
      g.fillRect(0, 0, w, h);
    }
    const dark = board.classList.contains('dark');
    if (head) {
      g.fillStyle = dark ? '#fff' : '#1437c4';
      g.font = `600 ${w * 0.49}px "Bodoni Moda",serif`;
      g.textAlign = 'center';
      g.letterSpacing = -w * 0.0245 + 'px';
      g.fillText('BLU', w * 0.485, w * 0.435);
      g.letterSpacing = '0px';
      g.fillStyle = dark ? '#fff' : '#0b0b0c';
      g.font = `500 ${w * 0.025}px Jost,sans-serif`;
      g.textAlign = 'left';
      g.fillText('Oklahoma City', w * 0.045, w * 0.045);
      g.textAlign = 'right';
      g.fillText('The scrapbook issue', w * 0.955, w * 0.045);
    }
    for (const it of items) {
      const im = await image(it),
        iw = im.naturalWidth || im.width,
        ih = im.naturalHeight || im.height,
        W = it.w * w,
        H = (W * ih) / iw;
      g.save();
      g.translate(it.x * w, it.y * h);
      g.rotate((it.r * Math.PI) / 180);
      if (it.m) g.scale(-1, 1);
      g.shadowColor = '#0006';
      g.shadowBlur = w * 0.008;
      g.shadowOffsetY = w * 0.003;
      g.drawImage(im, -W / 2, -H / 2, W, H);
      g.restore();
    }
    return c;
  };
  $('sb-save').onclick = async () => {
    const b = $('sb-save');
    b.disabled = true;
    choose(null);
    try {
      const c = await picture();
      await window.keepPicture(c, 'blu-scrapbook.png', 'Your scrapbook page');
    } finally {
      b.disabled = false;
    }
  };
  const start = {
    paper: '#f3ead9',
    head: true,
    items: [
      { t: 'f', k: { how: 'patch', f: ['damask', 'paisley', 'gingham'], seed: 4 }, c: 'torn', q: 5, x: 0.52, y: 0.6, w: 0.82, r: -4 },
      { t: 'f', k: 'tape', c: 'strip', q: 2, x: 0.2, y: 0.88, w: 0.56, r: 9 },
      { t: 'p', k: 'p-flowers', x: 0.5, y: 0.6, w: 0.72, r: 0 },
      { t: 'p', k: 'heartfan', x: 0.16, y: 0.42, w: 0.24, r: -18 },
      { t: 'p', k: 'skate', x: 0.84, y: 0.84, w: 0.27, r: 10 },
      { t: 'x', k: 'tape', x: 0.84, y: 0.31, w: 0.24, r: 34 },
      { t: 'x', k: 'pin-b', x: 0.15, y: 0.31, w: 0.15, r: 62 },
      { t: 'p', k: 'yarn4', x: 0.9, y: 0.5, w: 0.13, r: 0 }
    ].map((o, i) => ({ id: i + 1, ...o }))
  };
  window.Scrap = { store, add: o => add(o), refresh: () => tab === 'Fabrics' && show('Fabrics') };
  let up1 = false;
  new IntersectionObserver(
    (E, o) => {
      if (E[0].isIntersecting && !up1) {
        up1 = true;
        o.disconnect();
        load(store.get('blu-scrapbook') || start).then(keep);
        show('Pieces');
      }
    },
    { root: $('mag'), rootMargin: '0px 100% 0px 100%' }
  ).observe(board);
}
