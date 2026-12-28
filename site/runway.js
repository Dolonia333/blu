// "In the round" and "Blu's Closet": one 3D stage that moves between the two pages.
import { T, Doll, POSES, CLOSET, nameOf } from './doll.js';
import { load3d, free } from './models.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = i => document.getElementById(i) || window.closetPage?.querySelector('#' + i),
  pick = a => a[(Math.random() * a.length) | 0],
  shuffle = a => [...a].sort(() => Math.random() - 0.5),
  esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`),
  { sin, cos, PI, min, max, abs } = Math,
  lerp = (a, b, t) => a + (b - a) * t,
  ease = t => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

// ---------------------------------------------------------------- the stage
const R = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
R.shadowMap.enabled = true;
R.shadowMap.type = T.PCFSoftShadowMap;
R.toneMapping = T.NeutralToneMapping;
R.toneMappingExposure = 1.06;
const cv = R.domElement;
cv.className = 'gl';
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(26, 1, 0.1, 60);
scene.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
const key = new T.DirectionalLight('#fff6ea', 2.5),
  fill = new T.DirectionalLight('#dbe6ff', 0.55),
  rim = new T.DirectionalLight('#ffffff', 1.5);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
Object.assign(key.shadow.camera, { left: -1.5, right: 1.5, top: 1.9, bottom: -1.5, near: 0.5, far: 12 });
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.014;
key.shadow.radius = 5;
scene.add(key, key.target, fill, fill.target, rim, rim.target);
const lights = (x, z) => {
  key.position.set(x + 1.7, 4.2, z + 3.3);
  key.target.position.set(x, 0.9, z);
  fill.position.set(x - 3, 2, z + 1.6);
  fill.target.position.set(x, 1, z);
  rim.position.set(x - 1.6, 3.2, z - 3.4);
  rim.target.position.set(x, 1.1, z);
};
const std = (color, roughness = 0.9, o) => new T.MeshStandardMaterial({ color, roughness, ...o });

// the photo studio: a backdrop she can change, and a floor
const studio = new T.Group(),
  sky = new T.Mesh(new T.PlaneGeometry(9, 4.4, 220, 1), std('#e9e7e3')),
  floor = new T.Mesh(new T.CircleGeometry(9, 64).rotateX(-PI / 2), std('#e9e7e3', 0.85));
{
  const P = sky.geometry.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i);
    P.setZ(i, 0.085 * sin(x * 9 + 1.3 * sin(x * 2.1)) + 0.03 * sin(x * 21));
  }
  sky.geometry.computeVertexNormals();
}
sky.position.set(0, 2.18, -1.7);
sky.receiveShadow = floor.receiveShadow = true;
studio.add(sky, floor);
scene.add(studio);
let setNow = '';
const dressSet = async ([back = '#e9e7e3', ground = '#e9e7e3'] = []) => {
  const k = JSON.stringify([back, ground]);
  if (k === setNow) return;
  setNow = k;
  const flat = typeof back === 'string' && back[0] === '#';
  sky.visible = !flat;
  studio.userData.bg = flat ? back : ground;
  if (!flat) {
    const c = await Cloth.get(back, 512);
    if (k !== setNow) return;
    const t = new T.CanvasTexture(c),
      w = Cloth.look(back).w * 2.4;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(9 / w, 4.4 / w);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    sky.material = new T.MeshStandardMaterial({ map: t, roughness: 0.8 });
  }
  floor.material.color.set(ground);
  if (mode !== 'run') scene.background = new T.Color(flat ? back : ground);
  scene.fog = flat && mode !== 'run' ? new T.Fog(back, 7, 11) : null;
};

// the runway: a lit catwalk, a dark house, flashes
const hall = new T.Group();
hall.visible = false;
scene.add(hall);
const LEN = 9;
let beams = [],
  bulbs = [],
  sign;
const buildHall = () => {
  if (sign) return;
  const walk = new T.Mesh(new T.BoxGeometry(1.7, 0.24, LEN + 3), std('#1d1d22', 0.2, { metalness: 0.25 }));
  walk.position.set(0, -0.12, -LEN / 2 + 1.2);
  walk.receiveShadow = true;
  hall.add(walk);
  for (const s of [-1, 1]) {
    const e = new T.Mesh(new T.BoxGeometry(0.03, 0.03, LEN + 3), new T.MeshBasicMaterial({ color: '#ffffff' }));
    e.position.set(s * 0.865, -0.015, -LEN / 2 + 1.2);
    hall.add(e);
  }
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.font = '600 470px "Bodoni Moda",Didot,serif';
  g.textAlign = 'center';
  g.letterSpacing = '-22px';
  g.fillText('BLU', 500, 425);
  const t = new T.CanvasTexture(c);
  sign = new T.Mesh(
    new T.PlaneGeometry(4.6, 2.3),
    new T.MeshBasicMaterial({ map: t, color: '#2a50ff', transparent: true, blending: T.AdditiveBlending, depthWrite: false })
  );
  sign.position.set(0, 1.95, -LEN - 0.55);
  hall.add(sign);
  const wall = new T.Mesh(new T.PlaneGeometry(14, 6), std('#0b0b10', 0.8));
  wall.position.set(0, 2.4, -LEN - 0.9);
  hall.add(wall);
  const ground = new T.Mesh(new T.PlaneGeometry(30, 30).rotateX(-PI / 2), std('#050507', 0.7));
  ground.position.y = -0.24;
  hall.add(ground);
  const seat = new T.InstancedMesh(new T.CapsuleGeometry(0.16, 0.34, 4, 10), std('#141419', 0.9), 132),
    head = new T.InstancedMesh(new T.SphereGeometry(0.105, 12, 10), std('#1b1b21', 0.8), 132),
    m = new T.Matrix4();
  let n = 0;
  for (const s of [-1, 1])
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 22; i++) {
        const x = s * (1.35 + r * 0.55 + Math.random() * 0.08),
          y = 0.1 + r * 0.16,
          z = 1.9 - i * 0.5 + Math.random() * 0.14;
        m.makeTranslation(x, y, z);
        seat.setMatrixAt(n, m);
        m.makeTranslation(x + (Math.random() - 0.5) * 0.05, y + 0.44 + Math.random() * 0.05, z);
        head.setMatrixAt(n, m);
        bulbs.push([x - s * 0.1, y + 0.4, z]);
        n++;
      }
  hall.add(seat, head);
  const cone = new T.ConeGeometry(0.95, 5.2, 28, 1, true).translate(0, -2.6, 0);
  for (let i = 0; i < 6; i++) {
    const b = new T.Mesh(
      cone,
      new T.MeshBasicMaterial({
        color: '#cfd9ff',
        transparent: true,
        opacity: 0.045,
        blending: T.AdditiveBlending,
        depthWrite: false,
        side: T.DoubleSide
      })
    );
    b.position.set((i % 2 ? 1 : -1) * 2.1, 4.9, -0.5 - ((i / 2) | 0) * 3);
    beams.push(b);
    hall.add(b);
  }
};
const spark = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'),
      q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, '#fff');
    q.addColorStop(0.25, '#fffc');
    q.addColorStop(1, '#fff0');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  })(),
  flashes = Array.from({ length: 12 }, () => {
    const s = new T.Sprite(
      new T.SpriteMaterial({ map: spark, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0 })
    );
    s.scale.setScalar(0.9);
    hall.add(s);
    return s;
  }),
  pop = new T.PointLight('#ffffff', 0, 9, 1.4);
hall.add(pop);
const flash = (n = 1, z = 0) => {
  for (let i = 0; i < n; i++) {
    const s = pick(flashes),
      b = pick(bulbs.filter(b => abs(b[2] - z) < 4));
    if (!b) return;
    s.position.set(...b);
    s.material.opacity = 1;
    s.scale.setScalar(0.6 + Math.random() * 0.9);
  }
  pop.position.set((Math.random() - 0.5) * 3, 1.4, z + 1.8);
  pop.intensity = 9;
};

// ---------------------------------------------------------------- sound, made here: a beat, a shutter, applause
const Snd = {
  on: store.get('blu-sound', true),
  ctx: null,
  start() {
    if (!this.on) return;
    try {
      this.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      this.ctx.resume();
    } catch {
      return;
    }
    if (this.t) return;
    const c = this.ctx,
      out = (this.out ??= (() => {
        const g = c.createGain(),
          k = c.createDynamicsCompressor();
        g.gain.value = 0.32;
        g.connect(k).connect(c.destination);
        return g;
      })());
    out.gain.setTargetAtTime(0.32, c.currentTime, 0.1);
    let step = 0,
      at = c.currentTime + 0.05;
    const S = 60 / 121 / 4,
      bass = [41.2, 41.2, 0, 41.2, 0, 49, 0, 41.2, 36.7, 0, 36.7, 0, 55, 0, 49, 0],
      stab = [
        [329.6, 392, 493.9, 587.3],
        [293.7, 370, 440, 554.4]
      ];
    const osc = (type, f, t, d, v, f2) => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(v, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + d + 0.02);
    };
    this.t = setInterval(() => {
      while (at < c.currentTime + 0.18) {
        const q = step % 16;
        if (q % 4 === 0) osc('sine', 130, at, 0.22, 1, 42);
        if (q % 4 === 2) this.noise(at, 0.05, 0.16, 8000);
        if (q === 4 || q === 12) this.noise(at, 0.13, 0.34, 1700);
        if (bass[q]) osc('sawtooth', bass[q], at, 0.15, 0.2);
        if (q === 3 || q === 10) for (const f of stab[(step >> 5) % 2]) osc('triangle', f, at, 0.2, 0.085);
        at += S;
        step++;
      }
    }, 50);
  },
  noise(t, d, v, hz) {
    const c = this.ctx;
    if (!c || !this.on) return;
    const n = (c.sampleRate * d) | 0,
      b = c.createBuffer(1, n, c.sampleRate),
      a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = c.createBufferSource(),
      f = c.createBiquadFilter(),
      g = c.createGain();
    f.type = 'bandpass';
    f.frequency.value = hz;
    f.Q.value = 0.8;
    g.gain.value = v;
    s.buffer = b;
    s.connect(f)
      .connect(g)
      .connect(this.out || c.destination);
    s.start(t);
  },
  click() {
    if (this.ctx && this.on) {
      this.noise(this.ctx.currentTime, 0.03, 0.9, 4200);
      this.noise(this.ctx.currentTime + 0.07, 0.04, 0.7, 2600);
    }
  },
  clap() {
    if (this.ctx && this.on)
      for (let i = 0; i < 70; i++)
        this.noise(this.ctx.currentTime + Math.random() * 2.2, 0.035, 0.12 + Math.random() * 0.16, 1200 + Math.random() * 1400);
  },
  stop() {
    clearInterval(this.t);
    this.t = 0;
  }
};

// ---------------------------------------------------------------- themes, votes, ranks
const THEMES = [
  [
    'Queen of hearts',
    'Dress for a court that plays to win.',
    'cards redcheck velvet xmas paisley jacket cardcrown halo staff ruff shawl-skirt ball bustier coins brocade brocade-crown'
  ],
  [
    'Grown overnight',
    'You fell asleep in the garden. It dressed you.',
    'moss lace rose knit feather shrug flowers flower-umbrella tiers bell rabbit-hood boot tunic'
  ],
  [
    'Roller disco funeral',
    'Black tie, eight wheels.',
    'skate sequin jacquard velvet fishnet furhat mini tights corset lollipop leopard bubble pleats'
  ],
  [
    'Down the rabbit hole',
    'Late, and overdressed for it.',
    'rabbit-hood plaid knit bows cards cone gingham stripeknit tunic harem velvet cardcrown lollipop'
  ],
  [
    'Picnic in a storm',
    'The sandwiches are lost. The outfit is not.',
    'gingham patchwork redcheck plaid flower-umbrella boot shorts bows puff tiers ruffle-bag pleats sock'
  ],
  [
    'Measured to perfection',
    'Everything fits. Nothing behaves.',
    'tape corset trails stripe column fishnet furhat platform pleat high long'
  ],
  [
    'The dollhouse at night',
    'Somebody left the lights on.',
    'damask brocade organza bow bows bob puff ball bustier rose platform gold cone velvet'
  ],
  [
    'Circus on a Sunday',
    'Half the clowns called in sick.',
    'sock stripeknit brocade-crown harem lollipop gold horse balloon bubble skate xmas ruff cone zipper'
  ],
  ['Wild things only', 'If it has fur, feathers or a mane, wear it.', 'fur feather leopard horse moss furhat shrug mini cape boot staff'],
  [
    'Candy emergency',
    'Sweet enough to send someone home.',
    'organza xmas lollipop sock bubble bow puff tiers ruffle-bag platform redcheck stripeknit'
  ],
  [
    'Opera on the bus',
    'Exact change and a train of velvet.',
    'velvet gold cape ball sequin jacquard brocade column coins ruffle-bag halo peplum bell'
  ],
  ['Everything at once', 'Edit nothing.', FABRICS.map(f => f[0]).join(' ')]
];
const RIVALS = [
  'Polly Ester',
  'Taffeta Jones',
  'Bobbin Hood',
  'Tulle Much',
  'Hem Mingway',
  'Paisley Grace',
  'Corduroy Roy',
  'Velma Velcro',
  'Seam Stress',
  'Lacey Bones'
];
const RANKS = [
  [0, 'Loose thread'],
  [6, 'Pincushion'],
  [16, 'Hemmer'],
  [30, 'Pattern cutter'],
  [48, 'Stylist'],
  [70, 'Showstopper'],
  [100, 'Iconic'],
  [140, 'Psychotic'],
  [190, 'Somewhere in between']
];
const SKINS = [
    '#f3d3bd',
    '#e4b592',
    '#cf9468',
    '#b07447',
    '#8f5733',
    '#6e3f25',
    '#502b1a',
    '#361c12',
    '#b3121d',
    '#e9e6e1',
    '#3c5fc4',
    '#7fa37a'
  ],
  LIPS = ['#7c1522', '#c21f2e', '#e0567a', '#8a3b2a', '#3b0f1c', '#101012', '#d98a6a', '#6a2a8a'],
  LIDS = ['#a9b321', '#1437c4', '#b3121d', '#d8a13a', '#0f6b63', '#7a3a8a', '#e58aa5', '#101012', '#c9c9d2'],
  EYES = ['#5a3018', '#2f1a10', '#3f6b3a', '#3a6ea8', '#8a6a1a', '#7a7a82'],
  HAIRS = [
    '#14100d',
    '#2f1a10',
    '#5a2a16',
    '#8a4a24',
    '#c8763a',
    '#e3c088',
    '#efe7da',
    '#b3231d',
    '#e0567a',
    '#1437c4',
    '#2b7a5a',
    '#6a3a8a'
  ];
const BACKS = ['#e9e7e3', '#c42a1c', '#e7b52c', '#1437c4', '#f0c7cf', '#1b6f73', '#c9b594', '#17171a'],
  FLOORS = ['#e9e7e3', '#c42a1c', '#e7b52c', '#1b2a6b', '#f0c7cf', '#1b4a4c', '#8a6a4a', '#17171a'];
const CALM = ['damask', 'velvet', 'gold', 'organza', 'knit', 'plaid', 'stripe', 'rose', 'pleat', 'gingham'],
  F = () => pick(FABRICS)[0],
  mixOf = (n = 2, from) => ({
    how: pick(MIXES)[0],
    f: shuffle(from || FABRICS.map(f => f[0])).slice(0, n),
    seed: (1 + Math.random() * 9999) | 0
  });
const invent = (want, wild = 0.3) => {
  // a whole outfit, leaning towards a theme
  const W = want ? want.split(' ') : [],
    fab = W.filter(w => FAB[w]),
    fx = () =>
      Math.random() < 0.18
        ? mixOf(2 + ((Math.random() * 2) | 0), fab.length > 3 ? fab : null)
        : fab.length && Math.random() > wild
          ? pick(fab)
          : F(),
    ch = (k, none = 0) => {
      const L = CLOSET[k].filter(c => c[0] !== 'none'),
        g = L.filter(c => W.includes(c[0]));
      return Math.random() < none ? ['none'] : [(g.length && Math.random() > wild ? pick(g) : pick(L))[0], [fx(), fx()]];
    },
    L = {
      skin: pick(SKINS.slice(0, 8)),
      lips: pick(LIPS),
      lids: pick(LIDS),
      eyes: pick(EYES),
      hair: [pick(CLOSET.hair.slice(1))[0], pick(HAIRS.slice(0, 8))],
      head: ch('head', 0.15),
      top: ch('top'),
      sleeves: ch('sleeves', 0.4),
      bottom: ch('bottom'),
      shoes: ch('shoes'),
      hand: ch('hand', 0.55),
      extras: {}
    };
  if (L.top[0] === 'jacket') L.sleeves = ['none'];
  L.legL = Math.random() < 0.7 ? [pick(['sock', 'thigh', 'tights']), [fx(), fx()]] : ['none'];
  L.legR = Math.random() < 0.6 ? L.legL : Math.random() < 0.8 ? [pick(['sock', 'thigh', 'tights']), [fx(), fx()]] : ['none'];
  if (['shorts', 'wide', 'harem'].includes(L.bottom[0]) && L.legL[0] === 'tights') L.legL = L.legR = ['sock', [fx(), fx()]];
  for (const [e] of CLOSET.extras) if (Math.random() < (W.includes(e) ? 0.6 : 0.1)) L.extras[e] = [fx()];
  if (L.head[0] === 'rabbit-hood') delete L.extras.ruff;
  L.set = Math.random() < 0.3 ? [pick(CALM), pick(FLOORS)] : (c => [c, c])(pick(BACKS));
  return L;
};
const wornBy = L => {
  const it = [],
    fb = new Set(),
    mixes = [];
  const f = a =>
    (a || []).forEach(x => {
      if (!x) return;
      if (typeof x === 'object') mixes.push(x);
      Cloth.parts(x).forEach(p => fb.add(p));
    });
  for (const k of ['head', 'top', 'sleeves', 'bottom', 'legL', 'legR', 'shoes', 'hand']) {
    const v = L[k];
    if (!v || v[0] === 'none') continue;
    it.push([k, v[0]]);
    const d = CLOSET[k.startsWith('leg') ? 'legs' : k].find(c => c[0] === v[0]);
    if (d?.[2]) f((v[1] || []).slice(0, d[2]));
  }
  for (const e in L.extras || {}) {
    it.push(['extras', e]);
    if (CLOSET.extras.find(c => c[0] === e)?.[2]) f(L.extras[e]);
  }
  const PF = {
    corset: 'tape',
    jacket: 'cards',
    feather: 'feather',
    'shawl-skirt': 'paisley',
    'rabbit-hood': 'knit',
    'brocade-crown': 'brocade',
    skate: 'leopard',
    shrug: 'moss',
    trails: 'tape',
    ruff: 'cards',
    furhat: 'fur'
  };
  for (const [, i] of it) if (PF[i]) fb.add(PF[i]);
  return { it, fb: [...fb], mixes };
};
const judge = (L, theme) => {
  const W = new Set(theme[2].split(' ')),
    { it, fb, mixes } = wornBy(L),
    hitP = it.filter(i => W.has(i[1])),
    hitF = fb.filter(f => W.has(f)),
    n5 = v => max(1, min(5, v)),
    named = i => nameOf(i[0].startsWith('leg') ? 'legs' : i[0], i[1]).toLowerCase();
  const all = theme[0] === 'Everything at once';
  const a = n5(1.2 + hitP.length * 0.62 + (all ? fb.length * 0.42 : hitF.length * 0.5)),
    b = n5(1 + fb.length * 0.62 + mixes.length * 0.55),
    has = k => L[k] && L[k][0] !== 'none',
    miss = [
      ['shoes', 'shoes'],
      ['bottom', 'a skirt'],
      ['top', 'a top']
    ]
      .filter(([k]) => !has(k))
      .map(m => m[1]),
    c = n5(
      [
        has('head') || has('hair'),
        has('top'),
        has('bottom'),
        has('shoes'),
        has('legL') || has('legR'),
        has('hand'),
        Object.keys(L.extras || {}).length,
        has('sleeves') || L.top?.[0] === 'jacket'
      ].filter(Boolean).length * 0.66
    ),
    fn = i => FAB[fb[i]]?.name.toLowerCase();
  const s = [
    [
      'The crown',
      'the theme',
      a,
      a > 3.9
        ? `The ${hitP.length ? named(hitP[0]) : FAB[hitF[0]].name.toLowerCase()}. Exactly.`
        : a > 2.5
          ? 'Warm. Say it louder.'
          : 'Beautiful. Which theme was it for?'
    ],
    [
      'The scissors',
      'the mixing',
      b,
      b > 3.9
        ? `${fn(0)[0].toUpperCase() + fn(0).slice(1)} with ${fn(1)}, and it works.`
        : b > 2.5
          ? 'One more fabric. You know the one.'
          : fb.length
            ? 'One fabric is a uniform.'
            : 'Where is the fabric?'
    ],
    [
      'The mirror',
      'head to toe',
      c,
      c > 3.9
        ? 'Hat to shoes, nothing forgotten.'
        : miss.length
          ? `She walked out without ${miss[0]}.`
          : 'Nearly. Look down before you leave.'
    ]
  ];
  return { votes: s, total: (a + b + c) / 3 };
};

// ---------------------------------------------------------------- the page
let acc = 0,
  mode = 'idle',
  doll,
  where = null,
  W = 0,
  H = 0,
  spin = 0,
  spinV = 0,
  zoom = 1,
  last = 0,
  slow = 0,
  tock = 0,
  pose = 0,
  walkP = 0,
  shot = null,
  scriptId = 0,
  roundObj = null;
const size = () => {
    const b = where;
    if (!b) return;
    const w = b.clientWidth,
      h = b.clientHeight;
    if (!w || (w === W && h === H)) return;
    W = w;
    H = h;
    R.setPixelRatio(min(devicePixelRatio, w > 700 ? 1.75 : 2));
    R.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  },
  eye = new T.Vector3(),
  aim = new T.Vector3();
const frame = (h, cy, z = 0, a = 0, up = 0.1) => {
  const f = Math.tan((cam.fov * PI) / 360),
    d = max(h / 2 / f, (h * 0.52) / 2 / f / cam.aspect);
  aim.set(0, cy, z);
  eye.set(sin(a) * d, cy + up * d * 0.4, z + cos(a) * d);
};
const camTo = k => {
    cam.position.lerp(eye, k);
    look.lerp(aim, k);
    cam.lookAt(look);
  },
  look = new T.Vector3(0, 1, 0);
const tick = now => {
  if (!where) return;
  requestAnimationFrame(tick);
  const dt = min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (document.hidden) return;
  size();
  tock += dt;
  if (!dragging) {
    spinV *= 0.94;
    spin += spinV;
    if (mode === 'round' && abs(spinV) < 0.002 && !calm) spin += dt * 0.35;
  }
  if (mode === 'round') {
    if (roundObj) roundObj.rotation.y = spin;
    frame(1.52 / zoom, 0.53, 0, 0, 0.18);
    camTo(0.2);
  } else if (doll) {
    if (mode === 'dress') {
      const br = calm ? 0 : sin(tock * 1.3);
      doll.g.rotation.y = spin;
      doll.wind = [sin(tock * 0.5) * 1.1, 0, 0.5 + 0.7 * sin(tock * 0.83)];
      const P = POSES[pose][1];
      doll.pose(
        {
          ...P,
          c: [(P.c?.[0] || 0) + br * 0.01, P.c?.[1] || 0, (P.c?.[2] || 0) + br * 0.006],
          h: [(P.h?.[0] || 0) - br * 0.012, (P.h?.[1] || 0) + sin(tock * 0.41) * 0.05, P.h?.[2] || 0]
        },
        0.09
      );
      const Z = {
        head: [0.62, 1.72],
        face: [0.5, 1.7],
        hair: [0.8, 1.66],
        top: [1.05, 1.26],
        sleeves: [1.15, 1.25],
        legs: [1.35, 0.52],
        shoes: [0.95, 0.28],
        bottom: [1.55, 0.72]
      }[tab] || [2.42, 1.04];
      frame((Z[0] * 1.12) / zoom, Z[1] + doll.lift, 0, 0);
      camTo(0.07);
      lights(0, 0);
    }
    // the walk and the cloth share one clock, so a slow phone gets slower steps and never wilder cloth
    acc = min(acc + dt, 0.05);
    let n = 0;
    const S = 1 / 60,
      fast = window.BLU?.speed || 1;
    while (acc >= S && n < (slow > 9 ? 1 : 3)) {
      acc -= S;
      n++;
    }
    n *= fast;
    const t0 = performance.now();
    for (let k = 0; k < n; k++) {
      shot?.(S);
      doll.tick(S);
    }
    if (n) slow = lerp(slow, (performance.now() - t0) / n, 0.05);
    doll.sub = slow > 11 ? 3 : slow > 7 ? 4 : 6;
  }
  if (hall.visible) {
    sign.material.color.setHSL(0.63, 1, 0.42 + 0.05 * sin(tock * 2.2));
    beams.forEach((b, i) => {
      b.rotation.z = (i % 2 ? -1 : 1) * (0.34 + 0.16 * sin(tock * 0.8 + i));
      b.rotation.x = 0.18 * sin(tock * 0.6 + i * 2);
    });
    for (const s of flashes) s.material.opacity *= 0.82;
    pop.intensity *= 0.8;
  }
  R.render(scene, cam);
};
let dragging = null;
const pts = new Map();
for (const [t, f] of [
  [
    'pointerdown',
    e => {
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      dragging = { x: e.clientX, d: 0 };
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        dragging.d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        dragging.z = zoom;
      }
      cv.setPointerCapture(e.pointerId);
    }
  ],
  [
    'pointermove',
    e => {
      if (!dragging || !pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && dragging.d) {
        const [a, b] = [...pts.values()];
        zoom = max(0.8, min(3, (dragging.z * Math.hypot(a[0] - b[0], a[1] - b[1])) / dragging.d));
        return;
      }
      if (mode !== 'dress' && mode !== 'round') return;
      const v = (e.clientX - dragging.x) * 0.011;
      dragging.x = e.clientX;
      spin += v;
      spinV = v;
    }
  ],
  [
    'pointerup',
    e => {
      pts.delete(e.pointerId);
      dragging = null;
    }
  ],
  [
    'pointercancel',
    e => {
      pts.delete(e.pointerId);
      dragging = null;
    }
  ]
])
  cv.addEventListener(t, f);
cv.addEventListener(
  'wheel',
  e => {
    if (mode !== 'round' && mode !== 'dress') return;
    e.preventDefault();
    e.stopPropagation();
    zoom = max(0.8, min(3, zoom * (e.deltaY < 0 ? 1.08 : 0.93)));
  },
  { passive: false }
);
const wait = ms =>
  new Promise((ok, no) => {
    const id = scriptId,
      t0 = performance.now(),
      go = () => (id !== scriptId ? no('stop') : performance.now() - t0 >= ms ? ok() : setTimeout(go, 40));
    go();
  });
const attach = el => {
  if (where === el) return;
  const was = where;
  where = el;
  if (el) {
    el.prepend(cv);
    W = 0;
    size();
    if (!was) {
      last = performance.now();
      requestAnimationFrame(tick);
    }
  }
};
const getDoll = async () => {
  if (doll) return doll;
  const d = await new Doll().init();
  scene.add(d.g, d.room);
  return (doll = d);
};

// ---------------------------------------------------------------- in the round
// The pieces are ROUND, from source/round.json: [model, photo, name, text, thumbnail]
let roundSeq = 0;
const showPiece = async k => {
  const s = ROUND.find(x => x[0] === k),
    n = ++roundSeq;
  $('rd-name').textContent = s[2];
  $('rd-text').textContent = s[3];
  $('rd-photo').onclick = () => window.openPicture?.(s[1]);
  $('rd-photo').querySelector('img').src = asset(`th/${s[1]}.jpg`);
  for (const b of $('rd-picks').children) b.setAttribute('aria-pressed', b.dataset.k === k);
  const g = (await load3d(k)).scene;
  if (n !== roundSeq) return free(g);
  if (roundObj) {
    roundObj.removeFromParent();
    free(roundObj);
  }
  g.traverse(m => {
    if (m.isMesh) {
      m.geometry.computeBoundingBox();
      m.geometry.computeBoundingSphere();
    }
  });
  const b = new T.Box3().setFromObject(g),
    c = b.getCenter(new T.Vector3()),
    z = b.getSize(new T.Vector3()),
    q = 1 / max(z.y, Math.hypot(z.x, z.z) * 0.82);
  g.position.set(-c.x * q, -b.min.y * q + (1 - z.y * q) * 0.5 * 0.55, -c.z * q);
  g.scale.setScalar(q);
  g.traverse(m => {
    m.castShadow = m.receiveShadow = true;
  });
  roundObj = new T.Group();
  roundObj.add(g);
  scene.add(roundObj);
  spin = -0.5;
  spinV = 0.05;
  zoom = 1;
};
const openRound = () => {
  mode = 'round';
  hall.visible = false;
  studio.visible = true;
  if (doll) doll.g.visible = doll.room.visible = false;
  dressSet(['#efedea', '#efedea']);
  lights(0, 0);
  key.castShadow = true;
  attach($('rd-stage'));
  if (roundObj) roundObj.visible = true;
  else {
    $('rd-picks').innerHTML = ROUND.map(
      s => `<button data-k="${s[0]}" aria-label="${esc(s[2])}"><img loading="lazy" src="${asset(s[4])}" alt=""></button>`
    ).join('');
    $('rd-picks').onclick = e => {
      const b = e.target.closest('button');
      if (b) showPiece(b.dataset.k);
    };
    showPiece(ROUND[0][0]);
  }
};

// ---------------------------------------------------------------- the closet
const G = $('runway'),
  P = $('gm-panel'),
  hud = $('gm-hud'),
  START = {
    skin: '#6e3f25',
    lips: '#7c1522',
    lids: '#a9b321',
    eyes: '#5a3018',
    hair: ['bob', '#b3231d'],
    head: ['none'],
    top: ['corset'],
    sleeves: ['none'],
    bottom: ['tiers', ['patchwork', 'gingham']],
    legL: ['sock', ['sock', 'stripeknit']],
    legR: ['thigh', ['stripeknit', 'sock']],
    shoes: ['skate'],
    hand: ['none'],
    extras: {},
    set: ['#e7b52c', '#e7b52c']
  };
let me = store.get('blu-look', null) || START,
  back = [],
  tab = 'top',
  slot = 0,
  leg = 'both',
  theme = null,
  left = 0,
  clock = null,
  points = store.get('blu-points', 0);
const save = () => store.set('blu-look', me),
  rank = () => RANKS.filter(r => points >= r[0]).pop(),
  next = () => RANKS.find(r => points < r[0]);
const wear = async L => {
  P.classList.add('busy');
  try {
    await doll.wear(L);
    await dressSet(L.set);
  } finally {
    P.classList.remove('busy');
  }
};
const change = f => {
  back.push(structuredClone(me));
  if (back.length > 40) back.shift();
  f(me);
  save();
  wear(me);
};
const swatch = async (b, spec) => {
  const c = await Cloth.get(spec, 512),
    t = document.createElement('canvas');
  t.width = t.height = 96;
  t.getContext('2d').drawImage(c, 0, 0, 300, 300, 0, 0, 96, 96);
  b.replaceChildren(t);
};
const TABS = [
  ['top', 'Top'],
  ['sleeves', 'Sleeves'],
  ['bottom', 'Bottom'],
  ['legs', 'Legs'],
  ['shoes', 'Shoes'],
  ['head', 'Hat'],
  ['hair', 'Hair'],
  ['hand', 'Hands'],
  ['extras', 'Extras'],
  ['face', 'Face'],
  ['set', 'Set']
];
const stateOf = () => (tab === 'legs' ? me[leg === 'R' ? 'legR' : 'legL'] : tab === 'extras' ? null : me[tab]),
  slots = () => {
    const v = stateOf(),
      d = CLOSET[tab]?.find(c => c[0] === v?.[0]);
    return d?.[2] || 0;
  };
let extraOn = null;
const setFabric = spec =>
  change(L => {
    if (tab === 'extras') {
      if (extraOn) L.extras[extraOn] = [spec];
      return;
    }
    if (tab === 'set') {
      L.set = [spec, L.set?.[1] || '#17171a'];
      return;
    }
    for (const k of tab === 'legs' ? (leg === 'both' ? ['legL', 'legR'] : ['leg' + leg]) : [tab]) {
      const v = L[k];
      if (!v || v[0] === 'none') continue;
      const f = [...(v[1] || [])];
      if (!f[0]) f[0] = spec;
      f[slot] = spec;
      if (!f[1]) f[1] = f[0];
      v[1] = f;
    }
  });
const colors = (list, on, fn, name) =>
  `<div class="cols" role="group" aria-label="${name}">${list.map(c => `<button data-c="${c}" data-f="${fn}" aria-pressed="${c === on}" aria-label="${name}" style="background:${c}"></button>`).join('')}</div>`;
// slide a strip so this button sits in the middle, without moving the page around it
const mid = (b, behavior = 'instant') => {
  const t = b?.parentNode;
  if (t)
    t.scrollTo({
      left: t.scrollLeft + b.getBoundingClientRect().x - t.getBoundingClientRect().x - (t.clientWidth - b.offsetWidth) / 2,
      behavior
    });
};
const panel = () => {
  const list = CLOSET[tab];
  let h = `<div id="gm-tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" data-k="${k}" aria-selected="${k === tab}">${n}</button>`).join('')}</div>`,
    cur = stateOf();
  if (tab === 'legs')
    h += `<div class="seg2" role="group" aria-label="Which leg">${[
      ['both', 'Both legs'],
      ['L', 'One leg'],
      ['R', 'The other']
    ]
      .map(([k, n]) => `<button data-leg="${k}" aria-pressed="${leg === k}">${n}</button>`)
      .join('')}</div>`;
  if (list)
    h += `<div class="pcs">${list.map(([k, n]) => `<button data-p="${k}" aria-pressed="${tab === 'extras' ? !!me.extras[k] : cur?.[0] === k}"><img loading="lazy" src="${asset(`cl/${k === 'none' ? 'none' : tab + '-' + k}.webp`)}" alt=""><span>${n}</span></button>`).join('')}</div>`;
  if (tab === 'hair') h += `<div class="cap2">Color</div>` + colors(HAIRS, me.hair?.[1], 'hair', 'Hair color');
  if (tab === 'face')
    h += `<div class="face"><div class="cap2">Skin</div>${colors(SKINS, me.skin, 'skin', 'Skin')}<div class="cap2">Eyeshadow</div>${colors(LIDS, me.lids, 'lids', 'Eyeshadow')}<div class="cap2">Lips</div>${colors(LIPS, me.lips, 'lips', 'Lips')}<div class="cap2">Eyes</div>${colors(EYES, me.eyes, 'eyes', 'Eye color')}</div>`;
  if (tab === 'set')
    h += `<div class="cap2">Backdrop</div>${colors(BACKS, me.set?.[0], 'back', 'Backdrop')}<div class="cap2">Floor</div>${colors(FLOORS, me.set?.[1], 'floor', 'Floor')}`;
  const n =
    tab === 'extras'
      ? extraOn && me.extras[extraOn] && CLOSET.extras.find(c => c[0] === extraOn)?.[2]
        ? 1
        : 0
      : tab === 'set'
        ? 1
        : slots();
  if (n)
    h += `<div class="fabs"><div class="cap2">${n > 1 ? `<button data-slot="0" aria-pressed="${slot === 0}">Main fabric</button><button data-slot="1" aria-pressed="${slot === 1}">Trim</button>` : tab === 'set' ? 'Or hang a fabric' : 'Fabric'}</div><div class="sw"><button class="say" data-mix="1">Mix your own</button></div></div>`;
  h += `<div class="acts"><button class="go" id="gm-ready">${theme ? 'Walk the runway' : 'Play a round'}</button><button id="gm-luck">Surprise me</button><button id="gm-undo" ${back.length ? '' : 'disabled'}>Undo</button><button id="gm-bare">Strip</button></div>`;
  const keep = P.querySelector('#gm-tabs')?.scrollLeft || 0,
    kp = P.dataset.t === tab ? P.querySelector('.pcs')?.scrollLeft || 0 : 0,
    kt = P.dataset.t === tab ? P.querySelector('.sw')?.scrollLeft || 0 : 0;
  P.dataset.t = tab;
  P.innerHTML = `<h2>Blu’s closet</h2>` + h;
  P.querySelector('#gm-tabs').scrollLeft = keep;
  if (P.querySelector('.pcs')) P.querySelector('.pcs').scrollLeft = kp;
  const sw = P.querySelector('.sw');
  if (sw) {
    const on = tab === 'extras' ? me.extras[extraOn]?.[0] : tab === 'set' ? me.set?.[0] : cur?.[1]?.[slot];
    for (const s of [...store.get('blu-mixes', []), ...FABRICS.map(f => f[0])]) {
      const b = document.createElement('button');
      b.setAttribute('aria-label', Cloth.look(s).name);
      b.title = Cloth.look(s).name;
      b.setAttribute('aria-pressed', JSON.stringify(on) === JSON.stringify(s));
      b.onclick = () => {
        setFabric(s);
        sw.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      };
      sw.append(b);
      swatch(b, s);
    }
    sw.scrollLeft = kt;
  }
};
P.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.k) {
    tab = d.k;
    slot = 0;
    extraOn = tab === 'extras' ? Object.keys(me.extras).pop() || null : null;
    zoom = 1;
    panel();
    mid(P.querySelector('[aria-selected=true]'));
  } else if (d.leg) {
    leg = d.leg;
    panel();
  } else if (d.slot) {
    slot = +d.slot;
    panel();
  } else if (d.mix) mixer();
  else if (d.p) {
    change(L => {
      if (tab === 'extras') {
        if (L.extras[d.p]) {
          delete L.extras[d.p];
          extraOn = null;
        } else {
          L.extras[d.p] = [pick(['velvet', 'gold', 'xmas', 'rose', 'damask'])];
          extraOn = d.p;
        }
        return;
      }
      const f = () => [F(), F()],
        put = k => {
          const o = L[k];
          L[k] = tab === 'hair' ? [d.p, o?.[1] || HAIRS[0]] : [d.p, o?.[1]?.length ? o[1] : f()];
        };
      if (tab === 'legs') {
        if (leg !== 'R') put('legL');
        if (leg !== 'L') put('legR');
      } else put(tab);
      if (tab === 'top' && d.p === 'jacket') L.sleeves = ['none'];
      if (tab === 'sleeves' && d.p !== 'none' && L.top?.[0] === 'jacket') L.top = ['none'];
    });
    panel();
  } else if (d.c) {
    change(L => {
      if (d.f === 'hair') L.hair = [L.hair?.[0] === 'none' ? 'afro' : L.hair?.[0] || 'afro', d.c];
      else if (d.f === 'back') L.set = [d.c, d.c];
      else if (d.f === 'floor') L.set = [L.set?.[0] || d.c, d.c];
      else L[d.f] = d.c;
    });
    for (const x of b.parentNode.children) x.setAttribute('aria-pressed', x === b);
    if (d.f === 'back') panel();
  } else if (b.id === 'gm-ready') theme ? show() : brief();
  else if (b.id === 'gm-luck') {
    change(L => Object.assign(L, invent(theme?.[2])));
    panel();
  } else if (b.id === 'gm-undo') {
    const o = back.pop();
    if (o) {
      me = o;
      save();
      wear(me);
      panel();
    }
  } else if (b.id === 'gm-bare') {
    change(L =>
      Object.assign(L, {
        head: ['none'],
        top: ['none'],
        sleeves: ['none'],
        bottom: ['none'],
        legL: ['none'],
        legR: ['none'],
        shoes: ['none'],
        hand: ['none'],
        extras: {}
      })
    );
    panel();
  }
});
// piece two or three fabrics into a new one
const mixer = () => {
  let f = [...shuffle(FABRICS).slice(0, 2)].map(x => x[0]),
    how = 'patch',
    seed = 7;
  const d = $('gm-mix'),
    draw = async () => {
      const spec = { how, f: [...f], seed },
        c = await Cloth.get(spec, 512),
        t = d.querySelector('canvas');
      t.getContext('2d').drawImage(c, 0, 0, t.width, t.height);
      d.querySelectorAll('[data-how]').forEach(b => b.setAttribute('aria-pressed', b.dataset.how === how));
      d.querySelectorAll('[data-f]').forEach(b => {
        const i = f.indexOf(b.dataset.f);
        b.setAttribute('aria-pressed', i >= 0);
      });
      $('mx-name').textContent = f.map(k => FAB[k].name).join(' + ');
    };
  d.innerHTML = `<div class="mxl"><canvas width="512" height="512" aria-label="Your fabric"></canvas><p id="mx-name"></p></div><div class="mxr"><h3>Mix a fabric</h3><p>Pick two or three of hers, then how to sew them.</p><div class="how">${MIXES.map(([k, n]) => `<button data-how="${k}">${n}</button>`).join('')}</div><div class="mxf">${FABRICS.map(([k, n]) => `<button data-f="${k}" aria-label="${n}" title="${n}"><img src="${asset(`fab/${k}.jpg`)}" alt=""></button>`).join('')}</div><div class="acts"><button class="go" id="mx-use">Use it</button><button id="mx-cut">Cut it again</button><button id="mx-x">Close</button></div></div>`;
  d.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.how) how = b.dataset.how;
    else if (b.dataset.f) {
      const k = b.dataset.f,
        i = f.indexOf(k);
      if (i >= 0) {
        if (f.length > 2) f.splice(i, 1);
      } else {
        if (f.length > 2) f.shift();
        f.push(k);
      }
    } else if (b.id === 'mx-cut') seed = (1 + Math.random() * 99999) | 0;
    else if (b.id === 'mx-x') return d.close();
    else if (b.id === 'mx-use') {
      const s = { how, f: [...f], seed },
        M = store.get('blu-mixes', []);
      store.set('blu-mixes', [s, ...M.filter(m => JSON.stringify(m) !== JSON.stringify(s))].slice(0, 12));
      setFabric(s);
      window.Scrap?.refresh();
      d.close();
      return panel();
    }
    draw();
  };
  d.showModal();
  draw();
};

