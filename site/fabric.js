// Blu's fabrics, each cut from one of her photos, and the mixer that pieces them into new cloth.
// id, name, how wide one repeat is on a body in metres, and how it takes light: r roughness, m metalness, b relief
const FABRICS = [
  ['tape', 'Measuring tape', 0.15, { r: 0.7, b: 0.9 }],
  ['cards', 'Playing cards', 0.24, { r: 0.38, b: 1.2 }],
  ['zipper', 'Zippers', 0.16, { r: 0.6, b: 1.4 }],
  ['patchwork', 'Patchwork plaid', 0.24, { r: 0.85, b: 0.7 }],
  ['gingham', 'Gingham', 0.16, { r: 0.85, b: 0.6 }],
  ['redcheck', 'Red check', 0.15, { r: 0.85, b: 0.7 }],
  ['paisley', 'Beaded paisley', 0.22, { r: 0.62, b: 1.1 }],
  ['jacquard', 'Jacquard', 0.18, { r: 0.5, m: 0.15, b: 1.3 }],
  ['brocade', 'Brocade', 0.2, { r: 0.38, m: 0.35, b: 0.8 }],
  ['damask', 'Teal damask', 0.22, { r: 0.5, m: 0.1, b: 0.9 }],
  ['rose', 'Rose print', 0.26, { r: 0.75, b: 0.4 }],
  ['horse', 'Painted horses', 0.3, { r: 0.45, b: 0.5 }],
  ['feather', 'Feathers', 0.2, { r: 0.8, b: 1.6 }],
  ['fur', 'Fur', 0.2, { r: 0.95, b: 1.8 }],
  ['moss', 'Moss yarn', 0.18, { r: 0.9, b: 2 }],
  ['leopard', 'Leopard', 0.14, { r: 0.32, b: 0.3 }],
  ['sequin', 'Sequins', 0.2, { r: 0.26, m: 0.75, b: 1.8 }],
  ['lace', 'Lace and beads', 0.26, { r: 0.7, b: 1.6 }],
  ['fishnet', 'Fishnet', 0.1, { r: 0.6, b: 0.8 }],
  ['organza', 'Organza', 0.3, { r: 0.3, b: 0.4 }],
  ['velvet', 'Blue velvet', 0.28, { r: 0.7, b: 0.5, s: 1 }],
  ['gold', 'Gold velvet', 0.26, { r: 0.55, m: 0.2, b: 0.7, s: 1 }],
  ['knit', 'Green knit', 0.14, { r: 0.9, b: 1.3 }],
  ['stripeknit', 'Striped knit', 0.16, { r: 0.9, b: 1 }],
  ['sock', 'Sock stripe', 0.13, { r: 0.9, b: 0.9 }],
  ['stripe', 'Shirt stripe', 0.13, { r: 0.8, b: 0.4 }],
  ['plaid', 'Windowpane', 0.24, { r: 0.85, b: 0.4 }],
  ['xmas', 'Quilted ribbon', 0.2, { r: 0.6, b: 1.1 }],
  ['pleat', 'Pleats', 0.2, { r: 0.6, b: 1.2 }]
];
const FAB = Object.fromEntries(FABRICS.map(([id, name, w, l]) => [id, { id, name, w, ...l }]));
const MIXES = [
  ['patch', 'Patchwork'],
  ['strips', 'Strips'],
  ['weave', 'Basket weave'],
  ['crazy', 'Crazy quilt'],
  ['scales', 'Overlapped']
];

