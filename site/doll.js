// The doll and her closet. Eleven pieces are 3D models made from Blu's photos (m/);
// everything else is cut from a flat pattern here, in whatever fabric you pick, and hangs as real cloth.
import * as T from 'three';
import { load3d } from './models.js';
import { Body, sheet, chains, feel } from './cloth.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z),
  { sin, cos, PI, min, max, abs, hypot, floor, round } = Math,
  TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  mix = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
const seeded = s => () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) | 0) >>> 0) / 4294967296;
let FIT;
const models = {},
  model = k =>
    (models[k] ??= load3d(k).catch(e => {
      delete models[k];
      throw e;
    }));
export const ready = (async () => {
  FIT = await (await fetch(asset('m/fit.json'))).json();
  await model('doll');
})();

// how far her skin is from the middle of the body, at a height and an angle (0 is the front)
const torso = (y, a) => {
  const R = FIT.torso,
    b = clamp((y - FIT.y0) / FIT.dy, 0, R.length - 1.001),
    k = floor(b),
    g = b - k,
    q = ((((a / TAU) % 1) + 1) % 1) * 72,
    i = floor(q),
    f = q - i,
    r = n => mix(R[n][i % 72], R[n][(i + 1) % 72], f);
  return mix(r(k), r(k + 1), g);
};
const legAt = (s, y) => {
  const L = FIT.leg[s],
    q = y > 0.49 ? clamp((0.9 - y) / 0.41) * 20 : 20 + clamp((0.49 - y) / 0.398) * 20,
    k = min(39, floor(q)),
    f = q - k,
    A = L[k],
    B = L[k + 1];
  return {
    c: A.c.map((v, i) => mix(v, B.c[i], f)),
    r: a => {
      const n = ((((a / TAU) % 1) + 1) % 1) * 24,
        i = floor(n),
        g = n - i,
        z = R => mix(R[i % 24], R[(i + 1) % 24], g);
      return mix(z(A.r), z(B.r), f);
    }
  };
};

// the skeleton
const B = [
  ['pelvis', -1, 0, 1, 0],
  ['chest', 0, 0, 1.12, 0],
  ['head', 1, 0, 1.56, -0.015],
  ['hipL', 0, -0.079, 0.9, -0.004],
  ['kneeL', 3, -0.076, 0.49, 0.012],
  ['footL', 4, -0.08, 0.092, -0.022],
  ['hipR', 0, 0.079, 0.9, -0.004],
  ['kneeR', 6, 0.086, 0.492, 0.05],
  ['footR', 7, 0.1, 0.094, 0.01],
  ['armL', 1, -0.158, 1.47, -0.012],
  ['foreL', 9, -0.158, 1.185, -0.012],
  ['handL', 10, -0.158, 0.86, -0.006],
  ['armR', 1, 0.158, 1.47, -0.012],
  ['foreR', 12, 0.158, 1.185, -0.012],
  ['handR', 13, 0.158, 0.86, -0.006]
];
const ID = Object.fromEntries(B.map((b, i) => [b[0], i]));
const weigh = {
  // which bones move a point. Up to four [bone, amount] pairs
  body: (x, y) => {
    const h = smooth(1.5, 1.6, y),
      c = smooth(1.03, 1.21, y) * (1 - h),
      l = (1 - smooth(0.8, 0.97, y)) * (1 - c),
      s = smooth(-0.022, 0.022, x),
      k = 1 - smooth(0.42, 0.56, y);
    return l < 0.001
      ? [
          [ID.head, h],
          [ID.chest, c],
          [ID.pelvis, 1 - h - c]
        ]
      : y < 0.7
        ? [
            [s > 0.5 ? 6 : 3, l * (1 - k)],
            [s > 0.5 ? 7 : 4, l * k],
            [0, 1 - l]
          ]
        : [
            [0, 1 - l - c],
            [3, l * (1 - s)],
            [6, l * s],
            [1, c]
          ];
  },
  leg: s => (x, y) => {
    const l = 1 - smooth(0.84, 1, y),
      k = 1 - smooth(0.42, 0.56, y),
      f = 1 - smooth(0.07, 0.13, y);
    return [
      [0, 1 - l],
      [s < 0 ? 3 : 6, l * (1 - k)],
      [s < 0 ? 4 : 7, l * k * (1 - f)],
      [s < 0 ? 5 : 8, l * k * f]
    ];
  },
  skirt: (x, y) => {
    const k = smooth(1.03, 0.6, y) * 0.8,
      s = smooth(-0.13, 0.13, x);
    return [
      [0, 1 - k],
      [3, k * (1 - s)],
      [6, k * s]
    ];
  },
  one: i => () => [[i, 1]]
};
const skin = (geo, w) => {
  const P = geo.attributes.position,
    n = P.count,
    I = new Uint16Array(n * 4),
    S = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const r = w(P.getX(i), P.getY(i), P.getZ(i));
    let t = 0;
    r.forEach(q => (t += q[1]));
    r.forEach((q, j) => {
      I[i * 4 + j] = q[0];
      S[i * 4 + j] = q[1] / t;
    });
  }
  geo.setAttribute('skinIndex', new T.BufferAttribute(I, 4));
  geo.setAttribute('skinWeight', new T.BufferAttribute(S, 4));
  return geo;
};

// cloth: a grid of points from f(u, v) => [x, y, z, across, down] in metres
const cloth = (nu, nv, f, closed) => {
  const P = [],
    U = [],
    I = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const p = f(closed && i === nu ? 0 : i / nu, j / nv, i / nu);
      P.push(p[0], p[1], p[2]);
      U.push(p[3], p[4]);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i,
        b = a + nu + 1;
      I.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  if (closed) {
    const N = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1),
        b = a + nu,
        v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      for (const k of [a, b]) N.setXYZ(k, v.x, v.y, v.z);
    }
    g.userData.round = max(...U.filter((_, i) => i % 2 === 0));
  }
  return g;
};
const tube = (nu, nv, y0, y1, r, girth, cx = () => 0, cz = () => -0.004) =>
  cloth(
    nu,
    nv,
    (u, v, q) => {
      const a = u * TAU,
        h = f => (typeof f === 'function' ? f(a) : f),
        y = mix(h(y0), h(y1), v),
        R = r(a, y, v);
      return [cx(y) + sin(a) * R, y, cz(y) + cos(a) * R, q * girth, (typeof y0 === 'number' ? y0 : 1.5) - y];
    },
    true
  );
const join = L => {
  L = L.map(g => (g.index ? g.toNonIndexed() : g));
  const o = new T.BufferGeometry();
  for (const [k, n] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
    ['color', 3]
  ]) {
    if (!L.every(g => g.attributes[k])) continue;
    const a = new Float32Array(L.reduce((s, g) => s + g.attributes[k].count * n, 0));
    let i = 0;
    for (const g of L) {
      a.set(g.attributes[k].array, i);
      i += g.attributes[k].count * n;
    }
    o.setAttribute(k, new T.BufferAttribute(a, n));
  }
  return o;
};
const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) =>
  g
    .clone()
    .applyMatrix4(
      new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : s)
    );
const tint = (g, c) => {
  const k = new T.Color(c),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3);
  g.setAttribute('color', new T.BufferAttribute(a, 3));
  return g;
};

const M4 = new T.Matrix4();

// materials. Relief comes from the photo itself: light threads stand up, dark gaps sink
const nrm = new Map(),
  relief = (c, k, b) => {
    const key = k + b;
    if (nrm.has(key)) return nrm.get(key);
    const S = 256,
      o = document.createElement('canvas');
    o.width = o.height = S;
    const g = o.getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S),
      p = d.data,
      L = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) L[i] = (p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11) / 255;
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const l = (a, e) => L[((y + e + S) % S) * S + ((x + a + S) % S)],
          dx = (l(1, 0) - l(-1, 0)) * b * 2.2,
          dy = (l(0, 1) - l(0, -1)) * b * 2.2,
          n = 1 / hypot(dx, dy, 1),
          i = (y * S + x) * 4;
        p[i] = 128 - dx * n * 127;
        p[i + 1] = 128 + dy * n * 127;
        p[i + 2] = 128 + n * 127;
      }
    g.putImageData(d, 0, 0);
    const t = new T.CanvasTexture(o);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    nrm.set(key, t);
    return t;
  };
export const fabric = async (spec, geo, side = T.FrontSide, folds = false) => {
  const c = await Cloth.get(spec, 512),
    l = Cloth.look(spec),
    k = Cloth.key(spec),
    R = geo?.userData.round,
    rx = R ? max(1, round(R / l.w)) / R : 1 / l.w,
    map = new T.CanvasTexture(c),
    n = relief(c, k, l.b).clone();
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  for (const t of [map, n]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(rx, 1 / l.w);
  }
  const o = { map, normalMap: n, roughness: l.r, metalness: l.m || 0, side, vertexColors: folds };
  const m =
    l.s || SOFT[spec]
      ? new T.MeshPhysicalMaterial({ ...o, sheen: SOFT[spec] || 1, sheenRoughness: 0.4, sheenColor: new T.Color(TONE[spec] || '#ffffff') })
      : new T.MeshStandardMaterial(o);
  if (spec === 'organza') {
    m.transparent = true;
    m.opacity = 0.78;
    m.depthWrite = true;
  }
  return m;
};
let strandMap;
const hairMap = () => {
  if (strandMap) return strandMap;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d'),
    r = seeded(9);
  g.fillStyle = '#8a8a8a';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = r() * 256,
      l = r();
    g.strokeStyle = `rgba(${l > 0.5 ? '255,255,255' : '0,0,0'},${0.1 + r() * 0.22})`;
    g.lineWidth = 0.6 + r() * 1.5;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + r() * 10 - 5, 80, x + r() * 10 - 5, 170, x, 256);
    g.stroke();
  }
  strandMap = new T.CanvasTexture(c);
  strandMap.wrapS = strandMap.wrapT = T.RepeatWrapping;
  strandMap.colorSpace = T.SRGBColorSpace;
  strandMap.anisotropy = 4;
  return strandMap;
};
const hairLook = color => {
  const c = new T.Color(color);
  return new T.MeshPhysicalMaterial({
    color: c.clone().multiplyScalar(2.1),
    map: hairMap(),
    bumpMap: hairMap(),
    bumpScale: 0.6,
    roughness: 0.42,
    anisotropy: 0.75,
    anisotropyRotation: PI / 2,
    sheen: 0.35,
    sheenRoughness: 0.5,
    sheenColor: c.clone().offsetHSL(0, 0, 0.25),
    side: T.DoubleSide
  });
};
const plain = (color, roughness = 0.5, metalness = 0, o) => new T.MeshStandardMaterial({ color, roughness, metalness, ...o });

const SOFT = { velvet: 1, gold: 1, knit: 0.5, stripeknit: 0.4, fur: 0.6, paisley: 0.3, sock: 0.4, moss: 0.4 },
  TONE = { velvet: '#7fb4ff', gold: '#fff2a0', knit: '#9dffd0' };
// real strands for fur, moss yarn and feathers, colored from the photo where each one grows
const HAIRY = {
  fur: { d: 9000, l: 0.032, w: 0.0011, sag: 0.35, wild: 0.5 },
  moss: { d: 8200, l: 0.036, w: 0.0016, sag: 0.2, wild: 1.1 },
  feather: { d: 1700, l: 0.062, w: 0.0105, sag: 0.75, wild: 0.45 }
};
const strands = (geo, h, tone, seed = 7, most = 7000) => {
  const r = seeded(seed),
    P = geo.attributes.position,
    N = geo.attributes.normal,
    U = geo.attributes.uv,
    I = geo.index,
    n = I.count / 3,
    A = new Float32Array(n),
    a = V(),
    b = V(),
    c = V();
  let sum = 0;
  for (let i = 0; i < n; i++) {
    a.fromBufferAttribute(P, I.getX(i * 3));
    b.fromBufferAttribute(P, I.getX(i * 3 + 1));
    c.fromBufferAttribute(P, I.getX(i * 3 + 2));
    sum += b.sub(a).cross(c.sub(a)).length() / 2;
    A[i] = sum;
  }
  const count = min(most, (sum * h.d) | 0),
    seg = h.w > 0.005 ? 3 : 2,
    vp = [],
    vn = [],
    vc = [],
    vr = [],
    p = V(),
    m = V(),
    d = V(),
    side = V(),
    q = V(),
    col = new T.Color();
  for (let s = 0; s < count; s++) {
    const t = r() * sum;
    let lo = 0,
      hi = n - 1;
    while (lo < hi) {
      const k = (lo + hi) >> 1;
      A[k] < t ? (lo = k + 1) : (hi = k);
    }
    let u = r(),
      v = r();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const J = [0, 1, 2].map(k => I.getX(lo * 3 + k)),
      W = [1 - u - v, u, v];
    p.set(0, 0, 0);
    m.set(0, 0, 0);
    let tu = 0,
      tv = 0;
    J.forEach((k, i) => {
      p.addScaledVector(a.fromBufferAttribute(P, k), W[i]);
      m.addScaledVector(a.fromBufferAttribute(N, k), W[i]);
      tu += U.getX(k) * W[i];
      tv += U.getY(k) * W[i];
    });
    m.normalize();
    tone(tu, tv, col, r);
    const L = h.l * (0.55 + r() * 0.8),
      root = [p.x, p.y, p.z];
    d.copy(m)
      .add(q.set(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(h.wild))
      .normalize();
    d.y -= h.sag;
    d.normalize();
    side.crossVectors(d, q.set(r() - 0.5, r() - 0.5, r() - 0.5)).normalize();
    const pts = [],
      wd = [];
    for (let k = 0; k <= seg; k++) {
      const f = k / seg;
      pts.push(
        p
          .clone()
          .addScaledVector(d, L * f)
          .add(q.set(0, -h.sag * L * f * f * 0.6, 0))
          .addScaledVector(m, h.w > 0.005 ? L * 0.12 * sin(f * PI) : 0)
      );
      wd.push(h.w * (h.w > 0.005 ? [0.35, 1, 0.8, 0.02][k] : 1 - f * 0.85));
    }
    for (let k = 0; k < seg; k++) {
      const A1 = pts[k].clone().addScaledVector(side, wd[k]),
        A2 = pts[k].clone().addScaledVector(side, -wd[k]),
        B1 = pts[k + 1].clone().addScaledVector(side, wd[k + 1]),
        B2 = pts[k + 1].clone().addScaledVector(side, -wd[k + 1]);
      for (const [w, f] of [
        [A1, k],
        [A2, k],
        [B1, k + 1],
        [A2, k],
        [B2, k + 1],
        [B1, k + 1]
      ]) {
        vp.push(w.x, w.y, w.z);
        vn.push(m.x, m.y + 0.25, m.z);
        const s2 = 0.5 + (0.62 * f) / seg;
        vc.push(col.r * s2, col.g * s2, col.b * s2);
        vr.push(...root);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vp, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(vn, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(vc, 3));
  g.userData.roots = vr;
  return g;
};
const pixels = new Map(),
  toneOf = async spec => {
    const k = Cloth.key(spec),
      c = await Cloth.get(spec, 512);
    if (!pixels.has(k)) pixels.set(k, c.getContext('2d').getImageData(0, 0, 512, 512).data);
    const d = pixels.get(k),
      w = Cloth.look(spec).w;
    return (u, v, col) => {
      const x = (((((u / w) % 1) + 1) % 1) * 512) & 511,
        y = (((((v / w) % 1) + 1) % 1) * 512) & 511,
        i = (y * 512 + x) * 4;
      col.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, T.SRGBColorSpace);
    };
  };
const hairMat = plain('#fff', 0.8, 0, { vertexColors: true, side: T.DoubleSide });

// small things drawn once: a deck of cards, a heart, a bow, a yarn flower
let deck;
const cards = () => {
  if (deck) return deck;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 720;
  const g = c.getContext('2d'),
    S = { '\u2665': '#c8202a', '\u2666': '#c8202a', '\u2660': '#15151a', '\u2663': '#15151a' },
    L = [
      ['7', '\u2665'],
      ['5', '\u2660'],
      ['A', '\u2665'],
      ['9', '\u2666'],
      ['4', '\u2663'],
      ['6', '\u2665'],
      ['3', '\u2660'],
      ['8', '\u2666']
    ],
    X = [0.3, 0.7],
    Y = {
      3: [
        [0.5, 0.2],
        [0.5, 0.5],
        [0.5, 0.8]
      ]
    };
  L.forEach(([n, s], i) => {
    const x = (i % 4) * 256,
      y = ((i / 4) | 0) * 360;
    g.fillStyle = '#eef1ee';
    g.fillRect(x, y, 256, 360);
    g.strokeStyle = '#9aa';
    g.lineWidth = 3;
    g.strokeRect(x + 1, y + 1, 254, 358);
    g.fillStyle = S[s];
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const pip = (px, py, z, f) => {
      g.save();
      g.translate(x + px * 256, y + py * 360);
      if (f) g.rotate(PI);
      g.font = `${z}px "Segoe UI Symbol","Apple Symbols",serif`;
      g.fillText(s + '\uFE0E', 0, 0);
      g.restore();
    };
    for (const f of [0, 1]) {
      g.save();
      g.translate(x + (f ? 226 : 30), y + (f ? 326 : 34));
      if (f) g.rotate(PI);
      g.font = '700 44px Georgia,serif';
      g.fillText(n, 0, 0);
      g.font = '34px serif';
      g.fillText(s + '\uFE0E', 0, 40);
      g.restore();
    }
    const k = +n || 1;
    if (k === 1) pip(0.5, 0.5, 150);
    else if (k === 3) Y[3].forEach(p => pip(...p, 62, p[1] > 0.6));
    else {
      const q = k >> 1,
        odd = k % 2;
      for (let j = 0; j < q; j++) for (const px of X) pip(px, 0.18 + j * (0.64 / max(1, q - 1)), 58, j * 2 >= q);
      if (odd) pip(0.5, 0.5, 58);
    }
  });
  deck = new T.CanvasTexture(c);
  deck.colorSpace = T.SRGBColorSpace;
  deck.anisotropy = 4;
  return deck;
};
const card = (i, w, h, bend = 0) => {
  const g = new T.PlaneGeometry(w, h, bend ? 4 : 1, 1),
    U = g.attributes.uv,
    P = g.attributes.position;
  for (let k = 0; k < U.count; k++) {
    U.setXY(k, ((i % 4) + U.getX(k)) / 4, 1 - (((i / 4) | 0) + 1 - U.getY(k)) / 2);
    if (bend) P.setZ(k, -bend * ((P.getX(k) / w) * 2) ** 2);
  }
  g.computeVertexNormals();
  return g;
};
const heartShape = s => {
  const h = new T.Shape();
  h.moveTo(0, -s);
  h.bezierCurveTo(-s * 1.7, 0, -s * 1.1, s * 1.15, 0, s * 0.45);
  h.bezierCurveTo(s * 1.1, s * 1.15, s * 1.7, 0, 0, -s);
  return h;
};
const heart3 = (s, d = 0.4) =>
  new T.ExtrudeGeometry(heartShape(s), {
    depth: s * d,
    bevelEnabled: true,
    bevelSize: s * 0.16,
    bevelThickness: s * 0.16,
    bevelSegments: 3,
    curveSegments: 14
  }).translate(0, 0, (-s * d) / 2);
const bowGeo = (w = 0.12) => {
  const loop = s =>
      cloth(
        14,
        6,
        (u, v) => {
          const a = u * TAU,
            e = 0.5 + 0.5 * -cos(a),
            wd = (0.18 + e * 0.82) * 0.36;
          return [
            s * w * (0.06 + e * 0.94),
            (v - 0.5) * wd * w * 2 + sin(e * 3) * w * 0.03,
            sin(a) * w * 0.2 * (0.4 + e),
            u * w * 2,
            v * w
          ];
        },
        false
      ),
    tail = s =>
      cloth(
        2,
        10,
        (u, v) => [
          s * w * (0.05 + v * 0.55) + (u - 0.5) * w * (0.16 + v * 0.3),
          -v * w * 1.15 + abs(u - 0.5) * v * w * 0.22,
          sin(v * 5) * w * 0.05,
          u * w * 0.4,
          v * w
        ],
        false
      ),
    k = new T.SphereGeometry(w * 0.16, 10, 8).scale(1, 1.15, 0.8),
    U = k.attributes.uv;
  for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * w * 0.8, U.getY(i) * w * 0.5);
  return join([loop(1), loop(-1), tail(1), tail(-1), k]);
};
const flower = (c, r = 0.034) => {
  const L = [],
    t = new T.TorusGeometry(r * 0.42, r * 0.13, 6, 12);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    L.push(tint(at(t, cos(a) * r * 0.72, sin(a) * r * 0.72, (i % 2) * r * 0.16, 0.5 * sin(a), -0.5 * cos(a), a, V(1.15, 0.62, 1)), c));
  }
  L.push(tint(new T.SphereGeometry(r * 0.42, 10, 8).scale(1, 1, 0.7).translate(0, 0, r * 0.12), '#4d7a3a'));
  return join(L);
};

// one garment part: geometry, which fabric slot it uses, and what moves it
const part = (geo, slot, w, o = {}) => ({ geo, slot, w, ...o });
const folds = (n, seed) => {
  const r = seeded(seed),
    p = r() * 6,
    q = r() * 6;
  return a => cos(a * n + p + sin(a * 2 + q) * 0.55) * 0.72 + cos(a * (n * 2 - 1) + q) * 0.28;
};
// a long top hangs over the skirt, so the skirt's waist sits flat and lower underneath it
const HEM = { corset: 0.965, feather: 0.945, bustier: 0.955, tunic: 0.95, peplum: 0.985 };
const tuck = (g, hem) => {
  if (!hem) return g;
  const P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i) + 0.004;
    if (y < hem - 0.05) continue;
    const a = Math.atan2(x, z),
      R = hypot(x, z),
      q = min(R, torso(y, a) + 0.0045),
      t = smooth(hem - 0.05, hem, y),
      k = mix(R, q, t);
    P.setXYZ(i, sin(a) * k, y, cos(a) * k - 0.004);
  }
  g.computeVertexNormals();
  return g;
};
const legTube = (s, y0, y1, r, nv = 22, nu = 30) =>
  tube(
    nu,
    nv,
    y0,
    y1,
    (a, y, v) => r(a, y, v, legAt(s, y).r(a)),
    TAU * 0.075,
    y => legAt(s, y).c[0],
    y => legAt(s, y).c[2]
  );
