// Real cloth. Each garment is a flat pattern in metres, sewn into a mesh whose threads can bend but not stretch.
// Gravity, the body underneath, air and the doll's own movement decide how it hangs.
const { sin, cos, PI, min, max, abs, hypot, floor, sqrt, atan2 } = Math,
  TAU = PI * 2;

// how each fabric behaves: g weight, b how much it resists folding (0 to 1), air how much it floats, d how fast it calms down
export const FEEL = {
  tape: { g: 1, b: 0.32, air: 0.9 },
  cards: { g: 1.05, b: 0.5, air: 0.8 },
  zipper: { g: 1.25, b: 0.3, air: 0.5 },
  patchwork: { g: 1, b: 0.16, air: 0.9 },
  gingham: { g: 0.9, b: 0.14, air: 1.1 },
  redcheck: { g: 0.95, b: 0.16, air: 1 },
  paisley: { g: 1.1, b: 0.1, air: 0.8 },
  jacquard: { g: 1.15, b: 0.3, air: 0.6 },
  brocade: { g: 1.2, b: 0.36, air: 0.5 },
  damask: { g: 1.1, b: 0.3, air: 0.6 },
  rose: { g: 0.7, b: 0.08, air: 1.8 },
  horse: { g: 0.75, b: 0.07, air: 1.7 },
  feather: { g: 0.8, b: 0.2, air: 1.6 },
  fur: { g: 1.2, b: 0.34, air: 0.5 },
  moss: { g: 1.1, b: 0.2, air: 0.7 },
  leopard: { g: 1, b: 0.3, air: 0.7 },
  sequin: { g: 1.35, b: 0.09, air: 0.4 },
  lace: { g: 0.75, b: 0.12, air: 1.5 },
  fishnet: { g: 0.7, b: 0.05, air: 1.6 },
  organza: { g: 0.45, b: 0.42, air: 3 },
  velvet: { g: 1.25, b: 0.2, air: 0.5 },
  gold: { g: 1.25, b: 0.2, air: 0.5 },
  knit: { g: 1.15, b: 0.05, air: 0.7 },
  stripeknit: { g: 1.15, b: 0.05, air: 0.7 },
  sock: { g: 1.1, b: 0.05, air: 0.8 },
  stripe: { g: 0.9, b: 0.14, air: 1.1 },
  plaid: { g: 0.95, b: 0.12, air: 1 },
  xmas: { g: 1.1, b: 0.3, air: 0.7 },
  pleat: { g: 0.95, b: 0.12, air: 1 }
};
export const feel = spec => {
  const f = typeof spec === 'string' ? [spec] : spec.f,
    q = f.map(k => FEEL[k] || FEEL.gingham),
    a = k => q.reduce((s, v) => s + v[k], 0) / q.length;
  return { g: a('g'), b: min(0.55, a('b') * (f.length > 1 ? 1.35 : 1)), air: a('air') };
};

// the body the cloth lands on. Shapes follow the bones; the torso uses her real measurements
export class Body {
  constructor(torso, bones, inverse) {
    this.torso = torso;
    this.bones = bones;
    this.inv = inverse;
    this.caps = [
      ['hipL', 'kneeL', 0.104, 0.062],
      ['kneeL', 'footL', 0.063, 0.04],
      ['hipR', 'kneeR', 0.104, 0.062],
      ['kneeR', 'footR', 0.063, 0.04],
      ['armL', 'foreL', 0.049, 0.038],
      ['foreL', 'handL', 0.039, 0.03],
      ['armR', 'foreR', 0.049, 0.038],
      ['foreR', 'handR', 0.039, 0.03]
    ].map(([a, b, r, s]) => ({ a, b, r, s, p: new Float32Array(6) }));
    this.mats = {};
    for (const k of ['pelvis', 'chest', 'head']) this.mats[k] = [new Float32Array(16), new Float32Array(16)];
    this.floor = 0;
  }
  // m: matrixWorld of every bone, by name. All in world space
  update(M4) {
    const { bones, inv, caps, mats } = this;
    for (const c of caps) {
      const A = bones[c.a].matrixWorld.elements,
        B = bones[c.b].matrixWorld.elements;
      c.p[0] = A[12];
      c.p[1] = A[13];
      c.p[2] = A[14];
      c.p[3] = B[12];
      c.p[4] = B[13];
      c.p[5] = B[14];
    }
    for (const k in mats) {
      M4.multiplyMatrices(bones[k].matrixWorld, inv[k]);
      mats[k][0].set(M4.elements);
      M4.invert();
      mats[k][1].set(M4.elements);
    }
  }
}
const SETS = {
  skirt: [0, 1, 2, 3],
  left: [0, 1],
  right: [2, 3],
  arms: [4, 5, 6, 7],
  armL: [4, 5],
  armR: [6, 7],
  all: [0, 1, 2, 3, 4, 5, 6, 7],
  none: []
};