const Cloth = (() => {
  const imgs = {},
    made = new Map();
  const img = id =>
    (imgs[id] ??= new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => {
        i.ok = 1;
        ok(i);
      };
      i.onerror = no;
      i.src = asset(`fab/${id}.jpg`);
    }));
  // small seeded random, so the same mix always looks the same
  const rnd = s => () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0) >>> 0) / 4294967296;
  const key = s => (typeof s === 'string' ? s : `${s.how}:${s.f.join('+')}:${s.seed || 1}`);

  // fill the current path with a fabric, turned and slid so neighbouring pieces never line up
  const fill = (g, im, S, r, scale = 0.62) => {
    g.save();
    g.clip();
    const p = g.createPattern(im, 'repeat'),
      k = (S / im.width) * scale;
    p.setTransform(
      new DOMMatrix()
        .translate(r() * S, r() * S)
        .rotate([0, 90, 180, 270, 45, -30][(r() * 6) | 0])
        .scale(k)
    );
    g.fillStyle = p;
    g.fillRect(-S, -S, S * 3, S * 3);
    g.restore();
  };
  const stitch = (g, S, col = '#fffffff0') => {
    g.lineWidth = S * 0.006;
    g.lineCap = 'round';
    g.setLineDash([S * 0.018, S * 0.016]);
    g.strokeStyle = '#0009';
    g.save();
    g.translate(S * 0.002, S * 0.003);
    g.stroke();
    g.restore();
    g.strokeStyle = col;
    g.stroke();
    g.setLineDash([]);
  };
  const seam = (g, S) => {
    g.lineWidth = S * 0.012;
    g.strokeStyle = '#0006';
    g.stroke();
  };

  const draw = {
    patch(g, I, S, r) {
      const n = 4,
        c = S / n;
      let last = -1;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          let k = (x + y * (I.length > 2 ? 2 : 1) + (r() < 0.25 ? 1 : 0)) % I.length;
          if (I.length > 2 && k === last) k = (k + 1) % I.length;
          last = k;
          g.beginPath();
          g.rect(x * c, y * c, c, c);
          fill(g, I[k], S, r);
          seam(g, S);
          g.beginPath();
          g.rect(x * c + c * 0.07, y * c + c * 0.07, c * 0.86, c * 0.86);
          stitch(g, S);
        }
    },
    strips(g, I, S, r) {
      const w = I.map((_, i) => [1, 0.55, 0.8][i % 3]),
        set = [...w, ...w, ...(I.length === 2 ? w : [])],
        sum = set.reduce((a, b) => a + b);
      let x = 0;
      set.forEach((v, i) => {
        const d = (v / sum) * S;
        g.beginPath();
        g.rect(x, 0, d, S);
        fill(g, I[i % I.length], S, r);
        const s = g.createLinearGradient(x, 0, x + d, 0);
        s.addColorStop(0, '#0007');
        s.addColorStop(0.12, '#fff3');
        s.addColorStop(0.5, '#0000');
        s.addColorStop(0.9, '#0002');
        s.addColorStop(1, '#0008');
        g.fillStyle = s;
        g.fillRect(x, 0, d, S);
        for (const e of [x + d * 0.09, x + d * 0.91]) {
          g.beginPath();
          g.moveTo(e, 0);
          g.lineTo(e, S);
          stitch(g, S);
        }
        x += d;
      });
    },
    weave(g, I, S, r) {
      const n = 6,
        c = S / n;
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const over = (x + y) % 2,
            k = over ? (x % 2) * (I.length > 2 ? 2 : 0) : 1;
          g.beginPath();
          g.rect(x * c, y * c, c, c);
          fill(g, I[k % I.length], S, r, 0.5);
          const s = over ? g.createLinearGradient(0, y * c, 0, y * c + c) : g.createLinearGradient(x * c, 0, x * c + c, 0);
          s.addColorStop(0, '#000b');
          s.addColorStop(0.22, '#0000');
          s.addColorStop(0.5, '#ffffff38');
          s.addColorStop(0.78, '#0000');
          s.addColorStop(1, '#000b');
          g.fillStyle = s;
          g.fillRect(x * c, y * c, c, c);
          g.fillStyle = '#0008';
          if (over) {
            g.fillRect(x * c, y * c, S * 0.006, c);
            g.fillRect(x * c + c - S * 0.006, y * c, S * 0.006, c);
          } else {
            g.fillRect(x * c, y * c, c, S * 0.006);
            g.fillRect(x * c, y * c + c - S * 0.006, c, S * 0.006);
          }
        }
    },
    crazy(g, I, S, r) {
      const n = 11,
        P = Array.from({ length: n }, (_, i) => [(((i % 4) + 0.2 + r() * 0.7) / 4) * S, ((((i / 4) | 0) + 0.1 + r() * 0.8) / 3) * S]),
        all = P.flatMap((p, i) => [-1, 0, 1].flatMap(a => [-1, 0, 1].map(b => [p[0] + a * S, p[1] + b * S, i])));
      P.forEach((p, i) => {
        let q = [
          [p[0] - S, p[1] - S],
          [p[0] + S, p[1] - S],
          [p[0] + S, p[1] + S],
          [p[0] - S, p[1] + S]
        ];
        for (const o of all) {
          // keep the half of the patch nearest this point
          const dx = o[0] - p[0],
            dy = o[1] - p[1];
          if (!dx && !dy) continue;
          const mx = p[0] + dx / 2,
            my = p[1] + dy / 2,
            side = v => (v[0] - mx) * dx + (v[1] - my) * dy,
            t = [];
          q.forEach((v, j) => {
            const w = q[(j + 1) % q.length],
              a = side(v),
              b = side(w);
            if (a <= 0) t.push(v);
            if (a * b < 0) {
              const f = a / (a - b);
              t.push([v[0] + (w[0] - v[0]) * f, v[1] + (w[1] - v[1]) * f]);
            }
          });
          q = t;
        }
        const s = (r() * 1e9) | 0;
        for (const a of [-1, 0, 1])
          for (const b of [-1, 0, 1]) {
            g.save();
            g.translate(a * S, b * S);
            g.beginPath();
            q.forEach((v, j) => g[j ? 'lineTo' : 'moveTo'](...v));
            g.closePath();
            fill(g, I[i % I.length], S, rnd(s));
            seam(g, S);
            const c = q.reduce((m, v) => [m[0] + v[0] / q.length, m[1] + v[1] / q.length], [0, 0]);
            g.beginPath();
            q.forEach((v, j) => g[j ? 'lineTo' : 'moveTo'](c[0] + (v[0] - c[0]) * 0.9, c[1] + (v[1] - c[1]) * 0.9));
            g.closePath();
            stitch(g, S, '#ffe9b0');
            g.restore();
          }
      });
    },
    scales(g, I, S, r) {
      const n = 6,
        m = 4,
        h = S / n,
        w = S / m,
        k = [];
      for (let y = 0; y < n; y++) k.push(Array.from({ length: m }, (_, x) => [(x + y) % I.length, (r() * 1e9) | 0, (r() - 0.5) * 0.16]));
      for (let y = -1; y < n; y++)
        for (let x = -1; x <= m; x++) {
          const [f, s, a] = k[(y + n) % n][(x + m) % m],
            cx = (x + (y & 1 ? 0.5 : 0) + 0.5) * w;
          g.save();
          g.translate(cx, y * h);
          g.rotate(a);
          g.shadowColor = '#000a';
          g.shadowBlur = S * 0.02;
          g.shadowOffsetY = S * 0.008;
          g.beginPath();
          g.roundRect(-w * 0.56, 0, w * 1.12, h * 1.75, S * 0.012);
          g.fillStyle = '#222';
          g.fill();
          g.shadowColor = '#0000';
          fill(g, I[f], S, rnd(s), 0.5);
          g.lineWidth = S * 0.004;
          g.strokeStyle = '#0005';
          g.stroke();
          g.restore();
        }
    }
  };
  // spec is a fabric id, or {how, f:[ids], seed}. Returns a square canvas that repeats without a join.
  const get = async (spec, S = 512) => {
    const k = key(spec) + S;
    if (made.has(k)) return made.get(k);
    const job = (async () => {
      const c = document.createElement('canvas');
      c.width = c.height = S;
      const g = c.getContext('2d', { willReadFrequently: true });
      if (typeof spec === 'string') g.drawImage(await img(spec), 0, 0, S, S);
      else {
        const I = await Promise.all(spec.f.map(img));
        draw[spec.how](g, I, S, rnd((spec.seed || 1) * 7919));
      }
      return c;
    })();
    made.set(k, job);
    if (made.size > 70) made.delete(made.keys().next().value);
    return job;
  };
  // how wide one repeat is, and how it takes the light
  const look = spec =>
    typeof spec === 'string'
      ? FAB[spec]
      : {
          w: spec.how === 'strips' ? 0.3 : 0.42,
          r: spec.f.reduce((a, f) => a + FAB[f].r, 0) / spec.f.length,
          m: spec.f.reduce((a, f) => a + (FAB[f].m || 0), 0) / spec.f.length,
          b: 1.2,
          name: spec.f
            .map(f => FAB[f].name)
            .join(' and ')
            .toLowerCase()
        };
  const parts = spec => (typeof spec === 'string' ? [spec] : spec.f);
  return { img, get, key, look, parts, rnd };
})();
