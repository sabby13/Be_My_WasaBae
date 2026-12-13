/**
 * garden.js
 * Uses the ORIGINAL Type Garden mechanism from hmm.html as literally as possible.
 * Invisible guide text/characters are placed as a trellis; the Type Garden system
 * grows flowers/vines from them. Guide glyphs are drawn in the background color.
 */
(function () {
  'use strict';

  const CFG = {
    boil: true,
    recoil: 20,
    density: 1,
    showHint: false
  };

  const $ = id => document.getElementById(id);

  class GuideGarden {
    constructor(opts = {}) {
      this.opts = opts;
      this.mode = opts.mode || 'home';
      this.responseText = opts.text || '';
      this.scatter = !!opts.scatter;
      this.cv = document.getElementById(opts.canvasId || 'garden-cv');
      if (!this.cv) return;
      this.g = this.cv.getContext('2d');

      this.SENT = String.fromCharCode(0x200b);
      this.F = '"Playfair Display",Georgia,serif';
      this.cfg = CFG;

      // Same palette structure as hmm.html. Text color == background (invisible guide).
      // [name, bg, flower, stem, line, text]
      this.C = {
        bg: '#F6F1E8',
        red: '#E83A2D',
        blue: '#7FD18B',
        line: '#F2C9BE',
        text: opts.textColor || '#F6F1E8', // invisible guide by default; visible for the response
        vein: '#F6F1E8'
      };

      this.letters = [];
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

      this.bind();
      this.resize();
      this.buildGuides();

      const loop = () => { this.raf = requestAnimationFrame(loop); this.frame(); };
      loop();

      if (this.mode === 'home') {
        window.addEventListener('load', () => this.buildGuides(true));
        if (document.fonts) {
          document.fonts.ready.then(() => { this.cache = {}; this.buildGuides(true); }).catch(() => {});
        }
      }
    }

    bind() {
      window.addEventListener('resize', () => {
        clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
          this.resize();
          this.buildGuides(true);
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
  buildGuides(force) {
    if (this.mode === 'response') { this.buildResponse(force); return; }
    const W = this.W, H = this.H;
    if (!W || !H) return;
    const key = [W, H].join('x');
    if (!force && this._guideKey === key && this.letters.length) return;
    this._guideKey = key;

    // Reset
    this.letters = [];
    this.uid = 1;
    this.cache = {};
    this.rand = this.rng(20260413);

    const _reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const tBase = _reduceMotion ? (performance.now() - 100000) : performance.now();

    // --- TOP HORIZONTAL GUIDE (across upper portion) ---
    const topText = 'bloom garden bloom garden bloom garden bloom';
    // Choose S so the top guide spans most of the width.
    const refW = topText.split('').reduce((sum, ch) => sum + this.mw(ch), 0); // at S=1
    let S = (W * 0.88) / Math.max(1, refW);
    S = Math.max(72, Math.min(148, S));
    const _oldS = S;
    S = Math.round(S * 1.35); // test: increase invisible trellis font size only
    this.Sd = S;
    this.St = S;
    this._guideSReport = { old: _oldS, new: S };

    const mk = (ch, x, y, ws, wi, prev, delay, flags = {}) => {
      const l = {
        ch,
        id: this.uid++,
        birth: tBase + delay,
        tb: tBase + delay,
        x, y, tx: x, ty: y, tw: this.mw(ch) * S,
        ws,
        wi,
        prev: prev || null,
        lean: [0, 0],
        topGuide: !!flags.topGuide,
        sideGuide: !!flags.sideGuide
      };
      if (ch !== ' ') this.gen(l);
      else l.els = [];
      return l;
    };

    const placeWord = (word, startX, y, delayBase, dir) => {
      // dir: 1 = left-to-right, -1 = right-to-left placement order
      const ws = Math.floor(this.rand() * 1e9);
      let prev = null;
      let x = startX;
      const out = [];
      const chars = dir === -1 ? word.split('') : word.split('');
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        const wi = i;
        const w = this.mw(ch) * S;
        const cx = dir === 1 ? (x + w / 2) : (x - w / 2);
        const l = mk(ch, cx, y, ws, wi, prev, delayBase + i * 55);
        out.push(l);
        prev = (ch === ' ') ? null : l;
        x += dir * w;
      }
      return { letters: out, endX: x };
    };

    const placeString = (str, startX, y, delayBase, dir, opts = {}) => {
      // Place a string as words separated by spaces (preserves word-bridge behavior).
      const parts = str.split(' ');
      let x = startX;
      let delay = delayBase;
      let all = [];
      let prev = null;
      for (let p = 0; p < parts.length; p++) {
        const word = parts[p];
        if (!word) continue;
        const ws = Math.floor(this.rand() * 1e9);
        for (let i = 0; i < word.length; i++) {
          const ch = word[i];
          const w = this.mw(ch) * S;
          const cx = dir === 1 ? (x + w / 2) : (x - w / 2);
          const l = mk(ch, cx, y, ws, i, prev, delay, opts);
          all.push(l);
          prev = l;
          x += dir * w;
          delay += 55;
        }
        // space
        if (p < parts.length - 1) {
          const sw = this.mw(' ') * S;
          const sp = mk(' ', dir === 1 ? (x + sw / 2) : (x - sw / 2), y, 0, 0, null, delay);
          all.push(sp);
          if (opts.topGuide) {
            // Keep continuity across the horizontal top guide: don't cut prev.
            // (space is still inserted for spacing; bridges will connect across it.)
            // leave prev as-is so next word can bridge from last letter
          } else {
            // mark previous as cut end like original typing does
            if (prev) { prev.cut = tBase + delay; this.genEnd(prev, delay); }
            prev = null;
          }
          x += dir * sw;
          delay += 90;
        }
      }
      return all;
    };

    const all = [];

    // --- TOP HORIZONTAL GUIDE (across upper portion) ---
    // Place baseline near top so growth blooms above/below into the upper band.
    const topY = Math.max(92, Math.min(140, H * 0.14));
    // Center the top guide (topText/S computed above)
    const totalW = topText.split('').reduce((sum, ch) => sum + this.mw(ch) * S, 0);
    const topStartX = (W - totalW) / 2;
    const topLetters = placeString(topText, topStartX, topY, 0, 1, { topGuide: true });

    // ONE ORIGIN: keep positions/morphology the same, but re-time growth so it starts
    // at center and moves outward left/right simultaneously (two fronts).
    const centerPos = W / 2;
    let centerIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < topLetters.length; i++) {
      const l = topLetters[i];
      if (l.ch === ' ') continue;
      const d = Math.abs(l.x - centerPos);
      if (d < bestDist) { bestDist = d; centerIdx = i; }
    }
    const stepMs = 55; // same pacing
    for (let i = 0; i < topLetters.length; i++) {
      const l = topLetters[i];
      const dist = Math.abs(i - centerIdx);
      const delay = dist * stepMs;
      l.birth = tBase + delay;
      l.tb = tBase + delay;
    }

    // Time bounds for when each horizontal front reaches its edge (for side descents).
    const leftEdgeDelay = centerIdx * stepMs;
    const rightEdgeDelay = (topLetters.length - 1 - centerIdx) * stepMs;

    all.push(...topLetters);

    // --- LEFT DESCENDING GUIDE ---
    // Short vertical-ish descent near left edge (same vine turning down).
    // Starts only after the left horizontal growth front reaches the left edge.
    const topLettersAll = all.filter(l => l.topGuide && l.ch !== ' ');
    const leftAnchor = topLettersAll.length ? topLettersAll[0] : null;
    const leftX = Math.max(42, W * 0.06);
    const leftTop = topY + S * 0.95;
    const leftWords = ['vine', 'bloom'];
    let ly = leftTop;
    let lDelay = leftEdgeDelay + 180;
    let leftPrev = leftAnchor;
    leftWords.forEach((word, wi) => {
      const ws = Math.floor(this.rand() * 1e9);
      let prev = (wi === 0) ? leftPrev : null;
      // place letters slightly stepping rightward/downward for organic feel
      let x = leftX + (wi === 0 ? 0 : S * 0.25);
      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const w = this.mw(ch) * S * 0.82;
        const cx = x + w / 2;
        const cy = ly + i * (S * 0.08);
        const l = mk(ch, cx, cy, ws, i, prev, lDelay + i * 60, { sideGuide: true });
        all.push(l);
        prev = l;
        x += w;
      }
      leftPrev = prev;
      ly += S * 0.95;
      lDelay += 260;
    });

    // --- RIGHT DESCENDING GUIDE ---
    // Starts only after the right horizontal growth front reaches the right edge.
    const rightAnchor = topLettersAll.length ? topLettersAll[topLettersAll.length - 1] : null;
    const rightX = Math.min(W - 42, W * 0.94);
    const rightTop = topY + S * 0.95;
    const rightWords = ['rose', 'wild'];
    let ry = rightTop;
    let rDelay = rightEdgeDelay + 180;
    let rightPrev = rightAnchor;
    rightWords.forEach((word, wi) => {
      const ws = Math.floor(this.rand() * 1e9);
      let prev = (wi === 0) ? rightPrev : null;
      // place right-aligned descending
      const wordW = word.split('').reduce((s, ch) => s + this.mw(ch) * S * 0.82, 0);
      let x = rightX - wordW - (wi === 0 ? 0 : S * 0.2);
      for (let i = 0; i < word.length; i++) {
        const ch = word[i];
        const w = this.mw(ch) * S * 0.82;
        const cx = x + w / 2;
        const cy = ry + i * (S * 0.08);
        const l = mk(ch, cx, cy, ws, i, prev, rDelay + i * 60, { sideGuide: true });
        all.push(l);
        prev = l;
        x += w;
      }
      rightPrev = prev;
      ry += S * 0.95;
      rDelay += 260;
    });

    this.letters = all;
    this._introEnd = this.computeIntroEnd();

    // Reduced motion: reveal content immediately (garden still renders; no prolonged sequencing).
    if (!this._introDispatched && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this._introDispatched = true;
      window.dispatchEvent(new CustomEvent('gardenIntroComplete'));
    }
  }

  // ---------- response: visible Type Garden text + flowers (bush) ----------
  buildResponse(force) {
    const W = this.W, H = this.H;
    if (!W || !H) return;
    const key = [W, H].join('x');
    if (!force && this._guideKey === key && this.letters.length) return;
    this._guideKey = key;

    this.letters = [];
    this.uid = 1;
    this.cache = {};
    this.rand = this.rng(20261214);

    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const tBase = reduce ? (performance.now() - 100000) : performance.now();
    const text = (this.responseText || 'I always knew you were gonna say YES!').replace(/\s+/g, ' ').trim();
    const words = text.split(' ');
    const scatterRand = this.rng(20261214 * 31 + 5);
    this._scatterAnimate = this.scatter && !reduce;
    this._scatterStart = tBase;

    // Choose a font size, then wrap the words to fit the viewport width.
    let S = Math.min(92, Math.max(46, W * 0.062));
    const maxW = Math.min(W * 0.76, 980);
    const wordW = w => Array.from(w).reduce((sum, ch) => sum + this.mw(ch), 0) * S;

    let lines = [];
    let cur = [];
    let curW = 0;
    for (const w of words) {
      const ww = wordW(w);
      if (cur.length && curW + (this.mw(' ') * S) + ww > maxW) {
        lines.push(cur); cur = []; curW = 0;
      }
      if (cur.length) curW += this.mw(' ') * S;
      cur.push(w); curW += ww;
    }
    if (cur.length) lines.push(cur);

    // If the title ends up too tall, shrink it a little.
    const LH = 1.95;
    while (lines.length * LH * S > H * 0.52 && S > 34) {
      S *= 0.94;
      lines = [];
      cur = []; curW = 0;
      for (const w of words) {
        const ww = wordW(w);
        if (cur.length && curW + (this.mw(' ') * S) + ww > maxW) { lines.push(cur); cur = []; curW = 0; }
        if (cur.length) curW += this.mw(' ') * S;
        cur.push(w); curW += ww;
      }
      if (cur.length) lines.push(cur);
    }

    this.Sd = S;
    this.St = S;

    const mk = (ch, x, y, ws, wi, prev, delay) => {
      const l = {
        ch, id: this.uid++,
        birth: tBase + delay, tb: tBase + delay,
        x, y, tx: x, ty: y, tw: this.mw(ch) * S,
        ws, wi, prev: prev || null, lean: [0, 0]
      };
      if (ch !== ' ') this.gen(l); else l.els = [];
      return l;
    };

    const all = [];
    const baseY = H * 0.46;
    const lh = LH * S;
    lines.forEach((lineWords, k) => {
      const lineText = lineWords.join(' ');
      const lineWidth = Array.from(lineText).reduce((sum, ch) => sum + this.mw(ch), 0) * S;
      let x = W / 2 - lineWidth / 2;
      const y = baseY + (k - (lines.length - 1) / 2) * lh + 0.33 * S;
      let prev = null;
      let wi = 0;
      for (let w = 0; w < lineWords.length; w++) {
        if (w > 0) {
          const sw = this.mw(' ') * S;
          x += sw;
          wi++;
        }
        const word = lineWords[w];
        const ws = Math.floor(this.rand() * 1e9);
        for (let i = 0; i < word.length; i++) {
          const ch = word[i];
          const ww = this.mw(ch) * S;
          const cx = x + ww / 2;
          const dist = Math.abs(cx - W / 2);
          const delay = this.scatter ? 0 : Math.min(1100, dist * 0.55) + k * 90;
          const l = mk(ch, cx, y, ws, wi + i, prev, delay);
          if (this.scatter) {
            l.b = 150 + scatterRand() * 2400;
            l.d = 4700 + all.length * 8;
            l.birth = tBase + l.b;
            l.tb = l.birth;
          }
          all.push(l);
          prev = l;
          x += ww;
        }
      }
    });

    this.letters = all;
  }

  // Scatter preset: random bloom times, then wither, repeating every 6s.
  updateScatter(now) {
    if (this.mode !== 'response' || !this.scatter || !this._scatterAnimate) return;
    if (this._scatterStart == null) this._scatterStart = now;
    const T = 6000;
    const elapsed = now - this._scatterStart;
    if (elapsed < 0) return;
    const cycle = Math.floor(elapsed / T);
    const tt = elapsed - cycle * T;
    const start = this._scatterStart + cycle * T;
    for (const l of this.letters) {
      if (l.ch === ' ') continue;
      l.birth = start + l.b;
      l.tb = l.birth;
      l.dead = tt >= l.d ? start + l.d : null;
    }
  }

  // ---------- measurement ----------
  mw(ch) {
    if (this.cache[ch] != null) return this.cache[ch];
    this.g.font = `700 100px ${this.F}`;
    let w = this.g.measureText(ch).width / 100;
    if (ch === ' ') w *= 1.4;
    return (this.cache[ch] = w);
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

  // ---------- growth (from hmm.html, unchanged) ----------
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

    if (l.topGuide) {
      // HORIZONTAL PRIMARY VINE (top guide only): base growth runs along X axis.
      // Primary runner to the right (overall left->right movement).
      const dirR = (r() - 0.5) * 0.35;
      this.grow(r, E, nid, p, { base: [inX() * 0.3, -0.05 - r() * 0.15], dir: dirR, len: 0.55 + r() * 0.45, d0: 40 + r() * 80, tip: r() < 0.35 ? 'rose' : (r() < 0.6 ? 'fan' : 'leaf') });

      // Secondary runner to the left sometimes for overlap/continuity.
      if (r() < 0.55 * p.dens) {
        this.grow(r, E, nid, p, { base: [inX() * 0.3, -0.08 - r() * 0.2], dir: Math.PI + (r() - 0.5) * 0.35, len: 0.35 + r() * 0.35, d0: 100 + r() * 100, tip: r() < 0.4 ? 'curl' : 'leaf' });
      }

      // Secondary organic branches upward/downward from the horizontal vine.
      const nBranch = 1 + (r() < 0.7 * p.dens ? 1 : 0) + (r() < 0.25 * p.dens ? 1 : 0);
      for (let i = 0; i < nBranch; i++) {
        const up = r() < 0.62;
        const dir = up ? (-Math.PI / 2 + (r() - 0.5) * 0.9) : (Math.PI / 2 + (r() - 0.5) * 0.9);
        this.grow(r, E, nid, p, { base: [inX(), -0.05 - r() * 0.35], dir, len: 0.35 + r() * 0.45, d0: 120 + i * 120 + r() * 80, tip: null });
      }

      // Horizontal bridge to previous letter (visible continuity along top vine).
      if (l.prev && r() < 0.95) {
        const S0 = this.Sd || this.St || 100;
        const px = (l.prev.x - l.x) / S0;
        const py = (l.prev.y - l.y) / S0;
        const a = [inX() * 0.2, -0.10 - r() * 0.25];
        const b = [px + (r() - 0.5) * 0.15, py - 0.10 - r() * 0.25];
        const bulge = (r() < 0.5 ? -1 : 1) * (0.10 + r() * 0.22);
        const dx = b[0] - a[0];
        let P = this.bez(a, [a[0] + dx * 0.2, a[1] + bulge], [b[0] - dx * 0.2, b[1] + bulge * 0.8], b, 40);
        this.grow(r, E, nid, p, { pts: P, len: Math.abs(dx) + Math.abs(bulge) * 0.5, d0: 70 + r() * 60, tip: r() < 0.35 ? 'rose' : (r() < 0.55 ? 'leaf' : 'curl') });
      }

      // Small occasional downward curl near baseline.
      if (r() < 0.25 * p.dens) {
        this.grow(r, E, nid, p, { base: [inX() * 0.4, -0.02], dir: Math.PI / 2 + (r() - 0.5) * 0.5, len: 0.22 + r() * 0.2, d0: 220 + r() * 120, tip: 'curl', depth: 1 });
      }
    } else {
      // Original hmm.html behavior (side guides / normal use).
      const nUp = 1 + (r() < 0.45 * p.dens ? 1 : 0);
      for (let i = 0; i < nUp; i++) {
        this.grow(r, E, nid, p, { base: [inX(), -r() * 0.3], dir: -Math.PI / 2 + p.lean * 0.5 + (r() - 0.5) * 0.7, len: 0.6 + r() * 0.5, d0: 40 + i * 130, tip: l.wi === 0 && i === 0 ? 'rose' : null });
      }
      if (r() < 0.4 * p.dens) this.grow(r, E, nid, p, { base: [inX(), -0.1 - r() * 0.35], dir: Math.PI / 2 + (r() - 0.5) * 0.8, len: 0.35 + r() * 0.35, d0: 160 });
      if (l.prev && r() < p.bridgeP) {
        const S0 = this.Sd || this.St || 100;
        const px = (l.prev.x - l.x) / S0;
        const py = (l.prev.y - l.y) / S0;
        const a = [inX(), -0.05 - r() * 0.55], b = [px + (r() - 0.5) * 0.25, py - 0.05 - r() * 0.55];
        const bulge = (r() < 0.55 ? -1 : 1) * (0.4 + r() * 0.4), dx = b[0] - a[0];
        let P = this.bez(a, [a[0] + dx * 0.15, a[1] + bulge], [b[0] - dx * 0.15, b[1] + bulge * 0.9], b, 40);
        if (r() < 0.45) P = P.slice(0, Math.floor(P.length * (0.7 + r() * 0.2)));
        this.grow(r, E, nid, p, { pts: P, len: Math.abs(dx) + Math.abs(bulge), d0: 90, tip: r() < 0.5 ? 'curl' : r() < 0.5 ? 'leaf' : 'rose' });
      }
      if (l.wi === 0) this.grow(r, E, nid, p, { base: [-w * 0.3, -0.15 - r() * 0.4], dir: Math.PI + (r() - 0.5) * 1.2, len: 0.45 + r() * 0.3, d0: 120, tip: 'curl' });
    }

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
    B.stroke([p, [p[0] + Math.cos(d) * L, p[1] + Math.sin(d) * L]], this.cc.blue, S * 0.0286);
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

  computeIntroEnd() {
    // Trigger when the main horizontal top vine finishes growing, so the
    // invitation starts immediately (side descents may still be finishing).
    let maxT = 0;
    for (const l of this.letters) {
      if (!l.els || !l.topGuide) continue;
      const base = l.birth || 0;
      for (const e of l.els) {
        if (e.t === 'stem') maxT = Math.max(maxT, base + (e.d0 || 0) + (e.dur || 0));
      }
    }
    return maxT;
  }

  maybeDispatchIntroComplete(now) {
    if (this.mode !== 'home') return;
    if (this._introDispatched) return;
    if (!this._introEnd) return;
    if (now < this._introEnd) return;
    this._introDispatched = true;
    window.dispatchEvent(new CustomEvent('gardenIntroComplete'));
  }

  // ---------- render (shared by typing view + poster) ----------
  frame() {
    this.lt = performance.now();
    if (!this.W) return;
    this.updateScatter(this.lt);
    this.paint(this.lt);
    this.maybeDispatchIntroComplete(this.lt);
  }

  paint(now) {
    const g = this.g, d = this.dpr;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, this.W, this.H);
    const B = this.backend(g), st = this.mainState();
    this.render(B, now, st);
  }

  mainState() { return { letters: this.letters, S: this.Sd, C: this.C, boil: CFG.boil, recoil: CFG.recoil, speed: 1, wither: this.mode === 'response' ? 600 : 260, face: true, textBetweenLayers: this.mode === 'response' }; }

  render(B, now, st) {
    const S = st.S, L = st.letters, act = L.filter(l => !l.dead), sp = st.speed || 1;
    this.cc = st.C; this._now = now;
    if (st.face) for (const l of L) {
      let tx = 0, ty = 0;
      const lS = S;
      const lx = l.x != null ? l.x : 0;
      const ly = l.y != null ? l.y : 0;
      if (this.mx != null && !l.dead && l.ch !== ' ') {
        const dx = this.mx - lx, dy = this.my - (ly - lS * 0.6), dist = Math.hypot(dx, dy), reach = Math.max(260, lS * 3.2);
        if (dist < reach && dist > 1) { const w = 1 - dist / reach, s = w * w * (3 - 2 * w); tx = dx / dist * s; ty = dy / dist * s; }
      }
      const c = l.lean || (l.lean = [0, 0]);
      c[0] += (tx - c[0]) * 0.07; c[1] += (ty - c[1]) * 0.07;
    }
    const f = st.boil ? Math.floor(now / 120) : 0, amp = st.boil ? Math.max(0.8, S * 0.01) : 0;
    const kd = l => l.dead ? 1 - this.eo((now - l.dead) / st.wither) : 1;
    const draw = layer => {
      for (const l of L) {
        if (l.ch === ' ' || !l.els) continue;
        const age = (now - l.birth) * sp, kk = kd(l);
        const each = e => { if (e.t === 'stem') this.drawStem(B, e, l, S, age, kk, st, f, amp, layer); else if (e.layer === layer) this.drawEl(B, e, l, S, age, kk, st, f, amp); };
        l.els.forEach(each);
        if (l.endEls) l.endEls.forEach(each);
        const i = act.indexOf(l), nx = i >= 0 ? act[i + 1] : null;
        if (l.tend && (l.dead || !nx || nx.ch === ' ')) {
          let fr = this.eo(((now - l.tb) * sp - 150) / 450);
          if (l.cut != null) fr *= 1 - this.eo((now - l.cut) * sp / 150) * Math.min(0.85, st.recoil / (0.6 * S));
          for (const e of l.tend) this.drawStem(B, e, l, S, age, kk, st, f, amp, layer, fr * kk);
        }
      }
    };
    const drawText = () => {
      for (const l of L) {
        if (l.ch === ' ') continue;
        if (st.textBetweenLayers) {
          // Response text stays readable while the flowers scatter and wither.
          B.text(l.ch, l.x, l.y, S, st.C.text);
        } else if (!l.dead) {
          // Home: invisible guide glyphs stay beneath all botanical artwork.
          B.text(l.ch, l.x, l.y, S, st.C.text);
        }
      }
    };
    if (st.textBetweenLayers) {
      // Response: original hmm.html order (text sits among the flowers).
      draw(0);
      drawText();
      draw(1);
    } else {
      // Home: invisible guide glyphs must stay beneath all botanical artwork.
      drawText();
      draw(0);
      draw(1);
    }
  }

  wpt(st, l, S, x, y) {
    if (l.birth != null && this._now != null) {
      const t = (this._now - l.birth) * (st.speed || 1) / 1000;
      if (t > 0 && t < 2.5) {
        const hh = Math.max(0, (l.y - y) / S), dmp = Math.exp(-t * 3.2), dir = (l.id % 2 ? 1 : -1);
        x += S * 0.07 * hh * dmp * Math.sin(t * 11) * dir;
        y += S * 0.035 * hh * dmp * Math.sin(t * 11 + 1.2);
      }
    }
    if (st.face && l.lean) {
      const hh = Math.min(2.5, Math.max(0, (l.y - y) / S)), f = hh * hh * 0.5 + hh * 0.5;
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
      this.strokeRange(B, P, sg.u0, b, st.C.blue, S * 0.0286 * (e.w || 1));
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

  window.createResponseGarden = function (canvasId, text) {
    return new GuideGarden({
      canvasId: canvasId || 'response-cv',
      mode: 'response',
      text: text || 'I always knew you were gonna say YES!',
      textColor: '#141210',
      scatter: true
    });
  };

  window.addEventListener('DOMContentLoaded', () => { window.gardenScene = new GuideGarden(); });
  if (document.readyState !== 'loading') window.gardenScene = window.gardenScene || new GuideGarden();
})();