export class Cloth3 {
  // o: { n, X positions, I triangles, UV in metres, pin(i) => null or {bone, w?}, bend pairs, tether [i, top, length], hit, soft }
  constructor(o) {
    Object.assign(this, o);
    const n = (this.n = o.X.length / 3);
    this.X = Float32Array.from(o.X);
    this.Q = Float32Array.from(o.X);
    this.N = new Float32Array(n * 3);
    this.C = new Float32Array(n * 3).fill(1);
    this.W = new Float32Array(n).fill(1);
    this.feel = { g: 1, b: 0.15, air: 1, ...o.feel };
    const E = new Map(),
      add = (a, b, L, k) => {
        const key = a < b ? a * n + b : b * n + a;
        if (!E.has(key)) E.set(key, [a, b, L, k]);
      },
      U = this.UV,
      len = (a, b) => (o.rest ? o.rest(a, b) : hypot(U[a * 2] - U[b * 2], U[a * 2 + 1] - U[b * 2 + 1]));
    for (const [a, b] of o.edges) add(a, b, len(a, b), 1);
    for (const [a, b] of o.shear || []) add(a, b, len(a, b), 0.35);
    for (const [a, b, L, k] of o.bend || []) add(a, b, L ?? len(a, b), -(k ?? 1));
    for (const [a, b, L, k] of o.sew || []) add(a, b, L, k ?? 1);
    const A = [...E.values()].sort((p, q) => min(p[0], p[1]) - min(q[0], q[1]));
    this.ia = Uint32Array.from(A, e => e[0]);
    this.ib = Uint32Array.from(A, e => e[1]);
    this.L = Float32Array.from(A, e => e[2]);
    this.K = Float32Array.from(A, e => e[3]);
    this.pins = [];
    this.T0 = null;
    for (const [i, bone, x, y, z] of o.pins) {
      this.W[i] = 0;
      this.pins.push([i, bone, x, y, z]);
    }
    this.pt = new Float32Array(this.pins.length * 3);
    this.pq = new Float32Array(this.pins.length * 3);
    this.th = o.tether
      ? { i: Uint32Array.from(o.tether, t => t[0]), a: Uint32Array.from(o.tether, t => t[1]), L: Float32Array.from(o.tether, t => t[2]) }
      : null;
    this.set = SETS[o.hit || 'skirt'];
    this.gap = o.gap ?? 0.008;
    this.calm = 0;
    let e = 0;
    for (const [a, b] of o.edges) e += len(a, b);
    this.cav = 0.165 / (e / o.edges.length || 0.01);
  }
  aim(skin) {
    const { pins, pt, pq } = this;
    pq.set(pt);
    for (let k = 0; k < pins.length; k++) {
      const p = pins[k],
        m = skin[p[1]],
        x = p[2],
        y = p[3],
        z = p[4];
      pt[k * 3] = m[0] * x + m[4] * y + m[8] * z + m[12];
      pt[k * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      pt[k * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    }
    if (this.glue) {
      const X = this.base.X,
        N = this.base.N;
      this.glue.forEach(([a, b, f], k) => {
        for (let c = 0; c < 3; c++)
          pt[k * 3 + c] = (X[a * 3 + c] + N[a * 3 + c] * 0.005) * (1 - f) + (X[b * 3 + c] + N[b * 3 + c] * 0.005) * f;
      });
    }
    if (!this.T0) {
      pq.set(pt);
      this.T0 = 1;
    }
  }
  move(e) {
    for (const A of [this.X, this.Q])
      for (let i = 0; i < A.length; i += 3) {
        const x = A[i],
          y = A[i + 1],
          z = A[i + 2];
        A[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
        A[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        A[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
    this.T0 = null;
  }
  step(body, sub, wind, t) {
    const { X, Q, W, ia, ib, L, K, pins, pt, pq, n, th, gap } = this,
      h = 1 / 60 / sub,
      f = this.feel,
      G = -9.8 * h * h * (0.55 + 0.45 * f.g),
      kb = f.b,
      keep = 1 - min(0.06, (0.0028 + 0.0042 * f.air) * (6 / sub)),
      m = ia.length,
      wx = wind[0] * f.air * h * h,
      wz = wind[2] * f.air * h * h,
      P = body.mats.pelvis,
      H = body.mats.chest,
      D = body.mats.head,
      tor = body.torso,
      fl = body.floor + 0.005,
      N = this.N,
      pr = (this.press || 0) * h * h,
      hp = this.hoop;
    for (let s = 1; s <= sub; s++) {
      const q = s / sub;
      for (let k = 0; k < pins.length; k++) {
        const i = pins[k][0] * 3,
          j = k * 3;
        for (let c = 0; c < 3; c++) {
          Q[i + c] = X[i + c];
          X[i + c] = pq[j + c] + (pt[j + c] - pq[j + c]) * q;
        }
      }
      for (let i = 0; i < n; i++) {
        if (!W[i]) continue;
        const a = i * 3,
          x = X[a],
          y = X[a + 1],
          z = X[a + 2],
          g = wx || wz ? 0.5 + 0.5 * sin(x * 5 + t * 3 + y * 4) * cos(z * 4 - t * 2.1) : 0;
        X[a] = x + (x - Q[a]) * keep + wx * g + N[a] * pr;
        X[a + 1] = y + (y - Q[a + 1]) * keep + G + N[a + 1] * pr;
        X[a + 2] = z + (z - Q[a + 2]) * keep + wz * g + N[a + 2] * pr;
        Q[a] = x;
        Q[a + 1] = y;
        Q[a + 2] = z;
      }
      for (let c = 0; c < m; c++) {
        const i = ia[c],
          j = ib[c],
          wi = W[i],
          wj = W[j],
          w = wi + wj;
        if (!w) continue;
        const a = i * 3,
          b = j * 3,
          dx = X[b] - X[a],
          dy = X[b + 1] - X[a + 1],
          dz = X[b + 2] - X[a + 2],
          d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < 1e-12) continue;
        const d = sqrt(d2),
          k = K[c],
          st = k > 0 ? k : -k * kb,
          e = ((d - L[c]) / (d * w)) * st;
        X[a] += dx * e * wi;
        X[a + 1] += dy * e * wi;
        X[a + 2] += dz * e * wi;
        X[b] -= dx * e * wj;
        X[b + 1] -= dy * e * wj;
        X[b + 2] -= dz * e * wj;
      }
      if (th)
        for (let c = 0; c < th.i.length; c++) {
          const i = th.i[c],
            j = th.a[c];
          if (!W[i]) continue;
          const a = i * 3,
            b = j * 3,
            dx = X[a] - X[b],
            dy = X[a + 1] - X[b + 1],
            dz = X[a + 2] - X[b + 2],
            d2 = dx * dx + dy * dy + dz * dz,
            l = th.L[c];
          if (d2 > l * l) {
            const e = l / sqrt(d2);
            X[a] = X[b] + dx * e;
            X[a + 1] = X[b + 1] + dy * e;
            X[a + 2] = X[b + 2] + dz * e;
          }
        }
      // land on the body
      const rub = 0.3;
      for (let i = 0; i < n; i++) {
        if (!W[i]) continue;
        const a = i * 3;
        let x = X[a],
          y = X[a + 1],
          z = X[a + 2],
          hit = 0;
        for (const c of this.set) {
          const C = body.caps[c],
            p = C.p,
            ex = p[3] - p[0],
            ey = p[4] - p[1],
            ez = p[5] - p[2],
            l2 = ex * ex + ey * ey + ez * ez;
          let u = ((x - p[0]) * ex + (y - p[1]) * ey + (z - p[2]) * ez) / l2;
          u = u < 0 ? 0 : u > 1 ? 1 : u;
          const dx = x - p[0] - ex * u,
            dy = y - p[1] - ey * u,
            dz = z - p[2] - ez * u,
            r = C.r + (C.s - C.r) * u + gap,
            d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < r * r && d2 > 1e-10) {
            const e = r / sqrt(d2);
            x = p[0] + ex * u + dx * e;
            y = p[1] + ey * u + dy * e;
            z = p[2] + ez * u + dz * e;
            hit = 1;
          }
        }
        if (!this.noTorso && !this.loose) {
          let M = P[1],
            F = P[0],
            ly = M[1] * x + M[5] * y + M[9] * z + M[13];
          if (ly > 1.1) {
            M = H[1];
            F = H[0];
            ly = M[1] * x + M[5] * y + M[9] * z + M[13];
          }
          if (ly > 0.84 && ly < 1.535) {
            const lx = M[0] * x + M[4] * y + M[8] * z + M[12],
              lz = M[2] * x + M[6] * y + M[10] * z + M[14] + 0.004,
              R2 = lx * lx + lz * lz;
            if (R2 < 0.042) {
              const R = sqrt(R2),
                r = tor(max(ly, 0.861), atan2(lx, lz)) + gap;
              if (R < r && R > 1e-5) {
                const e = r / R,
                  qx = lx * e,
                  qz = lz * e - 0.004;
                x = F[0] * qx + F[4] * ly + F[8] * qz + F[12];
                y = F[1] * qx + F[5] * ly + F[9] * qz + F[13];
                z = F[2] * qx + F[6] * ly + F[10] * qz + F[14];
                hit = 1;
              }
            }
          }
        }
        if (hp) {
          const M = P[1],
            F = P[0],
            ly = M[1] * x + M[5] * y + M[9] * z + M[13],
            q = hp.y0 - ly;
          if (q > 0.02) {
            const lx = M[0] * x + M[4] * y + M[8] * z + M[12],
              lz = M[2] * x + M[6] * y + M[10] * z + M[14] + 0.004,
              R = sqrt(lx * lx + lz * lz),
              w = hp.r0 + hp.f(q * 1.06) * 0.97;
            if (R < w && R > 1e-5) {
              const e = w / R,
                qx = lx * e,
                qz = lz * e - 0.004;
              x = F[0] * qx + F[4] * ly + F[8] * qz + F[12];
              y = F[1] * qx + F[5] * ly + F[9] * qz + F[13];
              z = F[2] * qx + F[6] * ly + F[10] * qz + F[14];
              hit = 1;
            }
          }
        }
        if (this.head) {
          const M = D[1],
            F = D[0],
            lx = M[0] * x + M[4] * y + M[8] * z + M[12],
            ly = M[1] * x + M[5] * y + M[9] * z + M[13],
            lz = M[2] * x + M[6] * y + M[10] * z + M[14],
            ax = lx / 0.088,
            ay = (ly - 1.752) / 0.108,
            az = (lz + 0.006) / 0.106,
            d2 = ax * ax + ay * ay + az * az;
          if (d2 < 1 && d2 > 1e-4) {
            const e = 1 / sqrt(d2),
              qx = lx * e,
              qy = 1.752 + (ly - 1.752) * e,
              qz = -0.006 + (lz + 0.006) * e;
            x = F[0] * qx + F[4] * qy + F[8] * qz + F[12];
            y = F[1] * qx + F[5] * qy + F[9] * qz + F[13];
            z = F[2] * qx + F[6] * qy + F[10] * qz + F[14];
            hit = 1;
          }
        }
        if (y < fl) {
          y = fl;
          hit = 1;
        }
        if (hit) {
          X[a] = x;
          X[a + 1] = y;
          X[a + 2] = z;
          Q[a] += (x - Q[a]) * rub;
          Q[a + 1] += (y - Q[a + 1]) * rub;
          Q[a + 2] += (z - Q[a + 2]) * rub;
        }
      }
    }
  }
  // light and shade: smooth normals, and darker valleys between the folds
  shade() {
    const { X, N, I, C, n } = this;
    N.fill(0);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3,
        b = I[t + 1] * 3,
        c = I[t + 2] * 3,
        ux = X[b] - X[a],
        uy = X[b + 1] - X[a + 1],
        uz = X[b + 2] - X[a + 2],
        vx = X[c] - X[a],
        vy = X[c + 1] - X[a + 1],
        vz = X[c + 2] - X[a + 2],
        nx = uy * vz - uz * vy,
        ny = uz * vx - ux * vz,
        nz = ux * vy - uy * vx;
      N[a] += nx;
      N[a + 1] += ny;
      N[a + 2] += nz;
      N[b] += nx;
      N[b + 1] += ny;
      N[b + 2] += nz;
      N[c] += nx;
      N[c + 1] += ny;
      N[c + 2] += nz;
    }
    if (this.twin) for (const [a, b] of this.twin) for (let k = 0; k < 3; k++) N[a * 3 + k] = N[b * 3 + k] = N[a * 3 + k] + N[b * 3 + k];
    for (let i = 0; i < n; i++) {
      const a = i * 3,
        l = 1 / (hypot(N[a], N[a + 1], N[a + 2]) || 1);
      N[a] *= l;
      N[a + 1] *= l;
      N[a + 2] *= l;
    }
    const R = this.ring;
    if (R)
      for (let i = 0; i < n; i++) {
        const a = i * 3;
        let s = 0;
        for (let k = 0; k < 4; k++) {
          const b = R[i * 4 + k] * 3;
          s += (X[b] - X[a]) * N[a] + (X[b + 1] - X[a + 1]) * N[a + 1] + (X[b + 2] - X[a + 2]) * N[a + 2];
        }
        const v = 1 - max(-0.1, min(0.6, s * this.cav));
        C[a] += (v - C[a]) * 0.5;
        C[a + 1] = C[a + 2] = C[a];
      }
  }
}

// a sheet of cloth nu by nv. at(u, v) gives where it starts, uv(u, v) where it was cut from. closed joins left to right
export const sheet = ({ nu, nv, at, uv, closed, pin, feel, hit, gap, head, noTorso, memory = 0, stiff = 1, tether = true, rows }) => {
  const w = closed ? nu : nu + 1,
    id = (i, j) => j * w + (closed ? ((i % nu) + nu) % nu : i),
    X = [],
    UV = [],
    pins = [],
    E = [],
    S = [],
    B = [],
    I = [],
    T = [],
    ring = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i < w; i++) {
      X.push(...at(i / nu, j / nv, i, j));
      UV.push(...uv(i / nu, j / nv, i, j));
    }
  // measured on the flat pattern, stepping over the seam
  const flat = (i, j) => uv(i / nu, j / nv, i, j),
    D = (i, j, a, b) => {
      const p = flat(i, j),
        q = flat(a, b);
      return hypot(...p.map((v, k) => v - q[k]));
    },
    sp = (a, b) => hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2]),
    rest = new Map(),
    key = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
  const put = (L, a, b, d, ...m) => {
    rest.set(key(a, b), d);
    L.push([a, b, ...m]);
  };
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i < (closed ? nu : nu + 1); i++) {
      const a = id(i, j),
        R = closed || i < nu,
        r2 = closed || i < nu - 1;
      if (R) put(E, a, id(i + 1, j), D(i, j, i + 1, j));
      if (j < nv) {
        put(E, a, id(i, j + 1), D(i, j, i, j + 1));
        if (R) {
          put(S, a, id(i + 1, j + 1), D(i, j, i + 1, j + 1));
          put(S, id(i + 1, j), id(i, j + 1), D(i + 1, j, i, j + 1));
          I.push(a, id(i, j + 1), id(i + 1, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j));
        }
      }
      if (r2) {
        const b = id(i + 2, j),
          d = D(i, j, i + 2, j);
        B.push([a, b, memory ? d + (sp(a, b) - d) * memory : d, stiff]);
      }
      if (j < nv - 1) B.push([a, id(i, j + 2), D(i, j, i, j + 2), stiff]);
      const k = 2;
      ring.push(id(closed ? i - k : max(0, i - k), j), id(closed ? i + k : min(nu, i + k), j), id(i, max(0, j - k)), id(i, min(nv, j + k)));
    }
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i < w; i++) {
      const p = pin(i / nu, j / nv, i, j);
      if (p) pins.push([id(i, j), ...p]);
    }
  const top = new Set(pins.map(p => p[0]));
  if (tether)
    for (let i = 0; i < w; i++) {
      let last = -1,
        d = 0;
      for (let j = 0; j <= nv; j++) {
        const a = id(i, j);
        if (j) d += D(i, j - 1, i, j);
        if (top.has(a)) {
          last = a;
          d = 0;
        } else if (last >= 0) T.push([a, last, d * 1.015]);
      }
    }
  return new Cloth3({
    X,
    UV,
    I,
    edges: E,
    shear: S,
    bend: B,
    pins,
    tether: T.length ? T : null,
    feel,
    hit,
    gap,
    head,
    noTorso,
    ring: Uint32Array.from(ring),
    rest: (a, b) => rest.get(key(a, b)),
    nu,
    nv,
    w,
    closed,
    id
  });
};