const band = (y0, y1, off, slot = 0) =>
  part(
    tube(96, 8, y0, y1, (a, y) => torso(y, a) + off, TAU * 0.13),
    slot,
    weigh.body
  );
const ruff_ = (y0, y1, r0, out, n, amp, sd) => {
  const f = folds(n, sd),
    g = folds(n * 2 + 3, sd + 2);
  return tube(
    260,
    8,
    y0,
    y1,
    (a, y, v) => max(r0(a) + out * v ** 0.7 + (amp * f(a) + amp * 0.4 * g(a)) * v ** 0.5, torso(y, a) + 0.01),
    TAU * 0.3
  );
};
const round_ = (y, off) => {
  let G = 0;
  for (let i = 0; i < 72; i++) G += ((torso(y, (i / 72) * TAU) + off) * TAU) / 72;
  return G;
};
const sim = (slot, o) => ({ slot, sim: o });

// A skirt pattern. L length, circle how much of a full circle it is cut from, gather how much extra cloth is pulled in at the waist.
// It starts as loose folds that use up exactly the cloth it was cut with, then gravity takes over
const flare = ({
  y0 = 1.105,
  L,
  circle = 0.5,
  gather = 1.12,
  nu = 132,
  nv = 18,
  seed = 3,
  slot = 0,
  trim = 1,
  off = 0.01,
  y1,
  hoop,
  hit,
  spread,
  ring,
  ringBone = 0,
  slack = 0,
  body = 1
}) => {
  const w = a => torso(y0, a) + off,
    G = ring ? ring.g : round_(y0, off),
    C0 = G * gather,
    polar = circle > 0.04,
    R0 = C0 / (circle * TAU),
    sl = spread ?? min(0.62, 0.1 + 0.38 * circle + 0.3 * (gather - 1)),
    n = round(5 + 9 * circle + 22 * (gather - 1)),
    rr = seeded(seed),
    ph = [rr() * 6, rr() * 6, rr() * 6];
  const uv = (u, v) => {
    const q = v * L;
    if (!polar) return [u * C0, q];
    const t = (u - 0.5) * circle * TAU;
    return [(R0 + q) * sin(t), (R0 + q) * cos(t)];
  };
  const at = (u, v) => {
    const a = PI + u * TAU,
      q = v * L,
      C = C0 + circle * TAU * q,
      out = hoop ? hoop(q) : sl * q,
      base = w(a),
      m = G / TAU + out,
      k = max(0, (C / (TAU * m)) ** 2 - 1),
      A = min(0.055, (m / n) * Math.sqrt(2 * k)) * (0.12 + 0.88 * smooth(0, 0.16, v)),
      f = sin(a * n + ph[0] + 0.7 * sin(a * 2 + ph[1])) * 0.85 + 0.25 * sin(a * (n * 2 + 1) + ph[2]),
      R = base + out + A * f;
    return [sin(a) * R, y0 - (hoop ? Math.sqrt(max(0, q * q - out * out)) : q * Math.sqrt(max(0.05, 1 - sl * sl))), cos(a) * R - 0.004];
  };
  const pin = (u, v, i, j) => {
    if (j) return null;
    const a = PI + u * TAU,
      R = w(a);
    return [0, sin(a) * R, y0, cos(a) * R - 0.004];
  };
  return {
    ...sim(slot, { nu, nv, at, uv, pin, closed: true, hit: hit || 'skirt', hoop: hoop ? { y0, r0: G / TAU, f: hoop } : null }),
    trim
  };
};
// a frill sewn onto another piece of cloth, or onto the body
const ruffle = ({
  y0,
  L = 0.13,
  gather = 1.6,
  circle = 0.15,
  nu = 168,
  nv = 5,
  slot = 1,
  off = 0.012,
  onto,
  row,
  bone = 0,
  seed = 5,
  trim = 0,
  w: who
}) => {
  const f = flare({ y0, L, gather, circle, nu, nv, slot, off, seed, trim, spread: 0.42 });
  if (onto) f.onto = { part: onto, row };
  if (bone) {
    const q = f.sim.pin;
    f.sim.pin = (...a) => {
      const p = q(...a);
      if (p) p[0] = bone;
      return p;
    };
  }
  return f;
};
// one trouser leg: pinned at the hip, loose below. end pins it again at a cuff
const legCloth = (s, { y0 = 0.94, L, top = 1.05, hem = 1.4, nu = 44, nv = 24, slot = 0, trim = 1, end, bulge = 0 }) => {
  const c0 = TAU * 0.094 * top,
    c1 = TAU * 0.094 * hem,
    reach = end ? y0 - end.y : L,
    C = v => mix(c0, c1, v),
    seedy = s > 0 ? 1.3 : 4.1;
  return {
    ...sim(slot, {
      nu,
      nv,
      closed: true,
      hit: s < 0 ? 'left' : 'right',
      noTorso: true,
      gap: 0.012,
      uv: (u, v) => [(u - 0.5) * C(v), v * L],
      at: (u, v) => {
        const a = PI + u * TAU,
          y = y0 - v * reach,
          q = legAt(s, y),
          R = max(q.r(a) + 0.01, C(v) / TAU + bulge * sin(PI * v)) + 0.004 * sin(a * 6 + seedy) * v;
        return [q.c[0] + sin(a) * R, y, q.c[2] + cos(a) * R];
      },
      pin: (u, v, i, j) => {
        const a = PI + u * TAU;
        if (j < 4) {
          const y = y0 - v * reach,
            q = legAt(s, y),
            R = max(q.r(a) + 0.009, 0.094 * top);
          return [j < 1 ? 0 : s < 0 ? 3 : 6, q.c[0] + sin(a) * R, y, q.c[2] + cos(a) * R];
        }
        if (end && j === nv) {
          const q = legAt(s, end.y),
            R = q.r(a) + 0.008;
          return [end.bone, q.c[0] + sin(a) * R, end.y, q.c[2] + cos(a) * R];
        }
        return null;
      }
    }),
    trim
  };
};

const waist = (h, off = 0.0125) => (h ? [] : [band(1.121, 1.078, off, 1)]);
const TIGHT = { column: 0.42, bubble: 0.7, ball: 0.9, 'shawl-skirt': 0.8 };
const TOPS = {
  bustier: [
    'Bustier',
    () => {
      const top = a => {
          const f = cos(a),
            d = abs(abs(((a + PI) % TAU) - PI) - 0.5);
          return f > 0
            ? mix(1.325, 1.375 + 0.018 * max(0, 1 - d * 2.4), smooth(0.05, 0.5, f)) - 0.022 * max(0, 1 - abs(((a + PI) % TAU) - PI) * 4)
            : 1.325 - 0.05 * smooth(0, 1, -f);
        },
        bone = a => 0.0024 * max(0, cos(a * 12)) ** 8;
      return [
        part(
          tube(168, 34, top, 0.985, (a, y) => torso(y, a) + 0.0068 + bone(a) + 0.006 * smooth(1.03, 0.985, y), TAU * 0.125),
          0,
          weigh.body
        ),
        part(
          tube(
            168,
            2,
            a => top(a) + 0.003,
            a => top(a) - 0.01,
            (a, y) => torso(y, a) + 0.0088,
            TAU * 0.125
          ),
          1,
          weigh.body,
          { d: 1, bare: 1 }
        ),
        part(
          ruff_(1.0, 0.915, a => torso(1.0, a) + 0.01, 0.03, 24, 0.01, 5),
          1,
          weigh.body,
          { d: 1, bare: 1 }
        )
      ];
    }
  ],
  crop: [
    'Crop top',
    () => [
      {
        settle: 34,
        ...part(null, 0, weigh.body, { d: 1 }),
        sim: {
          nu: 128,
          nv: 24,
          closed: true,
          hit: 'none',
          gap: 0.0065,
          uv: (u, v) => [(u - 0.5) * 0.92, v * 0.335],
          at: (u, v) => {
            const a = PI + u * TAU,
              y = mix(1.492 - 0.045 * max(0, cos(a)) ** 3, 1.19, v),
              R = max(torso(y, a) + 0.01, mix(0, torso(1.325, a) + 0.012, smooth(1.33, 1.28, y)));
            return [sin(a) * R, y, cos(a) * R - 0.004];
          },
          pin: (u, v, i, j) => {
            const a = PI + u * TAU;
            if (j < 3) {
              const y = mix(1.492 - 0.045 * max(0, cos(a)) ** 3, 1.19, v),
                R = torso(y, a) + 0.0075;
              return [1, sin(a) * R, y, cos(a) * R - 0.004];
            }
            return null;
          }
        },
        trim: 2
      }
    ]
  ],
  tunic: [
    'Smock',
    () => {
      const T0 = a => 1.485 - 0.05 * max(0, cos(a)) ** 3,
        L = 0.6,
        C = v => mix(0.98, 1.55, smooth(0.1, 1, v));
      return [
        {
          ...sim(0, {
            nu: 128,
            nv: 28,
            closed: true,
            hit: 'skirt',
            gap: 0.007,
            uv: (u, v) => [(u - 0.5) * C(v), v * L],
            at: (u, v) => {
              const a = PI + u * TAU,
                y = T0(a) - v * L * 0.93,
                R = y > 1.34 ? torso(y, a) + 0.01 : torso(1.32, a) + 0.014 + (1.34 - y) * 0.1 + 0.01 * sin(a * 11 + 1) * v;
              return [sin(a) * R, y, cos(a) * R - 0.004];
            },
            pin: (u, v, i, j) => {
              const a = PI + u * TAU;
              if (j > 2) return null;
              const y = T0(a) - v * L * 0.93,
                R = torso(y, a) + 0.0085;
              return [1, sin(a) * R, y, cos(a) * R - 0.004];
            }
          }),
          trim: 1
        }
      ];
    }
  ],
  high: [
    'High neck',
    () => [
      {
        settle: 30,
        ...part(null, 0, weigh.body, { d: 1 }),
        sim: {
          nu: 128,
          nv: 32,
          closed: true,
          hit: 'none',
          gap: 0.0058,
          uv: (u, v) => [(u - 0.5) * 0.8, v * 0.6],
          at: (u, v) => {
            const a = PI + u * TAU,
              y = mix(1.545, 0.985, v),
              R = torso(min(y, 1.535), a) + 0.009;
            return [sin(a) * R, y, cos(a) * R - 0.004];
          },
          pin: (u, v, i, j) => {
            const a = PI + u * TAU;
            if (j > 3 && j < 32) return null;
            const y = mix(1.545, 0.985, v),
              R = torso(min(y, 1.535), a) + 0.0068;
            return [1, sin(a) * R, y, cos(a) * R - 0.004];
          }
        },
        trim: 0
      },
      part(
        tube(
          60,
          8,
          1.605,
          1.525,
          (a, y, v) => 0.0565 + 0.006 * sin(v * PI) + 0.0012 * cos(a * 30),
          TAU * 0.06,
          () => 0,
          () => -0.016
        ),
        1,
        weigh.body,
        { d: 1 }
      )
    ]
  ],
  peplum: [
    'Peplum',
    () => [
      part(
        tube(
          132,
          30,
          a => 1.36 + 0.012 * cos(a * 2),
          1.09,
          (a, y) => torso(y, a) + 0.007 + 0.0012 * cos(a * 8) ** 8,
          TAU * 0.12
        ),
        0,
        weigh.body,
        { d: 1 }
      ),
      part(
        tube(110, 3, 1.112, 1.082, (a, y) => torso(y, a) + 0.0105, TAU * 0.11),
        1,
        weigh.body,
        { d: 1 }
      ),
      flare({ y0: 1.092, L: 0.2, circle: 1, gather: 1.15, nu: 150, nv: 10, off: 0.012, seed: 8 }),
      part(
        ruff_(1.388, 1.33, a => torso(1.375, a) + 0.009, 0.02, 26, 0.008, 4),
        1,
        weigh.body,
        { d: 1, bare: 1 }
      )
    ]
  ]
};
// sleeves hang from the shoulder and the elbow, so they bend where a doll bends
const arm = (y0, y1, r, girth = 0.3, nv = 14, nu = 40) =>
  cloth(
    nu,
    nv,
    (u, v, q) => {
      const a = u * TAU,
        y = mix(y0, y1, v),
        R = r(v, a, y);
      return [sin(a) * R, y, cos(a) * R + 0.002, q * girth, y0 - y];
    },
    true
  );