const set = s => {
    G.dataset.s = s;
    requestAnimationFrame(size);
  },
  say = (big, small = '') => {
    const t = $('gm-title');
    t.innerHTML = big ? `<b>${esc(big)}</b>${small ? `<span>${esc(small)}</span>` : ''}` : '';
    t.classList.remove('in');
    t.offsetWidth;
    t.classList.toggle('in', !!big);
  };
const studioOn = () => {
  if (mode !== 'dress') {
    spin = spinV = 0;
    zoom = 1;
  }
  mode = 'dress';
  shot = null;
  hall.visible = false;
  studio.visible = true;
  setNow = '';
  if (roundObj) roundObj.visible = false;
  doll.g.visible = doll.room.visible = true;
  doll.phys.floor = 0;
  scene.environmentIntensity = 0.5;
  key.intensity = 2.5;
  rim.intensity = 1.5;
  fill.intensity = 0.55;
  doll.place(0, 0, 0, spin);
  dressSet(me.set);
};
const intro = () => {
  clearInterval(clock);
  clock = null;
  theme = null;
  Snd.stop();
  scriptId++;
  studioOn();
  set('intro');
  hud.hidden = true;
  pose = 1;
  tab = 'all';
  wear(me);
  say('');
  const r = rank(),
    n = next();
  P.innerHTML = `<h2>Blu’s closet</h2><p class="st">A dress-up game for Blu, sewn out of Blu’s own clothes. You get a theme and four minutes. Raid the closet, walk the runway, win the votes.</p><div class="bigs"><button class="go" id="g-play">Play a round</button><button class="chip" id="g-free">Just dress up</button></div><p class="rk"><b>${r[1]}</b>${n ? `${Math.ceil(n[0] - points)} more stars to ${n[1]}` : 'There is nowhere higher to go'}<i><u style="width:${n ? ((points - r[0]) / (n[0] - r[0])) * 100 : 100}%"></u></i></p>`;
  $('g-play').onclick = () => {
    Snd.start();
    brief();
  };
  $('g-free').onclick = () => {
    theme = null;
    tab = 'top';
    pose = 0;
    set('dress');
    hud.hidden = true;
    panel();
  };
};
const brief = not => {
  theme = pick(THEMES.filter(t => t !== not && t !== theme));
  Snd.start();
  scriptId++;
  if (mode !== 'dress') studioOn();
  set('intro');
  hud.hidden = true;
  tab = 'all';
  pose = 5;
  P.innerHTML = `<p class="kick">Tonight’s theme</p><h2 class="theme">${theme[0]}</h2><p class="st">${theme[1]}</p><div class="bigs"><button class="go" id="g-go">Start the clock</button><button class="chip" id="g-other">Another theme</button></div><p class="rk"><button class="lnk" id="g-slow">Play without the clock</button></p>`;
  const go = t => {
    left = t;
    tab = 'top';
    slot = 0;
    pose = 0;
    back = [];
    set('dress');
    hud.hidden = false;
    tickClock();
    clearInterval(clock);
    clock = setInterval(() => {
      if (!where || document.hidden || G.dataset.s !== 'dress') return;
      if (left > 0) {
        left--;
        tickClock();
        if (left === 0) show();
      }
    }, 1000);
    panel();
  };
  $('g-go').onclick = () => go(240);
  $('g-slow').onclick = () => go(-1);
  $('g-other').onclick = () => brief(theme);
};
const tickClock = () => {
  hud.innerHTML = `<b>${esc(theme[0])}</b>${left >= 0 ? `<span class="${left < 21 ? 'hot' : ''}">${(left / 60) | 0}:${String(left % 60).padStart(2, '0')}</span>` : ''}<button id="gm-snd" aria-label="Sound" aria-pressed="${Snd.on}">${Snd.on ? 'Sound on' : 'Sound off'}</button>`;
};
hud.addEventListener('click', e => {
  if (e.target.id === 'gm-snd') {
    Snd.on = !Snd.on;
    store.set('blu-sound', Snd.on);
    Snd.on ? Snd.start() : Snd.stop();
    tickClock();
  }
});

