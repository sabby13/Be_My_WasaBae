/**
 * garden.js
 * Adapted from the working Type Garden system in hmm.html.
 * ONE coherent botanical system (decorative layer, no layout impact):
 *  - organic vine/bush growth from top-center outward left/right
 *  - a few natural descending vines that interact with the typography
 */
(function () {
  'use strict';

  const CFG = {
    boil: true,
    density: 0.95
  };

  class GardenScene {
    constructor() {
      this.cv = document.getElementById('garden-cv');
      if (!this.cv) return;
      this.g = this.cv.getContext('2d');

      this.F = '"Playfair Display",Georgia,serif';
      // Palette: warm cream / black type / vivid red-orange flowers / deep cobalt-indigo stems
      this.C = {
        bg: '#F6F1E8',
        red: '#E83A2D',
        blue: '#2648C4',
        line: '#F2C9BE',
        text: '#141210',
        vein: '#F6F1E8'
      };

      this.crown = [];
      this.uid = 1;
      this.dpr = 1;
      this.W = 0;
      this.H = 0;
      this.t0 = performance.now();
      this.lt = 0;
      this.fa = {};
      this.mx = null;
      this.my = null;

      this.bind();
      this.resize();
      this.buildScene();

      const loop = () => { this.raf = requestAnimationFrame(loop); this.frame(); };
      loop();

      window.addEventListener('load', () => this.buildScene(true));
      if (document.fonts) {
        document.fonts.ready.then(() => this.buildScene(true)).catch(() => {});
      }
    }

    bind() {
      window.addEventListener('resize', () => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
          this.resize();
          this.buildScene(true);
        }, 80);
      });
      window.addEventListener('pointermove', e => { this.mx = e.clientX; this.my = e.clientY; });
      document.addEventListener('pointerleave', () => { this.mx = null; this.my = null; });
    }

    resize() {
      const d = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (!w || !h) return;
      this.W = w;
      this.H = h;
      this.dpr = d;
      this.cv.width = Math.round(w * d);
      this.cv.height = Math.round(h * d);
    }

    buildScene(force) {
      const key = [this.W, this.H].join('x');
      if (!force && this._sceneKey === key && this.crown.length) return;
      this._sceneKey = key;
      this.buildCrown();
    }

    // ---------- ONE ORGANIC TOP GARDEN (center origin, grows left/right) ----------
    buildCrown() {
      const W = this.W, H = this.H;
      if (!W || !H) return;

      const r = this.rng(20260413);
      const originX = W * 0.5;
      const originY = Math.max(8, Math.min(24, H * 0.015));
      // Scale for the botanical system (keeps it proportional).
      const S = Math.min(145, Math.max(88, W * 0.085));
      const tBase = performance.now();

      const anchors = [];
      const makeAnchor = (ax, ay, scale, birthDelay) => ({
        x: ax, y: ay, S: scale,
        birth: tBase + birthDelay,
        lean: [0, 0],
        els: [],
        ch: ''
      });

      // One conceptual start point at top-center.
      anchors.push(makeAnchor(originX, originY, S, 0));

      const p = {
        roseP: 0.40,
        leafy: 0.75 * CFG.density,
        dens: CFG.density,
        lean: 0,
        big: 0.95,
        curvy: 1.0,
        bridgeP: 0.18,
        w: 0.5
      };

      const E = [];
      let k = 0;
      const nid = () => 800000 + (k++);

      const growSide = (dirSign) => {
        const sideAngle = dirSign === 1 ? 0 : Math.PI;
        const reach = (W * 0.56) / S;

        // Main organic runners spreading outward along the upper area.
        const runners = [
          { len: reach * 0.38, dir: sideAngle + dirSign * 0.10, base: [dirSign * 0.02, 0.01], d0: 60,  tip: 'rose', depth: 0 },
          { len: reach * 0.62, dir: sideAngle + dirSign * 0.22, base: [dirSign * 0.05, 0.03], d0: 180, tip: null,   depth: 0 },
          { len: reach * 0.86, dir: sideAngle - dirSign * 0.06, base: [dirSign * 0.01, 0.00], d0: 320, tip: 'fan',  depth: 0 },
          { len: reach * 0.50, dir: sideAngle + dirSign * 0.38, base: [dirSign * 0.10, 0.05], d0: 420, tip: 'rose', depth: 0 }
        ];

        runners.forEach((cfg) => {
          this.grow(r, E, nid, { ...p, roseP: 0.36 + r() * 0.18, big: 0.85 + r() * 0.25, curvy: 0.9 + r() * 0.5 }, {
            base: cfg.base,
            dir: cfg.dir + (r() - 0.5) * 0.12,
            len: cfg.len * (0.92 + r() * 0.16),
            d0: cfg.d0 + r() * 120,
            tip: cfg.tip,
            layer0: r() < 0.5 ? 0 : 1,
            depth: cfg.depth
          });
        });

        // A secondary branch that rises slightly then travels outward (keeps top band lively).
        this.grow(r, E, nid, { ...p, roseP: 0.30, big: 0.78 + r() * 0.18, curvy: 1.0 }, {
          base: [dirSign * (0.08 + r() * 0.06), -0.01],
          dir: sideAngle - dirSign * (0.10 + r() * 0.18),
          len: reach * (0.28 + r() * 0.12),
          d0: 520 + r() * 120,
          tip: r() < 0.5 ? 'curl' : 'leaf',
          layer0: 1,
          depth: 1
        });
      };

      // Grow both directions from the same origin.
      growSide(-1);
      growSide(1);

      // A few local clusters near center/top (keeps origin alive, not a hanging bouquet).
      for (let i = 0; i < 2; i++) {
        const dirSign = i === 0 ? -1 : 1;
        this.grow(r, E, nid, { ...p, roseP: 0.45, big: 0.75 + r() * 0.2, curvy: 0.9 }, {
          base: [dirSign * (0.04 + r() * 0.05), 0.02 + r() * 0.02],
          dir: -Math.PI / 2 + dirSign * (0.35 + r() * 0.35),
          len: 0.32 + r() * 0.18,
          d0: 120 + i * 120,
          tip: r() < 0.6 ? 'rose' : 'fan',
          layer0: r() < 0.5 ? 0 : 1,
          depth: 1
        });
      }

      // Intentional descending vines that connect the top garden to the typography.
      // These are part of the SAME system (same origin/growth language).
      const stage = document.getElementById('message-stage');
      let targetY = H * 0.42;
      let targetLeft = W * 0.35;
      let targetRight = W * 0.68;
      if (stage) {
        const sr = stage.getBoundingClientRect();
        targetY = sr.top + sr.height * 0.28;
        targetLeft = sr.left + sr.width * 0.28;
        targetRight = sr.right - sr.width * 0.18;
      }

      // Descending vine toward left side of invitation (near "YOU"/first line area).
      this.grow(r, E, nid, { ...p, roseP: 0.42, big: 0.82, curvy: 1.05, leafy: 0.65 }, {
        base: [-0.06, 0.03],
        dir: Math.PI * 0.72,
        len: Math.max(1.2, (targetY - originY) / S * 0.85),
        d0: 520,
        tip: 'rose',
        layer0: 0,
        depth: 0
      });

      // Descending vine toward right side of invitation (near "Sushi Restaurant"/ME area).
      this.grow(r, E, nid, { ...p, roseP: 0.38, big: 0.78, curvy: 1.1, leafy: 0.62 }, {
        base: [0.10, 0.04],
        dir: Math.PI * 0.28,
        len: Math.max(1.1, (targetY - originY) / S * 0.78),
        d0: 700,
        tip: 'fan',
        layer0: 1,
        depth: 0
      });

      // A small connector vine that bridges from upper growth downward a bit (organic overlap).
      this.grow(r, E, nid, { ...p, roseP: 0.30, big: 0.72, curvy: 1.2, leafy: 0.55 }, {
        base: [0.28, 0.06],
        dir: 0.55,
        len: 0.9 + r() * 0.3,
        d0: 900,
        tip: 'leaf',
        layer0: 0,
        depth: 1
      });

      anchors[0].els = E;
      this.crown = anchors;
    }
  // ---------- math ----------
  h(n) { const x = Math.sin(n) * 43758.5453; return x - Math.floor(x); }
  spr(t, k = 7, w = 16) { if (t <= 0) return 0; return 1 - Math.exp(-t * k) * Math.cos(t * w); }
  eo(t) { if (t <= 0) return 0; if (t >= 1) return 1; return 1 - Math.pow(1 - t, 3); }
  rng(seed) {
    let s = seed | 0;
    return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  bez(a, b, c, d, n) {
    const P = [];
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t;
      P.push([u*u*u*a[0] + 3*u*u*t*b[0] + 3*u*t*t*c[0] + t*t*t*d[0], u*u*u*a[1] + 3*u*u*t*b[1] + 3*u*t*t*c[1] + t*t*t*d[1]]); }
    return P;
  }
  at(P, u) {
    const n = P.length; const i = Math.min(n - 2, Math.max(1, Math.round(u * (n - 1))));
    return [P[i], Math.atan2(P[i+1][1] - P[i-1][1], P[i+1][0] - P[i-1][0])];
  }
  jit(id, f, amp) {
    if (!amp) return [0, 0, 0];
    return [(this.h(id*1.37 + f*7.13)*2 - 1)*amp, (this.h(id*2.71 + f*3.11)*2 - 1)*amp, (this.h(id*5.3 + f*1.7)*2 - 1)*0.035];
  }
  path(c, p, closed) {
    const n = p.length; if (n < 2) return;
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (closed) {
      const s = m(p[n-1], p[0]); c.moveTo(s[0], s[1]);
      for (let i = 0; i < n; i++) { const q = m(p[i], p[(i+1) % n]); c.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]); }
      c.closePath();
    } else {
      c.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i < n - 1; i++) { const q = m(p[i], p[i+1]); c.quadraticCurveTo(p[i][0], p[i][1], q[0], q[1]); }
      c.lineTo(p[n-1][0], p[n-1][1]);
    }
  }
  backend(g) {
    return {
      fill: (p, col) => { g.beginPath(); this.path(g, p, true); g.fillStyle = col; g.fill(); },
      stroke: (p, col, w) => { g.beginPath(); this.path(g, p, false); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); },
      rect: (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); }
    };
  }
  vine(base, dir, len, amp, waves, ph, bend, n) {
    n = n || 40; const P = [[base[0], base[1]]], step = len / n; let x = base[0], y = base[1];
    for (let i = 1; i <= n; i++) {
      const u = i / n, a = dir + bend * u + amp * Math.sin(u * Math.PI * waves + ph) * Math.min(1, u * 3);
      x += Math.cos(a) * step; y += Math.sin(a) * step; P.push([x, y]);
    }
    return P;
  }
  curl(P, sign, rad) {
    const n = P.length, e = P[n - 1], a = Math.atan2(e[1] - P[n - 2][1], e[0] - P[n - 2][0]);
    const c = [e[0] - Math.sin(a) * sign * rad, e[1] + Math.cos(a) * sign * rad];
    const a0 = Math.atan2(e[1] - c[1], e[0] - c[0]);
    for (let i = 1; i <= 14; i++) { const u = i / 14, t = a0 + sign * u * Math.PI * 1.6, rr = rad * (1 - 0.5 * u); P.push([c[0] + Math.cos(t) * rr, c[1] + Math.sin(t) * rr]); }
    return P;
  }
  weave(r, startLayer) {
    const cuts = []; const nc = 1 + Math.floor(r() * 3);
    for (let i = 0; i < nc; i++) cuts.push(0.15 + r() * 0.7);
    cuts.sort((a, b) => a - b);
    const segs = []; let u0 = 0, layer = startLayer;
    for (const c of cuts) {
      if (c <= u0) continue;
      segs.push({ u0, u1: c, layer });
      if (r() < 0.3) { const g = 0.02 + r() * 0.03; u0 = Math.min(0.98, c + g); } else u0 = c;
      layer = 1 - layer;
    }
    segs.push({ u0, u1: 1, layer });
    return segs;
  }
  layerAt(segs, u) { for (const s of segs) if (u >= s.u0 && u <= s.u1) return s.layer; return segs[segs.length - 1].layer; }

  // ---------- growth (from hmm.html) ----------
  grow(r, E, nid, p, o) {
    const tip = o.tip || (r() < p.roseP ? 'rose' : r() < 0.45 ? 'fan' : r() < 0.6 ? 'leaf' : 'curl');
    let P = o.pts || this.vine(o.base, o.dir, o.len, (0.35 + r() * 0.45) * p.curvy, 1 + r() * 1.6, r() * 6.28, (r() - 0.5) * 1.2, 40);
    if (tip === 'curl') P = this.curl(P, r() < 0.5 ? -1 : 1, 0.05 + r() * 0.05);
    const segs = this.weave(r, o.layer0 != null ? o.layer0 : (r() < 0.5 ? 0 : 1));
    const dur = Math.max(320, (o.len || 0.8) * 620);
    const thorns = []; const nt = Math.floor(r() * 2.5);
    for (let i = 0; i < nt; i++) thorns.push({ u: 0.15 + r() * 0.65, s: r() < 0.5 ? -1 : 1 });
    E.push({ t: 'stem', id: nid(), pts: P, segs, d0: o.d0, dur, w: o.depth ? 0.82 : 1, thorns });
    const nl = Math.floor(r() * 2.8 * p.leafy);
    let sd = r() < 0.5 ? -1 : 1;
    for (let i = 0; i < nl; i++) {
      const u = 0.25 + r() * 0.6, [q, a] = this.at(P, u); sd = -sd;
      E.push({ t: 'leaf', id: nid(), x: q[0], y: q[1], a: a + sd * (0.55 + r() * 0.5), L: (0.14 + r() * 0.2) * (o.depth ? 0.8 : 1), bend: (r() - 0.5) * 1.2, layer: this.layerAt(segs, u), d0: o.d0 + dur * u });
    }
    const [tp, ta] = this.at(P, 1), td = o.d0 + dur * 0.8, tl = this.layerAt(segs, 1);
    if (tip === 'rose') {
      const R = (0.13 + r() * 0.15) * p.big * (o.depth ? 0.75 : 1);
      const over = tp[1] > -0.78 && tp[1] < 0.05 && Math.abs(tp[0]) < p.w * 0.5;
      const layer = over ? (r() < 0.22 ? 1 : 0) : (r() < 0.6 ? 1 : tl);
      E.push({ t: 'rose', id: nid(), x: tp[0], y: tp[1], R, rot: (r() - 0.5) * 1.0, ph1: r() * 6.28, ph2: r() * 6.28, turns: 1.8 + r() * 1, layer, d0: td });
      if (r() < 0.2) { const oo = ta + (r() < 0.5 ? 1 : -1) * 1.3; E.push({ t: 'rose', id: nid(), x: tp[0] + Math.cos(oo) * R * 1.4, y: tp[1] + Math.sin(oo) * R * 1.4, R: R * (0.6 + r() * 0.3), rot: (r() - 0.5) * 1.2, ph1: r() * 6.28, ph2: r() * 6.28, turns: 1.8 + r(), layer, d0: td + 120 }); }
    } else if (tip === 'fan') {
      const spread = 0.6 + r() * 0.3;
      for (let j = 0; j < 2; j++) E.push({ t: 'leaf', id: nid(), x: tp[0], y: tp[1], a: ta + (j - 0.5) * spread, L: 0.2 + r() * 0.2, bend: (j - 0.5) * 0.8, layer: tl, d0: td + j * 60 });
    } else if (tip === 'leaf') {
      E.push({ t: 'leaf', id: nid(), x: tp[0], y: tp[1], a: ta + (r() - 0.5) * 0.3, L: 0.16 + r() * 0.16, bend: (r() - 0.5), layer: tl, d0: td });
    }
    if (!o.depth && r() < 0.3) {
      const u = 0.35 + r() * 0.35, [q, a] = this.at(P, u);
      this.grow(r, E, nid, p, { base: q, dir: a + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.4), len: (o.len || 0.8) * (0.35 + r() * 0.2), d0: o.d0 + dur * u, depth: 1, layer0: this.layerAt(segs, u) });
    }
    return P;
  }

  // ---------- drawing (from hmm.html) ----------
  strokeRange(B, P, a, b, col, w) {
    const n = P.length - 1, ia = a * n, ib = b * n;
    const lerp = t => { const i = Math.min(n - 1, Math.floor(t)), f = t - i; return [P[i][0] + (P[i+1][0] - P[i][0]) * f, P[i][1] + (P[i+1][1] - P[i][1]) * f]; };
    const pts = [lerp(ia)];
    for (let i = Math.floor(ia) + 1; i < ib; i++) pts.push(P[i]);
    pts.push(lerp(ib));
    if (pts.length >= 2) B.stroke(pts, col, w);
  }
  thorn(B, P, u, s, S) {
    const [p, a] = this.at(P, u), d = a + s * 2.3, L = S * 0.045;
    B.stroke([p, [p[0] + Math.cos(d) * L, p[1] + Math.sin(d) * L]], this.cc.blue, S * 0.022);
  }
  leaf(B, bx, by, a, L, bend) {
    if (L < 0.5) return;
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
    const ax = u => { const b = Math.sin(Math.PI * u) * bend * 0.15 * L; return [bx + ca * u * L + px * b, by + sa * u * L + py * b]; };
    const hw = u => L * 0.18 * Math.sin(Math.PI * Math.pow(u, 0.8));
    const N = 12, s1 = [], s2 = [];
    for (let i = 0; i <= N; i++) { const u = i / N, c = ax(u), w = hw(u); s1.push([c[0] + px * w, c[1] + py * w]); s2.push([c[0] - px * w, c[1] - py * w]); }
    const tip = ax(1), base = ax(0);
    B.fill([base, ...s1.slice(1, N), tip, tip, ...s2.slice(1, N).reverse(), base], this.cc.blue);
    if (L > 6) { const v = []; for (let i = 0; i <= 8; i++) v.push(ax(0.08 + 0.72 * i / 8)); B.stroke(v, this.cc.vein, Math.max(0.8, L * 0.03)); }
  }
  rose(B, cx, cy, R, rot, e, a, tl) {
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const tm = tl ? Math.hypot(tl[0], tl[1]) : 0, ux = tm ? tl[0] / tm : 0, uy = tm ? tl[1] / tm : 0, sq = -0.28 * tm;
    const T = (x, y, z = 0) => {
      let dx = x * cr - y * sr, dy = x * sr + y * cr;
      if (tm) { const k = (dx * ux + dy * uy) * sq; dx += k * ux + tl[0] * R * z; dy += k * uy + tl[1] * R * z; }
      return [cx + dx, cy + dy];
    };
    const P = [
      [0, -0.36, 0.56, 0.54, 0, 0, 0],
      [-0.5, -0.06, 0.6, 0.6, -0.35, 0, 0],
      [0.52, -0.06, 0.6, 0.6, 0.35, 0, 0],
      [-0.42, 0.3, 0.62, 0.48, 0.2, 0.12, 1],
      [0.47, 0.3, 0.62, 0.48, -0.2, 0.12, 1],
      [0.05, 0.42, 0.56, 0.38, 0, 0.14, 0]
    ];
    const ax0 = 0, ay0 = 0.5, lw = Math.max(0.8, R * 0.045), st = 85;
    P.forEach((q, i) => {
      const s = this.spr((a - i * st) / 1000, 8, 14); if (s <= 0.001) return;
      const open = (1 - Math.min(1, s)) * (q[0] < 0 ? 0.5 : -0.5), ang = q[4] + open, ca = Math.cos(ang), sa = Math.sin(ang);
      const pt = (th) => {
        const rr = 1 + 0.08 * Math.sin(3 * th + e.ph1 + i) + 0.04 * Math.sin(5 * th + e.ph2);
        const lx = Math.cos(th) * q[2] * rr, ly = Math.sin(th) * q[3] * rr;
        const px = q[0] + lx * ca - ly * sa, py = q[1] + lx * sa + ly * ca;
        return T((ax0 + (px - ax0) * s) * R, (ay0 + (py - ay0) * s) * R, q[5]);
      };
      const pts = []; for (let k = 0; k < 26; k++) pts.push(pt(k / 26 * Math.PI * 2));
      B.fill(pts, this.cc.red);
      if (q[6] && R >= 12 && s > 0.4) {
        const arc = []; for (let k = 0; k <= 14; k++) arc.push(pt(Math.PI * (1.18 + 0.64 * k / 14)));
        this.strokeRange(B, arc, 0, Math.min(1, (s - 0.4) / 0.5), this.cc.line, lw * 0.8);
      }
    });
    const fr = this.eo((a - P.length * st - 80) / 520);
    if (fr > 0 && R > 3) {
      const sp = [], scl = [];
      const turns = R < 20 ? Math.min(e.turns, 1.3) : R < 32 ? e.turns * 0.8 : e.turns;
      for (let i = 0; i <= 70; i++) { const u = i / 70, th = e.ph1 + u * turns * Math.PI * 2, rr = R * (0.08 + 0.57 * u); sp.push(T(Math.cos(th) * rr * 1.05, Math.sin(th) * rr * 0.72 - 0.12 * R, 0.34 - 0.24 * u)); }
      this.strokeRange(B, sp, 0, fr, this.cc.line, lw);
      if (R >= 14) {
        for (let i = 0; i <= 36; i++) { const u = i / 36; scl.push(T((-0.72 + 1.5 * u) * R, 0.36 * R + 0.16 * R * Math.abs(Math.sin(u * Math.PI * 3)), 0.18)); }
        this.strokeRange(B, scl, 0, fr, this.cc.line, lw);
      }
    }
  }

  faceTurn(e, x, y) {
    let wx = 0, wy = 0;
    if (this.mx != null) {
      const dx = this.mx - x, dy = this.my - y, d = Math.hypot(dx, dy), reach = 300;
      if (d < reach && d > 0.001) {
        const w = 1 - d / reach, s = w * w * (3 - 2 * w) * Math.min(1, d / 40);
        wx = dx / d * s; wy = dy / d * s;
      }
    }
    const c = this.fa[e.id] || [0, 0];
    c[0] += (wx - c[0]) * 0.09; c[1] += (wy - c[1]) * 0.09;
    this.fa[e.id] = c;
    return c;
  }

  // ---------- render ----------
  frame() {
    this.lt = performance.now();
    if (!this.W) return;
    this.paint(this.lt);
  }

  paint(now) {
    const g = this.g, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, this.W, this.H);

    const B = this.backend(g);
    this.cc = this.C;
    this._now = now;
    this.renderGroup(B, now, this.crown, { C: this.C, boil: CFG.boil, speed: 1, wither: 260, face: true });
  }

  renderGroup(B, now, L, st) {
    const act = L.filter(l => !l.dead), sp = st.speed || 1;
    this.cc = st.C;
    this._now = now;
    if (st.face) for (const l of L) {
      let tx = 0, ty = 0;
      const lS = l.S || 100;
      const lx = l.x != null ? l.x : 0;
      const ly = l.y != null ? l.y : 0;
      if (this.mx != null && !l.dead) {
        const dx = this.mx - lx, dy = this.my - (ly - lS * 0.6), dist = Math.hypot(dx, dy), reach = Math.max(220, lS * 2.6);
        if (dist < reach && dist > 1) { const w = 1 - dist / reach, s = w * w * (3 - 2 * w); tx = dx / dist * s; ty = dy / dist * s; }
      }
      const c = l.lean || (l.lean = [0, 0]);
      c[0] += (tx - c[0]) * 0.07; c[1] += (ty - c[1]) * 0.07;
    }
    const f = st.boil ? Math.floor(now / 120) : 0;
    const kd = l => l.dead ? 1 - this.eo((now - l.dead) / st.wither) : 1;
    const draw = layer => {
      for (const l of L) {
        if (!l.els) continue;
        const lS = l.S || 100;
        const age = (now - (l.birth || 0)) * sp, kk = kd(l);
        const amp = st.boil ? Math.max(0.8, lS * 0.01) : 0;
        const each = e => {
          if (e.t === 'stem') this.drawStem(B, e, l, lS, age, kk, st, f, amp, layer);
          else if (e.layer === layer) this.drawEl(B, e, l, lS, age, kk, st, f, amp);
        };
        l.els.forEach(each);
      }
    };
    draw(0);
    draw(1);
  }

  wpt(st, l, S, x, y) {
    if (l.birth != null && this._now != null) {
      const t = (this._now - l.birth) * (st.speed || 1) / 1000;
      if (t > 0 && t < 2.5) {
        const hh = Math.max(0, ((l.y || 0) - y) / S), dmp = Math.exp(-t * 3.2), dir = ((l.id || 0) % 2 ? 1 : -1);
        x += S * 0.05 * hh * dmp * Math.sin(t * 11) * dir;
        y += S * 0.025 * hh * dmp * Math.sin(t * 11 + 1.2);
      }
    }
    if (st.face && l.lean) {
      const hh = Math.min(2.5, Math.max(0, ((l.y || 0) - y) / S)), f = hh * hh * 0.5 + hh * 0.5;
      x += l.lean[0] * S * 0.08 * f;
      y += l.lean[1] * S * 0.04 * f;
    }
    return st.warp ? st.warp(x, y, l) : [x, y];
  }

  drawStem(B, e, l, S, age, kk, st, f, amp, layer, frO) {
    const fr = frO != null ? frO : this.eo((age - e.d0) / e.dur) * kk; if (fr <= 0) return;
    const j = this.jit(e.id, f, amp);
    const P = e.pts.map(p => this.wpt(st, l, S, l.x + p[0] * S + j[0], l.y + p[1] * S + j[1]));
    for (const sg of e.segs) {
      if (sg.layer !== layer) continue;
      const b = Math.min(sg.u1, fr); if (b <= sg.u0) continue;
      this.strokeRange(B, P, sg.u0, b, st.C.blue, S * 0.022 * (e.w || 1));
    }
    for (const th of e.thorns) if (fr > th.u && this.layerAt(e.segs, th.u) === layer) this.thorn(B, P, th.u, th.s, S);
  }

  drawEl(B, e, l, S, age, kk, st, f, amp) {
    const j = this.jit(e.id, f, amp), wx = (x, y) => this.wpt(st, l, S, l.x + x * S + j[0], l.y + y * S + j[1]);
    const rw = st.rotw ? st.rotw(e) : 0;
    if (e.t === 'leaf') {
      const sc = this.spr((age - e.d0) / 1000, 7, 15) * kk; if (sc <= 0) return;
      const p = wx(e.x, e.y); this.leaf(B, p[0], p[1], e.a + j[2] + rw, e.L * S * sc, e.bend);
    } else if (e.t === 'rose') {
      const a = age - e.d0; if (a < 0) return;
      if (kk <= 0.001) return;
      const p = wx(e.x, e.y), tl = st.face ? this.faceTurn(e, p[0], p[1]) : null;
      this.rose(B, p[0], p[1], e.R * S * kk, e.rot + j[2] + rw + (tl ? tl[0] * 0.22 : 0), e, a, tl);
    }
  }
  }

  window.addEventListener('DOMContentLoaded', () => { window.gardenScene = new GardenScene(); });
  if (document.readyState !== 'loading') window.gardenScene = window.gardenScene || new GardenScene();
})();