const cap = v => sin((min(1, v * 5) * PI) / 2) ** 0.8;
const SLEEVES = {
  short: [
    'Cap',
    () => [
      ['arm', arm(0.056, -0.12, v => 0.053 * cap(v) + 0.012 * v), 0],
      ['arm', arm(-0.105, -0.125, () => 0.067), 1]
    ]
  ],
  long: [
    'Fitted',
    () => [
      ['arm', arm(0.054, -0.3, v => 0.0525 * cap(v) - 0.01 * v), 0],
      ['fore', arm(0.036, -0.225, v => 0.0405 * cap(v * 1.4) - 0.008 * v), 0],
      ['fore', arm(-0.205, -0.238, v => 0.034 + 0.003 * sin(v * PI)), 1]
    ]
  ],
  puff: [
    'Puff',
    () => [
      ['arm', { settle: 46, press: 3.4, nu: 84, nv: 16, C0: 0.92, C1: 0.84, L: 0.3, y0: 0.052, y1: -0.165, r0: 0.05, r1: 0.046 }, 0],
      ['arm', arm(-0.152, -0.186, v => 0.0445 + 0.003 * sin(v * PI)), 1]
    ]
  ],
  balloon: [
    'Balloon',
    () => [
      ['arm', arm(0.056, -0.3, v => 0.0525 * cap(v) - 0.006 * v), 0],
      ['fore', { settle: 46, press: 2.6, nu: 84, nv: 20, C0: 0.62, C1: 0.8, L: 0.335, y0: 0.03, y1: -0.212, r0: 0.043, r1: 0.031 }, 0],
      ['fore', arm(-0.2, -0.236, () => 0.0305), 1]
    ]
  ],
  bell: [
    'Bell',
    () => [
      ['arm', arm(0.054, -0.3, v => 0.0525 * cap(v) - 0.008 * v), 0],
      ['fore', arm(0.036, -0.11, v => 0.0415 * cap(v * 1.4) - 0.001 * v), 0],
      ['fore', { hang: 1, nu: 72, nv: 13, L: 0.27, C0: 0.3, C1: 1.35, y0: -0.095, r0: 0.0415 }, 0]
    ]
  ]
};
const BOTTOMS = {
  mini: ['Mini', h => [flare({ y0: h || 1.105, L: 0.33 - (h ? 0.07 : 0), circle: 0.85, gather: 1.12, nv: 16 }), ...waist(h)]],
  pleats: [
    'Pleats',
    h => {
      const y0 = h || 1.105,
        L = 0.43 - (h ? 0.1 : 0),
        n = 32;
      return [
        {
          slot: 0,
          d: 1,
          bare: 1,
          carry: 0.3,
          hem: 0.06,
          geo: cloth(
            n * 10,
            14,
            (u, v, q) => {
              const a = PI + u * TAU,
                k = (u * n) % 1,
                t = k < 0.8 ? k / 0.8 : (1 - k) / 0.2,
                R = torso(y0, a) + 0.01 + 0.105 * v ** 0.9 + (0.006 + 0.03 * v ** 0.7) * t;
              return [
                sin(a) * R,
                y0 - v * L,
                cos(a) * R - 0.004,
                (floor(q * n - 1e-6) + (k < 0.8 ? k * 1.12 : 0.896 + (k - 0.8) * 2.2)) * 0.052,
                v * L
              ];
            },
            true
          )
        },
        ...waist(h, 0.018)
      ];
    }
  ],
  tiers: [
    'Tiers',
    h => {
      const y0 = h || 1.105,
        b = flare({ y0, L: 0.5, circle: 0.5, gather: 1.08, nu: 96, nv: 15, trim: 0 }),
        fr = (v0, v1, sl, n, sd) => {
          const f = folds(n, sd),
            g = folds(n * 2 + 1, sd + 4);
          return {
            slot: sl,
            d: 1,
            bare: 1,
            on: b,
            geo: cloth(
              300,
              9,
              (u, v, q) => {
                const a = PI + u * TAU,
                  w = mix(v0, v1, v),
                  p = b.sim.at(u, w),
                  R = hypot(p[0], p[2] + 0.004),
                  e = 0.01 + 0.062 * v ** 0.75 + (0.024 * f(a) + 0.009 * g(a)) * v ** 0.55;
                return [sin(a) * (R + e), p[1], cos(a) * (R + e) - 0.004, q * 2.3, v * 0.19];
              },
              true
            )
          };
        };
      return [b, fr(0.03, 0.4, 1, 17, 3), fr(0.33, 0.72, 0, 20, 6), fr(0.65, 1.03, 1, 23, 9), ...waist(h)];
    }
  ],
  ball: [
    'Ball gown',
    h => {
      const y0 = h || 1.105,
        hoop = q => 0.4 * (1 - Math.exp(-q * 2.6)) * 1.06;
      return [flare({ y0, L: y0 - 0.045 + 0.16, circle: 0.55, gather: 1.75, nu: 150, nv: 22, hoop, trim: 2 }), ...waist(h, 0.016)];
    }
  ],
  column: [
    'Column',
    h => [flare({ y0: h || 1.105, L: (h || 1.105) - 0.115, circle: 0.14, gather: 1.04, nu: 88, nv: 28, trim: 1 }), ...waist(h)]
  ],
  bubble: [
    'Bubble',
    h => {
      const y0 = h || 1.105,
        f = flare({ y0, L: 0.56, circle: 0.02, gather: 2.0, nu: 140, nv: 20, trim: 0 }),
        pin = f.sim.pin,
        R = a => torso(0.88, a) + 0.026,
        y1 = y0 - 0.34;
      f.sim.pin = (u, v, i, j) => {
        if (j < 20) return pin(u, v, i, j);
        const a = PI + u * TAU,
          r2 = R(a);
        return [0, sin(a) * r2, y1, cos(a) * r2 - 0.004];
      };
      const at0 = f.sim.at;
      f.sim.at = (u, v) => {
        const a = PI + u * TAU,
          r2 = mix(torso(y0, a) + 0.01, R(a), v) + 0.15 * sin(PI * v) ** 0.8 + 0.012 * sin(a * 19) * sin(PI * v);
        return [sin(a) * r2, y0 - 0.34 * v, cos(a) * r2 - 0.004];
      };
      f.sim.press = 1.5;
      return [f, ...waist(h, 0.014)];
    }
  ],
  wide: [
    'Wide legs',
    h => [band(1.105, 0.86, 0.0105), ...[-1, 1].map(s => legCloth(s, { L: 0.845, top: 1.02, hem: 1.38 })), ...waist(h, 0.0135)]
  ],
  harem: [
    'Harem',
    h => [
      band(1.105, 0.86, 0.0125),
      ...[-1, 1].map(s =>
        legCloth(s, { L: 0.93, top: 1.14, hem: 1.24, nu: 56, trim: 0, bulge: 0.02, end: { y: 0.185, bone: s < 0 ? 4 : 7 } })
      ),
      ...[-1, 1].map(s =>
        part(
          legTube(s, 0.215, 0.16, (a, y, v, r) => r + 0.0125, 3),
          1,
          weigh.leg(s)
        )
      ),
      ...waist(h, 0.016)
    ]
  ],
  shorts: [
    'Bloomers',
    h => [
      band(1.105, 0.86, 0.0115),
      ...[-1, 1].map(s =>
        legCloth(s, { L: 0.31, top: 1.28, hem: 1.45, nu: 64, nv: 14, trim: 0, bulge: 0.02, end: { y: 0.7, bone: s < 0 ? 3 : 6 } })
      ),
      ...[-1, 1].map(s =>
        part(
          legTube(s, 0.715, 0.655, (a, y, v, r) => r + 0.01 + 0.022 * v + 0.007 * cos(a * 14) * v, 5, 84),
          1,
          weigh.leg(s),
          { d: 1 }
        )
      ),
      ...waist(h, 0.014)
    ]
  ]
};
const LEGS = { sock: ['Sock', 0.47], thigh: ['Thigh-high', 0.74], tights: ['Tights', 0.92] };

export const PIECES = {
  // models made from her photos: where they go, and what they cover
  'fur-hat': 0,
  'brocade-crown': ['head', 'Brocade crown', 'crown'],
  'rabbit-hood': ['head', 'Rabbit hood', 'rabbit'],
  corset: ['top', 'Tape corset', 'blu'],
  feather: ['top', 'Feather bodice', 'feather'],
  jacket: ['top', 'Card jacket', 'laugh'],
  'pleated-skirt': ['bottom', 'Two minis', 'zips'],
  'shawl-skirt': ['bottom', 'Paisley shawl', 'court'],
  skate: ['shoes', 'Roller skates', 'zips'],
  boot: ['shoes', 'Green boots', 'patch'],
  'ruffle-bag': ['hand', 'Ruffled bag', 'bag'],
  'flower-umbrella': ['hand', 'Flower umbrella', 'garden']
};
delete PIECES['fur-hat'];
export const CLOSET = {
  head: [
    ['none', 'Nothing'],
    ['brocade-crown', 'Brocade crown'],
    ['rabbit-hood', 'Rabbit hood'],
    ['furhat', 'Fur hat'],
    ['halo', 'Heart halo'],
    ['cardcrown', 'Card crown'],
    ['bow', 'Giant bow', 1],
    ['beret', 'Beret', 1],
    ['cone', 'Tall cone', 2]
  ],
  hair: [
    ['none', 'None'],
    ['afro', 'Big curls'],
    ['long', 'Long waves'],
    ['bob', 'Bob'],
    ['buns', 'Two buns'],
    ['crop', 'Short crop']
  ],
  top: [
    ['none', 'Nothing'],
    ['corset', 'Tape corset'],
    ['feather', 'Feather bodice'],
    ['jacket', 'Card jacket'],
    ...Object.entries(TOPS).map(([k, v]) => [k, v[0], 2])
  ],
  sleeves: [['none', 'None'], ...Object.entries(SLEEVES).map(([k, v]) => [k, v[0], 2])],
  bottom: [
    ['none', 'Nothing'],
    ['pleated-skirt', 'Two minis'],
    ['shawl-skirt', 'Paisley shawl'],
    ...Object.entries(BOTTOMS).map(([k, v]) => [k, v[0], 2])
  ],
  legs: [['none', 'Bare'], ...Object.entries(LEGS).map(([k, v]) => [k, v[0], 2])],
  shoes: [
    ['none', 'Barefoot'],
    ['skate', 'Roller skates'],
    ['boot', 'Green boots'],
    ['platform', 'Platforms', 2]
  ],
  hand: [
    ['none', 'Nothing'],
    ['ruffle-bag', 'Ruffled bag'],
    ['flower-umbrella', 'Flower umbrella'],
    ['lollipop', 'Lollipop'],
    ['staff', 'Card staff']
  ],
  extras: [
    ['ruff', 'Card ruff'],
    ['shrug', 'Moss shrug'],
    ['trails', 'Tape tails'],
    ['coins', 'Coin belt'],
    ['bows', 'Little bows', 1],
    ['flowers', 'Yarn flowers'],
    ['cape', 'Cape', 1]
  ]
};
export const nameOf = (k, id) => CLOSET[k]?.find(c => c[0] === id)?.[1] || '';