// ---------------------------------------------------------------- the show
// photograph her in her own set, then cut her out so she stands in front of the masthead
const PW = 760,
  PH = 1000;
const photo = async L => {
  const z = doll.g.position.z,
    was = {
      hall: hall.visible,
      bg: scene.background,
      fog: scene.fog,
      env: scene.environmentIntensity,
      k: key.intensity,
      f: fill.intensity,
      r: rim.intensity,
      pr: R.getPixelRatio(),
      a: cam.aspect,
      p: cam.position.clone(),
      q: cam.quaternion.clone(),
      m: mode
    };
  hall.visible = false;
  studio.visible = true;
  studio.position.z = z;
  setNow = '';
  mode = 'dress';
  await dressSet(L.set);
  mode = was.m;
  scene.environmentIntensity = 0.5;
  key.intensity = 2.5;
  fill.intensity = 0.55;
  rim.intensity = 1.5;
  lights(0, z);
  cam.aspect = PW / PH;
  cam.updateProjectionMatrix();
  frame(2.62, 1.12, z);
  cam.position.copy(eye);
  cam.lookAt(aim);
  R.setPixelRatio(1);
  R.setSize(PW, PH, false);
  R.render(scene, cam);
  const full = document.createElement('canvas'),
    cut = document.createElement('canvas');
  full.width = cut.width = PW;
  full.height = cut.height = PH;
  full.getContext('2d').drawImage(cv, 0, 0);
  studio.visible = false;
  const bg2 = scene.background;
  scene.background = null;
  scene.fog = null;
  R.setClearColor(0, 0);
  const rt = new T.WebGLRenderTarget(PW, PH, { samples: 4 });
  R.setRenderTarget(rt);
  R.clear();
  R.render(scene, cam);
  const px = new Uint8Array(PW * PH * 4);
  R.readRenderTargetPixels(rt, 0, 0, PW, PH, px);
  R.setRenderTarget(null);
  rt.dispose();
  const g = cut.getContext('2d');
  g.drawImage(full, 0, 0);
  const d = g.getImageData(0, 0, PW, PH),
    q = d.data;
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) q[(y * PW + x) * 4 + 3] = px[((PH - 1 - y) * PW + x) * 4 + 3];
  g.putImageData(d, 0, 0);
  hall.visible = was.hall;
  studio.visible = !was.hall;
  studio.position.z = 0;
  scene.background = was.hall ? was.bg : bg2;
  scene.fog = was.fog;
  scene.environmentIntensity = was.env;
  key.intensity = was.k;
  fill.intensity = was.f;
  rim.intensity = was.r;
  cam.aspect = was.a;
  cam.updateProjectionMatrix();
  cam.position.copy(was.p);
  cam.quaternion.copy(was.q);
  R.setPixelRatio(was.pr);
  R.setSize(W, H, false);
  return { full, cut };
};
const cover = async (L, name, th, stars) => {
  const { full, cut } = await photo(L),
    w = 1520,
    h = (w / PW) * PH,
    c = document.createElement('canvas'),
    g = c.getContext('2d');
  c.width = w;
  c.height = h;
  g.drawImage(full, 0, 0, w, h);
  const b = g.getImageData(w * 0.02, h * 0.06, w * 0.96, h * 0.16).data;
  let lum = 0,
    blue = 0,
    n = 0;
  for (let i = 0; i < b.length; i += 400) {
    lum += b[i] * 0.3 + b[i + 1] * 0.59 + b[i + 2] * 0.11;
    blue += b[i + 2] - b[i];
    n++;
  }
  lum /= n;
  blue /= n;
  const ink = lum < 118 ? '#fff' : '#0b0b0c',
    head = lum < 118 || blue > 50 ? '#fff' : '#1437c4';
  g.fillStyle = head;
  g.textAlign = 'center';
  g.font = `600 ${w * 0.49}px "Bodoni Moda",Didot,serif`;
  g.letterSpacing = -w * 0.0245 + 'px';
  g.fillText('BLU', w * 0.485, w * 0.435);
  g.letterSpacing = '0px';
  g.drawImage(cut, 0, 0, w, h);
  const line = (t, x, y, f, a = 'left') => {
      g.font = f;
      g.textAlign = a;
      g.fillText(t, x, y);
    },
    sans = (z, k = 500) => `${k} ${w * z}px Jost,Futura,sans-serif`,
    serif = (z, k = 500) => `${k} ${w * z}px "Bodoni Moda",Didot,serif`;
  g.fillStyle = ink;
  line('Oklahoma City', w * 0.045, w * 0.045, sans(0.025));
  line('The runway issue', w * 0.955, w * 0.045, sans(0.025), 'right');
  g.font = serif(0.06);
  const rows = [];
  let r = '';
  for (const q of th[0].toUpperCase().split(' ')) {
    if (r && g.measureText(r + ' ' + q).width > w * 0.25) {
      rows.push(r);
      r = q;
    } else r = r ? r + ' ' + q : q;
  }
  rows.push(r);
  let y = h * 0.6;
  for (const q of rows) {
    line(q, w * 0.045, y, serif(0.06));
    y += w * 0.058;
  }
  const { it, fb } = wornBy(L),
    top = shuffle(it)
      .slice(0, 3)
      .map(i => nameOf(i[0].startsWith('leg') ? 'legs' : i[0], i[1]));
  top.forEach((q, i) => line(q, w * 0.955, h * 0.6 + i * w * 0.037, sans(0.026), 'right'));
  line(`${fb.length} fabrics`, w * 0.955, h * 0.6 + top.length * w * 0.037, serif(0.03, 'italic 400'), 'right');
  if (stars) {
    line(stars.toFixed(1), w * 0.045, h * 0.965, serif(0.085, 600));
    line('stars', w * 0.2, h * 0.965, serif(0.038, 'italic 400'));
  }
  line(name === 'You' ? 'Styled by you' : name, w * 0.955, h * 0.965, serif(0.038, 'italic 400'), 'right');
  return c;
};
const strut = async (who, L, mine) => {
  const id = scriptId;
  shot = null;
  await doll.wear(L);
  if (id !== scriptId) throw 'stop';
  doll.place(0, 0, -LEN + 0.6, 0);
  walkP = 0;
  pose = 0;
  doll.wind = [0, 0, -1.4];
  const roll = L.shoes?.[0] === 'skate',
    V = 1.28,
    D = LEN - 0.4;
  let z = -LEN + 0.6,
    state = 'walk',
    t = 0,
    cut = 0;
  say(mine ? 'You' : who, mine ? theme[0] : 'Your rival');
  setTimeout(() => id === scriptId && say(''), 2100);
  const cams = [
    () => {
      frame(2.75, 1.1, z, 0.1, 0.02);
    },
    () => {
      frame(1.45, 1.34, z + 0.1, -0.22, 0.05);
    },
    () => {
      frame(1.5, 0.6, z + 0.1, 0.2, 0.02);
    },
    () => {
      frame(3.1, 1.15, z, 0.02, 0.1);
    }
  ];
  frame(3.1, 1.15, z, 0.02, 0.1);
  cam.position.copy(eye);
  look.copy(aim);
  shot = dt => {
    t += dt;
    if (state === 'walk') {
      const e = min(1, t / 0.5) * ease((-0.2 - z) / 0.55 + 0.15);
      z = min(-0.2, z + V * dt * max(0.12, e));
      walkP += dt * 5.4 * max(0.2, e);
      doll.g.position.z = z;
      doll.walk(walkP, max(0.25, e), roll);
      const c = t < 2.1 ? 3 : t < 3.7 ? 1 : t < 5.1 ? 2 : 0;
      if (c !== cut) {
        cut = c;
        cams[c]();
        cam.position.copy(eye);
        look.copy(aim);
      }
      cams[c]();
      camTo(0.16);
      if (Math.random() < 0.06) flash(1, z);
      if (z > -0.23) {
        state = 'pose';
        t = 0;
      }
    } else {
      doll.wind = [sin(tock) * 1.5, 0, 1];
      doll.pose(POSES[pose][1], 0.13);
      doll.g.rotation.y = lerp(doll.g.rotation.y, 0, 0.08);
      (pose % 3 === 1
        ? () => frame(1.75, 1.32, z, 0.22, 0.03)
        : pose % 3 === 2
          ? () => frame(2.7, 1.1, z, -0.18, 0.02)
          : () => frame(2.7, 1.12, z, 0.05, 0.04))();
      camTo(0.06);
      if (Math.random() < 0.1) flash(1, z);
    }
    lights(0, z);
    key.intensity = 3.1;
  };
  while (state === 'walk') await wait(60);
};
const show = async () => {
  if (G.dataset.s === 'run') return;
  clearInterval(clock);
  scriptId++;
  const id = scriptId;
  G.dataset.s = 'run';
  hud.hidden = true;
  buildHall();
  mode = 'run';
  studio.visible = false;
  hall.visible = true;
  scene.background = new T.Color('#07070a');
  scene.fog = new T.Fog('#07070a', 7, 17);
  scene.environmentIntensity = 0.22;
  fill.intensity = 0.35;
  rim.intensity = 2.4;
  requestAnimationFrame(size);
  Snd.start();
  const th = theme,
    mineL = structuredClone(me);
  say(th[0], 'The show is starting');
  try {
    await wait(1700);
    const names = shuffle(RIVALS),
      cast = [
        { n: names[0], L: invent(th[2], 0.35) },
        { n: names[1], L: invent(th[2], 0.45) }
      ];
    const poses = $('gm-poses'),
      rate = $('gm-rate');
    for (const c of cast) {
      await strut(c.n, c.L);
      const J = judge(c.L, th);
      c.s = max(1.2, J.total * 0.93 - Math.random() * 0.4);
      let given = 0;
      rate.innerHTML = `<p>Score ${esc(c.n)}</p><div>${[1, 2, 3, 4, 5].map(i => `<button data-v="${i}" aria-label="${i} stars">${STAR}</button>`).join('')}</div>`;
      rate.hidden = false;
      rate.onclick = e => {
        const b = e.target.closest('button');
        if (!b) return;
        given = +b.dataset.v;
        rate.querySelectorAll('button').forEach((x, i) => x.classList.toggle('on', i < given));
      };
      for (const p of shuffle([1, 2, 3, 5, 6, 7]).slice(0, 2)) {
        pose = p;
        await wait(700);
        flash(3, 0);
        Snd.click();
        await wait(1300);
      }
      for (let k = 0; k < 40 && !given; k++) await wait(100);
      if (given) {
        await wait(350);
        c.s = c.s * 0.72 + given * 0.28;
      }
      rate.hidden = true;
      c.pic = await cover(c.L, c.n, th, c.s);
    }
    await strut('You', mineL, true);
    let shots = 0;
    poses.innerHTML =
      '<div>' +
      POSES.slice(1)
        .map((p, i) => `<button data-i="${i + 1}">${p[0]}</button>`)
        .join('') +
      `</div><button class="go" id="gm-snap">Take the picture</button>`;
    poses.hidden = false;
    say('Strike a pose');
    let done = null;
    const got = new Promise(r => (done = r));
    poses.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.id === 'gm-snap') return done();
      pose = +b.dataset.i;
      for (const x of poses.firstChild.children) x.setAttribute('aria-pressed', x === b);
      mid(b, 'smooth');
      setTimeout(() => {
        flash(3, 0);
        Snd.click();
      }, 420);
      say('');
      shots++;
    };
    pose = 1;
    await got;
    if (id !== scriptId) return;
    flash(10, 0);
    Snd.click();
    poses.hidden = true;
    say('');
    await wait(260);
    const my = { n: 'You', L: mineL, me: 1, J: judge(mineL, th) };
    my.s = min(5, my.J.total + min(0.3, shots * 0.1));
    my.pic = await cover(mineL, 'You', th, my.s);
    my.pose = pose;
    Snd.clap();
    result(
      [...cast, my].sort((a, b) => b.s - a.s),
      my,
      th
    );
  } catch (e) {
    if (e !== 'stop') {
      console.warn(e);
      intro();
    }
  }
};
const STAR =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.7 7.3.8-5.4 5 1.5 7.2L12 17.800l-6.500 3.700 1.500-7.200-5.400-5 7.300-.8z"/></svg>';
const starsOf = v =>
  `<span class="stars" role="img" aria-label="${v.toFixed(1)} out of 5">${[0, 1, 2, 3, 4].map(i => `<i style="--f:${max(0, min(1, v - i)) * 100}%">${STAR}</i>`).join('')}</span>`;
