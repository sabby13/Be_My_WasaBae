/**
 * garden.js
 * Adapted from the working Type Garden system in hmm.html.
 * Renders:
 *  - a top-center botanical crown that spreads left/right
 *  - the central invitation message as type-grown lettering
 */
(function () {
  'use strict';

  const CFG = {
    boil: true,
    recoil: 20,
    density: 1.05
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

      this.letters = [];
      this.crown = []; // decorative top bush elements (drawn as anchored "glyphs")
      this.uid = 1;
      this.cache = {};
      this.Sd = 0;
      this.St = 0;
      this.wrapped = false;
      this.t0 = performance.now();
      this.lastKey = 0;
      this.rand = Math.random;
      this.fa = {};
      this.mx = null;
      this.my = null;
      this.dpr = 1;
      this.W = 0;
      this.H = 0;

      this.message = 'Would YOU go to a Sushi Restaurant with ME?';
      this.msgIndex = 0;
      this.msgStarted = false;
      this.msgDone = false;

      this.bind();
      this.resize();
      this.buildCrown();
      this.scheduleMessage();

      const loop = () => { this.raf = requestAnimationFrame(loop); this.frame(); };
      loop();

      if (document.fonts) {
        document.fonts.load('700 100px ' + this.F).then(() => {
          this.cache = {};
          this.layout(true);
          this.buildCrown();
        }).catch(() => {});
      }
    }

    bind() {
      window.addEventListener('resize', () => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
          this.resize();
          this.buildCrown(true); // rebuild crown for new dimensions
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
      this.layout(true);
    }

    // ---------- message typing ----------
    scheduleMessage() {
      // Start typing after a small pause so the crown begins to establish.
      setTimeout(() => {
        this.msgStarted = true;
        this.typeNext();
      }, 650);
    }

    typeNext() {
      if (this.msgIndex >= this.message.length) {
        this.msgDone = true;
        return;
      }
      const now = performance.now();
      const ch = this.message[this.msgIndex++];
      this.add(ch, now);
      this.lastKey = now;

      // Slightly varied pacing for an organic typewriter feel.
      let delay = 78;
      if (ch === ' ') delay = 110;
      if (ch === '?') delay = 220;
      // small pauses at phrase breaks
      const prev = this.message[this.msgIndex - 2];
      if (prev === ' ' && (ch === 'Y' || ch === 'S' || ch === 'w' || ch === 'M')) delay = 140;
      setTimeout(() => this.typeNext(), delay);
    }

    isEmphasis(idx) {
    // "Would YOU go to a Sushi Restaurant with ME?"
    //  0:W 1:o 2:u 3:l 4:d 5:  6:Y 7:O 8:U 9:  10:g 11:o 12:  13:t 14:o 15:  16:a 17:
    //  18:S 19:u 20:s 21:h 22:i 23:  24:R 25:e 26:s 27:t 28:a 29:u 30:r 31:a 32:n 33:t 34:
    //  35:w 36:i 37:t 38:h 39:  40:M 41:E 42:?
    if (idx >= 6 && idx <= 8) return 'you';       // YOU
    if (idx >= 18 && idx <= 33) return 'sushi';   // Sushi Restaurant
    if (idx >= 40 && idx <= 42) return 'me';      // ME?
    return null;
  }

  add(ch, now) {
    const A = this.letters.filter(l => !l.dead);
    const last = A[A.length - 1];
    if (ch === ' ') {
      if (last && last.ch !== ' ') { last.cut = now; this.genEnd(last, now - last.birth); }
      this.letters.push({ ch: ' ', id: this.uid++, birth: now, els: [] });
      this.layout(); return;
    }
    const same = last && last.ch !== ' ';
    const em = this.isEmphasis(this.msgIndex - 1);
    const l = { ch, id: this.uid++, birth: now, tb: now, ws: same ? last.ws : Math.floor(this.rand() * 1e9), wi: same ? last.wi + 1 : 0, prev: same ? last : null, em };
    this.gen(l);
    this.letters.push(l);
    this.layout();
  }

    // ---------- layout ----------
    mw(ch) {
      if (this.cache[ch] != null) return this.cache[ch];
      this.g.font = `700 100px ${this.F}`;
      let w = this.g.measureText(ch).width / 100;
      if (ch === ' ') w *= 1.4;
      return (this.cache[ch] = w);
    }

    layoutCore(A, W, H, prevWrapped) {
      // Target the message-stage area (below the top floral crown).
      const stage = document.getElementById('message-stage');
      let boxW = W * 0.84;
      let boxH = H * 0.42;
      let boxCX = W / 2;
      let boxCY = H * 0.58;

      if (stage) {
        const r = stage.getBoundingClientRect();
        boxW = Math.max(280, r.width * 0.96);
        boxH = Math.max(180, r.height * 0.96);
        boxCX = r.left + r.width / 2;
        boxCY = r.top + r.height / 2;
      }

      const maxW = boxW;
      const S0 = Math.min(boxH * 0.34, boxW * 0.16, 170);
      const LH = 1.95;
      const ws = A.map(l => this.mw(l.ch));
      const words = []; let cur = null;
      A.forEach((l, i) => {
        if (l.ch === ' ') { if (cur) { words.push(cur); cur = null; } words.push({ sp: true, idx: [i] }); }
        else { if (!cur) cur = { idx: [] }; cur.idx.push(i); }
      });
      if (cur) words.push(cur);

      const lineW = (li, S) => { let e = li.length; while (e > 0 && A[li[e-1]].ch === ' ') e--; let w = 0; for (let k = 0; k < e; k++) w += ws[li[k]]; return w * S; };
      const wrap = S => {
        const lines = [[]]; let lw = 0;
        for (const w of words) {
          const ww = w.idx.reduce((s, i) => s + ws[i], 0) * S;
          if (!w.sp && lw > 0 && lw + ww > maxW) { lines.push([]); lw = 0; }
          lines[lines.length - 1].push(...w.idx); lw += ww;
        }
        return lines;
      };

      // Prefer a wrapped editorial composition for the known message.
      let lines = wrap(S0);
      let S = S0;
      // Fit down until it fits width/height
      let lo = Math.max(24, S0 * 0.35), hi = S0;
      for (let k = 0; k < 22; k++) {
        const mid = (lo + hi) / 2;
        const ls = wrap(mid);
        const widest = Math.max(0, ...ls.map(li => lineW(li, mid)));
        const ok = widest <= maxW && ls.length * LH * mid <= boxH * 0.98;
        if (ok) lo = mid; else hi = mid;
      }
      S = lo;
      lines = wrap(S);

      const n = lines.length;
      const lh = LH * S;
      lines.forEach((li, k) => {
        let x = boxCX - lineW(li, S) / 2;
        const y = boxCY + (k - (n - 1) / 2) * lh + 0.33 * S;
        li.forEach(i => { const l = A[i], w = ws[i] * S; l.tx = x + w / 2; l.ty = y; l.tw = w; l.line = k; x += w; });
      });
      return { S, wrapped: n > 1, n };
    }

    layout(snap) {
      if (!this.W) return;
      const A = this.letters.filter(l => !l.dead);
      if (!A.length) {
        // default cursor position in message stage
        const stage = document.getElementById('message-stage');
        if (stage) {
          const r = stage.getBoundingClientRect();
          this.ctx_ = r.left + r.width * 0.5;
          this.cty = r.top + r.height * 0.55;
        } else {
          this.ctx_ = this.W / 2; this.cty = this.H * 0.58;
        }
        this.St = Math.min(this.H * 0.14, this.W * 0.12, 140);
        if (snap || !this.Sd) { this.Sd = this.St; this.cx = this.ctx_; this.cy = this.cty; }
        return;
      }
      const res = this.layoutCore(A, this.W, this.H, this.wrapped);
      this.wrapped = res.wrapped;
      A.forEach(l => { if (l.x == null) { l.x = l.tx; l.y = l.ty; } });
      const S = res.S;
      const last = A[A.length - 1];
      this.St = S;
      this.ctx_ = last ? last.tx + last.tw / 2 + 0.07 * S : this.W / 2;
      this.cty = last ? last.ty - 0.33 * S : this.H * 0.58;
      if (snap || !this.Sd) { this.Sd = S; this.cx = this.ctx_; this.cy = this.cty; A.forEach(l => { l.x = l.tx; l.y = l.ty; }); }
    }
  // ---------- top flower bush / crown ----------
  buildCrown(keepIfSame) {
    const W = this.W, H = this.H;
    if (!W || !H) return;
    // Rebuild only when size meaningfully changes to avoid popping on small resizes.
    const key = [W, H].join('x');
    if (keepIfSame && this._crownKey === key && this.crown.length) return;
    this._crownKey = key;

    const r = this.rng(20260413);
    const originX = W * 0.5;
    const originY = Math.max(18, Math.min(54, H * 0.05));
    // Scale crown relative to viewport. Keep it visible but not overwhelming on mobile.
    const CS = Math.min(260, Math.max(120, W * 0.18, H * 0.16));
    const tBase = performance.now();

    const makeAnchor = (ax, ay, scale) => ({
      x: ax, y: ay, S: scale,
      birth: tBase + r() * 250,
      lean: [0, 0],
      els: []
    });

    const anchors = [];
    // A few anchors clustered around top-center for an organic crown.
    anchors.push(makeAnchor(originX, originY, CS));
    anchors.push(makeAnchor(originX - CS * 0.18, originY + CS * 0.02, CS * 0.92));
    anchors.push(makeAnchor(originX + CS * 0.18, originY + CS * 0.02, CS * 0.92));
    anchors.push(makeAnchor(originX - CS * 0.05, originY - CS * 0.01, CS * 0.86));
    anchors.push(makeAnchor(originX + CS * 0.05, originY - CS * 0.01, CS * 0.86));

    const pCrown = { roseP: 0.42, leafy: 0.95 * CFG.density, dens: CFG.density, lean: 0, big: 1.0, curvy: 1.05, bridgeP: 0.25, w: 0.5 };

    const growSide = (anchor, dirSign) => {
      // dirSign: -1 = spread left, +1 = spread right
      const E = [];
      let k = 0;
      const nid = () => (anchor === anchors[0] ? 800000 : 810000) + Math.floor(anchor.x + anchor.y) * 10 + (k++);
      const sideAngle = dirSign === 1 ? 0 : Math.PI;

      // Main sweeping branches along the top edge, spreading outward.
      for (let i = 0; i < 3; i++) {
        const base = [dirSign * (0.02 + r() * 0.12), (r() - 0.3) * 0.08];
        // Mostly horizontal outward, with slight downward/upward wobble.
        const dir = sideAngle + dirSign * (0.06 + r() * 0.42) * (r() < 0.7 ? 1 : -0.4);
        const len = 0.95 + r() * 0.8 + i * 0.12;
        this.grow(r, E, nid, { ...pCrown, roseP: 0.38 + r() * 0.22, big: 0.9 + r() * 0.35 }, {
          base, dir, len, d0: 80 + i * 220 + r() * 120,
          tip: i === 0 ? 'rose' : (r() < 0.45 ? 'rose' : (r() < 0.7 ? 'fan' : 'curl')),
          layer0: r() < 0.5 ? 0 : 1
        });
      }

      // A drooping branch that descends slightly into the hero area.
      for (let i = 0; i < 2; i++) {
        const base = [dirSign * (0.08 + r() * 0.22), 0.02 + r() * 0.06];
        // Outward and downward.
        const dir = sideAngle + dirSign * (0.55 + r() * 0.45);
        const len = 0.55 + r() * 0.5;
        this.grow(r, E, nid, { ...pCrown, roseP: 0.48, big: 0.85 + r() * 0.3, curvy: 1.2 }, {
          base, dir, len, d0: 260 + i * 260 + r() * 100,
          tip: r() < 0.5 ? 'rose' : 'fan',
          layer0: r() < 0.5 ? 0 : 1
        });
      }

      // A small curl near the top edge for richness.
      if (r() < 0.9) {
        const base = [dirSign * r() * 0.15, -0.01];
        const dir = -Math.PI / 2 + dirSign * (0.2 + r() * 0.6);
        this.grow(r, E, nid, { ...pCrown, roseP: 0.25, big: 0.75 + r() * 0.2 }, {
          base, dir, len: 0.35 + r() * 0.35, d0: 120 + r() * 160,
          tip: r() < 0.5 ? 'curl' : 'leaf',
          layer0: 1
        });
      }
      return E;
    };

    // Build crown: for each anchor grow both left and right.
    this.crown = [];
    anchors.forEach((anchor, idx) => {
      const els = [];
      // leftward and rightward
      els.push(...growSide(anchor, -1));
      els.push(...growSide(anchor, 1));
      // A few central fillers (near top middle, slight droop)
      const E2 = [];
      let k2 = 0;
      const nid2 = () => 820000 + idx * 1000 + (k2++);
      for (let i = 0; i < 2; i++) {
        const dir = -Math.PI / 2 + (r() - 0.5) * 1.4;
        this.grow(r, E2, nid2, { ...pCrown, roseP: 0.35, big: 0.8 + r() * 0.25 }, {
          base: [(r() - 0.5) * 0.25, r() * 0.05],
          dir,
          len: 0.35 + r() * 0.35,
          d0: 180 + i * 180 + r() * 120,
          tip: r() < 0.45 ? 'rose' : 'fan',
          layer0: r() < 0.5 ? 0 : 1
        });
      }
      anchor.els = els.concat(E2);
      // give anchors slight stagger
      anchor.birth = tBase + idx * 90 + r() * 120;
      this.crown.push(anchor);
    });
  }
  // ---------- math ----------
  h(n) { const x = Math.sin(n) * 43758.5453; return x - Math.floor(x); }
  spr(t, k = 7, w = 16) { if (t <= 0) return 0; return 1 - Math.exp(-t * k) * Math.cos(t * w); }
  eo(t) { if (t <= 0) return 0; if (t >= 1) return 1; return 1 - Math.pow(1 - t, 3); }
  eb(t) { if (t <= 0) return 0; if (t >= 1) return 1; const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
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
      rect: (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); },
      text: (ch, x, y, S, col) => { g.font = `700 ${S}px ${this.F}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(ch, x, y); }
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
  wordParams(ws) {
    const r = this.rng(ws * 7 + 13), dens = CFG.density;
    return { roseP: 0.3 + r() * 0.3, leafy: (0.6 + r() * 0.8) * dens, dens, lean: (r() - 0.5) * 0.6, big: 0.85 + r() * 0.45, curvy: 0.8 + r() * 0.6, bridgeP: Math.min(0.95, (0.45 + r() * 0.35) * dens), w: 0.5 };
  }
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
      // legibility: a rose sitting over the letter body mostly goes behind it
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
  gen(l) {
    const r = this.rng((l.ws ^ Math.imul(l.wi + 1, 2654435761)) + Math.floor(this.rand() * 1e6));
    const p = this.wordParams(l.ws), E = []; let k0 = 0; const nid = () => l.id * 100 + (k0++);
    const w = this.mw(l.ch), inX = () => (r() - 0.5) * w * 0.7; p.w = w;
    const nUp = 1 + (r() < 0.45 * p.dens ? 1 : 0);
    for (let i = 0; i < nUp; i++) {
      this.grow(r, E, nid, p, { base: [inX(), -r() * 0.3], dir: -Math.PI / 2 + p.lean * 0.5 + (r() - 0.5) * 0.7, len: 0.6 + r() * 0.5, d0: 40 + i * 130, tip: l.wi === 0 && i === 0 ? 'rose' : null });
    }
    if (r() < 0.4 * p.dens) this.grow(r, E, nid, p, { base: [inX(), -0.1 - r() * 0.35], dir: Math.PI / 2 + (r() - 0.5) * 0.8, len: 0.35 + r() * 0.35, d0: 160 });
    if (l.prev && r() < p.bridgeP) {
      const px = -(this.mw(l.prev.ch) + w) / 2;
      const a = [inX(), -0.05 - r() * 0.55], b = [px + (r() - 0.5) * 0.25, -0.05 - r() * 0.55];
      const bulge = (r() < 0.55 ? -1 : 1) * (0.4 + r() * 0.4), dx = b[0] - a[0];
      let P = this.bez(a, [a[0] + dx * 0.15, a[1] + bulge], [b[0] - dx * 0.15, b[1] + bulge * 0.9], b, 40);
      if (r() < 0.45) P = P.slice(0, Math.floor(P.length * (0.7 + r() * 0.2)));
      this.grow(r, E, nid, p, { pts: P, len: Math.abs(dx) + Math.abs(bulge), d0: 90, tip: r() < 0.5 ? 'curl' : r() < 0.5 ? 'leaf' : 'rose' });
    }
    if (l.wi === 0) this.grow(r, E, nid, p, { base: [-w * 0.3, -0.15 - r() * 0.4], dir: Math.PI + (r() - 0.5) * 1.2, len: 0.45 + r() * 0.3, d0: 120, tip: 'curl' });
    l.els = E;
    l.endEls = null;
    const T = [], tr = this.rng(l.id * 977 + Math.floor(this.rand() * 1e6));
    this.grow(tr, T, () => l.id * 100 + 90 + T.length, p, { base: [w * 0.25, -0.1 - tr() * 0.45], dir: (tr() - 0.5) * 1.4, len: 0.45 + tr() * 0.25, d0: 0, tip: 'curl', depth: 1 });
    l.tend = T.filter(e => e.t === 'stem').slice(0, 1);
  }
  genEnd(l, rel) {
    const r = this.rng(l.ws + l.wi * 31 + Math.floor(this.rand() * 1e6)), p = this.wordParams(l.ws), E = [];
    let k0 = 50; const nid = () => l.id * 100 + (k0++);
    const w = this.mw(l.ch), n = 1 + Math.floor(r() * 2.5); p.w = w;
    for (let i = 0; i < n; i++) {
      const dir = -Math.PI / 2 + 0.6 + (i - (n - 1) / 2) * 0.9 + (r() - 0.5) * 0.4;
      this.grow(r, E, nid, p, { base: [(r() - 0.2) * w * 0.6, -r() * 0.5], dir, len: 0.4 + r() * 0.45, d0: rel + 40 + i * 90, depth: 1, tip: i === 0 || r() < 0.5 ? 'rose' : 'fan' });
    }
    l.endEls = E;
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
    // petals, back to front: [cx, cy, rx, ry, angle, depth, edge]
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
      const pt = (th, j) => {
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

  _textStyled(_g, ch, x, y, S, col, style) {
    const g = this.g;
    g.font = style + ' ' + S + 'px ' + this.F;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = col;
    g.fillText(ch, x, y);
  }

  // ---------- render ----------
  frame() {
    const now = performance.now(), dt = Math.min(64, now - (this.lt || now)); this.lt = now;
    if (!this.W) return;
    const k = 1 - Math.exp(-dt / 80);
    this.Sd += (this.St - this.Sd) * k;
    this.cx += (this.ctx_ - this.cx) * k; this.cy += (this.cty - this.cy) * k;
    for (const l of this.letters) if (!l.dead && l.tx != null) { l.x += (l.tx - l.x) * k; l.y += (l.ty - l.y) * k; }
    this.paint(now);
  }

  paint(now) {
    const g = this.g, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.fillStyle = this.C.bg;
    g.fillRect(0, 0, this.W, this.H);

    const B = this.backend(g);
    this.cc = this.C;
    this._now = now;

    // Draw crown (top bush) first so it sits as a header layer.
    this.renderGroup(B, now, this.crown, this.crownScaleState());

    // Draw message letters.
    this.renderGroup(B, now, this.letters, this.messageState());
  }

  crownScaleState() {
    // Crown uses its own S stored per anchor.
    return { S: 1, C: this.C, boil: CFG.boil, recoil: CFG.recoil, speed: 1, wither: 260, face: true, useAnchorS: true, textAll: false };
  }
  messageState() {
    return { S: this.Sd, C: this.C, boil: CFG.boil, recoil: CFG.recoil, speed: 1, wither: 260, face: true, textAll: false };
  }

  renderGroup(B, now, L, st) {
    const S = st.S, act = L.filter(l => !l.dead), sp = st.speed || 1;
    this.cc = st.C;
    this._now = now;
    this.perch = [];
    if (st.face) for (const l of L) {
      let tx = 0, ty = 0;
      const lS = st.useAnchorS ? (l.S || S) : S;
      const lx = l.x != null ? l.x : 0;
      const ly = l.y != null ? l.y : 0;
      if (this.mx != null && !l.dead && l.ch !== ' ' && l.ch !== '') {
        const dx = this.mx - lx, dy = this.my - (ly - lS * 0.6), dist = Math.hypot(dx, dy), reach = Math.max(260, lS * 3.2);
        if (dist < reach && dist > 1) { const w = 1 - dist / reach, s = w * w * (3 - 2 * w); tx = dx / dist * s; ty = dy / dist * s; }
      }
      const c = l.lean || (l.lean = [0, 0]);
      c[0] += (tx - c[0]) * 0.07; c[1] += (ty - c[1]) * 0.07;
    }
    const f = st.boil ? Math.floor(now / 120) : 0;
    const kd = l => l.dead ? 1 - this.eo((now - l.dead) / st.wither) : 1;
    const draw = layer => {
      for (const l of L) {
        if (l.ch === ' ' || !l.els) continue;
        const lS = st.useAnchorS ? (l.S || S) : S;
        const age = (now - (l.birth || 0)) * sp, kk = kd(l);
        const amp = st.boil ? Math.max(0.8, lS * 0.01) : 0;
        const each = e => { if (e.t === 'stem') this.drawStem(B, e, l, lS, age, kk, st, f, amp, layer); else if (e.layer === layer) this.drawEl(B, e, l, lS, age, kk, st, f, amp); };
        l.els.forEach(each);
        if (l.endEls) l.endEls.forEach(each);
        const i = act.indexOf(l), nx = i >= 0 ? act[i + 1] : null;
        if (l.tend && (l.dead || !nx || nx.ch === ' ')) {
          let fr = this.eo(((now - l.tb) * sp - 150) / 450);
          if (l.cut != null) fr *= 1 - this.eo((now - l.cut) * sp / 150) * Math.min(0.85, st.recoil / (0.6 * lS));
          for (const e of l.tend) this.drawStem(B, e, l, lS, age, kk, st, f, amp, layer, fr * kk);
        }
      }
    };
    draw(0);
    // draw letters (only for message group; crown anchors have no char)
    if (!st.useAnchorS) {
      for (const l of L) {
        if (l.ch === ' ' || l.ch === '' || (!st.textAll && l.dead)) continue;
        let size = S;
        let style = '700';
        if (l.em === 'you') { size = S * 1.18; style = 'italic 700'; }
        else if (l.em === 'me') { size = S * 1.12; style = 'italic 700'; }
        else if (l.em === 'sushi') { size = S * 1.04; }
        // draw with emphasis
        this._textStyled(B.g || null, l.ch, l.x, l.y, size, st.C.text, style);
      }
    }
    draw(1);
  }

  wpt(st, l, S, x, y) {
    if (l.birth != null && this._now != null) {
      const t = (this._now - l.birth) * (st.speed || 1) / 1000;
      if (t > 0 && t < 2.5) {
        const hh = Math.max(0, ((l.y || 0) - y) / S), dmp = Math.exp(-t * 3.2), dir = ((l.id || 0) % 2 ? 1 : -1);
        x += S * 0.07 * hh * dmp * Math.sin(t * 11) * dir;
        y += S * 0.035 * hh * dmp * Math.sin(t * 11 + 1.2);
      }
    }
    if (st.face && l.lean) {
      const hh = Math.min(2.5, Math.max(0, ((l.y || 0) - y) / S)), f = hh * hh * 0.5 + hh * 0.5;
      x += l.lean[0] * S * 0.1 * f;
      y += l.lean[1] * S * 0.05 * f;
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