// a piece of simulated cloth and the mesh that shows it
class Drape {
  constructor(doll, p, mats, f, tone, hairy, base) {
    const o = p.sim,
      { nu, nv, closed } = o,
      c = (this.c = sheet({ ...o, feel: feel(f) })),
      W = nu + 1,
      n = W * (nv + 1);
    this.doll = doll;
    this.userData = {};
    c.press = o.press || 0;
    c.hoop = o.hoop;
    this.map = new Uint32Array(n);
    const U = new Float32Array(n * 2),
      I = [],
      J = [];
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const k = j * W + i;
        this.map[k] = c.id(i, j);
        U.set(o.uv(i / nu, j / nv, i, j), k * 2);
      }
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = j * W + i,
          L = j >= nv - (p.trim || 0) ? J : I;
        L.push(a, a + W, a + 1, a + W, a + W + 1, a + 1);
      }
    const g = (this.geometry = new T.BufferGeometry());
    for (const [k, s] of [
      ['position', 3],
      ['normal', 3],
      ['color', 3]
    ]) {
      const a = new T.BufferAttribute(new Float32Array(n * s), s);
      a.setUsage(T.DynamicDrawUsage);
      g.setAttribute(k, a);
    }
    g.setAttribute('uv', new T.BufferAttribute(U, 2));
    g.setIndex([...I, ...J]);
    g.addGroup(0, I.length, 0);
    if (J.length) g.addGroup(I.length, J.length, 1);
    if (base) {
      const bc = base.c,
        bw = bc.w,
        row = p.onto.row;
      c.glue = [];
      for (let i = 0; i < c.w; i++) {
        const q = (i / nu) * bc.nu,
          a = floor(q);
        c.glue.push([row * bw + (a % bw), row * bw + ((a + 1) % bw), q - a]);
      }
      c.base = bc;
    }
    this.mesh = new T.Mesh(g, mats);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    doll.room.add(this.mesh);
    if (hairy) this.fuzz = new Fuzz(this, hairy, tone);
    doll.drapes.add(this);
    const e = doll.g.matrixWorld.elements;
    c.move(e);
    this.sync();
  }
  sync() {
    const { c, map, geometry: g } = this,
      P = g.attributes.position,
      N = g.attributes.normal,
      C = g.attributes.color,
      a = P.array,
      b = N.array,
      d = C.array,
      X = c.X,
      M = c.N,
      S = c.C;
    for (let i = 0, k = 0; i < map.length; i++) {
      const q = map[i] * 3;
      for (let e = 0; e < 3; e++, k++) {
        a[k] = X[q + e];
        b[k] = M[q + e];
        d[k] = S[q + e];
      }
    }
    P.needsUpdate = N.needsUpdate = C.needsUpdate = true;
    this.fuzz?.update();
  }
  removeFromParent() {
    this.mesh.removeFromParent();
    this.fuzz?.mesh.removeFromParent();
    this.fuzz?.mesh.geometry.dispose();
    this.doll.drapes.delete(this);
  }
}
// strands that ride on moving cloth
class Fuzz {
  constructor(d, h, tone) {
    const g = d.geometry,
      P = g.attributes.position.array,
      U = g.attributes.uv.array,
      I = g.index.array,
      r = seeded(12),
      A = [];
    d.sync();
    let sum = 0;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3],
        ux = P[b] - P[a],
        uy = P[b + 1] - P[a + 1],
        uz = P[b + 2] - P[a + 2],
        vx = P[c] - P[a],
        vy = P[c + 1] - P[a + 1],
        vz = P[c + 2] - P[a + 2];
      sum += hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
      A.push(sum);
    }
    const n = (this.n = min(h.w > 0.005 ? 1500 : 3600, (sum * h.d * 0.55) | 0)),
      V5 = new Float32Array(n * 15),
      N5 = new Float32Array(n * 15),
      C5 = new Float32Array(n * 15),
      X = [];
    this.g = g;
    this.h = h;
    this.id = new Uint32Array(n * 3);
    this.f = new Float32Array(n * 8);
    const c = new T.Color();
    for (let s = 0; s < n; s++) {
      const t = r() * sum;
      let lo = 0,
        hi = A.length - 1;
      while (lo < hi) {
        const k = (lo + hi) >> 1;
        A[k] < t ? (lo = k + 1) : (hi = k);
      }
      let u = r(),
        v = r();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const J = [I[lo * 3], I[lo * 3 + 1], I[lo * 3 + 2]],
        w = 1 - u - v;
      this.id.set(J, s * 3);
      this.f.set([w, u, v, (r() - 0.5) * 2 * h.wild, (r() - 0.5) * 2 * h.wild, h.l * (0.55 + r() * 0.8), r() * TAU, 0], s * 8);
      tone(U[J[0] * 2] * w + U[J[1] * 2] * u + U[J[2] * 2] * v, U[J[0] * 2 + 1] * w + U[J[1] * 2 + 1] * u + U[J[2] * 2 + 1] * v, c, r);
      [0.5, 0.5, 0.85, 0.85, 1.15].forEach((k, i) => C5.set([c.r * k, c.g * k, c.b * k], s * 15 + i * 3));
      const q = s * 5;
      X.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4);
    }
    const G = new T.BufferGeometry();
    for (const [k, a] of [
      ['position', V5],
      ['normal', N5],
      ['color', C5]
    ])
      G.setAttribute(k, new T.BufferAttribute(a, 3));
    G.setIndex(X);
    this.mesh = new T.Mesh(G, hairMat);
    this.mesh.castShadow = false;
    this.mesh.frustumCulled = false;
    d.doll.room.add(this.mesh);
  }
  update() {
    const { n, id, f, h } = this,
      P = this.g.attributes.position.array,
      N = this.g.attributes.normal.array,
      A = this.mesh.geometry.attributes,
      V5 = A.position.array,
      N5 = A.normal.array,
      w = h.w * 1.15;
    for (let s = 0; s < n; s++) {
      const a = id[s * 3] * 3,
        b = id[s * 3 + 1] * 3,
        c = id[s * 3 + 2] * 3,
        F = s * 8,
        w0 = f[F],
        w1 = f[F + 1],
        w2 = f[F + 2],
        x = P[a] * w0 + P[b] * w1 + P[c] * w2,
        y = P[a + 1] * w0 + P[b + 1] * w1 + P[c + 1] * w2,
        z = P[a + 2] * w0 + P[b + 2] * w1 + P[c + 2] * w2,
        nx = N[a],
        ny = N[a + 1],
        nz = N[a + 2];
      let ex = P[b] - P[a],
        ey = P[b + 1] - P[a + 1],
        ez = P[b + 2] - P[a + 2];
      const l = 1 / (hypot(ex, ey, ez) || 1);
      ex *= l;
      ey *= l;
      ez *= l;
      const tx = ny * ez - nz * ey,
        ty = nz * ex - nx * ez,
        tz = nx * ey - ny * ex,
        r1 = f[F + 3],
        r2 = f[F + 4],
        L = f[F + 5];
      let dx = nx + ex * r1 + tx * r2,
        dy = ny + ey * r1 + ty * r2 - h.sag,
        dz = nz + ez * r1 + tz * r2;
      const m = L / (hypot(dx, dy, dz) || 1);
      dx *= m;
      dy *= m;
      dz *= m;
      const q = f[F + 6],
        cs = cos(q) * w,
        sn = sin(q) * w,
        sx = ex * cs + tx * sn,
        sy = ey * cs + ty * sn,
        sz = ez * cs + tz * sn,
        o = s * 15,
        dr = h.sag * L;
      V5[o] = x + sx;
      V5[o + 1] = y + sy;
      V5[o + 2] = z + sz;
      V5[o + 3] = x - sx;
      V5[o + 4] = y - sy;
      V5[o + 5] = z - sz;
      V5[o + 6] = x + dx * 0.5 + sx * 0.8;
      V5[o + 7] = y + dy * 0.5 - dr * 0.1 + sy * 0.8;
      V5[o + 8] = z + dz * 0.5 + sz * 0.8;
      V5[o + 9] = x + dx * 0.5 - sx * 0.8;
      V5[o + 10] = y + dy * 0.5 - dr * 0.1 - sy * 0.8;
      V5[o + 11] = z + dz * 0.5 - sz * 0.8;
      V5[o + 12] = x + dx;
      V5[o + 13] = y + dy - dr * 0.45;
      V5[o + 14] = z + dz;
      for (let k = 0; k < 15; k += 3) {
        N5[o + k] = nx;
        N5[o + k + 1] = ny + 0.2;
        N5[o + k + 2] = nz;
      }
    }
    A.position.needsUpdate = A.normal.needsUpdate = true;
  }
}
// one of her photographed skirts, carried by an invisible skirt of real cloth so its pleats and fringe swing
class Carried {
  // ride on cloth that is already there
  ride(src, mat, c) {
    src.applyMatrix4(this.doll.g.matrixWorld);
    const P = src.attributes.position.array,
      S = src.attributes.normal.array,
      n = P.length / 3,
      nu = c.nu,
      nv = c.nv;
    this.c = c;
    this.own = false;
    c.shade();
    this.bind = new Float32Array(n * 6);
    this.cell = new Uint32Array(n * 4);
    this.F = new Float32Array(12);
    const Y = [],
      e = this.doll.g.matrixWorld.clone().invert().elements,
      turn = Math.atan2(e[8], e[10]),
      ox = this.doll.g.position.x,
      oz = this.doll.g.position.z;
    for (let j = 0; j <= nv; j++) {
      let y = 0;
      for (let i = 0; i < nu; i++) y += c.X[(j * nu + i) * 3 + 1];
      Y.push(y / nu);
    }
    for (let i = 0; i < n; i++) {
      const x = P[i * 3],
        y = P[i * 3 + 1],
        z = P[i * 3 + 2],
        a = (((Math.atan2(x - ox, z - oz + 0.004) + turn - PI) / TAU) * nu + nu * 4) % nu;
      let j0 = 0;
      while (j0 < nv - 1 && Y[j0 + 1] > y) j0++;
      const i0 = floor(a),
        fu = a - i0,
        fv = clamp((Y[j0] - y) / (Y[j0] - Y[j0 + 1]), -0.2, 1.6),
        K = [c.id(i0, j0), c.id(i0 + 1, j0), c.id(i0, j0 + 1), c.id(i0 + 1, j0 + 1)];
      this.cell.set(K, i * 4);
      const F = this.frame(c, K, fu, fv);
      this.bind.set(
        [
          fu,
          fv,
          (x - F[0]) * F[3] + (y - F[1]) * F[4] + (z - F[2]) * F[5],
          S[i * 3] * F[3] + S[i * 3 + 1] * F[4] + S[i * 3 + 2] * F[5],
          S[i * 3] * F[6] + S[i * 3 + 1] * F[7] + S[i * 3 + 2] * F[8],
          S[i * 3] * F[9] + S[i * 3 + 1] * F[10] + S[i * 3 + 2] * F[11]
        ],
        i * 6
      );
    }
    this.show(src, mat);
  }
  show(src, mat) {
    const g = (this.geometry = new T.BufferGeometry());
    for (const k of ['position', 'normal']) {
      const b = new T.BufferAttribute(new Float32Array(src.attributes[k].array), 3);
      b.setUsage(T.DynamicDrawUsage);
      g.setAttribute(k, b);
    }
    g.setAttribute('uv', src.attributes.uv);
    g.setIndex(src.index);
    this.mesh = new T.Mesh(g, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.doll.room.add(this.mesh);
    this.doll.drapes.add(this);
  }
  constructor(doll, src, mat, f, stiff, cage) {
    const P = src.attributes.position.array,
      S = src.attributes.normal.array,
      n = P.length / 3,
      nu = 60;
    this.doll = doll;
    this.userData = {};
    if (cage) return this.ride(src, mat, cage);
    const y1 = -min(
        ...(() => {
          let m = 9,
            M = -9;
          for (let i = 0; i < n; i++) {
            m = min(m, P[i * 3 + 1]);
            M = max(M, P[i * 3 + 1]);
          }
          this.lo = m;
          this.hi = M;
          return [-m];
        })()
      ),
      top = this.hi,
      low = this.lo,
      nv = max(8, round((top - low) / 0.036)),
      sum = new Float32Array(nu * (nv + 1)),
      cnt = new Float32Array(nu * (nv + 1));
    this.doll = doll;
    this.userData = {};
    for (let i = 0; i < n; i++) {
      const x = P[i * 3],
        y = P[i * 3 + 1],
        z = P[i * 3 + 2] + 0.004,
        a = ((Math.atan2(x, z) + PI) / TAU) * nu,
        j = round(((top - y) / (top - low)) * nv),
        k = j * nu + (round(a) % nu);
      sum[k] += hypot(x, z);
      cnt[k]++;
    }
    let R = Array.from(sum, (v, k) => (cnt[k] ? v / cnt[k] : 0));
    for (let it = 0; it < 60 && R.some(v => !v); it++)
      R = R.map((v, k) => {
        if (v) return v;
        const j = floor(k / nu),
          i = k % nu,
          q = [
            R[j * nu + ((i + 1) % nu)],
            R[j * nu + ((i + nu - 1) % nu)],
            R[max(0, j - 1) * nu + i],
            j < nv ? R[(j + 1) * nu + i] : 0
          ].filter(Boolean);
        return q.length ? q.reduce((a, b) => a + b) / q.length : 0;
      });
    for (let it = 0; it < 3; it++)
      R = R.map((v, k) => {
        const j = floor(k / nu),
          i = k % nu;
        return (
          (v * 2 + R[j * nu + ((i + 1) % nu)] + R[j * nu + ((i + nu - 1) % nu)] + R[max(0, j - 1) * nu + i] + R[min(nv, j + 1) * nu + i]) /
          6
        );
      });
    const A = i => -PI + (i / nu) * TAU,
      at = (u, v, i, j) => {
        const a = A(i),
          r = max(R[j * nu + (i % nu)], torso(max(0.87, top - v * (top - low)), a) + 0.01);
        return [sin(a) * r, top - v * (top - low), cos(a) * r - 0.004];
      },
      c = (this.c = sheet({
        nu,
        nv,
        closed: true,
        at,
        uv: at,
        d3: true,
        hit: 'skirt',
        gap: 0.011,
        stiff,
        feel: { ...feel(f), b: stiff },
        pin: (u, v, i, j) => (j < 2 || top - v * (top - low) > 1.0 ? [0, ...at(u, v, i, j)] : null)
      }));
    this.bind = new Float32Array(n * 6);
    this.cell = new Uint32Array(n * 4);
    c.shade();
    const V3 = (a, k) => [a[k * 3], a[k * 3 + 1], a[k * 3 + 2]];
    for (let i = 0; i < n; i++) {
      const x = P[i * 3],
        y = P[i * 3 + 1],
        z = P[i * 3 + 2],
        a = (((Math.atan2(x, z + 0.004) + PI) / TAU) * nu + nu) % nu,
        q = clamp(((top - y) / (top - low)) * nv, 0, nv - 0.0001),
        i0 = floor(a),
        j0 = floor(q),
        fu = a - i0,
        fv = q - j0,
        K = [c.id(i0, j0), c.id(i0 + 1, j0), c.id(i0, j0 + 1), c.id(i0 + 1, j0 + 1)];
      this.cell.set(K, i * 4);
      const F = this.frame(c, K, fu, fv),
        d = [x - F[0], y - F[1], z - F[2]],
        N = V3(S, i);
      this.bind.set(
        [
          fu,
          fv,
          d[0] * F[3] + d[1] * F[4] + d[2] * F[5],
          N[0] * F[3] + N[1] * F[4] + N[2] * F[5],
          N[0] * F[6] + N[1] * F[7] + N[2] * F[8],
          N[0] * F[9] + N[1] * F[10] + N[2] * F[11]
        ],
        i * 6
      );
    }
    this.show(src, mat);
    c.move(doll.g.matrixWorld.elements);
    this.own = true;
    this.F = new Float32Array(12);
  }
  frame(c, K, u, v, o = []) {
    const X = c.X,
      N = c.N,
      w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
    let x = 0,
      y = 0,
      z = 0,
      nx = 0,
      ny = 0,
      nz = 0;
    for (let k = 0; k < 4; k++) {
      const q = K[k] * 3,
        m = w[k];
      x += X[q] * m;
      y += X[q + 1] * m;
      z += X[q + 2] * m;
      nx += N[q] * m;
      ny += N[q + 1] * m;
      nz += N[q + 2] * m;
    }
    let l = 1 / (hypot(nx, ny, nz) || 1);
    nx *= l;
    ny *= l;
    nz *= l;
    const a = K[0] * 3,
      b = K[1] * 3;
    let ex = X[b] - X[a],
      ey = X[b + 1] - X[a + 1],
      ez = X[b + 2] - X[a + 2];
    const d = ex * nx + ey * ny + ez * nz;
    ex -= d * nx;
    ey -= d * ny;
    ez -= d * nz;
    l = 1 / (hypot(ex, ey, ez) || 1);
    ex *= l;
    ey *= l;
    ez *= l;
    o[0] = x;
    o[1] = y;
    o[2] = z;
    o[3] = nx;
    o[4] = ny;
    o[5] = nz;
    o[6] = ex;
    o[7] = ey;
    o[8] = ez;
    o[9] = ny * ez - nz * ey;
    o[10] = nz * ex - nx * ez;
    o[11] = nx * ey - ny * ex;
    return o;
  }
  sync() {
    const { c, cell, bind, geometry: g } = this,
      P = g.attributes.position,
      N = g.attributes.normal,
      a = P.array,
      b = N.array,
      X = c.X,
      M = c.N,
      n = cell.length / 4;
    for (let i = 0; i < n; i++) {
      const q = i * 4,
        r = i * 6,
        A = cell[q] * 3,
        B1 = cell[q + 1] * 3,
        C1 = cell[q + 2] * 3,
        D = cell[q + 3] * 3,
        u = bind[r],
        v = bind[r + 1],
        w0 = (1 - u) * (1 - v),
        w1 = u * (1 - v),
        w2 = (1 - u) * v,
        w3 = u * v;
      let nx = M[A] * w0 + M[B1] * w1 + M[C1] * w2 + M[D] * w3,
        ny = M[A + 1] * w0 + M[B1 + 1] * w1 + M[C1 + 1] * w2 + M[D + 1] * w3,
        nz = M[A + 2] * w0 + M[B1 + 2] * w1 + M[C1 + 2] * w2 + M[D + 2] * w3,
        l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nx *= l;
      ny *= l;
      nz *= l;
      let ex = X[B1] - X[A],
        ey = X[B1 + 1] - X[A + 1],
        ez = X[B1 + 2] - X[A + 2];
      const d = ex * nx + ey * ny + ez * nz;
      ex -= d * nx;
      ey -= d * ny;
      ez -= d * nz;
      l = 1 / (Math.sqrt(ex * ex + ey * ey + ez * ez) || 1);
      ex *= l;
      ey *= l;
      ez *= l;
      const o = bind[r + 2],
        n0 = bind[r + 3],
        n1 = bind[r + 4],
        n2 = bind[r + 5],
        k = i * 3;
      a[k] = X[A] * w0 + X[B1] * w1 + X[C1] * w2 + X[D] * w3 + nx * o;
      a[k + 1] = X[A + 1] * w0 + X[B1 + 1] * w1 + X[C1 + 1] * w2 + X[D + 1] * w3 + ny * o;
      a[k + 2] = X[A + 2] * w0 + X[B1 + 2] * w1 + X[C1 + 2] * w2 + X[D + 2] * w3 + nz * o;
      b[k] = nx * n0 + ex * n1 + (ny * ez - nz * ey) * n2;
      b[k + 1] = ny * n0 + ey * n1 + (nz * ex - nx * ez) * n2;
      b[k + 2] = nz * n0 + ez * n1 + (nx * ey - ny * ex) * n2;
    }
    P.needsUpdate = N.needsUpdate = true;
  }
  removeFromParent() {
    this.mesh.removeFromParent();
    this.doll.drapes.delete(this);
  }
}
// locks of hair: each one is a chain that swings, drawn as a flat tapering tress
class Locks {
  constructor(doll, list, mat, o = {}) {
    const c = (this.c = chains({ list, feel: { b: o.stiff ?? 0.35, air: 0.8 }, bend: o.stiff ?? 0.35, gap: 0.006 }));
    this.doll = doll;
    this.userData = {};
    this.list = list;
    const S = (this.S = 5),
      Z = (this.Z = 2);
    this.m = list.map(l => (l.pts.length - 1) * Z + 1);
    const n = this.m.reduce((a, b) => a + b) * (S + 1),
      U = new Float32Array(n * 2),
      I = [];
    let v = 0;
    list.forEach((l, k) => {
      const m = this.m[k];
      for (let j = 0; j < m; j++)
        for (let i = 0; i <= S; i++) {
          const q = (v + j) * (S + 1) + i;
          U.set([(i / S) * 0.22 + k * 0.137, j * 0.045], q * 2);
          if (j < m - 1 && i < S) I.push(q, q + S + 1, q + 1, q + S + 1, q + S + 2, q + 1);
        }
      v += m;
    });
    const g = (this.geometry = new T.BufferGeometry());
    for (const k of ['position', 'normal']) {
      const b = new T.BufferAttribute(new Float32Array(n * 3), 3);
      b.setUsage(T.DynamicDrawUsage);
      g.setAttribute(k, b);
    }
    g.setAttribute('uv', new T.BufferAttribute(U, 2));
    g.setIndex(I);
    this.mesh = new T.Mesh(g, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    doll.room.add(this.mesh);
    doll.drapes.add(this);
    c.move(doll.g.matrixWorld.elements);
  }
  sync() {
    const { c, S, Z, list, geometry: g, doll } = this,
      X = c.X,
      P = g.attributes.position.array,
      N = g.attributes.normal.array,
      H = doll.phys.mats.head[0],
      hx = H[4] * 1.74 + H[12],
      hy = H[5] * 1.74 + H[13],
      hz = H[6] * 1.74 + H[14],
      W = (this.W ??= new Float32Array(200));
    let v = 0,
      st = 0;
    list.forEach((l, li) => {
      const M = l.pts.length,
        m = this.m[li];
      for (let j = 0; j < m; j++) {
        const q = min(M - 2, floor(j / Z)),
          t = j / Z - q,
          a = (st + max(0, q - 1)) * 3,
          b = (st + q) * 3,
          d = (st + q + 1) * 3,
          e = (st + min(M - 1, q + 2)) * 3,
          t2 = t * t,
          t3 = t2 * t,
          w0 = -0.5 * t3 + t2 - 0.5 * t,
          w1 = 1.5 * t3 - 2.5 * t2 + 1,
          w2 = -1.5 * t3 + 2 * t2 + 0.5 * t,
          w3 = 0.5 * t3 - 0.5 * t2;
        for (let k = 0; k < 3; k++) W[j * 3 + k] = X[a + k] * w0 + X[b + k] * w1 + X[d + k] * w2 + X[e + k] * w3;
      }
      for (let j = 0; j < m; j++) {
        const a = j * 3,
          b = max(0, j - 1) * 3,
          d = min(m - 1, j + 1) * 3;
        let tx = W[d] - W[b],
          ty = W[d + 1] - W[b + 1],
          tz = W[d + 2] - W[b + 2],
          q = 1 / (hypot(tx, ty, tz) || 1);
        tx *= q;
        ty *= q;
        tz *= q;
        let ox = W[a] - hx,
          oy = j < 3 * Z ? W[a + 1] - hy : 0,
          oz = W[a + 2] - hz;
        q = ox * tx + oy * ty + oz * tz;
        ox -= q * tx;
        oy -= q * ty;
        oz -= q * tz;
        q = 1 / (hypot(ox, oy, oz) || 1);
        ox *= q;
        oy *= q;
        oz *= q;
        const sx = ty * oz - tz * oy,
          sy = tz * ox - tx * oz,
          sz = tx * oy - ty * ox,
          f = j / (m - 1),
          w = l.w * (0.55 + 0.6 * sin(PI * min(1, f * 0.85 + 0.12))) * (f > 0.78 ? 1 - (f - 0.78) * 4.2 : 1);
        for (let i = 0; i <= S; i++) {
          const e = (i / S) * TAU,
            cs = cos(e),
            sn = sin(e),
            k = (v + j * (S + 1) + i) * 3;
          P[k] = W[a] + (sx * cs + ox * sn * 0.42) * w;
          P[k + 1] = W[a + 1] + (sy * cs + oy * sn * 0.42) * w;
          P[k + 2] = W[a + 2] + (sz * cs + oz * sn * 0.42) * w;
          N[k] = sx * cs * 0.6 + ox * sn;
          N[k + 1] = sy * cs * 0.6 + oy * sn;
          N[k + 2] = sz * cs * 0.6 + oz * sn;
        }
      }
      v += m * (S + 1);
      st += M;
    });
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  removeFromParent() {
    this.mesh.removeFromParent();
    this.doll.drapes.delete(this);
  }
}

// poses. Arms are [out, forward, twist, elbow]; hips are [forward, turn, out]; r is her right side as you see it on the +x side
const REST = {
  aL: [0.13, 0.06, 0, 0.16],
  aR: [0.13, 0.06, 0, 0.16],
  hL: [0, 0, 0],
  hR: [0, 0, 0],
  kL: 0,
  kR: 0,
  p: [0, 0, 0],
  c: [0, 0, 0],
  h: [0, 0, 0]
};
export const POSES = [
  ['Stand', {}],
  ['Hands on hips', { aL: [0.86, -0.12, -1.5, 1.55], aR: [0.86, -0.12, -1.5, 1.55], hL: [0, 0, 0.1], hR: [0, 0, 0.1], h: [-0.06, 0, 0] }],
  [
    'The skater',
    {
      aL: [2.45, 0.18, 1.57, 1.85],
      aR: [2.55, 0.18, 1.57, 1.75],
      p: [0, 0, 0.09],
      c: [0, 0, -0.14],
      hR: [0.1, -0.25, 0.06],
      kR: 0.34,
      h: [0, 0, 0.08]
    }
  ],
  [
    'The cover',
    {
      aR: [1.95, 0.42, 1.5, 2.2],
      aL: [0.34, -0.1, -0.4, 0.3],
      p: [0, 0, -0.08],
      c: [0, 0.12, 0.12],
      h: [-0.05, -0.25, 0.05],
      hL: [0.06, 0.1, 0.02],
      kL: 0.2
    }
  ],
  [
    'The coat',
    { aL: [0.05, 0.22, 0.3, 0.1], aR: [0.05, 0.22, 0.3, 0.1], hL: [0, 0.42, 0.1], hR: [0, -0.42, 0.1], c: [0.1, 0, 0], h: [0.16, 0, 0.05] }
  ],
  [
    'The queen',
    { aL: [1.05, 0.25, 0.2, 0.5], aR: [0.8, -0.1, -1.5, 1.5], h: [-0.2, 0.18, 0], c: [-0.05, 0, 0], hR: [0.16, -0.1, 0.06], kR: 0.12 }
  ],
  [
    'Game day',
    {
      aR: [0.86, -0.12, -1.5, 1.55],
      aL: [0.12, 0.05, 0, 0.12],
      p: [0, 0, 0.13],
      c: [0, 0, -0.17],
      hL: [0, 0.1, 0.16],
      hR: [0.05, -0.3, 0.14],
      kR: 0.22,
      h: [0, -0.3, -0.04]
    }
  ],
  [
    'The doll',
    { aL: [0.62, 0.62, 0.5, 1.35], aR: [0.62, 0.62, 0.5, 1.35], h: [0.02, 0.12, 0.2], hL: [0, 0.25, 0.04], hR: [0, -0.25, 0.04] }
  ]
];

export class Doll {
  constructor() {
    this.g = new T.Group();
    this.bones = B.map(([n, p, x, y, z]) => {
      const b = new T.Bone();
      b.name = n;
      const q = p < 0 ? [0, 0, 0] : B[p].slice(2);
      b.position.set(x - q[0], y - q[1], z - q[2]);
      return b;
    });
    B.forEach((b, i) => {
      if (b[1] >= 0) this.bones[b[1]].add(this.bones[i]);
    });
    this.g.add(this.bones[0]);
    this.g.updateMatrixWorld(true);
    this.sk = new T.Skeleton(this.bones);
    this.b = k => this.bones[ID[k]];
    this.worn = new Map();
    this.skin = { value: new T.Color('#7a4a30') };
    this.lips = { value: new T.Color('#7c1522') };
    this.lids = { value: new T.Color('#a9b321') };
    this.cur = structuredClone(REST);
    this.lift = 0;
    this.look = {};
    this.seq = 0;
    this.room = new T.Group();
    this.drapes = new Set();
    this.time = 0;
    this.sub = 6;
    this.wind = [0, 0, 0];
    const by = {},
      inv = {};
    B.forEach((b, i) => {
      by[b[0]] = this.bones[i];
      inv[b[0]] = this.sk.boneInverses[i];
    });
    this.phys = new Body(torso, by, inv);
    this.skinM = B.map(() => new Float32Array(16));
    this.brow = { value: new T.Color('#1a0f0a') };
    this.eyes = { value: new T.Color('#4a2a16') };
    this.mat = new T.MeshPhysicalMaterial({
      roughness: 0.5,
      sheen: 0.55,
      sheenRoughness: 0.45,
      sheenColor: new T.Color('#c98a6a'),
      clearcoat: 0.12,
      clearcoatRoughness: 0.45
    });
    const S = this;
    this.mat.onBeforeCompile = s => {
      s.uniforms.uS = S.skin;
      s.uniforms.uL = S.lips;
      s.uniforms.uE = S.lids;
      s.uniforms.uI = S.eyes;
      s.uniforms.uH = S.brow;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vO;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;');
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vO;uniform vec3 uS,uL,uE,uI,uH;float ln(float d,float w){return 1.-smoothstep(w*.55,w,abs(d));}'
        )
        .replace(
          'vec4 diffuseColor = vec4( diffuse, opacity );',
          `vec3 col=uS;vec3 q=vO;if(q.y>1.6&&q.z>.03){float sx=sign(q.x),x=abs(q.x),u=x-.0325,w=.0205,yc=1.7372+u*.13;float k=clamp(1.-pow(u/w,2.),0.,1.);float up=yc+.0098*pow(k,.72),lo=yc-.0064*pow(k,.9);vec3 dk=vec3(.012,.008,.010);
vec2 sh=vec2((x-.0345)/.0285,(q.y-1.7475)/.0145);col=mix(col,uE,(1.-smoothstep(.35,1.08,length(sh)))*.95*step(lo-.001,q.y));col=mix(col,uE*1.5+.12,(1.-smoothstep(.1,.75,length(vec2((x-.030)/.016,(q.y-1.7505)/.0045))))*.35);
float in_=step(lo,q.y)*step(q.y,up)*step(x,.0325+w)*step(.0325-w,x);if(in_>.5){vec2 e=vec2(q.x-sx*.0320,q.y-yc-.0012);float d=length(e);vec3 ey=vec3(.80,.77,.74)*(1.-.45*smoothstep(up-.0042,up,q.y));ey=mix(ey,uI*.35,1.-smoothstep(.0082,.0088,d));ey=mix(ey,uI*(1.1+1.3*smoothstep(.002,-.007,e.y)),1.-smoothstep(.0070,.0079,d));ey=mix(ey,dk,1.-smoothstep(.0034,.0040,d));ey=mix(ey,vec3(1.),1.-smoothstep(.0014,.0020,length(e-vec2(-.0028,.0034))));ey=mix(ey,vec3(.9),(1.-smoothstep(.0007,.0011,length(e-vec2(.0030,-.0030))))*.8);ey*=1.-.55*smoothstep(up-.0026,up,q.y);col=ey;}
float ln1=(1.-smoothstep(.0008,.0019,abs(q.y-up-.0004-.0006*smoothstep(0.,.02,u))-.0004*smoothstep(-.02,.02,u)))*step(.0325-w,x)*step(x,.0325+w);col=mix(col,dk,ln1);float wg=yc+.0006+.52*(x-.0505);col=mix(col,dk,(1.-smoothstep(.0006,.0022-.10*(x-.0505),abs(q.y-wg)))*step(.0500,x)*step(x,.0628));
float lt=clamp((x-.0145)/.044,0.,1.),fr=fract(lt*8.),ll=.0022+.0060*lt;float la=step(up,q.y)*step(q.y,up+ll)*(1.-smoothstep(.10,.30,abs(fr-.5-(q.y-up)/ll*.35)+(q.y-up)/ll*.12))*step(.016,x)*step(x,.056);col=mix(col,dk,la);col=mix(col,dk,(1.-smoothstep(.0003,.0011,abs(q.y-lo)))*.55*step(.0325-w*.7,x)*step(x,.0325+w));
float by=1.7655+.34*(x-.0145)-6.2*pow(x-.0145,2.);col=mix(col,uH*.55,(1.-smoothstep(.0012,.0040-.030*max(0.,x-.030),abs(q.y-by)))*smoothstep(.0125,.0165,x)*(1.-smoothstep(.054,.059,x))*.95);
float lu=1.6702+.0076*(1.-pow(x/.0205,2.))-.0030*(1.-smoothstep(0.,.0050,x)),lb=1.6655-.0098*(1.-pow(x/.0190,2.));float lp=step(x,.0205)*step(lb,q.y)*step(q.y,lu)*step(.05,q.z);vec3 lc=uL*(1.+.55*(1.-smoothstep(.0,.0032,abs(q.y-1.6615)))*step(x,.010));col=mix(col,lc,lp);col=mix(col,uL*.30,lp*ln(q.y-1.6676-.0010*smoothstep(0.,.018,x),.0011));vec2 bl=vec2((x-.052)/.026,(q.y-1.703)/.016);col=mix(col,mix(col,uL,.42),(1.-smoothstep(.05,1.2,length(bl)))*.55);col=mix(col,col*1.28,(1.-smoothstep(.0,1.,length(vec2(x/.005,(q.y-1.715)/.022))))*.5);col*=1.-.20*smoothstep(1.665,1.645,q.y);}
if(q.y>.7&&q.y<1.45){float ax=abs(q.x);float tp=1.392-.030*(1.-smoothstep(.0,.095,ax))+.012*smoothstep(.10,.16,ax),bt=.842+.62*ax*ax*8.*.9-.012;float on=(1.-smoothstep(tp-.0012,tp+.0012,q.y))*smoothstep(bt-.0012,bt+.0012,q.y);vec3 li=vec3(.72,.62,.49)*(.94+.06*sin(q.y*2600.)*sin((q.x+q.z)*2600.));float sm=ln(ax,.0016)+ln(ax-.072+.35*abs(q.y-1.16)*-.18,.0016)+ln(q.y-1.155,.0022);li=mix(li,li*.5,min(1.,sm)*.8);float ed=ln(q.y-tp+.006,.0014)+ln(q.y-bt-.006,.0014);li=mix(li,vec3(.30,.05,.06),min(1.,ed)*.9);col=mix(col,li,on);}
vec4 diffuseColor=vec4(col,opacity);`
        );
    };
  }
  async init() {
    await ready;
    this.b('head').scale.setScalar(1.09);
    const d = (await model('doll')).scene;
    this.raw = {};
    d.updateMatrixWorld(true);
    d.traverse(m => {
      if (!m.isMesh) return;
      const s = m.geometry,
        n = s.attributes.position.count,
        P = new Float32Array(n * 3),
        N = new Float32Array(n * 3),
        v = V(),
        nm = new T.Matrix3().getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(s.attributes.position, i)
          .applyMatrix4(m.matrixWorld)
          .toArray(P, i * 3);
        v.fromBufferAttribute(s.attributes.normal, i)
          .applyMatrix3(nm)
          .normalize()
          .toArray(N, i * 3);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(P, 3));
      g.setAttribute('normal', new T.BufferAttribute(N, 3));
      g.setIndex(s.index.clone());
      this.raw[m.name || m.parent.name] = g;
    });
    {
      const g = this.raw.body,
        P = g.attributes.position,
        N = g.attributes.normal,
        I = g.index.array,
        key = new Map(),
        id = [],
        A = [];
      for (let i = 0; i < P.count; i++) {
        const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => round(v * 2e4)).join();
        if (!key.has(k)) {
          key.set(k, A.length);
          A.push({ p: V().fromBufferAttribute(P, i), n: new Set() });
        }
        id.push(key.get(k));
      }
      for (let i = 0; i < I.length; i += 3)
        for (const [a, b] of [
          [0, 1],
          [1, 2],
          [2, 0]
        ]) {
          const x = id[I[i + a]],
            y = id[I[i + b]];
          A[x].n.add(y);
          A[y].n.add(x);
        }
      const near = A.map(v => smooth(1.47, 1.505, v.p.y) * (1 - smooth(1.575, 1.62, v.p.y)));
      for (let k = 0; k < 26; k++) {
        const q = A.map((v, i) => {
          if (!near[i]) return v.p;
          const m = V();
          for (const j of v.n) m.add(A[j].p);
          return v.p.clone().lerp(m.divideScalar(v.n.size), near[i] * 0.62);
        });
        A.forEach((v, i) => {
          v.p = q[i];
        });
      }
      for (let i = 0; i < P.count; i++) P.setXYZ(i, ...A[id[i]].p.toArray());
      const keep = N.clone();
      g.computeVertexNormals();
      const M = g.attributes.normal,
        sum = A.map(() => V());
      for (let i = 0; i < P.count; i++) sum[id[i]].add(V().fromBufferAttribute(M, i));
      for (let i = 0; i < P.count; i++) {
        const w = near[id[i]],
          v = V()
            .fromBufferAttribute(keep, i)
            .lerp(sum[id[i]].clone().normalize(), min(1, w * 2))
            .normalize();
        M.setXYZ(i, v.x, v.y, v.z);
      }
    }
    {
      const g = this.raw.fore,
        P = g.attributes.position,
        I = g.index.array,
        o = [];
      for (let i = 0; i < I.length; i += 3)
        if (max(P.getY(I[i]), P.getY(I[i + 1]), P.getY(I[i + 2])) < -0.205) o.push(I[i], I[i + 1], I[i + 2]);
      const h = g.clone();
      h.setIndex(o);
      this.raw.hand = h;
    }
    this.body = this.skinned(skin(this.raw.body, weigh.body), this.mat);
    this.feet = [-1, 1].map(s => {
      const g = this.raw[s < 0 ? 'footL' : 'footR'],
        P = g.attributes.position,
        U = new Float32Array(P.count * 2);
      for (let i = 0; i < P.count; i++) U.set([P.getZ(i), P.getX(i) + P.getY(i)], i * 2);
      g.setAttribute('uv', new T.BufferAttribute(U, 2));
      return this.skinned(skin(g, weigh.one(s < 0 ? 5 : 8)), this.mat);
    });
    this.limbs = [];
    for (const s of ['L', 'R'])
      for (const [k, r] of [
        ['arm', 'upper'],
        ['fore', 'fore']
      ]) {
        const m = new T.Mesh(this.raw[r], this.mat);
        m.castShadow = true;
        if (s === 'L') m.scale.x = -1;
        this.b(k + s).add(m);
        this.limbs.push(m);
        if (k === 'fore') {
          const h = new T.Mesh(this.raw.hand, this.mat);
          h.castShadow = true;
          h.visible = false;
          if (s === 'L') h.scale.x = -1;
          this.b('fore' + s).add(h);
          (this.hands ??= []).push(h);
        }
      }
    this.pose({}, 1);
    return this;
  }
  skinned(g, m) {
    const o = new T.SkinnedMesh(g, m);
    o.bind(this.sk, new T.Matrix4());
    o.frustumCulled = false;
    o.castShadow = o.receiveShadow = true;
    this.g.add(o);
    return o;
  }
  take(k) {
    for (const o of this.worn.get(k) || []) {
      o.removeFromParent();
      if (!o.userData.keep) {
        o.geometry?.dispose();
      }
    }
    this.worn.delete(k);
  }
  // put on a list of parts
  async dress(slot, parts, fabs, tok) {
    const out = [];
    for (const p of parts) {
      const f = fabs[p.slot] || fabs[0] || 'tape',
        f2 = fabs[1] || f,
        live = p.sim && !p.settle,
        hairy = !p.bare && HAIRY[f];
      let geo = p.geo;
      if (p.settle) geo = this.settled(p.sim, p.settle, feel(f));
      const m =
        live && p.trim
          ? [await fabric(f, null, T.DoubleSide, true), await fabric(f2, null, T.DoubleSide, true)]
          : await fabric(f, geo, p.d || live ? T.DoubleSide : T.FrontSide, !!p.sim);
      out.push({ p, geo, m, f, hairy, tone: hairy ? await toneOf(f) : null, live });
    }
    if (tok !== this.tok[slot]) return;
    this.take(slot);
    const L = [],
      made = new Map();
    this.g.updateMatrixWorld(true);
    for (const { p, geo, m, f, hairy, tone, live } of out) {
      if (p.carry || p.on) {
        const d = new Carried(this, geo, m, f, p.carry || 0.2, made.get(p.on)?.c);
        L.push(d);
        continue;
      }
      if (live) {
        const d = new Drape(this, p, m, f, tone, hairy, made.get(p.onto?.part));
        made.set(p, d);
        L.push(d);
        continue;
      }
      const hair = hairy ? strands(geo, hairy, tone, 5, p.most || 6000) : null;
      if (p.bone != null) {
        for (const [g, k] of [
          [geo, m],
          [hair, hairMat]
        ]) {
          if (!g) continue;
          const o = new T.Mesh(g, k);
          o.castShadow = o.receiveShadow = true;
          if (p.flip) o.scale.x = -1;
          this.bones[p.bone].add(o);
          L.push(o);
        }
        continue;
      }
      L.push(this.skinned(skin(geo, p.w), m));
      if (hair) {
        const R = hair.userData.roots,
          n = hair.attributes.position.count,
          I = new Uint16Array(n * 4),
          S = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          const r = p.w(R[i * 3], R[i * 3 + 1], R[i * 3 + 2]);
          let t = 0;
          r.forEach(q => (t += q[1]));
          r.forEach((q, j) => {
            I[i * 4 + j] = q[0];
            S[i * 4 + j] = q[1] / t;
          });
        }
        hair.setAttribute('skinIndex', new T.BufferAttribute(I, 4));
        hair.setAttribute('skinWeight', new T.BufferAttribute(S, 4));
        const h = this.skinned(hair, hairMat);
        h.receiveShadow = false;
        L.push(h);
      }
    }
    this.worn.set(slot, L);
    this.hang(L);
  }
  // a new piece is already hanging quietly the first time you see it
  hang(L, n = 34) {
    const D = L.filter(d => d.c);
    if (!D.length) return;
    this.g.updateMatrixWorld(true);
    this.mats();
    for (let k = 0; k < n; k++)
      for (const d of D) {
        if (d.own === false) continue;
        d.c.aim(this.skinM);
        d.c.step(this.phys, 4, [0, 0, 0], 0);
        if (d.c.press) d.c.shade();
        const X = d.c.X,
          Q = d.c.Q,
          z = k < n - 8 ? 0.55 : 0.15;
        for (let i = 0; i < X.length; i++) Q[i] += (X[i] - Q[i]) * z;
      }
    for (const d of D) {
      if (d.own !== false) for (let k = 0; k < 4; k++) d.c.shade();
      d.sync();
    }
  }
  // let a fitted piece hang for a moment on a still body, then keep the folds it found
  settled(o, frames, f) {
    const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
      ID4 = Float32Array.from(I),
      still = { torso, caps: this.phys.caps, floor: -9, mats: { pelvis: [ID4, ID4], chest: [ID4, ID4], head: [ID4, ID4] } },
      c = sheet({ ...o, feel: f });
    c.press = o.press || 0;
    const sk = B.map(() => ID4);
    for (let k = 0; k < frames; k++) {
      c.aim(sk);
      if (c.press) c.shade();
      c.step(still, 5, [0, 0, 0], 0);
    }
    for (let k = 0; k < 6; k++) c.shade();
    const { nu, nv } = o,
      W = nu + 1,
      P = [],
      N = [],
      C = [],
      U = [],
      X = [];
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const q = c.id(i, j) * 3;
        P.push(c.X[q], c.X[q + 1], c.X[q + 2]);
        N.push(c.N[q], c.N[q + 1], c.N[q + 2]);
        C.push(c.C[q], c.C[q], c.C[q]);
        U.push(...o.uv(i / nu, j / nv, i, j));
        if (i < nu && j < nv) {
          const a = j * W + i;
          X.push(a, a + W, a + 1, a + W, a + W + 1, a + 1);
        }
      }
    const g = new T.BufferGeometry();
    for (const [k, a, s] of [
      ['position', P, 3],
      ['normal', N, 3],
      ['color', C, 3],
      ['uv', U, 2]
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(a, s));
    g.setIndex(X);
    return g;
  }
  // put on one of the models made from her photos
  async piece(slot, k, tok, how) {
    const src = (await model(k)).scene;
    if (tok !== this.tok[slot]) return;
    this.take(slot);
    const L = [];
    src.updateMatrixWorld(true);
    src.traverse(m => {
      if (!m.isMesh) return;
      m.frustumCulled = false;
      m.material.envMapIntensity = 1;
      if (m.material.map) m.material.map.anisotropy = 4;
      if (how.w) {
        const W = 'world' + (how.hem || '');
        if (!m.userData[W]) {
          const s = m.geometry,
            n = s.attributes.position.count,
            P = new Float32Array(n * 3),
            N = new Float32Array(n * 3),
            v = V(),
            nm = new T.Matrix3().getNormalMatrix(m.matrixWorld);
          for (let i = 0; i < n; i++) {
            v.fromBufferAttribute(s.attributes.position, i)
              .applyMatrix4(m.matrixWorld)
              .toArray(P, i * 3);
            v.fromBufferAttribute(s.attributes.normal, i)
              .applyMatrix3(nm)
              .normalize()
              .toArray(N, i * 3);
          }
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.BufferAttribute(P, 3));
          g.setAttribute('normal', new T.BufferAttribute(N, 3));
          g.setAttribute('uv', s.attributes.uv);
          g.setIndex(s.index);
          if (how.out)
            for (let i = 0; i < n; i++) {
              const x = P[i * 3],
                y = P[i * 3 + 1],
                z = P[i * 3 + 2] + 0.004;
              if (y > 0.86 && y < 1.5 && abs(x) < (y > 1.36 ? 0.13 : 0.175)) {
                const a = Math.atan2(x, z),
                  R = hypot(x, z),
                  q = torso(y, a) + how.out + 0.35 * max(0, R - torso(y, a) - how.out) * 0;
                if (R < q) {
                  P[i * 3] = sin(a) * q;
                  P[i * 3 + 2] = cos(a) * q - 0.004;
                }
              }
            }
          if (how.hem && k === 'pleated-skirt') for (let i = 0; i < n; i++) P[i * 3 + 1] -= 0.085;
          m.userData[W] = skin(tuck(g, how.hem), how.w);
        }
        if (how.carry) {
          L.push(new Carried(this, m.userData[W], m.material, how.carry[0], how.carry[1]));
          this.hang(L);
          return;
        }
        const o = this.skinned(m.userData[W], m.material);
        o.userData.keep = 1;
        L.push(o);
      } else
        for (const [bone, x, y, z, ry = 0, sx = 1] of how.at) {
          const o = new T.Group(),
            c = m.clone();
          c.castShadow = c.receiveShadow = true;
          c.applyMatrix4(m.parent.matrixWorld);
          o.add(c);
          o.position.set(x, y, z);
          o.rotation.y = ry;
          o.scale.x = sx;
          o.userData.keep = 1;
          this.b(bone).add(o);
          L.push(o);
        }
    });
    this.worn.set(slot, L);
  }
  things(slot, L) {
    this.take(slot);
    const out = [];
    for (const [bone, geo, mat] of L) {
      const o = geo.isObject3D ? geo : new T.Mesh(geo, mat);
      o.traverse(m => {
        m.castShadow = true;
      });
      this.b(bone).add(o);
      out.push(o);
    }
    this.worn.set(slot, out);
  }

  // look: {skin, lips, lids, hair:[id,color], head:[id,fabrics], top, sleeves, bottom, legL, legR, shoes, hand, extras:{id:fabrics}}
  async wear(L) {
    this.tok ??= {};
    const old = this.look,
      jobs = [],
      n = ++this.seq,
      same = k => JSON.stringify(old[k]) === JSON.stringify(L[k]) && this.worn.has(k);
    this.look = structuredClone(L);
    this.skin.value.set(L.skin || '#7a4a30');
    this.lips.value.set(L.lips || '#7c1522');
    this.lids.value.set(L.lids || L.skin || '#7a4a30');
    this.eyes.value.set(L.eyes || '#5a3018');
    this.brow.value.set((L.hair || [])[0] && L.hair[0] !== 'none' ? L.hair[1] || '#1a0f0a' : '#1a0f0a').lerp(new T.Color('#1a0f0a'), 0.55);
    this.mat.sheenColor.set(L.skin || '#7a4a30').offsetHSL(0.0, 0.05, 0.22);
    const slot = (k, f) => {
        if (same(k)) return;
        this.tok[k] = n;
        jobs.push(Promise.resolve(f(L[k] || ['none'], n)).catch(e => console.warn(k, e)));
      },
      none = k => {
        this.take(k);
        this.worn.set(k, []);
      };
    slot('top', ([id, f = []], t) =>
      id === 'none'
        ? none('top')
        : TOPS[id]
          ? this.dress('top', TOPS[id][1](), f, t)
          : this.piece('top', id, t, { w: weigh.body, out: id === 'jacket' ? 0.012 : 0.007 })
    );
    slot('sleeves', ([id, f = []], t) => {
      if (!SLEEVES[id]) return none('sleeves');
      const P = [];
      for (const s of ['L', 'R'])
        for (const [b, g, sl] of SLEEVES[id][1]()) {
          if (g.isBufferGeometry) {
            P.push({ geo: g, slot: sl, bone: ID[b + s], d: 1, flip: s === 'L', most: 2200 });
            continue;
          }
          const q = g,
            C = v => mix(q.C0, q.C1, v),
            uv = (u, v) => [(u - 0.5) * C(v), v * q.L];
          if (q.settle)
            P.push({
              slot: sl,
              bone: ID[b + s],
              d: 1,
              flip: s === 'L',
              most: 2200,
              settle: q.settle,
              sim: {
                nu: q.nu,
                nv: q.nv,
                closed: true,
                hit: 'none',
                noTorso: true,
                press: q.press,
                uv,
                at: (u, v) => {
                  const a = PI + u * TAU,
                    R = mix(q.r0, q.r1, v) + 0.075 * sin(PI * v) ** 0.7 + 0.01 * sin(a * 17 + 2) * (1 - 0.3 * v);
                  return [sin(a) * R, mix(q.y0, q.y1, v), cos(a) * R];
                },
                pin: (u, v, i, j) => {
                  const a = PI + u * TAU;
                  return j === 0 ? [0, sin(a) * q.r0, q.y0, cos(a) * q.r0] : j === q.nv ? [0, sin(a) * q.r1, q.y1, cos(a) * q.r1] : null;
                }
              }
            });
          else {
            const m = s === 'L' ? -1 : 1,
              bx = 0.158 * m,
              by = b === 'fore' ? 1.185 : 1.47;
            P.push({
              slot: sl,
              trim: 1,
              sim: {
                nu: q.nu,
                nv: q.nv,
                closed: true,
                hit: 'arm' + s,
                gap: 0.007,
                uv,
                at: (u, v) => {
                  const a = PI + u * TAU,
                    R = q.r0 + 0.12 * v + 0.01 * sin(a * 9) * v;
                  return [bx + sin(a) * R, by + q.y0 - v * q.L * 0.85, -0.012 + cos(a) * R];
                },
                pin: (u, v, i, j) => {
                  if (j) return null;
                  const a = PI + u * TAU;
                  return [ID[b + s], bx + sin(a) * q.r0, by + q.y0, -0.012 + cos(a) * q.r0];
                }
              }
            });
          }
        }
      return this.dress('sleeves', P, f, t);
    });
    const hem = HEM[(L.top || [])[0]] || 0;
    if (hem !== this.hem) {
      this.hem = hem;
      delete old.bottom;
    }
    this.tight = TIGHT[(L.bottom || [])[0]] ?? 1;
    slot('bottom', ([id, f = []], t) =>
      id === 'none'
        ? none('bottom')
        : BOTTOMS[id]
          ? this.dress(
              'bottom',
              BOTTOMS[id][1](hem ? hem + 0.038 : 0).map(p => {
                if (p.geo) tuck(p.geo, hem);
                return p;
              }),
              f,
              t
            )
          : this.piece('bottom', id, t, { w: weigh.skirt, hem, carry: id === 'shawl-skirt' ? ['paisley', 0.16] : ['gingham', 0.42] })
    );
    for (const [k, s] of [
      ['legL', -1],
      ['legR', 1]
    ])
      slot(k, ([id, f = []], t) => {
        const e = LEGS[id];
        if (!e) {
          this.sock(s, null);
          return none(k);
        }
        const top = e[1],
          P = [
            part(
              legTube(s, top, 0.085, (a, y, v, r) => r + 0.0035, 40, 32),
              0,
              weigh.leg(s),
              { bare: 1 }
            )
          ];
        if (id !== 'tights')
          P.push(
            part(
              legTube(s, top + 0.012, top - 0.022, (a, y, v, r) => r + 0.0065, 3, 32),
              1,
              weigh.leg(s),
              { bare: 1 }
            )
          );
        this.sock(s, f[0]);
        return this.dress(k, P, f, t);
      });
    slot('shoes', ([id, f = []], t) => {
      const F = [
          ['footL', -0.08, 0.092, -0.022, -0.1],
          ['footR', 0.1, 0.094, 0.01, 0.3]
        ],
        lift = { skate: 0.101, boot: 0.03, platform: 0.062 }[id] || 0;
      this.lift = lift;
      for (const m of this.feet) m.visible = !(id === 'skate' || id === 'boot');
      if (id === 'none') return none('shoes');
      if (id !== 'platform') return this.piece('shoes', id, t, { at: F.map(([b, , y, , r], i) => [b, 0, -y - lift, 0, r, i ? 1 : -1]) });
      return this.platforms(f, F, t);
    });
    slot('head', ([id, f = []], t) => this.hat(id, f, t));
    const hid = (L.head || [])[0];
    if (!same('hair') || (old.head || [])[0] !== hid) {
      this.tok.hair = n;
      jobs.push(Promise.resolve(this.hair(L.hair || ['none'], hid)));
    }
    slot('hand', ([id], t) => this.prop(id, t));
    const X = L.extras || {},
      was = old.extras || {};
    for (const [id] of CLOSET.extras) {
      const k = 'x-' + id;
      if (!X[id]) {
        if (this.worn.has(k)) this.take(k);
        continue;
      }
      if (this.worn.has(k) && JSON.stringify(was[id]) === JSON.stringify(X[id])) continue;
      this.tok[k] = n;
      jobs.push(this.extra(id, k, X[id], n));
    }
    const jk = (L.top || [])[0] === 'jacket';
    for (const m of this.limbs) m.visible = !jk;
    for (const m of this.hands) m.visible = jk;
    this.jacket = jk;
    await Promise.all(jobs);
    for (const k of ['legL', 'legR']) for (const m of this.worn.get(k) || []) m.visible = (L.bottom || [])[0] !== 'wide';
    /* no socks poking out under trousers */ return this;
  }
  async sock(s, f) {
    const m = this.feet[s < 0 ? 0 : 1],
      t = (this['s' + s] = (this['s' + s] || 0) + 1);
    if (!f) {
      m.material = this.mat;
      return;
    }
    const k = await fabric(f);
    if (t === this['s' + s]) m.material = k;
  }
  async platforms(f, F, t) {
    const P = [],
      sole = (h0, h1, w) => {
        const g = cloth(
            36,
            4,
            (u, v) => {
              const a = u * TAU,
                c = cos(a),
                z = c * 0.118 + 0.03,
                x = sin(a) * (w + (c > 0 ? 0.008 : -0.002) * abs(c));
              return [x * (1 + 0.04 * v), mix(h1, h0, v), z, u * 0.5, v * 0.06];
            },
            true
          ),
          top = new T.CircleGeometry(1, 36),
          p = top.attributes.position,
          U = top.attributes.uv;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i);
          p.setXYZ(i, x * (w + (y > 0 ? 0.008 : -0.002) * abs(y)), h1, y * 0.118 + 0.03);
          U.setXY(i, p.getX(i), p.getZ(i));
        }
        const ix = top.index.array;
        for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
        top.computeVertexNormals();
        return [g, top];
      },
      strap = (z, r, h, w) =>
        cloth(
          24,
          3,
          (u, v) => {
            const a = (u - 0.5) * PI * 1.04;
            return [sin(a) * r, h * cos(a) + 0.004, z + (v - 0.5) * w - h * 0.22 * cos(a), u * 0.16, v * w];
          },
          false
        ),
      ankle = cloth(
        28,
        3,
        (u, v, q) => {
          const a = u * TAU;
          return [sin(a) * 0.037, 0.062 + (v - 0.5) * -0.018, -0.004 + cos(a) * 0.036, q * 0.22, v * 0.02];
        },
        true
      );
    F.forEach(([b, , y, , r], i) => {
      for (const [g, sl] of [
        ...sole(-0.06, 0.002, 0.043).map(g => [g, 1]),
        [strap(0.085, 0.047, 0.046, 0.042), 0],
        [strap(0.112, 0.044, 0.034, 0.018), 0],
        [ankle, 0]
      ]) {
        const q = g.clone().applyMatrix4(new T.Matrix4().makeRotationY(r)).translate(0, -y, 0);
        P.push({ geo: q, slot: sl, bone: ID[b], d: 1, bare: 1 });
      }
    });
    return this.dress('shoes', P, f, t);
  }

  async hat(id, f, t) {
    const H = [0, -1.56, 0.015],
      red = plain('#b3121d', 0.25),
      mv = g => g.translate(...H);
    if (id === 'none' || !id) {
      this.take('head');
      return this.worn.set('head', []);
    }
    if (id === 'brocade-crown' || id === 'rabbit-hood') return this.piece('head', id, t, { at: [['head', ...H]] });
    if (id === 'furhat') {
      const g = new T.SphereGeometry(1, 40, 24, 0, TAU, 0, PI * 0.62),
        P = g.attributes.position,
        r = seeded(4);
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i),
          y = P.getY(i),
          z = P.getZ(i),
          k = 1 + 0.05 * sin(x * 5 + z * 7) + 0.04 * sin(y * 9);
        P.setXYZ(i, x * 0.158 * k, 1.795 + y * 0.118 * k - 0.012 * max(0, z), z * 0.162 * k - 0.012);
      }
      g.computeVertexNormals();
      mv(g);
      const col = (u, v, c, r2) => {
          const q = r2() * 0.05;
          c.setRGB(0.012 + q, 0.012 + q, 0.016 + q);
        },
        h = strands(g, { d: 42000, l: 0.062, w: 0.0014, sag: 0.28, wild: 0.75 }, col, 3, 9000);
      return this.things('head', [
        ['head', g, plain('#08080a', 0.95)],
        ['head', h, hairMat]
      ]);
    }
    if (id === 'halo') {
      const L = [],
        H2 = [];
      for (let i = 0; i < 17; i++) {
        const a = (i / 16 - 0.5) * 2.9,
          l = 0.155 + (i % 2) * 0.012,
          c = new T.CylinderGeometry(0.0011, 0.0011, l, 6).translate(0, 0.105 + l / 2, 0);
        L.push(at(c, 0, 1.775, -0.055, -0.16, 0, -a));
        H2.push(at(heart3(0.0092, 0.5), 0, 1.775, -0.055, -0.16, 0, -a).clone());
        const h = at(heart3(0.0092, 0.5).translate(0, 0.112 + l, 0), 0, 1.775, -0.055, -0.16, 0, -a);
        H2[i] = h;
      }
      return this.things('head', [
        ['head', mv(join(L)), plain('#d8d8de', 0.25, 0.9)],
        ['head', mv(join(H2)), red],
        ['head', mv(at(new T.TorusGeometry(0.103, 0.006, 8, 40, 3.3), 0, 1.772, -0.03, -0.35, 0, -0.08)), plain('#0d0d10', 0.5)]
      ]);
    }
    if (id === 'cardcrown') {
      const L = [];
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU,
          h = 0.085 + (i % 2) * 0.018,
          g = card(i % 8, 0.062, h, 0.004),
          P = g.attributes.position;
        for (let k = 0; k < P.count; k++) if (P.getY(k) > 0) P.setX(k, P.getX(k) * 0.55 + ((i % 3) - 1) * 0.006);
        L.push(at(g, sin(a) * 0.092, 1.832 + h * 0.32, cos(a) * 0.096 - 0.012, -0.16, a, (i % 2 ? 1 : -1) * 0.05));
      }
      return this.things('head', [
        ['head', mv(join(L.map(g => (g.rotateY(0), g)))), new T.MeshStandardMaterial({ map: cards(), roughness: 0.4, side: T.DoubleSide })]
      ]);
    }
    const fz = (geo, slot, o) => ({ geo: mv(geo), slot, bone: 2, d: 1, most: 3000, ...o });
    if (id === 'bow') return this.dress('head', [fz(at(bowGeo(0.25), 0, 1.875, -0.02, -0.12), 0)], f, t);
    if (id === 'beret') {
      const g = cloth(
        60,
        16,
        (u, v, q) => {
          const a = u * TAU,
            e = sin(v * PI * 0.5),
            r = v < 0.7 ? 0.152 * sin((v / 0.7) * PI * 0.5) ** 0.8 : mix(0.152, 0.096, smooth(0, 1, (v - 0.7) / 0.3)),
            y = v < 0.7 ? 1.905 - 0.05 * (v / 0.7) ** 3 : mix(1.855, 1.795, (v - 0.7) / 0.3),
            w = 1 - smooth(0.7, 1, v);
          return [sin(a) * r + 0.03 * w, y - 0.034 * sin(a) * w - 0.01 * cos(a) * w, cos(a) * r - 0.018 - 0.012 * w, q * 0.7, v * 0.24];
        },
        true
      );
      return this.dress(
        'head',
        [fz(g, 0), fz(at(new T.CylinderGeometry(0.004, 0.006, 0.03, 8), 0.03, 1.915, -0.03), 0, { bare: 1 })],
        f,
        t
      );
    }
    if (id === 'cone') {
      const g = cloth(
          48,
          20,
          (u, v, q) => {
            const a = u * TAU,
              r = mix(0.004, 0.102, v);
            return [sin(a) * r, mix(2.24, 1.8, v), cos(a) * r - 0.012 - (1 - v) * 0.13, q * 0.45, v * 0.45];
          },
          true
        ),
        b = cloth(
          48,
          3,
          (u, v, q) => {
            const a = u * TAU,
              r = 0.106;
            return [sin(a) * r, 1.822 - v * 0.034, cos(a) * r - 0.013, q * 0.6, v * 0.03];
          },
          true
        ),
        veil = {
          slot: 1,
          bare: 1,
          sim: {
            nu: 22,
            nv: 26,
            hit: 'arms',
            head: true,
            gap: 0.008,
            uv: (u, v) => [(u - 0.5) * (0.3 + 0.75 * v), v * 1.02],
            at: (u, v) => [(u - 0.5) * (0.05 + 0.42 * v), 2.225 - v * 0.95, -0.15 - 0.1 * v + 0.02 * sin(u * 25)],
            pin: (u, v, i, j) => (j ? null : [2, (u - 0.5) * 0.035, 2.225, -0.142 + 0.01 * sin(u * 25)])
          }
        };
      return this.dress('head', [fz(g, 0), fz(b, 1), veil], f, t);
    }
  }
  hair([id, color = '#17100d'], hat) {
    this.take('hair');
    const hood = hat === 'rabbit-hood',
      low = hat && !['none', 'halo', 'bow'].includes(hat),
      H = V(0, -1.56, 0.015),
      C = new T.Color(color),
      out = [],
      r = seeded(11);
    if (id === 'none' || hood || !id) return this.worn.set('hair', []);
    const capG = (th, amp = 0) => {
      const g = new T.SphereGeometry(1, 48, 30),
        P = g.attributes.position;
      for (let i = 0; i < P.count; i++) {
        let x = P.getX(i),
          y = P.getY(i),
          z = P.getZ(i);
        const k = 1 + amp * (sin(x * 9 + y * 4) + sin(z * 11 - y * 7));
        let X = x * (0.077 + th) * k,
          Y = 1.752 + y * (0.095 + th) * k,
          Z = -0.008 + z * (0.095 + th) * k;
        if (z > 0.1 && Y < 1.79) {
          const p = smooth(1.79, 1.765, Y) * smooth(0.1, 0.5, z);
          Z = mix(Z, 0.02, p);
          X *= mix(1, 0.92, p);
        }
        if (Y < 1.66) {
          Y = 1.66 + (Y - 1.66) * 0.3;
          X *= 0.82;
          Z = Z * 0.8 - 0.012;
        }
        if (low) Y = min(Y, 1.842);
        P.setXYZ(i, X, Y, Z);
      }
      g.computeVertexNormals();
      return g.translate(...H.toArray());
    };
    const M = hairLook(color),
      lock = (pts, w, n = 9) => {
        const c = new T.CatmullRomCurve3(pts),
          g = new T.TubeGeometry(c, n, w, 5, false),
          P = g.attributes.position;
        for (let j = 0; j <= n; j++) {
          const s = j / n,
            k = (0.45 + 0.75 * sin(PI * min(1, s * 0.8 + 0.16))) * (s > 0.85 ? 1 - (s - 0.85) * 5.2 : 1),
            o = c.getPointAt(min(1, s));
          for (let i = 0; i <= 5; i++) {
            const q = j * 6 + i;
            P.setXYZ(q, o.x + (P.getX(q) - o.x) * k * 1.5, o.y + (P.getY(q) - o.y) * k, o.z + (P.getZ(q) - o.z) * k * 0.7);
          }
        }
        {
          const u = g.attributes.uv;
          for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * 0.22 + w * 9, u.getX(i) * 0.6);
        }
        g.computeVertexNormals();
        return g.translate(...H.toArray());
      };
    if (id === 'crop') {
      out.push(
        ['head', capG(0.006), M],
        [
          'head',
          strands(
            capG(0.004),
            { d: 60000, l: 0.009, w: 0.0009, sag: 0, wild: 0.5 },
            (u, v, c, q) => c.copy(C).multiplyScalar(0.7 + q() * 0.7),
            3,
            5000
          ),
          hairMat
        ]
      );
    }
    if (id === 'afro') {
      const L = [],
        n = 520;
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n,
          a = i * 2.39996,
          q = Math.sqrt(1 - y * y),
          d = V(cos(a) * q, y, sin(a) * q);
        if (d.z > 0.42 && d.y < 0.52 && d.y > -0.9) continue;
        if (d.y < -0.72) continue;
        const top = low ? 0.1 : 0.165,
          R = V(0.172, d.y > 0 ? top : 0.165, 0.16),
          s = 0.85 + r() * 0.3;
        const p = V(d.x * R.x * s, 1.752 + d.y * R.y * s + 0.012, -0.028 + d.z * R.z * s);
        L.push(at(new T.TorusGeometry(0.017 + r() * 0.012, 0.0052, 5, 9), p.x, p.y, p.z, r() * 6, r() * 6, r() * 6));
        if (i % 2)
          L.push(
            at(
              new T.TorusGeometry(0.014 + r() * 0.01, 0.0045, 5, 8),
              p.x * 0.84,
              1.752 + (p.y - 1.752) * 0.84,
              p.z * 0.84 - 0.004,
              r() * 6,
              r() * 6,
              0
            )
          );
      }
      const core = new T.SphereGeometry(1, 32, 22),
        P = core.attributes.position;
      for (let i = 0; i < P.count; i++) {
        let x = P.getX(i),
          y = P.getY(i),
          z = P.getZ(i);
        const k = 0.86 + 0.05 * sin(x * 13 + y * 9) + 0.04 * sin(z * 15);
        let Z = -0.03 + z * 0.16 * k;
        if (z > 0.3) Z = min(Z, 0.055 + 0.03 * smooth(0.45, 0.9, y));
        P.setXYZ(i, x * 0.168 * k, 1.762 + y * (y > 0 && low ? 0.095 : 0.158) * k, Z);
      }
      core.computeVertexNormals();
      out.push(
        ['head', core.translate(...H.toArray()), plain(color, 0.95)],
        ['head', capG(0.01), M],
        ['head', join(L).translate(...H.toArray()), plain(C.clone().offsetHSL(0, 0, 0.035), 0.6)]
      );
    }
    if (id === 'long' || id === 'bob') {
      const L = [],
        CH = [],
        long = id === 'long',
        n = long ? 78 : 66;
      for (let i = 0; i < n; i++) {
        const a = mix(long ? 0.98 : 0.92, TAU - (long ? 0.98 : 0.92), i / (n - 1)) + (r() - 0.5) * 0.08,
          sx = sin(a),
          cz = cos(a),
          up = 1.845 - (low ? 0.03 : 0),
          l = (long ? 0.46 + r() * 0.16 : 0.19 + r() * 0.015) * (abs(cz) > 0.8 && cz > 0 ? 0.9 : 1),
          w = 0.0155 + r() * 0.0065,
          ph = r() * 6,
          P = [V(sx * 0.02, up, cz * 0.02 - 0.01), V(sx * 0.066, up - 0.018, cz * 0.072 - 0.012), V(sx * 0.098, 1.765, cz * 0.098 - 0.012)];
        const N = long ? 6 : 3;
        for (let k = 1; k <= N; k++) {
          const f = k / N,
            y = 1.765 - l * f,
            o = 0.104 + (long ? 0.042 * sin(f * 2.2) : 0.012 * sin(f * 3));
          P.push(
            V(
              sx * o * (y < 1.52 ? 1.16 : 1) + sin(f * 9 + ph) * (long ? 0.013 : 0.004),
              y,
              cz * (o - 0.004) * (y < 1.52 && cz < 0 ? 1.0 : 1) -
                0.012 +
                cos(f * 8 + ph) * (long ? 0.011 : 0.003) +
                (cz > 0.2 && y < 1.5 ? 0.012 : 0)
            )
          );
        }
        CH.push({ bone: 2, hold: 3, w: w * 1.25, pts: P.map(v => v.toArray()) });
      }
      for (let i = 0; i < 9; i++) {
        const a = (i / 8 - 0.5) * 1.25;
        if (!long)
          L.push(
            lock(
              [
                V(sin(a) * 0.02, 1.85 - (low ? 0.03 : 0), 0.0),
                V(sin(a) * 0.062, 1.835 - (low ? 0.02 : 0), cos(a) * 0.062),
                V(sin(a) * 0.088, 1.8, cos(a) * 0.093),
                V(sin(a) * 0.09, 1.775, cos(a) * 0.101)
              ],
              0.015,
              8
            )
          );
      }
      out.push(['head', capG(0.008), M]);
      if (L.length) out.push(['head', join(L), M]);
      this.things('hair', out);
      this.g.updateMatrixWorld(true);
      this.mats();
      this.worn.get('hair').push(new Locks(this, CH, hairLook(color), { stiff: long ? 0.22 : 0.8 }));
      this.hang(this.worn.get('hair'));
      return;
    }
    if (id === 'buns') {
      const L = [];
      for (const s of [-1, 1])
        for (let k = 0; k < 5; k++)
          L.push(
            at(
              new T.TorusGeometry(0.036 * (1 - k * 0.19), 0.0165, 8, 22),
              s * (0.08 + k * 0.006),
              (low ? 1.8 : 1.856) + k * 0.015,
              -0.018,
              PI / 2 - 0.25,
              s * 0.5,
              0
            )
          );
      for (const s of [-1, 1])
        L.push(
          lock(
            [V(s * 0.055, 1.82, 0.055), V(s * 0.078, 1.775, 0.072), V(s * 0.082, 1.7, 0.07), V(s * 0.076, 1.63, 0.062)],
            0.006,
            8
          ).translate(...H.clone().negate().toArray())
        );
      out.push(['head', capG(0.007, 0.012), M], ['head', join(L).translate(...H.toArray()), plain(color, 0.5)]);
    }
    this.things('hair', out);
  }
  async prop(id, t) {
    if (id === 'ruffle-bag') return this.piece('hand', id, t, { at: [['handR', 0.004, 0.045, 0.004, 1.35]] });
    if (id === 'flower-umbrella') {
      await this.piece('hand', id, t, { at: [['handR', -0.05, 0.62, 0.02]] });
      if (t !== this.tok.hand) return;
      const o = new T.Group(),
        p = new T.Mesh(
          new T.CylinderGeometry(0.0065, 0.0065, 0.64, 10).rotateZ(0.08).translate(-0.022, 0.285, 0.02),
          plain('#0c0c0e', 0.4)
        ),
        h = new T.Mesh(new T.TorusGeometry(0.03, 0.0075, 8, 18, PI).rotateZ(PI).translate(0.03, -0.02, 0.02), plain('#0c0c0e', 0.4)),
        d = new T.Mesh(
          new T.SphereGeometry(0.42, 36, 10, 0, TAU, 0, PI * 0.36).scale(1, 0.62, 1).translate(-0.05, 0.315, 0.02),
          plain('#0b0b0d', 0.9, 0, { side: T.DoubleSide })
        );
      o.add(p, h, d);
      this.b('handR').add(o);
      this.worn.get('hand').push(o);
      return;
    }
    if (id === 'lollipop') {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#f6efe9';
      g.fillRect(0, 0, 256, 256);
      g.translate(128, 128);
      for (let i = 0; i < 8; i++) {
        g.fillStyle = '#b8101c';
        g.beginPath();
        for (let k = 0; k <= 20; k++) {
          const a = (i / 8) * TAU + k * 0.075;
          g.lineTo(cos(a) * k * 6.6, sin(a) * k * 6.6);
        }
        for (let k = 20; k >= 0; k--) {
          const a = ((i + 0.5) / 8) * TAU + k * 0.075;
          g.lineTo(cos(a) * k * 6.6, sin(a) * k * 6.6);
        }
        g.fill();
      }
      const m = new T.CanvasTexture(c);
      m.colorSpace = T.SRGBColorSpace;
      const s = new T.CylinderGeometry(0.11, 0.11, 0.026, 48).rotateX(PI / 2).translate(0, 0.37, 0.02),
        o = new T.Mesh(s, [
          plain('#b8101c', 0.2),
          new T.MeshStandardMaterial({ map: m, roughness: 0.18 }),
          new T.MeshStandardMaterial({ map: m, roughness: 0.18 })
        ]);
      return this.things('hand', [
        ['handR', o],
        ['handR', new T.CylinderGeometry(0.007, 0.007, 0.44, 10).translate(0, 0.06, 0.02), plain('#f3eee6', 0.4)],
        ['handR', at(bowGeo(0.07), 0, 0.245, 0.035), plain('#b8101c', 0.4, 0, { side: T.DoubleSide })]
      ]);
    }
    if (id === 'staff') {
      const p = new T.CylinderGeometry(0.009, 0.009, 1.36, 10, 30).translate(0, -0.22, 0.02),
        st = strands(
          new T.CylinderGeometry(0.013, 0.013, 1.22, 14, 40, true).translate(0, -0.25, 0.02),
          { d: 45000, l: 0.042, w: 0.0022, sag: 0, wild: 1.5 },
          (u, v, c, r) => {
            const k = 0.35 + r() * 0.9;
            c.setRGB(0.62 * k, 0.012 * k, 0.022 * k);
          },
          5,
          4200
        ),
        L = [];
      for (let i = 0; i < 5; i++) {
        const a = (i - 2) * -0.27;
        L.push(at(card(i, 0.115, 0.165).translate(0, 0.1, 0), 0, 0.44, 0.02 + i * 0.0022, 0, 0, a));
      }
      return this.things('hand', [
        ['handR', p, plain('#5d0d12', 0.4)],
        ['handR', st, plain('#fff', 0.25, 0.55, { vertexColors: true, side: T.DoubleSide })],
        ['handR', join(L), new T.MeshStandardMaterial({ map: cards(), roughness: 0.4, side: T.DoubleSide })],
        ['handR', at(heart3(0.052, 0.35), 0, 0.54, 0.052), plain('#b81322', 0.35)]
      ]);
    }
    this.take('hand');
    this.worn.set('hand', []);
  }
  async extra(id, k, f, t) {
    const C = g => g.translate(0, -1.12, 0),
      P0 = g => g.translate(0, -1, 0);
    f = f?.length ? f : null;
    if (id === 'ruff') {
      const L = [],
        n = 36;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU,
          z = i % 2 ? 1 : -1,
          g = card((i * 3) % 8, 0.062, 0.095, 0)
            .rotateX(-PI / 2)
            .translate(0, 0, 0.046);
        L.push(
          g
            .applyMatrix4(new T.Matrix4().makeRotationZ(z * 0.98))
            .applyMatrix4(new T.Matrix4().makeRotationX(0.1))
            .translate(0, 0, 0.055)
            .applyMatrix4(new T.Matrix4().makeRotationY(a))
            .translate(0, 1.548, -0.016)
        );
      }
      return this.things(k, [
        ['chest', C(join(L)), new T.MeshStandardMaterial({ map: cards(), roughness: 0.4, side: T.DoubleSide })],
        [
          'chest',
          C(new T.CylinderGeometry(0.061, 0.064, 0.03, 32, 1, true).translate(0, 1.545, -0.016)),
          plain('#0b0b0d', 0.7, 0, { side: T.DoubleSide })
        ]
      ]);
    }
    if (id === 'shrug') {
      const top = tube(
          80,
          10,
          a => 1.5 - 0.02 * max(0, cos(a)),
          a => 1.385 + 0.012 * cos(a * 5),
          (a, y) => torso(y, a) + 0.012,
          TAU * 0.14
        ),
        P = [part(top, 0, weigh.body, { d: 1, most: 5200 })];
      for (const s of ['L', 'R']) {
        P.push({ geo: arm(0.062, -0.3, v => 0.06 * cap(v) - 0.008 * v), slot: 0, bone: ID['arm' + s], d: 1, flip: s === 'L', most: 2600 });
        P.push({
          geo: arm(0.04, -0.215, v => 0.049 * cap(v * 1.4) - 0.006 * v),
          slot: 0,
          bone: ID['fore' + s],
          d: 1,
          flip: s === 'L',
          most: 2000
        });
      }
      return this.dress(k, P, ['moss'], t);
    }
    if (id === 'trails')
      return this.dress(
        k,
        [
          [-1.25, 1.02],
          [-0.62, 0.92],
          [0.88, 0.98],
          [1.4, 1.06]
        ].map(([a, l], i) => {
          const R = torso(1.0, a) + 0.02,
            x = sin(a) * R,
            z = cos(a) * R - 0.004,
            sx = cos(a),
            sz = -sin(a);
          return {
            slot: 0,
            trim: 0,
            sim: {
              nu: 2,
              nv: 26,
              hit: 'skirt',
              gap: 0.014,
              uv: (u, v) => [0.0188 * (i + 0.15) + u * 0.0165, v * l],
              at: (u, v) => [
                x + sx * (u - 0.5) * 0.0165 + sin(a) * v * 0.05,
                1.0 - v * l * 0.98,
                z + sz * (u - 0.5) * 0.0165 + cos(a) * v * 0.05
              ],
              pin: (u, v, ii, j) => (j > 1 ? null : [0, x + sx * (u - 0.5) * 0.0165, 1.0 - v * l, z + sz * (u - 0.5) * 0.0165])
            }
          };
        }),
        ['tape'],
        t
      );
    if (id === 'coins') {
      const L = [],
        disc = new T.CylinderGeometry(0.0125, 0.0125, 0.0022, 18).rotateX(PI / 2);
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * TAU,
          y = 0.985 - 0.02 * cos(a) - (i % 2) * 0.01,
          R = torso(y, a) + 0.034;
        L.push(at(disc, sin(a) * R, y, cos(a) * R - 0.004, 0.2, a, 0));
      }
      const b = tube(
        80,
        3,
        a => 1.012 - 0.02 * cos(a),
        a => 0.996 - 0.02 * cos(a),
        (a, y) => torso(y, a) + 0.032,
        1
      );
      return this.things(k, [
        ['pelvis', P0(join(L)), plain('#e2b04a', 0.22, 0.95)],
        ['pelvis', P0(b), plain('#c08a2c', 0.3, 0.9, { side: T.DoubleSide })]
      ]);
    }
    if (id === 'bows') {
      const S = [
          [0.25, 1.33],
          [-0.42, 1.24],
          [0.9, 1.18],
          [-1.1, 1.36],
          [0.05, 1.12],
          [2.6, 1.3],
          [-2.3, 1.16]
        ],
        g = bowGeo(0.042),
        L = S.map(([a, y]) => {
          const R = torso(y, a) + 0.018;
          return at(g, sin(a) * R, y, cos(a) * R - 0.004, 0, a, a * 0.4);
        });
      for (const [s, y] of [
        ['L', -0.12],
        ['R', -0.18],
        ['L', -0.02],
        ['R', -0.05]
      ])
        L.push();
      return this.dress(k, [{ geo: C(join(L)), slot: 0, bone: 1, d: 1, bare: 1 }], f || ['velvet'], t);
    }
    if (id === 'flowers') {
      const S = [
          [0.55, 1.07, '#d9541e', 1.25],
          [-0.3, 1.1, '#a5241c', 1.1],
          [-0.75, 1.02, '#1d6f68', 1.3],
          [0.1, 1.0, '#e58aa5', 0.95],
          [1.15, 1.1, '#e0b02c', 0.9],
          [0.35, 1.3, '#d9541e', 0.95]
        ],
        G = S.map(([a, y, c, s]) => {
          const R = torso(y, a) + 0.034;
          return at(flower(c), sin(a) * R, y, cos(a) * R - 0.004, 0, a, a * 3, s);
        });
      return this.things(k, [['chest', C(join(G)), plain('#fff', 0.95, 0, { vertexColors: true })]]);
    }
    if (id === 'cape') {
      const L = 1.44,
        G = 0.74,
        uv = (u, v) => {
          const t = (u - 0.5) * 2.5,
            R = G / 2.5 + v * L;
          return [R * sin(t), R * cos(t)];
        },
        A = u => PI + (u - 0.5) * 4.5,
        S = u => {
          const a = A(u),
            R = torso(1.512, a) + 0.016;
          return [sin(a) * R, 1.52 + 0.01 * cos((u - 0.5) * PI), cos(a) * R - 0.006];
        };
      return this.dress(
        k,
        [
          {
            slot: 0,
            trim: 1,
            sim: {
              nu: 96,
              nv: 34,
              hit: 'all',
              gap: 0.011,
              uv,
              at: (u, v) => {
                const p = S(u),
                  a = A(u);
                const o = 0.16 * smooth(0, 0.1, v) + 0.26 * v;
                return [
                  p[0] + sin(a) * o + 0.02 * sin(u * 60) * v,
                  p[1] - 0.05 * smooth(0, 0.1, v) - v * L * 0.88,
                  p[2] + cos(a) * o * 0.8
                ];
              },
              pin: (u, v, i, j) => (j ? null : [1, ...S(u)])
            }
          }
        ],
        f || ['velvet'],
        t
      );
    }
  }

  // the arm that carries something has to hold it up
  grip() {
    return (
      {
        'flower-umbrella': [0.55, 0.95, 0.5, 1.55],
        staff: [0.42, 0.75, 0.2, 1.35],
        lollipop: [0.38, 0.85, 0.35, 1.65],
        'ruffle-bag': [0.24, 0.1, 0, 0.22]
      }[(this.look.hand || [])[0]] || null
    );
  }
  // ease every joint towards a pose. k is how far to go this frame
  pose(P, k = 1) {
    const g = { ...REST, ...P },
      c = this.cur,
      hold = this.grip();
    const t = { ...g, aR: hold || g.aR };
    if (this.jacket) {
      t.aL = [0.235, 0.03, 0, 0.1];
      t.aR = hold ? hold : [0.235, 0.03, 0, 0.1];
    }
    for (const n of ['aL', 'aR', 'hL', 'hR', 'p', 'c', 'h']) for (let i = 0; i < t[n].length; i++) c[n][i] = mix(c[n][i], t[n][i], k);
    for (const n of ['kL', 'kR']) c[n] = mix(c[n], t[n] * (this.tight ?? 1), k);
    if (this.tight < 1) for (const n of ['hL', 'hR']) c[n][0] = mix(c[n][0], t[n][0] * this.tight, k);
    this.apply();
  }
  apply(foot) {
    const c = this.cur,
      b = this.b;
    for (const [s, m] of [
      ['L', -1],
      ['R', 1]
    ]) {
      const a = c['a' + s],
        h = c['h' + s],
        q = b('arm' + s),
        e = b('fore' + s);
      q.rotation.set(-a[1], a[2] * m, a[0] * m, 'ZXY');
      e.rotation.x = -a[3];
      b('hand' + s).rotation.set(0, 0, 0);
      const H = b('hip' + s);
      H.rotation.set(-h[0], h[1], h[2] * m, 'YXZ');
      b('knee' + s).rotation.x = c['k' + s];
      const F = b('foot' + s);
      F.rotation.set((foot?.[s] || 0) + h[0] - c['k' + s], 0, -h[2] * m - c.p[2]);
    }
    b('pelvis').rotation.set(...c.p);
    b('chest').rotation.set(...c.c);
    b('head').rotation.set(...c.h);
    const p = b('pelvis');
    p.position.y = 1;
    this.g.updateMatrixWorld(true);
    const y =
      min(V().setFromMatrixPosition(b('footL').matrixWorld).y - 0.092, V().setFromMatrixPosition(b('footR').matrixWorld).y - 0.094) -
      this.g.position.y;
    p.position.y = 1 - y + this.lift;
    const id = (this.look.hand || [])[0];
    if (id && id !== 'none') {
      const h = b('handR');
      this.g.updateMatrixWorld(true);
      const q = h.parent.getWorldQuaternion(new T.Quaternion()).invert(),
        r = this.g.getWorldQuaternion(new T.Quaternion());
      h.quaternion.copy(q.multiply(r));
      if (id === 'flower-umbrella') h.rotateZ(-0.1);
    }
  }
  mats() {
    this.phys.update(M4);
    for (let i = 0; i < B.length; i++) {
      M4.multiplyMatrices(this.bones[i].matrixWorld, this.sk.boneInverses[i]);
      this.skinM[i].set(M4.elements);
    }
  }
  // move time on: the cloth, the strands and the hair all follow the body
  tick(dt = 1 / 60) {
    this.time += dt;
    this.g.updateMatrixWorld(true);
    this.mats();
    for (const d of this.drapes) {
      if (d.own === false) {
        d.sync();
        continue;
      }
      d.c.aim(this.skinM);
      d.c.step(this.phys, this.sub, this.wind, this.time);
      if (d.c.I.length) d.c.shade();
      d.sync();
    }
  }
  // carry her somewhere else without the cloth feeling it
  place(x, y, z, turn = 0) {
    this.g.updateMatrixWorld(true);
    const old = this.g.matrixWorld.clone().invert();
    this.g.position.set(x, y, z);
    this.g.rotation.y = turn;
    this.g.updateMatrixWorld(true);
    const m = this.g.matrixWorld.clone().multiply(old).elements;
    for (const d of this.drapes) {
      if (d.own !== false) d.c.move(m);
      d.sync();
    }
  }
  walk(p, amp = 1, roll = 0) {
    amp *= 0.45 + 0.55 * (this.tight ?? 1);
    const c = this.cur,
      s = sin(p),
      A = 0.4 * amp * (roll ? 0.45 : 1),
      L = sin(p + PI),
      kn = v => 0.1 + (roll ? 0.25 : 0.72) * amp * max(0, v) ** 1.3;
    c.hR = [A * s, 0, -0.045];
    c.hL = [A * L, 0, -0.045];
    c.kR = kn(cos(p));
    c.kL = kn(cos(p + PI));
    c.p = [0, 0.11 * s * amp, 0.075 * s * amp];
    c.c = [-0.02, -0.16 * s * amp, -0.085 * s * amp];
    c.h = [-0.04, 0.05 * s * amp, 0];
    const hold = this.jacket;
    if (!hold) {
      c.aL = [0.17, 0.05 + 0.3 * s * amp, 0, 0.22];
      const g = this.grip();
      c.aR = g && g[1] > 0.5 ? [...g] : [0.17, 0.05 + 0.3 * L * amp, 0, 0.22];
    } else {
      c.aL = [0.235, 0.03, 0, 0.1];
      c.aR = this.grip()?.[1] > 0.5 ? [...this.grip()] : [0.235, 0.03, 0, 0.1];
    }
    this.apply({ R: max(0, -s) * 0.5 * amp * (roll ? 0 : 1), L: max(0, s) * 0.5 * amp * (roll ? 0 : 1) });
  }
}
export { T };