const result = (P3, my, th) => {
  const place = P3.indexOf(my) + 1,
    was = rank()[1],
    gain = my.s + [3, 1.5, 0.5][place - 1];
  points = Math.round((points + gain) * 10) / 10;
  store.set('blu-points', points);
  const now = rank()[1],
    n = next();
  shot = null;
  set('result');
  const el = $('gm-end');
  el.innerHTML = `<div class="pod">${P3.map((c, i) => `<figure class="${c.me ? 'me' : ''}"><div></div><figcaption><b>${['1st', '2nd', '3rd'][i]}</b> ${esc(c.n)}${starsOf(c.s)}</figcaption></figure>`).join('')}</div><div class="vote"><h2>${place === 1 ? 'You won the night' : place === 2 ? 'So close' : 'They weren’t ready for you'}</h2><ul>${my.J.votes.map(v => `<li><b>${v[0]}</b><em>on ${v[1]}</em>${starsOf(v[2])}<p>${esc(v[3])}</p></li>`).join('')}</ul><p class="rk"><b>${now}</b>${now !== was ? 'New rank. ' : ''}${n ? `${Math.ceil(n[0] - points)} more stars to ${n[1]}` : 'There is nowhere higher to go'}<i><u style="width:${n ? ((points - rank()[0]) / (n[0] - rank()[0])) * 100 : 100}%"></u></i></p><div class="bigs"><button class="go" id="e-save">Save my cover</button><button class="chip" id="e-again">Play again</button><button class="chip" id="e-edit">Back to the closet</button></div></div>`;
  el.querySelectorAll('.pod figure>div').forEach((d, i) => {
    P3[i].pic.className = '';
    d.append(P3[i].pic);
  });
  $('e-save').onclick = () => window.keepPicture(my.pic, 'blu-cover.png', 'Your BLU cover');
  $('e-again').onclick = () => {
    wear(me);
    studioOn();
    brief(th);
  };
  $('e-edit').onclick = () => {
    theme = null;
    studioOn();
    wear(me);
    tab = 'top';
    pose = 0;
    set('dress');
    hud.hidden = true;
    panel();
  };
};
const openGame = async () => {
  attach($('gm-stage'));
  if (roundObj) roundObj.visible = false;
  hall.visible = false;
  if (!doll) {
    G.dataset.s = 'load';
    dressSet(me.set);
    await getDoll();
  }
  if (where !== $('gm-stage')) return;
  if (G.dataset.s === 'run') {
    intro();
    return;
  }
  if (G.dataset.s === 'result') {
    mode = 'still';
    return;
  }
  if (['load', 'intro'].includes(G.dataset.s) || !P.children.length) intro();
  else studioOn();
};
export const open = ids => {
  if (ids.includes('round')) {
    scriptId++;
    Snd.stop();
    openRound();
  } else if (ids.includes('runway')) openGame();
  else {
    if (G.dataset.s === 'run') {
      scriptId++;
      G.dataset.s = 'intro';
    }
    Snd.stop();
    where = null;
  }
};
addEventListener('blu:turn', () => {
  if (where) R.render(scene, cam);
});
window.BLU = {
  get doll() {
    return doll;
  },
  show,
  get me() {
    return me;
  },
  setMe(L) {
    me = L;
    wear(me);
  },
  brief,
  intro,
  R,
  scene,
  cam,
  step(n = 1) {
    for (let i = 0; i < n; i++) doll.tick();
  }
};