// hang several strands (hair, ribbons, fringe) as chains: roots [[bone, x, y, z], ...points]
export const chains = ({ list, feel, hit = 'arms', head = true, gap = 0.004, bend = 0.3 }) => {
  const X = [],
    UV = [],
    pins = [],
    E = [],
    B = [],
    T = [],
    rest = new Map(),
    key = (a, b) => a + ',' + b,
    starts = [];
  let n = 0;
  for (const { pts, bone, hold = 2 } of list) {
    starts.push(n);
    let d = 0;
    pts.forEach((p, k) => {
      X.push(...p);
      UV.push(0, 0);
      const a = n + k;
      if (k) {
        const q = pts[k - 1],
          l = hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        rest.set(key(a - 1, a), l);
        E.push([a - 1, a]);
        if (k >= hold) {
          d += l;
          T.push([a, n + hold - 1, d * 1.02]);
        }
      }
      if (k > 1) {
        const q = pts[k - 2];
        B.push([a - 2, a, hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), 1]);
      }
      if (k < hold) pins.push([a, bone, ...p]);
    });
    n += pts.length;
  }
  starts.push(n);
  const c = new Cloth3({
    X,
    UV,
    I: [],
    edges: E,
    bend: B,
    pins,
    tether: T,
    feel: { b: bend, g: 1, air: 0.9, ...feel },
    hit,
    gap,
    head,
    rest: (a, b) => rest.get(key(min(a, b), max(a, b)))
  });
  c.starts = starts;
  return c;
};
