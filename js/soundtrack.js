/* =========================================================
   SOUNDTRACK — cinematic, scene-based music.

   1. Instruments: small Web Audio synthesisers (felt piano, strings, bass,
      soft percussion, bells, plucked guitar via Karplus–Strong). No samples.
   2. Scores: one original composition per scene, written bar by bar.
   3. Engine: one AudioContext, a bus per playing scene, equal-power
      crossfades that can be reversed half-way without a jump, a limiter on
      the master so nothing can clip.
   4. Director: watches the page position, decides the active scene (with a
      dwell time so fast scrolling doesn't trigger a string of changes) and
      tells the engine.
   5. UI: first-visit choice (sound on / browse muted), a small control in the
      bottom-left corner (on/off, volume, current scene, status, credits).

   Browser rules respected: nothing makes a sound until the visitor clicks
   "sound on"; the choice is kept for this browsing session only
   (sessionStorage); the site works the same without audio.
   ========================================================= */
(function () {
  'use strict';
  const CFG = window.SOUNDTRACK;
  if (!CFG) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  /* deterministic random (same music every visit; variation per bar) */
  function rng(seed) {
    let s = (seed * 2654435761) >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }

  /* =======================================================
     1. INSTRUMENTS — each call builds a few nodes for one note and lets them
        disconnect themselves when finished. Every envelope starts and ends at
        zero with a ramp of at least a few milliseconds, so notes never click.
     ======================================================= */
  function Instruments(ctx, lite) {
    this.ctx = ctx; this.lite = lite;
    const n = ctx.sampleRate;
    this.noise = ctx.createBuffer(1, n, n);
    const d = this.noise.getChannelData(0), r = rng(7);
    for (let i = 0; i < n; i++) d[i] = r() * 2 - 1;
    this.plucks = new Map();
  }
  const I = Instruments.prototype;
  I.end = function (node, at) { node.onended = () => { try { node.disconnect(); } catch (e) { /* already */ } }; node.stop(at); };
  I.pan = function (dest, p) {
    if (!p || !this.ctx.createStereoPanner) return dest;
    const sp = this.ctx.createStereoPanner(); sp.pan.value = clamp(p, -1, 1); sp.connect(dest); return sp;
  };

  /* felt piano: a few sine partials, upper ones fade faster */
  I.piano = function (dest, t, m, d, v, o) {
    const ctx = this.ctx, f = mtof(m);
    const out = ctx.createGain();
    out.connect(this.pan(dest, o && o.pan));
    const decay = clamp(3.4 - (m - 48) * .045, .9, 4.2);
    const rel = t + Math.max(d, .03);
    out.gain.value = 0;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(v, t + .007);
    out.gain.setTargetAtTime(0, t + .007, decay / 2.6);
    out.gain.setTargetAtTime(0, rel, .16);
    const stop = rel + 1.1;
    const parts = this.lite ? [[1, 1], [2, .28]] : [[1, 1], [2, .3], [3, .11], [4.02, .045]];
    parts.forEach(([k, a]) => {
      const fk = f * k * (1 + .00035 * k * k);
      if (fk > 11000) return;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.frequency.value = fk;
      g.gain.value = 0; g.gain.setValueAtTime(a, t);
      g.gain.setTargetAtTime(a * .12, t, decay / (2 + k * 1.6));
      osc.connect(g); g.connect(out);
      osc.start(t); this.end(osc, stop);
      osc.addEventListener('ended', () => { try { g.disconnect(); out.disconnect(); } catch (e) { /* */ } });
    });
  };

  /* strings / pad: detuned saws through a low-pass that opens with the swell */
  I.pad = function (dest, t, m, d, v, o) {
    o = o || {};
    const ctx = this.ctx, f = mtof(m);
    const A = Math.min(o.attack != null ? o.attack : 1.6, d * .7), R = o.release != null ? o.release : 2.4;
    const cut = o.cutoff || 1200;
    const out = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = .6;
    lp.frequency.setValueAtTime(cut * .55, t);
    lp.frequency.linearRampToValueAtTime(cut, t + A);
    lp.connect(out); out.connect(this.pan(dest, o.pan));
    out.gain.value = 0;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(v, t + A);
    out.gain.setValueAtTime(v, t + d);
    out.gain.linearRampToValueAtTime(0, t + d + R);
    const det = this.lite ? [-6, 6] : [-9, 0, 8];
    det.forEach(c => {
      const osc = ctx.createOscillator();
      osc.type = o.wave || 'sawtooth'; osc.frequency.value = f; osc.detune.value = c;
      const g = ctx.createGain(); g.gain.value = 1 / det.length;
      osc.connect(g); g.connect(lp);
      osc.start(t); this.end(osc, t + d + R + .05);
      osc.addEventListener('ended', () => { try { g.disconnect(); lp.disconnect(); out.disconnect(); } catch (e) { /* */ } });
    });
  };

  /* bass: sine + a little triangle, low-passed */
  I.bass = function (dest, t, m, d, v) {
    const ctx = this.ctx, f = mtof(m);
    const out = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 380; lp.connect(out); out.connect(dest);
    const R = Math.min(.35, d * .5);
    out.gain.value = 0;
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(v, t + .03);
    out.gain.setValueAtTime(v, t + d - R);
    out.gain.linearRampToValueAtTime(0, t + d);
    [['sine', 1], ['triangle', .35]].forEach(([w, a]) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = w; osc.frequency.value = f; g.gain.value = a;
      osc.connect(g); g.connect(lp); osc.start(t); this.end(osc, t + d + .02);
      osc.addEventListener('ended', () => { try { g.disconnect(); lp.disconnect(); out.disconnect(); } catch (e) { /* */ } });
    });
  };

  /* soft kick / cinematic pulse: sine with a falling pitch */
  I.kick = function (dest, t, v, o) {
    o = o || {};
    const ctx = this.ctx, osc = ctx.createOscillator(), g = ctx.createGain();
    const f0 = o.from || 105, f1 = o.to || 46, len = o.len || .42;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + .11);
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + .004);
    g.gain.setTargetAtTime(0, t + .004, len / 4);
    osc.connect(g); g.connect(dest);
    osc.start(t); this.end(osc, t + len + .1);
    osc.addEventListener('ended', () => { try { g.disconnect(); } catch (e) { /* */ } });
  };

  /* noise-based percussion: shaker (high), tick/clap (band) */
  I.noiseHit = function (dest, t, v, type, freq, q, tau) {
    const ctx = this.ctx, src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise;
    flt.type = type; flt.frequency.value = freq; flt.Q.value = q;
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + .003);
    g.gain.setTargetAtTime(0, t + .003, tau);
    src.connect(flt); flt.connect(g); g.connect(dest);
    src.start(t, (t * 7.31) % .8); this.end(src, t + tau * 8 + .02);
    src.addEventListener('ended', () => { try { flt.disconnect(); g.disconnect(); } catch (e) { /* */ } });
  };
  I.shaker = function (dest, t, v) { this.noiseHit(dest, t, v, 'highpass', 6500, .7, .028); };
  I.tick = function (dest, t, v) { this.noiseHit(dest, t, v, 'bandpass', 1900, 1.4, .02); };
  I.clap = function (dest, t, v) { this.noiseHit(dest, t, v * .7, 'bandpass', 1400, .9, .012); this.noiseHit(dest, t + .012, v, 'bandpass', 1300, .8, .05); };

  /* bell / glass: two-operator FM */
  I.bell = function (dest, t, m, v, o) {
    o = o || {};
    const ctx = this.ctx, f = mtof(m), len = o.len || 1.4;
    const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.frequency.value = f; mod.frequency.value = f * (o.ratio || 3.5);
    mg.gain.value = 0; mg.gain.setValueAtTime(f * (o.index || 1.6), t);
    mg.gain.setTargetAtTime(f * .08, t, len / 6);
    mod.connect(mg); mg.connect(car.frequency);
    g.gain.value = 0;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + .004);
    g.gain.setTargetAtTime(0, t + .004, len / 4.5);
    car.connect(g); g.connect(this.pan(dest, o.pan));
    car.start(t); mod.start(t); this.end(car, t + len + .2); this.end(mod, t + len + .2);
    car.addEventListener('ended', () => { try { mg.disconnect(); g.disconnect(); } catch (e) { /* */ } });
  };

  /* plucked string (Karplus–Strong), rendered once per pitch and cached */
  I.pluckBuffer = function (m) {
    if (this.plucks.has(m)) return this.plucks.get(m);
    const ctx = this.ctx, sr = ctx.sampleRate, f = mtof(m), N = Math.max(2, Math.round(sr / f));
    const len = Math.floor(sr * 1.8), buf = ctx.createBuffer(1, len, sr), out = buf.getChannelData(0);
    const ring = new Float32Array(N), r = rng(m + 11);
    let prev = 0;
    for (let i = 0; i < N; i++) { const x = r() * 2 - 1; prev = prev * .45 + x * .55; ring[i] = prev; }
    const decay = .9968 - Math.max(0, m - 60) * .00004;
    let peak = 0;
    for (let i = 0; i < len; i++) {
      const j = i % N, k = (i + 1) % N;
      const y = ring[j];
      out[i] = y; peak = Math.max(peak, Math.abs(y));
      ring[j] = (y + ring[k]) * .5 * decay;
    }
    const fade = Math.floor(sr * .04);
    for (let i = 0; i < len; i++) {
      let g = 1 / (peak || 1);
      if (i < 48) g *= i / 48;                      // tiny fade-in: no click at the start
      if (i > len - fade) g *= (len - i) / fade;    // fade-out: no click at the end
      out[i] *= g;
    }
    this.plucks.set(m, buf);
    return buf;
  };
  I.pluck = function (dest, t, m, v, o) {
    const ctx = this.ctx, src = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.pluckBuffer(m);
    lp.type = 'lowpass'; lp.frequency.value = (o && o.tone) || 3200;
    g.gain.value = v;
    src.connect(lp); lp.connect(g); g.connect(this.pan(dest, o && o.pan));
    src.start(t); this.end(src, t + 1.8);
    src.addEventListener('ended', () => { try { lp.disconnect(); g.disconnect(); } catch (e) { /* */ } });
  };

  /* low orchestral boom (soft timpani-like) */
  I.boom = function (dest, t, m, v) {
    const ctx = this.ctx, f = mtof(m);
    [[1, 1], [1.5, .35], [2.02, .2]].forEach(([k, a]) => {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.frequency.setValueAtTime(f * k * 1.04, t);
      osc.frequency.exponentialRampToValueAtTime(f * k, t + .12);
      g.gain.value = 0;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * a, t + .012);
      g.gain.setTargetAtTime(0, t + .012, .55 / k);
      osc.connect(g); g.connect(dest); osc.start(t); this.end(osc, t + 3);
      osc.addEventListener('ended', () => { try { g.disconnect(); } catch (e) { /* */ } });
    });
  };

  /* =======================================================
     2. SCORES — original compositions, one per scene.
        bar(P, i, t): schedule bar number i starting at time t.
        P gives the instruments (already routed to the scene's bus),
        P.b = one beat in seconds, P.rand = random seeded by bar number.
     ======================================================= */
  /* note helpers (MIDI): D2=38 A2=45 B2=47 D3=50 G3=55 A3=57 B3=59 D4=62 … */
  const arp = (P, t, notes, pattern, step, v, d) => pattern.forEach((k, j) => { if (k != null) P.piano(t + j * step, notes[k % notes.length] + 12 * Math.floor(k / notes.length), d || step * 2.2, v * (j % 4 === 0 ? 1.15 : 1) * (.9 + P.rand() * .2)); });
  const chordPad = (P, t, notes, d, v, o) => notes.forEach((m, j) => P.pad(t, m, d, v, Object.assign({ pan: (j / Math.max(1, notes.length - 1) - .5) * .5 }, o)));
  const melody = (P, t, line, v, inst) => { let x = 0; line.forEach(([m, len]) => { if (m) (inst || P.piano)(t + x * P.b, m, len * P.b * .95, v * (.92 + P.rand() * .16)); x += len; }); };

  const SCORES = {
    /* A — Opening: mysterious, elegant, expectant. Slow pads, sparse high piano. */
    opening: {
      bpm: 60, beats: 4, reverb: .55,
      chords: [[38, [50, 57, 62, 64, 66]], [35, [47, 54, 57, 62]], [31, [43, 50, 54, 59, 62]], [33, [45, 52, 57, 62, 64]]],
      bar(P, i, t) {
        const S = this, [root, ch] = S.chords[Math.floor(i / 2) % 4], bl = P.b * 4;
        if (i % 2 === 0) { chordPad(P, t, ch, bl * 2, .05, { attack: 3, release: 4, cutoff: 900 }); P.bass(t, root + 12, bl * 2, .1); }
        if (i >= 2 && i % 2 === 0) chordPad(P, t + bl * .5, ch.slice(-2).map(m => m + 12), bl * 1.5, .022, { attack: 2.5, release: 4, cutoff: 2200 });
        const scale = [74, 76, 78, 81, 83, 86];
        const hits = 1 + Math.floor(P.rand() * 3);
        for (let k = 0; k < hits; k++) P.piano(t + Math.floor(P.rand() * 8) * P.b / 2, scale[Math.floor(P.rand() * scale.length)], 3, .055 + P.rand() * .03, { pan: P.rand() - .5 });
      }
    },

    /* Legacy: dignified, steady, trustworthy. Broken-chord piano, strings, bass. */
    legacy: {
      bpm: 72, beats: 4, reverb: .38,
      chords: [[38, [50, 57, 62, 66]], [37, [49, 57, 61, 64]], [35, [47, 54, 59, 62]], [31, [43, 50, 55, 59]],
               [40, [52, 55, 59, 62]], [31, [43, 50, 55, 59]], [33, [45, 52, 57, 62]], [33, [45, 52, 57, 61]]],
      bar(P, i, t) {
        const [root, ch] = this.chords[i % 8], bl = P.b * 4;
        arp(P, t, ch, [0, 1, 2, 3, 2, 1, 2, 3], P.b / 2, .05);
        chordPad(P, t, ch, bl, .04, { attack: 1.4, release: 2, cutoff: 1500 });
        P.bass(t, root, bl, .13);
        if (i >= 8 && i % 2 === 0) melody(P, t, [[ch[3] + 12, 2], [ch[2] + 12, 2]], .05);
      }
    },

    /* B — Family story: tender, a little sad. Simple piano melody, soft strings. */
    family: {
      bpm: 66, beats: 4, reverb: .45,
      chords: [[43, [55, 59, 62, 66]], [42, [54, 57, 62]], [40, [52, 55, 59, 62]], [35, [47, 54, 57, 62]],
               [36, [48, 55, 59, 64]], [35, [47, 55, 59, 62]], [33, [45, 52, 55, 60]], [38, [50, 57, 60, 62]]],
      line: [[[71, 2], [69, 1], [67, 1]], [[69, 3], [66, 1]], [[67, 2], [71, 1], [74, 1]], [[74, 3], [71, 1]],
             [[76, 2], [74, 1], [72, 1]], [[71, 4]], [[72, 1.5], [71, .5], [69, 2]], [[69, 2], [66, 2]]],
      bar(P, i, t) {
        const [root, ch] = this.chords[i % 8], bl = P.b * 4, cyc = Math.floor(i / 8);
        [0, 1, 2, 1].forEach((k, j) => P.piano(t + j * P.b, (k === 0 ? root + 12 : ch[k]), P.b * 1.6, .04));
        chordPad(P, t, ch, bl, .032, { attack: 2.4, release: 3, cutoff: 1100 });
        P.bass(t, root, bl, .07);
        if (i >= 1 && cyc % 3 !== 2) melody(P, t, this.line[i % 8].map(([m, l]) => [m + (cyc % 3 === 1 ? 12 : 0), l]), .075);
      }
    },

    /* C — Risk awareness: calm, rational, mild tension. B pedal, minimal ostinato, pulse. */
    risk: {
      bpm: 80, beats: 4, reverb: .4,
      chords: [[59, 66, 62, 66, 61, 66, 62, 66], [59, 66, 62, 67, 59, 66, 62, 67], [59, 66, 62, 66, 59, 66, 62, 66], [59, 66, 64, 67, 59, 66, 64, 69]],
      pads: [[47, 54, 61, 62], [47, 55, 59, 62, 66], [47, 54, 59, 62], [47, 52, 59, 62, 66]],
      bar(P, i, t) {
        const pat = this.chords[i % 4], bl = P.b * 4;
        pat.forEach((m, j) => P.piano(t + j * P.b / 2, m, P.b * .9, .036 * (j % 2 ? .8 : 1)));
        chordPad(P, t, this.pads[i % 4], bl, .045, { attack: 2.8, release: 3, cutoff: 750 });
        P.bass(t, 35, bl, .09);
        if (i >= 2) for (let k = 0; k < 4; k++) P.kick(t + k * P.b, k === 0 ? .14 : .08, { from: 70, to: 48, len: .5 });
        if (i >= 4 && i % 4 === 3) P.bell(t + P.b * 2, 78, .02, { len: 2.4, ratio: 2, index: .6 });
      }
    },

    /* E — Origami transformation: elegant, airy, electronic sparkle, soft rhythm. */
    origami: {
      bpm: 92, beats: 4, reverb: .35, delay: .22,
      chords: [[43, [55, 59, 62, 66, 69]], [40, [52, 55, 59, 62, 66]], [38, [50, 57, 62, 64, 66]], [45, [57, 61, 64, 66, 71]]],
      bar(P, i, t) {
        const [root, ch] = this.chords[i % 4], bl = P.b * 4, six = P.b / 4;
        chordPad(P, t, ch.slice(0, 4), bl, .03, { attack: 1.2, release: 2, cutoff: 1900 });
        for (let k = 0; k < 16; k++) {
          if (k % 4 === 0 || P.rand() < .42) P.bell(t + k * six, ch[(k * 3 + i) % ch.length] + 12 + (k % 8 === 6 ? 12 : 0), .045, { len: 1.1, pan: Math.sin(k * 1.3) * .5 });
        }
        for (let k = 0; k < 8; k++) P.bass(t + k * P.b / 2, root + 12, P.b * .4, .085);
        if (i >= 2) {
          P.kick(t, .22); P.kick(t + P.b * 2.5, .16);
          for (let k = 0; k < 8; k++) P.shaker(t + k * P.b / 2, k % 2 ? .03 : .018);
          P.tick(t + P.b, .03); P.tick(t + P.b * 3, .03);
        }
      }
    },

    /* D — Protection: reassuring, warm, hopeful, slowly rising. */
    protection: {
      bpm: 70, beats: 4, reverb: .42,
      chords: [[43, [55, 59, 62, 67]], [42, [54, 57, 62, 66]], [40, [52, 55, 59, 62]], [45, [57, 61, 64, 69]],
               [47, [59, 62, 66, 69]], [43, [55, 59, 62, 67]], [45, [57, 62, 66, 69]], [45, [57, 61, 64, 67]]],
      line: [[[74, 2], [76, 1], [78, 1]], [[81, 3], [78, 1]], [[79, 2], [78, 1], [76, 1]], [[76, 4]],
             [[74, 2], [76, 1], [78, 1]], [[83, 2], [81, 2]], [[78, 3], [76, 1]], [[76, 2], [73, 2]]],
      bar(P, i, t) {
        const [root, ch] = this.chords[i % 8], bl = P.b * 4, cyc = Math.floor(i / 8);
        const rise = clamp(i / 24, 0, 1);
        arp(P, t, ch, [0, 1, 2, 3, 4, 3, 2, 1], P.b / 2, .042);
        chordPad(P, t, ch, bl, .03 + rise * .02, { attack: 1.8, release: 2.5, cutoff: 900 + rise * 1300 });
        if (cyc >= 1) P.pad(t, root + 12, bl, .04, { attack: 1, release: 2, cutoff: 700 });
        P.bass(t, root, bl, .12);
        if (cyc >= 1) melody(P, t, this.line[i % 8], .07);
      }
    },

    /* G — Career opportunity: positive, confident, moderate rhythm. I–V–vi–IV. */
    career: {
      bpm: 100, beats: 4, reverb: .28,
      chords: [[38, [62, 66, 69]], [33, [61, 64, 69]], [35, [62, 66, 71]], [31, [62, 67, 71]]],
      line: [[[69, 1], [74, 1], [76, 1], [78, 1]], [[76, 3], [73, 1]], [[74, 1], [78, 1], [83, 1.5], [81, .5]], [[79, 2], [78, 1], [76, 1]]],
      bar(P, i, t) {
        const [root, ch] = this.chords[i % 4], bl = P.b * 4, cyc = Math.floor(i / 4);
        for (let k = 0; k < 8; k++) ch.forEach(m => P.piano(t + k * P.b / 2, m - 12, P.b * .42, (k % 4 === 0 ? .034 : .022)));
        chordPad(P, t, ch.map(m => m - 12), bl, .03, { attack: .8, release: 1.6, cutoff: 2200 });
        for (let k = 0; k < 8; k++) P.bass(t + k * P.b / 2, root, P.b * .42, .1);
        if (cyc >= 1) {
          P.kick(t, .26); P.kick(t + P.b * 2, .22);
          P.clap(t + P.b, .045); P.clap(t + P.b * 3, .045);
          for (let k = 0; k < 8; k++) P.shaker(t + k * P.b / 2, k % 2 ? .026 : .014);
        }
        if (cyc >= 2 && cyc % 4 !== 3) melody(P, t, this.line[i % 4], .06);
      }
    },

    /* F — Team: happy, lively, belonging. Strummed acoustic guitar, claps, glockenspiel. */
    team: {
      bpm: 112, beats: 4, reverb: .24,
      chords: [[38, [50, 57, 62, 66]], [31, [43, 47, 50, 55, 59, 67]], [35, [47, 54, 59, 62, 66]], [33, [45, 52, 57, 61, 64]]],
      line: [[[78, 1], [81, 1], [83, 1], [81, 1]], [[79, 1], [83, 1], [86, 2]], [[78, 1], [74, 1], [71, 2]], [[73, 1], [76, 1], [81, 2]]],
      warm: [50, 57, 62, 66, 43, 47, 55, 59, 67, 54, 45, 52, 61, 64],
      bar(P, i, t) {
        const [root, ch] = this.chords[i % 4], cyc = Math.floor(i / 4);
        const strum = (at, up, v) => (up ? ch.slice().reverse().slice(0, 4) : ch).forEach((m, j) => P.pluck(at + j * .013, m, v * (up ? .7 : 1), { pan: (j / ch.length - .5) * .6 }));
        [[0, 0], [1, 0], [1.5, 1], [2.5, 1], [3, 0], [3.5, 1]].forEach(([b, up]) => strum(t + b * P.b, up, .085));
        P.bass(t, root, P.b * .9, .12); P.bass(t + P.b * 2, root + 7, P.b * .9, .1);
        P.kick(t, .28); P.kick(t + P.b * 2, .24);
        P.clap(t + P.b, .05); P.clap(t + P.b * 3, .05);
        for (let k = 0; k < 8; k++) P.shaker(t + k * P.b / 2, k % 2 ? .028 : .016);
        if (cyc >= 1 && cyc % 2 === 1) melody(P, t, this.line[i % 4], .05, (at, m, d, v) => P.bell(at, m, v, { len: .9, ratio: 3.5, index: 1 }));
      }
    },

    /* H — Final call: warm, hopeful, encouraging. 16-bar build, 8-bar gentle resolution. */
    finale: {
      bpm: 68, beats: 4, reverb: .5,
      chords: [[35, [59, 62, 66]], [31, [59, 62, 67]], [38, [62, 66, 69]], [33, [61, 64, 69]],
               [35, [59, 62, 66]], [31, [59, 62, 67]], [42, [62, 66, 69]], [33, [61, 64, 69]],
               [38, [62, 66, 69]], [38, [59, 62, 67]], [38, [62, 66, 69]], [38, [62, 64, 69]]],
      line: [[[78, 2], [74, 1], [71, 1]], [[74, 3], [71, 1]], [[69, 2], [74, 1], [78, 1]], [[76, 4]],
             [[78, 2], [81, 1], [83, 1]], [[83, 2], [81, 1], [79, 1]], [[78, 2], [76, 1], [74, 1]], [[76, 2], [73, 2]],
             [[69, 1], [74, 1], [78, 1], [81, 1]], [[71, 1], [74, 1], [78, 1], [79, 1]], [[78, 4]], [[76, 2], [74, 2]]],
      bar(P, i, t) {
        const k = i % 24, bl = P.b * 4;
        const idx = k < 16 ? k % 8 : 8 + (k - 16) % 4;
        const [root, ch] = this.chords[idx];
        const build = k < 16 ? k / 15 : 1 - (k - 16) / 10;
        chordPad(P, t, ch.map(m => m - 12), bl, .03 + build * .03, { attack: 2, release: 3, cutoff: 900 + build * 1600 });
        if (k >= 8 && k < 16) chordPad(P, t, ch, bl, .018 + build * .015, { attack: 2, release: 3, cutoff: 2400 });
        P.bass(t, root, bl, .11 + build * .04);
        [0, 1, 2, 1].forEach((n, j) => P.piano(t + j * P.b, (n === 0 ? root + 24 : ch[n] - 12), P.b * 1.8, .035));
        melody(P, t, this.line[idx].map(([m, l]) => [m + (k >= 8 && k < 16 ? 12 : 0), l]), .07);
        if (k === 7) P.boom(t + P.b * 2, 38, .2);
        if (k === 15) P.boom(t, 38, .26);
      }
    }
  };

  /* =======================================================
     3. ENGINE
     ======================================================= */
  function makeImpulse(ctx, secs, decay) {
    const sr = ctx.sampleRate, len = Math.floor(sr * secs), buf = ctx.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c), r = rng(c + 3);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const x = (r() * 2 - 1) * Math.pow(1 - i / len, decay);
        const a = .85 - .65 * (i / len);       // the tail darkens as it decays
        lp += a * (x - lp);
        d[i] = i < sr * .012 ? 0 : lp;         // 12 ms pre-delay
      }
    }
    return buf;
  }

  /* equal-power curve between two gains (sin/cos shape); can start from any value */
  function fadeCurve(from, to, n) {
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1);
      c[i] = to >= from ? from + (to - from) * Math.sin(x * Math.PI / 2) : to + (from - to) * Math.cos(x * Math.PI / 2);
    }
    return c;
  }

  function Engine(ctx, opts) {
    opts = opts || {};
    this.ctx = ctx;
    this.lite = !!opts.lite;
    this.ins = new Instruments(ctx, this.lite);
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -10; this.limiter.knee.value = 6; this.limiter.ratio.value = 12;
    this.limiter.attack.value = .004; this.limiter.release.value = .25;
    this.master = ctx.createGain(); this.master.gain.value = opts.volume != null ? opts.volume : 0;
    this.bus = ctx.createGain();
    this.bus.connect(this.master); this.master.connect(this.limiter); this.limiter.connect(ctx.destination);
    // reverb (convolver; in lite mode a cheap feedback delay instead)
    this.revIn = ctx.createGain();
    if (!this.lite) {
      const conv = ctx.createConvolver(); conv.buffer = makeImpulse(ctx, 3.2, 2.4);
      const ret = ctx.createGain(); ret.gain.value = .9;
      this.revIn.connect(conv); conv.connect(ret); ret.connect(this.bus);
    } else {
      const dl = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
      dl.delayTime.value = .19; fb.gain.value = .45; lp.type = 'lowpass'; lp.frequency.value = 2200;
      this.revIn.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(this.bus);
    }
    // stereo echo (used by the origami score)
    this.dlyIn = ctx.createGain();
    const dL = ctx.createDelay(2), fb = ctx.createGain(), tone = ctx.createBiquadFilter();
    dL.delayTime.value = .49; fb.gain.value = .33; tone.type = 'lowpass'; tone.frequency.value = 3000;
    this.dlyIn.connect(dL); dL.connect(tone); tone.connect(fb); fb.connect(dL); tone.connect(this.bus);
    this.players = [];          // at most 2 audible (one fading in, one fading out)
    this.positions = {};        // scene id → bar to resume from
    this.buffers = new Map();   // decoded files (small LRU)
    this.log = [];
    this.target = null;
    this.onstatus = () => {};
  }
  const E = Engine.prototype;
  E.now = function () { return this.ctx.currentTime; };

  E.setVolume = function (v, tau) { const g = this.master.gain, t = this.now(); g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(v, t, tau || .08); };

  /* ---------- player: one scene's music on its own bus ---------- */
  function Player(engine, scene, trackKey) {
    const ctx = engine.ctx;
    this.E = engine; this.scene = scene; this.id = scene.id;
    this.track = CFG.TRACKS[trackKey] || CFG.TRACKS[scene.track];
    this.score = this.track.kind === 'file' ? null : SCORES[this.track.score];
    this.out = ctx.createGain(); this.out.gain.value = 0;
    this.out.connect(engine.bus);
    this.sends = [];
    const sc = this.score || {};
    const send = (dest, amt) => { if (!amt) return; const g = ctx.createGain(); g.gain.value = amt; this.out.connect(g); g.connect(dest); this.sends.push(g); };
    send(engine.revIn, sc.reverb); send(engine.dlyIn, sc.delay);
    this.env = { t0: 0, v0: 0, t1: 0, v1: 0, curve: null };
    this.bar = scene.position === 'resume' ? (engine.positions[scene.id] || 0) : 0;
    this.next = 0; this.pumping = false; this.dead = false;
    const ins = engine.ins, dest = this.out;
    const r = { f: Math.random };
    this.api = {
      b: sc.bpm ? 60 / sc.bpm : .5,
      rand: () => r.f(),
      piano: (t, m, d, v, o) => ins.piano(dest, t, m, d, v, o),
      pad: (t, m, d, v, o) => ins.pad(dest, t, m, d, v, o),
      bass: (t, m, d, v) => ins.bass(dest, t, m, d, v),
      kick: (t, v, o) => ins.kick(dest, t, v, o),
      shaker: (t, v) => ins.shaker(dest, t, v),
      tick: (t, v) => ins.tick(dest, t, v),
      clap: (t, v) => ins.clap(dest, t, v),
      bell: (t, m, v, o) => ins.bell(dest, t, m, v, o),
      pluck: (t, m, v, o) => ins.pluck(dest, t, m, v, o),
      boom: (t, m, v) => ins.boom(dest, t, m, v)
    };
    this._rng = r;
  }
  const P = Player.prototype;
  P.valueAt = function (t) {
    const e = this.env;
    if (!e.curve || t >= e.t1) return t >= e.t1 ? e.v1 : e.v0;
    if (t <= e.t0) return e.v0;
    const x = (t - e.t0) / (e.t1 - e.t0), c = e.curve, f = x * (c.length - 1), i = Math.floor(f);
    return c[i] + (c[Math.min(c.length - 1, i + 1)] - c[i]) * (f - i);
  };
  /* fade to v over dur seconds, starting after `delay`. Safe to call mid-fade:
     the gain continues from its current value, so a reversal never jumps. */
  P.fadeTo = function (v, dur, delay) {
    const g = this.out.gain, now = this.E.now(), start = now + .01 + (delay || 0);
    const cur = this.valueAt(now);
    g.cancelScheduledValues(now);
    g.setValueAtTime(cur, now);
    if (delay) g.setValueAtTime(cur, start - .005);
    dur = Math.max(.05, dur);
    let curve = fadeCurve(cur, v, 64);
    try { g.setValueCurveAtTime(curve, start, dur); }
    catch (e) {                                   // very old engines: plain ramp
      curve = new Float32Array([cur, v]);
      g.cancelScheduledValues(now); g.setValueAtTime(cur, now); g.linearRampToValueAtTime(v, start + dur);
    }
    this.env = { t0: start, v0: cur, t1: start + dur, v1: v, curve };
    this.target = v;
  };
  P.start = function (at) { this.next = at; this.pumping = true; };
  P.pump = function (until) {
    if (!this.pumping || !this.score) return;
    const barLen = this.api.b * this.score.beats;
    let guard = 0;
    while (this.next < until && guard++ < 8) {
      this._rng.f = rng((this.bar + 1) * 7919 + this.id.length * 104729);
      try { this.score.bar(this.api, this.bar, this.next); } catch (e) { console.warn('[soundtrack] score error', this.id, e); this.pumping = false; return; }
      this.next += barLen; this.bar++;
    }
  };
  P.stop = function () {
    this.pumping = false; this.dead = true;
    if (this.scene.position === 'resume') this.E.positions[this.id] = this.bar;
    try { this.out.disconnect(); this.sends.forEach(s => s.disconnect()); } catch (e) { /* */ }
    if (this.src) { try { this.src.stop(); } catch (e) { /* */ } }
  };

  /* file player: same interface, loops a decoded buffer seamlessly */
  P.startFile = function (buffer, at) {
    const ctx = this.E.ctx, src = ctx.createBufferSource(), tr = this.track;
    src.buffer = buffer; src.loop = true;
    if (tr.loopStart) src.loopStart = tr.loopStart;
    if (tr.loopEnd) src.loopEnd = tr.loopEnd;
    const loopLen = (tr.loopEnd || buffer.duration) - (tr.loopStart || 0);
    const from = this.scene.position === 'resume' ? (this.E.positions[this.id + ':t'] || 0) % buffer.duration : 0;
    src.connect(this.out); src.start(at, from);
    this.src = src; this.fileStart = at - from; this.loopLen = loopLen;
    const stop = this.stop;
    this.stop = () => { this.E.positions[this.id + ':t'] = Math.max(0, this.E.now() - this.fileStart); stop.call(this); };
  };

  E.loadFile = function (src) {
    if (this.buffers.has(src)) return this.buffers.get(src);
    const p = fetch(src).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(ab => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)));
    this.buffers.set(src, p);
    p.catch(() => this.buffers.delete(src));
    while (this.buffers.size > 3) this.buffers.delete(this.buffers.keys().next().value);   // keep memory small
    return p;
  };

  /* prepare the next scene ahead of time (decode file / build pluck tables) */
  E.preload = function (scene) {
    if (!scene) return;
    const tr = CFG.TRACKS[scene.track];
    if (!tr) return;
    if (tr.kind === 'file') this.loadFile(tr.src).catch(() => {});
    else if (tr.score === 'team') SCORES.team.warm.forEach(m => this.ins.pluckBuffer(m));
  };

  /* switch to a scene (null = silence). Handles reversal and rapid changes. */
  E.go = function (scene) {
    const now = this.now();
    const prevId = this.target ? this.target.id : null;
    this.target = scene || null;
    this.log.push({ t: +now.toFixed(2), from: prevId, to: scene ? scene.id : null });
    const prev = prevId && CFG.scenes.find(s => s.id === prevId);
    const out = prev ? prev.fadeOut : 3;
    // everything that is not the new scene fades out
    this.players.forEach(p => { if ((!scene || p.id !== scene.id) && p.target !== 0) p.fadeTo(0, out); });
    // at most two scenes may sound together (the one leaving and the one arriving):
    // older tails are shortened to 0.6 s and the new scene waits for them
    const others = this.players.filter(p => !p.dead && (!scene || p.id !== scene.id) && (p.target > 0 || p.valueAt(now) > .001))
      .sort((a, b) => b.env.t0 - a.env.t0);
    let room = 0;
    others.slice(1).forEach(p => { if (p.env.t1 - now > .6) p.fadeTo(0, .6); room = Math.max(room, p.env.t1 - now); });
    if (!scene) return;
    let pl = this.players.find(p => p.id === scene.id && !p.dead);
    if (pl) {                                     // came back while it was fading out: turn it around, no restart
      pl.fadeTo(scene.volume, scene.fadeIn, room);
      this.players = this.players.filter(p => p !== pl).concat(pl);
      return;
    }
    const tr = CFG.TRACKS[scene.track];
    if (!tr) return;
    const delay = Math.max(room, !prev ? 0 : scene.transition === 'sequential' ? out : scene.transition === 'overlap' ? out * .4 : 0);
    const begin = (trackKey, buffer) => {
      if (this.target !== scene) return;          // the visitor moved on while loading
      pl = new Player(this, scene, trackKey);
      this.players.push(pl);
      const at = this.now() + .05 + delay;
      if (buffer) pl.startFile(buffer, at); else pl.start(at);
      pl.fadeTo(scene.volume, scene.fadeIn, delay);
      this.pump();
    };
    if (tr.kind === 'file') {
      this.onstatus('loading');
      this.loadFile(tr.src).then(buf => { this.onstatus('ok'); begin(scene.track, buf); })
        .catch(err => { console.warn('[soundtrack] could not load', tr.src, err); this.onstatus('fallback'); if (tr.fallback) begin(tr.fallback); });
    } else begin(scene.track);
  };

  /* scheduler tick: write notes ~1.6 s ahead, drop scenes that have faded out */
  E.pump = function (until) {
    const now = this.now();
    until = until != null ? until : now + 1.6;
    this.players.forEach(p => {
      if (p.target === 0 && now > p.env.t1 + .1) p.stop();
      else p.pump(until);
    });
    this.players = this.players.filter(p => !p.dead);
  };
  E.state = function () {
    const now = this.now();
    return { time: +now.toFixed(2), target: this.target && this.target.id, players: this.players.map(p => ({ id: p.id, gain: +p.valueAt(now).toFixed(3), to: p.target, bar: p.bar })), log: this.log.slice(-30) };
  };

  /* =======================================================
     4. DIRECTOR — which scene is on screen
     ======================================================= */
  const scenes = CFG.scenes;
  function storyProgress() {
    const el = document.getElementById('story');
    if (!el) return 0;
    const r = el.getBoundingClientRect(), total = r.height - innerHeight;
    return total > 0 ? clamp(-r.top / total, 0, 1) : 0;
  }
  function sceneAt() {
    const probe = innerHeight * .5;
    let sec = null;
    document.querySelectorAll('[data-section]').forEach(s => { const r = s.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) sec = s; });
    if (!sec) return null;
    const id = sec.id, p = id === 'why' ? storyProgress() : null;
    return scenes.find(s => s.where.sections.includes(id) && (p == null || !s.where.story || (p >= s.where.story[0] && p < s.where.story[1]))) || null;
  }

  /* =======================================================
     5. UI + wiring
     ======================================================= */
  const TXT = {
    vi: {
      introK: 'Nhạc phim · Cinematic soundtrack', introT: 'Bắt đầu trải nghiệm',
      introD: 'Mỗi chương của trang có một bản nhạc riêng, đổi theo câu chuyện khi bạn cuộn. Bạn có thể tắt bất cứ lúc nào ở góc dưới bên phải.',
      on: 'Bật âm thanh', off: 'Tắt âm thanh', panel: 'Nhạc nền', now: 'Đang ở', vol: 'Âm lượng',
      turnOn: 'Bật nhạc', turnOff: 'Tắt nhạc', credits: 'Bản nhạc & bản quyền', btn: 'Nhạc nền — bật/tắt và âm lượng',
      st: { playing: 'Đang phát', muted: 'Đã tắt nhạc', loading: 'Đang tải…', unsupported: 'Trình duyệt này không hỗ trợ âm thanh', fallback: 'Không tải được tệp nhạc — dùng bản nhạc dự phòng', resume: 'Nhấn “Bật nhạc” để tiếp tục', waiting: 'Chạm vào trang để nghe nhạc', silent: 'Đoạn này không có nhạc', blocked: 'Trình duyệt chưa cho phát — nhấn “Bật nhạc” lần nữa' },
      orig: 'Sáng tác gốc cho trang này · tổng hợp trực tiếp trong trình duyệt, không dùng bản ghi hay mẫu âm thanh của bên thứ ba · được dùng thương mại'
    },
    zh: {
      introK: '電影式配樂 · Cinematic soundtrack', introT: '開啟沉浸式體驗',
      introD: '每一個篇章都有專屬配樂，會隨著你滑動、跟著故事轉換。可隨時在右下角關閉。',
      on: '開啟音樂', off: '靜音瀏覽', panel: '配樂', now: '目前場景', vol: '音量',
      turnOn: '開啟音樂', turnOff: '關閉音樂', credits: '曲目與授權', btn: '配樂：開關與音量',
      st: { playing: '播放中', muted: '已靜音', loading: '載入中…', unsupported: '此瀏覽器不支援音訊', fallback: '音樂檔載入失敗，改用內建配樂', resume: '按「開啟音樂」繼續播放', waiting: '點一下畫面即開始播放音樂', silent: '此段沒有配樂', blocked: '瀏覽器尚未允許播放，請再按一次「開啟音樂」' },
      orig: '本站原創配樂・於瀏覽器即時合成，未使用任何第三方錄音或取樣・可商業使用'
    }
  };
  const T = () => TXT[window.LANG === 'zh' ? 'zh' : 'vi'];
  const KEY = 'cathay-soundtrack';
  const saved = (() => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })();
  const st = {
    choice: saved.choice || null,        // 'on' | 'off' | null (not asked yet)
    vol: saved.vol != null ? saved.vol : .7,
    playing: false, status: 'muted', active: null, pending: null, pendingAt: 0, timer: 0
  };
  const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify({ choice: st.choice, vol: st.vol })); } catch (e) { /* private mode */ } };
  let engine = null, ctx = null, pumpTimer = 0;
  const supported = !!AC;

  function lite() {
    const c = navigator.connection;
    return (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) || !!(c && c.saveData);
  }
  /* must run inside the click handler (browser autoplay rule) */
  function ensureEngine() {
    if (engine) return true;
    if (!supported) return false;
    try {
      ctx = new AC({ latencyHint: 'playback' });
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* Safari only */ }
      engine = new Engine(ctx, { lite: lite(), volume: 0 });
      engine.onstatus = s => { if (s === 'loading') setStatus('loading'); else if (s === 'fallback') setStatus('fallback'); else if (st.playing) setStatus('playing'); };
      return true;
    } catch (e) { console.warn('[soundtrack] audio unavailable', e); engine = null; return false; }
  }
  const curve = v => v * v;   // perceptual volume

  function play() {
    if (!ensureEngine()) { setStatus('unsupported'); return; }
    st.choice = 'on'; save();
    const go = () => {
      if (st.playing || st.choice === 'off') return;           // already started by an earlier attempt / switched off meanwhile
      if (ctx.state !== 'running') { setStatus(autoArmed ? 'waiting' : 'blocked'); return; }
      disarm();
      st.playing = true;
      engine.setVolume(curve(st.vol), .12);
      if (!pumpTimer) pumpTimer = setInterval(() => engine.pump(), 250);
      st.active = sceneAt();
      st.pending = st.active;
      engine.go(st.active && st.active.enabled ? st.active : null);
      engine.preload(nextScene(st.active));
      setStatus(st.active && st.active.enabled ? 'playing' : 'silent');
    };
    ctx.resume().then(go, go);
    renderPanel();
  }
  function mute(remember) {
    disarm();
    if (remember !== false) { st.choice = 'off'; save(); }
    st.playing = false;
    if (engine) {
      engine.setVolume(0, .15);
      const c = ctx;
      setTimeout(() => { if (!st.playing && c.state === 'running') { engine.go(null); engine.players.forEach(p => p.stop()); engine.players = []; engine.target = null; c.suspend(); clearInterval(pumpTimer); pumpTimer = 0; } }, 900);
    }
    setStatus('muted');
    renderPanel();
  }
  /* auto start: try now; if the browser refuses, start on the first interaction */
  let autoArmed = false;
  const AUTO_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
  function kick(e) {
    if (st.choice === 'off' || st.playing) { disarm(); return; }
    if (e && e.target && e.target.closest && e.target.closest('.snd-toggle')) return;   // the panel's own switch decides
    play();
  }
  function arm() {
    if (!supported || autoArmed) return;
    autoArmed = true;
    AUTO_EVENTS.forEach(n => addEventListener(n, kick, true));
    setStatus('waiting');
    kick();
  }
  function disarm() { if (!autoArmed) return; autoArmed = false; AUTO_EVENTS.forEach(n => removeEventListener(n, kick, true)); }
  function nextScene(s) { const i = scenes.indexOf(s); return i >= 0 ? scenes[i + 1] : null; }

  /* ---------- scene changes follow the page, with a dwell time ---------- */
  function check() {
    st.timer = 0;
    const s = sceneAt();
    const now = performance.now();
    if (s !== st.pending) { st.pending = s; st.pendingAt = now; }
    if (st.pending === st.active) return;
    const wait = CFG.dwellMs - (now - st.pendingAt);
    if (wait > 0) { st.timer = setTimeout(check, wait + 20); return; }
    st.active = st.pending;
    renderPanel();
    if (st.playing && engine) {
      engine.go(st.active && st.active.enabled ? st.active : null);
      engine.preload(nextScene(st.active));
      setStatus(st.active && st.active.enabled ? 'playing' : 'silent');
    }
  }
  let raf = 0;
  const onScroll = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!st.timer) check(); else { const s = sceneAt(); if (s !== st.pending) { st.pending = s; st.pendingAt = performance.now(); } } }); };

  /* ---------- DOM ---------- */
  let root, intro, btn, panel;
  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function build() {
    root = el('div', 'snd' + (reduced ? ' snd-reduced' : ''));
    root.id = 'soundtrack';
    btn = el('button', 'snd-btn', '<span class="snd-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="snd-label"></span>');
    btn.type = 'button'; btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'snd-panel');
    panel = el('div', 'snd-panel');
    panel.id = 'snd-panel'; panel.hidden = true; panel.setAttribute('role', 'group');
    root.append(panel, btn);
    document.body.appendChild(root);
    btn.addEventListener('click', () => { const open = panel.hidden; panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) renderPanel(); });
    panel.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'toggle') { if (st.playing) mute(); else { st.choice = 'on'; play(); } }
    });
    panel.addEventListener('input', e => {
      if (!e.target.matches('.snd-vol input')) return;
      st.vol = +e.target.value / 100; save();
      if (engine && st.playing) engine.setVolume(curve(st.vol), .06);
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
    document.addEventListener('click', e => { if (!panel.hidden && !root.contains(e.target)) { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });

    if (CFG.startMode === 'ask' && !st.choice && supported) {
      intro = el('div', 'snd-intro');
      intro.setAttribute('role', 'dialog'); intro.setAttribute('aria-modal', 'false');
      intro.setAttribute('aria-labelledby', 'snd-intro-t'); intro.setAttribute('aria-describedby', 'snd-intro-d');
      const skip = document.querySelector('.skip');
      (skip ? skip.after(intro) : document.body.prepend(intro));
      intro.addEventListener('click', e => {
        const b = e.target.closest('[data-choice]'); if (!b) return;
        closeIntro();
        if (b.dataset.choice === 'on') play(); else mute();
      });
      intro.addEventListener('keydown', e => { if (e.key === 'Escape') { closeIntro(); mute(); } });
      renderIntro();
      setTimeout(() => intro && intro.classList.add('show'), reduced ? 0 : 900);
      const away = () => { if (intro && scrollY > innerHeight * 1.5) { closeIntro(); removeEventListener('scroll', away); } };
      addEventListener('scroll', away, { passive: true });
    }
    if (!supported) setStatus('unsupported');
    else if (CFG.startMode === 'auto' && st.choice !== 'off') setTimeout(arm, 0);
    else setStatus(st.choice === 'on' ? 'resume' : 'muted');
    /* the chat assistant (when the API is running) also lives bottom-right: sit above it */
    let tries = 0;
    const chat = setInterval(() => { const c = document.getElementById('cathay-chat'); root.classList.toggle('with-chat', !!c && c.style.display !== 'none'); if (++tries > 20) clearInterval(chat); }, 500);
  }
  function closeIntro() { if (!intro) return; const n = intro; intro = null; n.classList.remove('show'); setTimeout(() => n.remove(), 450); }
  function renderIntro() {
    if (!intro) return;
    const x = T();
    intro.innerHTML = `<div class="snd-intro-card"><p class="snd-k">${esc(x.introK)}</p><h2 id="snd-intro-t">${esc(x.introT)}</h2><p id="snd-intro-d">${esc(x.introD)}</p>
      <div class="snd-intro-btns"><button type="button" class="snd-choice on" data-choice="on"><span class="snd-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>${esc(x.on)}</button><button type="button" class="snd-choice off" data-choice="off">${esc(x.off)}</button></div></div>`;
  }
  function credits() {
    const used = [...new Set(scenes.filter(s => s.enabled).map(s => s.track))];
    return used.map(k => {
      const tr = CFG.TRACKS[k]; if (!tr) return '';
      const who = tr.kind === 'file' ? `${esc(tr.creator || '?')} · ${esc(tr.license || '?')}` : esc(T().orig);
      const sc = scenes.find(s => s.track === k);
      return `<li><b>${esc(tr.title)}</b><span>${esc(window.L ? L(sc.name) : sc.name.vi)}</span><small>${who}</small></li>`;
    }).join('');
  }
  /* panel markup is rebuilt only on open / language change; scene and status
     updates change text in place (so a volume drag is never interrupted) */
  function buildPanel() {
    const x = T();
    panel.setAttribute('aria-label', x.panel);
    panel.innerHTML = `<p class="snd-k">${esc(x.panel)} · SOUNDTRACK</p>
      <p class="snd-scene"><span>${esc(x.now)}</span><b></b><small></small></p>
      <p class="snd-status" aria-live="polite"></p>
      <button type="button" class="snd-toggle" data-act="toggle" ${supported ? '' : 'disabled'}></button>
      <label class="snd-vol" for="snd-vol-in"><span>${esc(x.vol)}</span><input id="snd-vol-in" type="range" min="0" max="100" step="1" value="${Math.round(st.vol * 100)}"></label>
      <details class="snd-credits"><summary>${esc(x.credits)}</summary><ul>${credits()}</ul></details>`;
    panel.dataset.lang = window.LANG;
  }
  function renderPanel() {
    if (!panel) return;
    const x = T(), s = st.active;
    btn.setAttribute('aria-label', x.btn);
    btn.querySelector('.snd-label').textContent = s && st.playing ? L(s.name) : st.status === 'waiting' ? x.st.waiting : x.panel;
    root.classList.toggle('is-playing', st.playing && st.status !== 'silent');
    if (panel.hidden) return;
    if (panel.dataset.lang !== window.LANG || !panel.firstChild) buildPanel();
    panel.querySelector('.snd-scene b').textContent = s ? L(s.name) : '—';
    panel.querySelector('.snd-scene small').textContent = s ? L(s.mood) : '';
    panel.querySelector('.snd-status').textContent = x.st[st.status] || '';
    const tg = panel.querySelector('.snd-toggle');
    tg.textContent = st.playing ? x.turnOff : x.turnOn;
    tg.setAttribute('aria-pressed', String(st.playing));
  }
  function setStatus(s) {
    st.status = s;
    if (!panel) return;
    root.classList.toggle('is-loading', s === 'loading');
    root.classList.toggle('is-waiting', s === 'waiting');
    renderPanel();
  }

  function init() {
    build();
    st.active = sceneAt(); st.pending = st.active;
    renderPanel();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    addEventListener('load', onScroll);
    document.addEventListener('langchange', () => { renderIntro(); renderPanel(); });
    document.addEventListener('visibilitychange', () => {
      if (!engine || !st.playing) return;
      if (document.hidden) { engine.setVolume(0, .1); setTimeout(() => { if (document.hidden) ctx.suspend(); }, 500); }
      else ctx.resume().then(() => engine.setVolume(curve(st.vol), .2));
    });
  }

  /* exposed for the test suite and for debugging in the console */
  window.Soundtrack = {
    Engine, SCORES, CFG,
    state: () => ({ choice: st.choice, playing: st.playing, status: st.status, active: st.active && st.active.id, pending: st.pending && st.pending.id, audio: ctx ? ctx.state : 'none', engine: engine ? engine.state() : null }),
    sceneAt: () => { const s = sceneAt(); return s && s.id; },
    play, mute
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
