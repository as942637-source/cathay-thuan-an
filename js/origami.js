/* =========================================================
   ORIGAMI STORYTELLING — hand-built SVG paper figures, scrubbed by scroll.
   Every element is a flat polygon with a light and a dark facet (the fold).
   State is a pure function of scroll progress p (0..1), so scrolling back
   plays the film backwards and nothing ever locks the page.

   Story A  #story   "Why does a family need insurance?"  — 5 scenes
   Story B  #age-scroller  "Your age doesn't define your future" — 5 stages
   ========================================================= */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const { clamp, lerp, seg, ease, mixHex, ramp, hash } = window.M;

  /* ---------- tiny SVG kit ---------- */
  function E(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  const pts = a => a.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  const poly = (a, fill, parent, extra) => E('polygon', Object.assign({ points: pts(a), fill }, extra || {}), parent);
  /* transform: move to (x,y), then rotate/scale around local origin (ox,oy) */
  function tf(el, o) {
    const ox = o.ox || 0, oy = o.oy || 0, sx = o.sx == null ? 1 : o.sx, sy = o.sy == null ? sx : o.sy;
    const s = `translate(${(o.x || 0).toFixed(2)} ${(o.y || 0).toFixed(2)}) translate(${ox} ${oy}) rotate(${(o.r || 0).toFixed(2)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(${-ox} ${-oy})`;
    if (el._tf !== s) { el.setAttribute('transform', s); el._tf = s; }
  }
  function op(el, v) { const s = clamp(v).toFixed(3); if (el._op !== s) { el.setAttribute('opacity', s); el._op = s; } }
  function fill(el, c) { if (el._fill !== c) { el.setAttribute('fill', c); el._fill = c; } }
  const dark = (h, k = .22) => mixHex(h, '#0b1a17', k);
  const C = { paper: '#FBF8F1', paper2: '#EDE5D3', gold: '#C9AA70', goldHi: '#E6CF9B', goldLo: '#9C7F47', emerald: '#0E4A3E', emerald2: '#063F35', ink: '#10201C', skin: '#F2E0C8', skin2: '#DEC6A7', hair: '#3B2B22' };

  /* ---------- origami person ----------
     kind: 'man' | 'woman' | 'child'. Feet at local (0,0), height H. */
  function person(parent, kind, H, col, col2) {
    const g = E('g', null, parent);
    const inner = E('g', { class: 'og-bob', style: `animation-delay:${(-hash(H + col.length) * 3).toFixed(2)}s` }, g);
    const facets = [];
    const P = (a, tone) => { const n = poly(a, '#999', inner); n._tone = tone; facets.push(n); return n; };
    const child = kind === 'child';
    const hr = child ? H * .12 : H * .085, hy = -H + hr * 1.1;
    const y0 = child ? -H * .64 : -H * .72;
    let w0, armY;
    if (kind === 'woman') {
      const yh = -H * .17, wh = H * .25; w0 = H * .12; armY = y0 + H * .03;
      P([[-H * .08, yh], [-H * .025, yh], [-H * .035, 0], [-H * .09, 0]], 'd');
      P([[H * .025, yh], [H * .08, yh], [H * .09, 0], [H * .035, 0]], 'd');
      P([[0, y0], [-w0, y0 + H * .03], [-wh, yh], [0, yh]], 'l');
      P([[0, y0], [w0, y0 + H * .03], [wh, yh], [0, yh]], 'd');
    } else {
      const y1 = child ? -H * .3 : -H * .34, w1 = H * .13; w0 = child ? H * .17 : H * .2; armY = y0 + H * .04;
      P([[-w1, y1], [0, y1], [-H * .025, 0], [-H * .12, 0]], 'd');
      P([[0, y1], [w1, y1], [H * .12, 0], [H * .025, 0]], 'l');
      P([[0, y0], [-w0, y0 + H * .04], [-w1, y1], [0, y1]], 'l');
      P([[0, y0], [w0, y0 + H * .04], [w1, y1], [0, y1]], 'd');
    }
    const tie = poly([[0, y0 + 1], [-H * .025, y0 + H * .1], [0, y0 + H * .24], [H * .025, y0 + H * .1]], C.gold, inner, { opacity: 0 });
    // arms (rotatable around shoulders)
    const armL = E('g', { transform: `translate(${-w0} ${armY})` }, inner);
    const armR = E('g', { transform: `translate(${w0} ${armY})` }, inner);
    const al = poly([[0, 0], [-H * .07, H * .3], [H * .015, H * .31]], '#999', armL); al._tone = 'd'; facets.push(al);
    const ar = poly([[0, 0], [H * .07, H * .3], [-H * .015, H * .31]], '#999', armR); ar._tone = 'l'; facets.push(ar);
    // hair + head
    if (kind === 'woman') poly([[-hr * 1.15, hy - hr * .2], [0, hy - hr * 1.45], [hr * 1.15, hy - hr * .2], [hr * 1.25, hy + hr * 1.5], [-hr * 1.25, hy + hr * 1.5]], C.hair, inner);
    poly([[0, hy - hr * 1.15], [-hr * .95, hy - hr * .4], [-hr * .8, hy + hr * .75], [0, hy + hr * 1.05]], C.skin2, inner);
    poly([[0, hy - hr * 1.15], [hr * .95, hy - hr * .4], [hr * .8, hy + hr * .75], [0, hy + hr * 1.05]], C.skin, inner);
    if (kind !== 'woman') poly([[-hr * .98, hy - hr * .35], [0, hy - hr * 1.25], [hr * .98, hy - hr * .35], [hr * .5, hy - hr * .7], [-hr * .4, hy - hr * .75]], C.hair, inner);
    const me = {
      g, inner, armL, armR, tie, H, w0, armY, col, col2: col2 || dark(col),
      paint(c1, c2) { facets.forEach(f => fill(f, f._tone === 'l' ? c1 : c2)); },
      arm(side, deg) { const a = side === 'L' ? armL : armR, x = side === 'L' ? -w0 : w0; const s = `translate(${x} ${armY}) rotate(${deg.toFixed(1)})`; if (a._tf !== s) { a.setAttribute('transform', s); a._tf = s; } }
    };
    me.paint(me.col, me.col2);
    return me;
  }

  /* gold 5-point star */
  function star(parent, r) {
    const a = []; for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .45 : r, t = -Math.PI / 2 + i * Math.PI / 5; a.push([Math.cos(t) * rr, Math.sin(t) * rr]); }
    const g = E('g', null, parent); poly(a, C.gold, g); poly([a[0], a[1], [0, 0], a[9]], C.goldHi, g); return g;
  }

  const portrait = () => innerWidth / innerHeight < .95;

  /* =========================================================
     STORY A — a family and shared protection
     ========================================================= */
  const A = {};
  function buildStory() {
    const svg = document.getElementById('origami');
    if (!svg) return;
    svg.innerHTML = '';
    const defs = E('defs', null, svg);
    const rg = E('radialGradient', { id: 'ogGlow' }, defs);
    E('stop', { offset: '0', 'stop-color': '#F3D99B', 'stop-opacity': '.85' }, rg);
    E('stop', { offset: '.45', 'stop-color': '#C9AA70', 'stop-opacity': '.25' }, rg);
    E('stop', { offset: '1', 'stop-color': '#C9AA70', 'stop-opacity': '0' }, rg);

    A.svg = svg;
    A.glow = E('circle', { cx: 600, cy: 150, r: 520, fill: 'url(#ogGlow)', opacity: 0 }, svg);
    const world = A.world = E('g', null, svg);

    // sun
    A.sun = E('g', null, world);
    const sp = []; for (let i = 0; i < 24; i++) { const r = i % 2 ? 40 : 56, t = i * Math.PI / 12; sp.push([Math.cos(t) * r, Math.sin(t) * r]); }
    poly(sp, '#EBCB86', A.sun); E('circle', { r: 34, fill: '#F2D89E' }, A.sun);

    // rain (CSS animated strips, opacity driven by scroll)
    A.rain = E('g', { class: 'og-rain', opacity: 0 }, world);
    for (let i = 0; i < 70; i++) E('line', { x1: -40 + hash(i, 11) * 1280, y1: -60 + hash(i, 12) * 200, x2: -46 + hash(i, 11) * 1280, y2: -30 + hash(i, 12) * 200, style: `animation-delay:${(-hash(i, 13) * 1.6).toFixed(2)}s` }, A.rain);

    // ground paper
    A.ground = poly([[260, 600], [940, 600], [1010, 660], [190, 660]], C.paper2, world);

    // hospital cross on a pole (rises in scene 2)
    A.cross = E('g', null, world);
    E('rect', { x: 836, y: 360, width: 8, height: 240, fill: '#B9B2A2' }, A.cross);
    poly([[812, 318], [868, 318], [868, 402], [812, 402]], '#F7F3EA', A.cross);
    poly([[831, 326], [849, 326], [849, 394], [831, 394]], '#C65A4E', A.cross);
    poly([[818, 351], [862, 351], [862, 369], [818, 369]], '#C65A4E', A.cross);
    poly([[840, 326], [849, 326], [849, 394], [840, 394]], '#A8463C', A.cross);

    // bed (scene 3)
    A.bed = E('g', null, world);
    poly([[712, 578], [892, 578], [892, 600], [712, 600]], '#E6E0D2', A.bed);
    poly([[876, 540], [894, 540], [894, 600], [876, 600]], '#CFC7B5', A.bed);
    poly([[712, 572], [892, 572], [892, 580], [712, 580]], '#F7F3EA', A.bed);

    // house
    const H = A.house = { g: E('g', null, world) };
    H.chimney = poly([[700, 330], [732, 330], [732, 282], [700, 282]], '#8E5B45', H.g);
    H.smoke = E('g', { class: 'og-smoke' }, H.g);
    for (let i = 0; i < 3; i++) E('circle', { cx: 716, cy: 270, r: 9 + i * 3, fill: '#EFE9DC', style: `animation-delay:${-i * .9}s` }, H.smoke);
    H.walls = E('g', null, H.g);
    H.wallL = poly([[420, 432], [600, 432], [600, 600], [420, 600]], '#F4EEE1', H.walls);
    H.wallR = poly([[600, 432], [780, 432], [780, 600], [600, 600]], '#E6DDC9', H.walls);
    H.win = [poly([[446, 462], [506, 462], [506, 516], [446, 516]], '#F6D98E', H.walls), poly([[694, 462], [754, 462], [754, 516], [694, 516]], '#F6D98E', H.walls)];
    E('path', { d: 'M476 462V516M446 489H506M724 462V516M694 489H754', stroke: '#E6DDC9', 'stroke-width': 3 }, H.walls);
    H.door = poly([[574, 600], [626, 600], [626, 520], [574, 520]], '#B98C62', H.walls);
    H.roof = E('g', null, H.g);
    H.roofL = poly([[392, 440], [600, 286], [600, 440]], '#1F5E50', H.roof);
    H.roofR = poly([[600, 286], [808, 440], [600, 440]], C.emerald, H.roof);
    H.cracks = ['M600 300 L586 338 L606 368 L590 410', 'M468 434 L481 470 L464 500 L479 548', 'M736 440 L722 482 L738 512 L724 560'].map(d => E('path', { d, pathLength: 1, fill: 'none', stroke: '#4E3B2E', 'stroke-width': 3.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, H.g));

    // the unfolding sheet (becomes the house silhouette)
    A.sheet = E('g', null, world);
    A.sheetL = poly([], C.paper, A.sheet);
    A.sheetR = poly([], '#EFE8D8', A.sheet);
    A.crease = E('line', { x1: 600, y1: 300, x2: 600, y2: 600, stroke: '#D8CDB5', 'stroke-width': 1.5, 'stroke-dasharray': '6 6' }, A.sheet);

    // family
    A.father = person(world, 'man', 150, '#2F6B5E');
    A.mother = person(world, 'woman', 140, '#C7826A');
    A.child = person(world, 'child', 92, '#6E9BB5');
    // illness cloud above father
    A.cloud = E('g', null, world);
    poly([[-34, 0], [-22, -20], [0, -26], [22, -20], [36, -2], [20, 8], [-20, 8]], '#7D8582', A.cloud);
    poly([[0, -26], [22, -20], [36, -2], [20, 8], [0, 8]], '#68706D', A.cloud);
    poly([[-4, 6], [8, 6], [0, 22], [10, 22], [-8, 46], [-2, 28], [-10, 28]], '#E9C46A', A.cloud);

    // book held by the child
    A.book = E('g', null, world);
    A.pageL = poly([[0, 0], [-30, -6], [-30, 22], [0, 28]], '#FFFDF7', A.book);
    A.pageR = E('g', null, A.book);
    A.pageRp = poly([[0, 0], [30, -6], [30, 22], [0, 28]], '#F4EEE1', A.pageR);
    E('path', { d: 'M-24 2l18 3M-24 9l18 3M-24 16l18 3', stroke: '#C9BFA9', 'stroke-width': 1.4 }, A.book);
    A.pageLines = E('path', { d: 'M6 5l18 -3M6 12l18 -3M6 19l18 -3', stroke: '#C9BFA9', 'stroke-width': 1.4 }, A.pageR);

    // cost counter + slips
    A.cost = E('g', { class: 'og-cost', opacity: 0 }, world);
    A.costLabel = E('text', { x: 600, y: 170, 'text-anchor': 'middle', 'font-size': 15, 'letter-spacing': 4, fill: 'currentColor', opacity: .75 }, A.cost);
    A.costNum = E('text', { x: 600, y: 222, 'text-anchor': 'middle', 'font-size': 52, 'font-family': 'Cormorant Garamond, serif', fill: '#E9A08F' }, A.cost);
    A.costTag = E('text', { x: 600, y: 246, 'text-anchor': 'middle', 'font-size': 12, 'letter-spacing': 3, fill: 'currentColor', opacity: .55 }, A.cost);
    A.slipVals = [20, 45, 70, 100, 185, 230];
    A.slips = A.slipVals.map((v, i) => {
      const g = E('g', { class: 'og-slip', opacity: 0 }, world);
      poly([[-46, -16], [46, -16], [46, 16], [-46, 16]], '#FFFDF7', g, { stroke: '#D9CFBA', 'stroke-width': 1 });
      poly([[46, -16], [46, 16], [30, 16]], '#EDE5D3', g);
      const tx = E('text', { x: -4, y: 7, 'text-anchor': 'middle' }, g); tx.textContent = '+' + v;
      return g;
    });

    // burden tags
    A.tags = [1, 2, 3, 4].map(i => {
      const g = E('g', { class: 'og-tag', opacity: 0 }, world);
      const r = poly([], '#FBF8F1', g, { stroke: '#D9CFBA' });
      const f = poly([], '#EDE5D3', g);
      E('circle', { cx: 0, cy: -30, r: 3, fill: '#9C7F47' }, g);
      E('line', { x1: 0, y1: -30, x2: 0, y2: -80, stroke: '#9C7F47', 'stroke-width': 1 }, g);
      const tx = E('text', { x: 0, y: 6, 'text-anchor': 'middle' }, g);
      return { g, r, f, tx, key: 'story.b' + i };
    });

    // other families + gold pieces + umbrella
    const pal = ['#C7826A', '#6E9BB5', '#8FB8A8', '#D9B88A', '#B57C9C', '#7E9C6B', '#C99C6A', '#6C8FA0'];
    A.families = pal.map((c, i) => {
      const g = E('g', { opacity: 0 }, world);
      const s = .42;
      const m = person(g, 'man', 150 * s, c); tf(m.g, { x: -20 });
      const w = person(g, 'woman', 140 * s, pal[(i + 3) % 8]); tf(w.g, { x: 18 });
      const k = person(g, 'child', 92 * s, pal[(i + 5) % 8]); tf(k.g, { x: -1 });
      m.arm('R', -150); w.arm('L', 150);
      return { g, from: i < 4 ? -1 : 1 };
    });
    const T = [600, 30], B = []; for (let k = 0; k <= 8; k++) B.push([330 + k * 67.5, 172 - 24 * Math.sin(Math.PI * k / 8)]);
    A.umbrella = E('g', null, world);
    A.handle = E('path', { d: 'M600 168 V 262 q0 20 -18 20 q-16 0 -16 -14', fill: 'none', stroke: C.goldLo, 'stroke-width': 7, 'stroke-linecap': 'round', pathLength: 1, 'stroke-dasharray': 1, 'stroke-dashoffset': 1 }, A.umbrella);
    A.pieces = [];
    for (let k = 0; k < 8; k++) {
      const a = [T, B[k], B[k + 1]];
      const cx = (a[0][0] + a[1][0] + a[2][0]) / 3, cy = (a[0][1] + a[1][1] + a[2][1]) / 3;
      const g = E('g', { opacity: 0 }, A.umbrella);
      poly(a, k % 2 ? C.gold : C.goldHi, g, { stroke: '#B8995F', 'stroke-width': 1 });
      A.pieces.push({ g, cx, cy });
    }
    A.tip = E('circle', { cx: 600, cy: 30, r: 6, fill: C.goldLo, opacity: 0 }, A.umbrella);

    layoutStory();
    relabelStory();
  }

  function layoutStory() {
    if (!A.svg) return;
    const P = portrait();
    A.portrait = P;
    A.svg.setAttribute('viewBox', P ? '300 -70 600 910' : '0 0 1200 800');
    A.svg.setAttribute('preserveAspectRatio', P ? 'xMidYMax meet' : 'xMidYMid meet');
    A.famPos = P ? [[332, 700], [405, 772], [478, 712], [552, 790], [648, 790], [722, 712], [795, 772], [868, 700]]
                 : [[120, 640], [240, 716], [370, 762], [510, 790], [690, 790], [830, 762], [960, 716], [1080, 640]];
    A.tagPos = P ? [[395, 92], [805, 92], [395, 236], [805, 252]] : [[270, 300], [930, 290], [250, 470], [960, 480]];
    A.sunPos = P ? [400, 110] : [250, 170];
    A.slipX = P ? 350 : 330;
  }

  function relabelStory() {
    if (!A.svg) return;
    A.costLabel.textContent = t('story.cost');
    A.costTag.textContent = t('ui.example').toUpperCase();
    A.tags.forEach(tg => {
      const label = t(tg.key); tg.tx.textContent = label;
      const w = Math.max(110, label.length * (window.LANG === 'zh' ? 18 : 9.2) + 36) / 2;
      tg.r.setAttribute('points', pts([[-w, -22], [w, -22], [w, 22], [-w, 22]]));
      tg.f.setAttribute('points', pts([[w - 16, -22], [w, -22], [w, -6]]));
    });
    A.lastScene = -1;
  }

  const SCENES = ['s1', 's2', 's3', 's4', 's5'];
  function caption(i) {
    if (A.lastScene === i) return;
    A.lastScene = i;
    const cap = document.getElementById('story-caption');
    document.getElementById('sc-num').textContent = '0' + (i + 1);
    document.getElementById('sc-title').textContent = t('story.' + SCENES[i] + 't');
    document.getElementById('sc-text').textContent = t('story.' + SCENES[i] + 'd');
    cap.classList.remove('swap'); void cap.offsetWidth; cap.classList.add('swap');
    document.querySelectorAll('#story-dots li').forEach((d, k) => d.classList.toggle('on', k === i));
  }

  function renderStory(p) {
    if (!A.svg) return;
    const sticky = document.getElementById('story-sticky');
    // ---- light & background ----
    const bg = ramp([[0, '#F3EEE3'], [.19, '#EFE6D3'], [.27, '#59655F'], [.36, '#24322E'], [.58, '#1A2824'], [.66, '#0B2E27'], [1, '#082C27']], p);
    sticky.style.setProperty('--story-bg', bg);
    const light = p < .245;
    sticky.classList.toggle('is-light', light);
    sticky.style.setProperty('--story-fg', light ? '#10201C' : '#F5F2EA');
    op(A.glow, seg(p, .62, .72) * .7 + seg(p, .8, .9) * .3);

    // sun sets in scene 2
    const sunT = seg(p, .19, .3);
    tf(A.sun, { x: A.sunPos[0], y: A.sunPos[1] + ease.io(sunT) * 260, r: p * 120 });
    op(A.sun, 1 - sunT);
    // rain
    op(A.rain, seg(p, .22, .3) * (1 - seg(p, .8, .88)) * .7);
    fill(A.ground, ramp([[0, '#E9E1CF'], [.3, '#6E7570'], [.6, '#3A4743'], [.85, '#2D4A42'], [1, '#2F5249']], p));

    // ---- scene 1: sheet unfolds, folds into a house ----
    const fold = ease.io(seg(p, .005, .045));                  // right flap opens
    const morph = ease.io(seg(p, .045, .095));                 // rectangle → house silhouette
    const L0 = [[420, 300], [600, 300], [600, 600], [420, 600]];
    const L1 = [[420, 432], [600, 286], [600, 600], [420, 600]];
    A.sheetL.setAttribute('points', pts(L0.map((q, i) => [lerp(q[0], L1[i][0], morph), lerp(q[1], L1[i][1], morph)])));
    const rx = lerp(-1, 1, fold);                              // flap scaleX: -1 (folded over) → 1
    const R0 = [[600, 300], [780, 300], [780, 600], [600, 600]], R1 = [[600, 286], [780, 432], [780, 600], [600, 600]];
    A.sheetR.setAttribute('points', pts(R0.map((q, i) => [600 + (lerp(q[0], R1[i][0], morph) - 600) * rx, lerp(q[1], R1[i][1], morph)])));
    fill(A.sheetR, rx < 0 ? '#E3DACA' : '#EFE8D8');
    const sheetFade = 1 - seg(p, .085, .12);
    op(A.sheet, sheetFade);
    op(A.crease, 1 - morph);
    const build = seg(p, .08, .13);
    tf(A.house.walls, { oy: 600, sy: ease.out(build) });
    tf(A.house.roof, { oy: 440, sy: ease.out(seg(p, .1, .14)) });
    op(A.house.walls, build > 0 ? 1 : 0); op(A.house.roof, seg(p, .1, .12) * 2);
    op(A.house.chimney, seg(p, .12, .14));
    op(A.house.smoke, seg(p, .14, .17) * (1 - seg(p, .2, .24)));
    const warm = 1 - seg(p, .22, .3) + seg(p, .84, .92);
    A.house.win.forEach(w => fill(w, mixHex('#5E6460', '#F6D98E', clamp(warm))));

    // house: cracks (scene 2–3), tilt onto mother (scene 3), repaired (scene 5)
    const crack = seg(p, .28, .38) * (1 - seg(p, .84, .9));
    A.house.cracks.forEach((c, i) => { const v = clamp(crack * 1.4 - i * .2); c.setAttribute('stroke-dashoffset', (1 - v).toFixed(3)); op(c, v > 0 ? 1 : 0); });
    const tilt = ease.io(seg(p, .46, .52)) * (1 - ease.io(seg(p, .84, .9)));
    tf(A.house.g, { ox: 420, oy: 600, r: -3.2 * tilt });

    // ---- family ----
    const appear = k => ease.out(seg(p, .11 + k * .02, .16 + k * .02));
    const life = seg(p, .13, .2);
    // father
    const ill = seg(p, .24, .3) * (1 - seg(p, .86, .92));
    A.father.paint(mixHex('#2F6B5E', '#9AA09D', ill), mixHex('#1F4F45', '#7C827F', ill));
    const toBed = ease.io(seg(p, .4, .47)) * (1 - ease.io(seg(p, .85, .91)));
    const lie = ease.io(seg(p, .46, .51)) * (1 - ease.io(seg(p, .84, .88)));
    const fx = lerp(530, 728, toBed), fy = lerp(600, 576, lie);
    const fApp = appear(0);
    tf(A.father.g, { x: lerp(fx, 760, 0) , y: fy, r: 90 * lie, sx: 1, sy: fApp });
    op(A.father.g, fApp > 0 ? 1 : 0);
    A.father.arm('R', -20 * Math.sin(life * Math.PI) * (1 - ill));
    op(A.bed, seg(p, .39, .43) * (1 - seg(p, .86, .9)));
    tf(A.bed, { oy: 600, sy: ease.out(seg(p, .39, .44)) });
    // cloud over the father's head
    const cl = seg(p, .25, .29) * (1 - seg(p, .84, .88));
    const headX = lie > .5 ? fx + 150 * lie - 20 : fx, headY = lie > .5 ? fy - 60 : fy - 200;
    tf(A.cloud, { x: headX, y: headY, sx: ease.back(cl) });
    op(A.cloud, cl);
    // mother: lives, then supports the house, then returns
    const support = ease.io(seg(p, .44, .5)) * (1 - ease.io(seg(p, .84, .9)));
    const mApp = appear(1);
    tf(A.mother.g, { x: lerp(670, 398, support) + lerp(0, 20, seg(p, .88, .95)), y: 600, sy: mApp, r: 8 * support });
    op(A.mother.g, mApp > 0 ? 1 : 0);
    A.mother.arm('R', lerp(10 * Math.sin(life * Math.PI * 2), -150, support));
    A.mother.arm('L', lerp(0, -120, support));
    // child: hops in scene 1, holds a book that closes in scene 3 and reopens in scene 5
    const cApp = appear(2);
    const hop = Math.abs(Math.sin(life * Math.PI * 3)) * 18 * (1 - seg(p, .2, .22));
    const cx = lerp(600, 600, 0), cy = 600 - hop;
    tf(A.child.g, { x: cx, y: cy, sy: cApp });
    op(A.child.g, cApp > 0 ? 1 : 0);
    A.child.arm('L', -40 * seg(p, .14, .17)); A.child.arm('R', 40 * seg(p, .14, .17));
    const bookShow = seg(p, .15, .18);
    const close = ease.io(seg(p, .5, .58)) * (1 - ease.io(seg(p, .86, .92)));
    tf(A.book, { x: cx, y: cy - 62, sx: ease.out(bookShow) });
    op(A.book, bookShow);
    tf(A.pageR, { sx: lerp(1, -1, close) });
    fill(A.pageRp, close > .5 ? '#D8CFBC' : '#F4EEE1');
    op(A.pageLines, close > .5 ? 0 : 1);

    // ---- scene 2: hospital cross rises, costs pile up ----
    const crossUp = ease.out(seg(p, .26, .33)) * (1 - seg(p, .86, .92));
    tf(A.cross, { oy: 600, sy: crossUp }); op(A.cross, crossUp > .01 ? 1 : 0);
    const costT = seg(p, .3, .4);
    let shown = 0, sum = 0;
    A.slips.forEach((s, i) => {
      const k = ease.back(clamp(costT * A.slips.length - i));
      if (k > .5) { shown = i + 1; sum += A.slipVals[i]; }
      const out = seg(p, .6, .64);
      tf(s, { x: A.slipX + (i % 2 ? 8 : -8) + out * (i % 2 ? 80 : -80), y: lerp(420, 586 - i * 30, k) + out * 60, r: (hash(i, 3) - .5) * 14 + out * 30 });
      op(s, clamp(k) * (1 - out));
    });
    A.costNum.textContent = fmtNum(sum) + ' ' + t('story.unit');
    op(A.cost, seg(p, .3, .33) * (1 - seg(p, .58, .62)));

    // ---- scene 3: burden tags ----
    A.tags.forEach((tg, i) => {
      const k = ease.out(seg(p, .47 + i * .025, .52 + i * .025)) * (1 - seg(p, .6, .64));
      const [x, y] = A.tagPos[i];
      tf(tg.g, { x, y: y - (1 - k) * 60, r: Math.sin(p * 40 + i) * 3 });
      op(tg.g, k);
    });

    // ---- scene 4: families gather, gold pieces fly into an umbrella ----
    A.families.forEach((f, i) => {
      const k = ease.out(seg(p, .61 + i * .008, .68 + i * .008));
      const [x, y] = A.famPos[i];
      const off = (1 - k) * 420 * f.from;
      const fade = 1 - seg(p, .9, .95) * .75;
      tf(f.g, { x: x + off, y, sx: y > 700 ? 1.08 : .95 });
      op(f.g, k * fade);
    });
    const lift = ease.io(seg(p, .8, .87));                     // umbrella descends over the house
    tf(A.umbrella, { y: lerp(-34, 0, lift), ox: 600, oy: 170, sx: lerp(.9, 1.06, lift) });
    A.pieces.forEach((pc, i) => {
      const k = ease.io(seg(p, .68 + i * .012, .76 + i * .012));
      const [fx0, fy0] = A.famPos[i];
      const sx = fx0 - pc.cx, sy = fy0 - 110 - pc.cy;
      tf(pc.g, { x: sx * (1 - k), y: sy * (1 - k) - Math.sin(Math.PI * k) * 90, ox: pc.cx, oy: pc.cy, sx: lerp(.22, 1, k), r: (1 - k) * (i % 2 ? 160 : -160) });
      op(pc.g, seg(p, .665 + i * .012, .68 + i * .012));
    });
    A.handle.setAttribute('stroke-dashoffset', (1 - ease.out(seg(p, .78, .84))).toFixed(3));
    op(A.tip, seg(p, .77, .79));

    // ---- scene 5: camera pulls back for the closing lines ----
    const cam = ease.io(seg(p, .88, .95));
    tf(A.world, { ox: 600, oy: A.portrait ? 300 : 140, sx: lerp(1, A.portrait ? .9 : .78, cam), y: A.portrait ? lerp(0, -40, cam) : 0 });

    // captions & closing lines
    const scene = Math.min(4, Math.floor(p / .2));
    caption(scene);
    const fin = document.getElementById('story-final');
    fin.classList.toggle('l1', p > .9);
    fin.classList.toggle('l2', p > .95);
    document.getElementById('story-caption').style.opacity = p > .885 ? 0 : 1;
  }

  /* =========================================================
     STORY B — from student to office manager
     ========================================================= */
  const B = {};
  function buildAge() {
    const svg = document.getElementById('age-scene');
    if (!svg) return;
    svg.innerHTML = '';
    const defs = E('defs', null, svg);
    const rg = E('radialGradient', { id: 'ageGlow' }, defs);
    E('stop', { offset: '0', 'stop-color': '#E6CF9B', 'stop-opacity': '.55' }, rg);
    E('stop', { offset: '1', 'stop-color': '#E6CF9B', 'stop-opacity': '0' }, rg);
    B.svg = svg;
    B.world = E('g', null, svg);
    const P = B.portrait = portrait();
    svg.setAttribute('viewBox', P ? '300 -70 600 910' : '0 0 1200 800');
    svg.setAttribute('preserveAspectRatio', P ? 'xMidYMax meet' : 'xMidYMid meet');
    const u = B.u = P ? .78 : 1;
    const ground = P ? 840 : 780;
    B.L = [0, 1, 2, 3, 4].map(i => P ? [372 + i * 114, 740 - i * 150] : [230 + i * 188, 650 - i * 104]);
    const bw = P ? 104 : 168;
    B.glow = E('circle', { cx: B.L[4][0], cy: B.L[4][1] - 80, r: P ? 240 : 320, fill: 'url(#ageGlow)', opacity: 0 }, B.world);

    // set pieces (drawn behind the stairs' figure)
    const pieces = B.pieces = [];
    const piece = (i, build) => { const g = E('g', { opacity: 0 }, B.world); build(g, B.L[i][0], B.L[i][1]); pieces[i] = g; return g; };
    // 1 campus: tree + books
    piece(0, (g, x, y) => {
      E('rect', { x: x - 72 * u, y: y - 60 * u, width: 10 * u, height: 60 * u, fill: '#7B5A43' }, g);
      [[0, 1], [1, .8], [2, .6]].forEach(([k, s]) => { const cy = y - (70 + k * 38) * u, w = 52 * s * u; poly([[x - 67 * u, cy - 50 * s * u], [x - 67 * u - w, cy + 8 * u], [x - 67 * u, cy + 8 * u]], '#5E8C73', g); poly([[x - 67 * u, cy - 50 * s * u], [x - 67 * u + w, cy + 8 * u], [x - 67 * u, cy + 8 * u]], '#4A7560', g); });
      ['#C7826A', '#6E9BB5', '#E6CF9B'].forEach((c, k) => poly([[x + 38 * u, y - (k + 1) * 11 * u], [x + 82 * u, y - (k + 1) * 11 * u], [x + 82 * u, y - k * 11 * u], [x + 38 * u, y - k * 11 * u]], c, g));
    });
    // 2 training: whiteboard with rising chart
    piece(1, (g, x, y) => {
      E('path', { d: `M${x + 40 * u} ${y} L${x + 52 * u} ${y - 70 * u} M${x + 118 * u} ${y} L${x + 106 * u} ${y - 70 * u}`, stroke: '#B9B2A2', 'stroke-width': 4 }, g);
      poly([[x + 30 * u, y - 150 * u], [x + 128 * u, y - 150 * u], [x + 128 * u, y - 72 * u], [x + 30 * u, y - 72 * u]], '#FBF8F1', g, { stroke: '#D9CFBA', 'stroke-width': 2 });
      E('polyline', { points: `${x + 42 * u},${y - 84 * u} ${x + 66 * u},${y - 100 * u} ${x + 88 * u},${y - 94 * u} ${x + 116 * u},${y - 136 * u}`, fill: 'none', stroke: C.gold, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
    });
    // 3 serving clients: desk, client, star
    piece(2, (g, x, y) => {
      poly([[x + 28 * u, y - 46 * u], [x + 110 * u, y - 46 * u], [x + 110 * u, y - 38 * u], [x + 28 * u, y - 38 * u]], '#B98C62', g);
      E('path', { d: `M${x + 34 * u} ${y - 38 * u} V${y} M${x + 104 * u} ${y - 38 * u} V${y}`, stroke: '#8E6A4B', 'stroke-width': 4 }, g);
      poly([[x + 52 * u, y - 54 * u], [x + 80 * u, y - 58 * u], [x + 82 * u, y - 46 * u], [x + 54 * u, y - 46 * u]], '#FFFDF7', g);
      const cl = person(g, 'woman', 96 * u, '#B57C9C'); tf(cl.g, { x: x + 130 * u, y });
      const st = star(g, 16 * u); tf(st, { x: x - 2, y: y - 175 * u });
    });
    // 5 office tower (index 4)
    piece(4, (g, x, y) => {
      const w = 104 * u, h = 196 * u, x0 = x + 34 * u;
      poly([[x0, y - h], [x0 + w / 2, y - h - 14 * u], [x0 + w / 2, y], [x0, y]], '#1F5E50', g);
      poly([[x0 + w / 2, y - h - 14 * u], [x0 + w, y - h], [x0 + w, y], [x0 + w / 2, y]], C.emerald2, g);
      for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) E('rect', { x: x0 + 9 * u + c * 23 * u, y: y - h + 16 * u + r * 28 * u, width: 12 * u, height: 14 * u, fill: (r * 4 + c) % 3 ? '#F6D98E' : '#3E6B5F' }, g);
      E('line', { x1: x0 + w / 2, y1: y - h - 14 * u, x2: x0 + w / 2, y2: y - h - 60 * u, stroke: C.goldLo, 'stroke-width': 3 }, g);
      poly([[x0 + w / 2, y - h - 60 * u], [x0 + w / 2 + 34 * u, y - h - 50 * u], [x0 + w / 2, y - h - 40 * u]], C.gold, g);
    });

    // stairs
    B.blocks = B.L.map(([x, y], i) => {
      const g = E('g', null, B.world);
      const front = poly([[x - bw / 2, y], [x + bw / 2, y], [x + bw / 2, ground], [x - bw / 2, ground]], i % 2 ? '#0C4237' : '#0E4A3E', g);
      const top = poly([[x - bw / 2, y], [x + bw / 2, y], [x + bw / 2 - 10, y - 10], [x - bw / 2 + 10, y - 10]], '#1F5E50', g);
      const edge = E('line', { x1: x - bw / 2, y1: y, x2: x + bw / 2, y2: y, stroke: C.gold, 'stroke-width': 3, opacity: 0 }, g);
      const num = E('text', { x: x - bw / 2 + 12, y: y + 34 * u, fill: C.gold, 'font-size': 26 * u, 'font-family': 'Cormorant Garamond, serif', opacity: .7 }, g);
      num.textContent = '0' + (i + 1);
      return { g, front, top, edge };
    });

    // team members (stage 4 + 5)
    B.team = [0, 1, 2, 3, 4, 5].map(i => { const m = person(B.world, i % 2 ? 'woman' : 'man', (i % 2 ? 84 : 90) * u, ['#8FB8A8', '#C7826A', '#6E9BB5', '#D9B88A', '#7E9C6B', '#B57C9C'][i]); op(m.g, 0); return m; });

    // protagonist
    B.hero = person(B.world, 'man', 118 * u, '#8FB8A8', '#6F988A');
    B.bag = poly([[-30 * u, -78 * u], [-14 * u, -82 * u], [-14 * u, -50 * u], [-30 * u, -48 * u]], '#C7826A', B.hero.inner);
    renderAgeSteps();
  }

  function renderAgeSteps() {
    const ol = document.getElementById('age-steps');
    if (!ol) return;
    ol.innerHTML = DATA.ageStages.map((s, i) => `<li><b>0${i + 1}</b><span class="en">${s.en}</span><h4>${L(s.title)}</h4><p>${L(s.text)}</p></li>`).join('');
    B.lastStage = -1;
  }

  function renderAge(p) {
    if (!B.svg) return;
    const W = .17, s0 = k => .02 + k * W, u = B.u;
    let stage = 0; for (let k = 0; k < 5; k++) if (p >= s0(k)) stage = k;
    // hero position along the stairs
    let x = B.L[0][0], y = B.L[0][1], hopK = 0;
    for (let k = 1; k < 5; k++) {
      const a = s0(k), b = a + .06;
      if (p >= b) { x = B.L[k][0]; y = B.L[k][1]; }
      else if (p > a) { const tt = ease.inOut(seg(p, a, b)); x = lerp(B.L[k - 1][0], B.L[k][0], tt); y = lerp(B.L[k - 1][1], B.L[k][1], tt) - Math.sin(Math.PI * tt) * 70 * u; hopK = tt; break; }
    }
    const appear = ease.out(seg(p, 0, .05));
    tf(B.hero.g, { x: x - 18 * u, y, sy: appear, r: Math.sin(hopK * Math.PI) * 6 });
    op(B.hero.g, appear > 0 ? 1 : 0);
    const suit = seg(p, s0(1) + .02, s0(1) + .07);
    B.hero.paint(mixHex('#8FB8A8', '#0F3B33', suit), mixHex('#6F988A', '#082C27', suit));
    op(B.hero.tie, suit); op(B.bag, 1 - suit);
    B.hero.arm('R', stage >= 3 ? lerp(0, -140, seg(p, s0(3) + .05, s0(3) + .09)) * (1 - seg(p, s0(4), s0(4) + .04)) + (stage >= 4 ? -40 * seg(p, s0(4) + .06, s0(4) + .1) : 0) : 0);

    // stairs + set pieces
    B.blocks.forEach((b, k) => {
      const reached = seg(p, s0(k) + .03, s0(k) + .07);
      op(b.edge, reached);
      fill(b.top, mixHex('#1F5E50', '#C9AA70', reached * .85));
      op(b.g, .35 + .65 * Math.max(reached, k === 0 ? 1 : 0));
    });
    B.pieces.forEach((g, k) => {
      if (!g) return;
      const k1 = ease.out(seg(p, s0(k) + .04, s0(k) + .1));
      const dim = k < stage ? .5 : 1;
      tf(g, { oy: B.L[k][1], sy: k1, x: 0, y: 0 });
      op(g, k1 * dim);
    });
    // team: three follow at stage 4, three more join at stage 5
    B.team.forEach((m, i) => {
      const first = i < 3;
      const start = first ? s0(3) + .05 : s0(4) + .07;
      const k = ease.out(seg(p, start + (i % 3) * .01, start + .05 + (i % 3) * .01));
      const up = first ? ease.inOut(seg(p, s0(4) + .01, s0(4) + .07)) : 0;
      const lv = first ? (up > 0 ? 2 + up : 2) : 2;
      const lo = Math.floor(lv), fr = lv - lo;
      const bx = lerp(B.L[lo][0], B.L[Math.min(4, lo + 1)][0], fr), by = lerp(B.L[lo][1], B.L[Math.min(4, lo + 1)][1], fr) - Math.sin(Math.PI * fr) * 50 * u;
      const offs = [-40, -6, 28][i % 3] * u;
      tf(m.g, { x: bx + offs, y: by, sy: k });
      op(m.g, k);
    });
    op(B.glow, seg(p, s0(4) + .05, s0(4) + .12));

    // step list + final lines
    const steps = document.querySelectorAll('#age-steps li');
    if (B.lastStage !== stage) { B.lastStage = stage; steps.forEach((li, k) => li.classList.toggle('on', k === stage)); }
    const fin = p > .9;
    document.getElementById('age-final').classList.toggle('on', fin);
    document.getElementById('age-steps').style.opacity = fin ? .0 : 1;
    // subtle camera: drift upward with the climb
    const cam = ease.io(seg(p, 0, .88));
    tf(B.world, { y: B.portrait ? lerp(0, 60, cam) : lerp(20, -10, cam) });
  }

  /* ---------- public ---------- */
  function init() {
    buildStory(); buildAge();
    window.Motion.addScene(document.getElementById('story'), renderStory);
    window.Motion.addScene(document.getElementById('age-scroller'), renderAge);
    let wasP = portrait();
    addEventListener('resize', () => {
      const nowP = portrait();
      if (nowP !== wasP) { wasP = nowP; buildStory(); buildAge(); window.Motion.refresh(); }
    });
  }
  function relabel() { relabelStory(); renderAgeSteps(); }
  window.Origami = { init, relabel };
})();
