/* =========================================================
   VIETNAM MAP — six branch cities light up year by year (2007 → 2026),
   then connect into one network. Static SVG outline (geoBoundaries, CC BY 4.0),
   no tiles, no library. Driven by the shared scroll loop.
   ========================================================= */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const M = window.VN_MAP;
  const W = 760;
  const proj = (lon, lat) => [(lon - M.lon0) * M.k * M.c, (M.lat1 - lat) * M.k];
  const { clamp, seg, ease } = window.M;
  let lastYear = null, lastFinal = null;

  function el(tag, attrs, parent) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function draw() {
    const svg = document.getElementById('vn-map');
    if (!svg) return;
    svg.setAttribute('viewBox', `-20 -10 ${W + 20} ${M.height + 20}`);
    svg.innerHTML = '';
    const defs = el('defs', {}, svg);
    const lg = el('linearGradient', { id: 'landGrad', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    el('stop', { offset: 0, 'stop-color': '#0F5444' }, lg);
    el('stop', { offset: 1, 'stop-color': '#0A3D33' }, lg);
    const cg = el('radialGradient', { id: 'cityGlow' }, defs);
    el('stop', { offset: 0, 'stop-color': '#F6E2B0', 'stop-opacity': .95 }, cg);
    el('stop', { offset: .35, 'stop-color': '#C9AA70', 'stop-opacity': .45 }, cg);
    el('stop', { offset: 1, 'stop-color': '#C9AA70', 'stop-opacity': 0 }, cg);

    const land = el('path', { d: M.path, class: 'land' }, svg);
    land.style.opacity = .25;

    // archipelagos
    const isl = el('g', { class: 'islands', 'aria-hidden': 'true' }, svg);
    [{ key: 'ui.map.islandsHS', lon: 111.6, lat: 16.5, pts: [[0, 0], [10, -6], [-8, 7], [16, 6], [4, 12], [-14, -4]] },
     { key: 'ui.map.islandsTS', lon: 114.2, lat: 10.0, pts: [[0, 0], [12, -10], [-10, 10], [22, 4], [6, 18], [-18, -6], [30, -12], [-4, -20]] }]
      .forEach(c => {
        const [x, y] = proj(c.lon, c.lat);
        c.pts.forEach(([dx, dy]) => el('circle', { cx: x + dx, cy: y + dy, r: 2.4 }, isl));
        const tx = el('text', { x: x, y: y + 40, 'text-anchor': 'middle' }, isl);
        tx.textContent = t(c.key);
      });

    // faint network points (other provinces with business locations)
    const net = el('g', { class: 'nets' }, svg);
    DATA.networkDots.forEach(([lon, lat]) => { const [x, y] = proj(lon, lat); el('circle', { class: 'net', cx: x, cy: y, r: 3.2 }, net); });

    // connection lines from HCMC (drawn at the end)
    const links = el('g', { class: 'links' }, svg);
    const hcm = DATA.offices.find(o => o.hq);
    const [hx, hy] = proj(hcm.lon, hcm.lat);
    DATA.offices.filter(o => !o.hq).forEach(o => {
      const [x, y] = proj(o.lon, o.lat);
      const mx = (hx + x) / 2 + (y - hy) * .18, my = (hy + y) / 2 - Math.abs(x - hx) * .3 - 20;
      const p = el('path', { class: 'link', d: `M${hx} ${hy} Q${mx} ${my} ${x} ${y}`, pathLength: 100 }, links);
      p.style.strokeDasharray = '100'; p.style.strokeDashoffset = '100';
    });

    // home office (Thuận An)
    const ho = DATA.homeOffice, [tx0, ty0] = proj(ho.lon, ho.lat);
    const home = el('g', { class: 'home' }, svg);
    el('path', { d: `M${tx0 - 9} ${ty0 - 46} l9 -9 l9 9 v12 h-18z`, transform: `translate(0 0)` }, home);
    el('line', { x1: tx0, y1: ty0 - 34, x2: tx0, y2: ty0 - 6, stroke: '#C9AA70', 'stroke-width': 1.2 }, home);
    const ht = el('text', { x: tx0 + 14, y: ty0 - 40 }, home); ht.textContent = L(ho.name);

    // the six cities
    const cities = el('g', { class: 'cities' }, svg);
    DATA.offices.forEach(o => {
      const [x, y] = proj(o.lon, o.lat);
      const g = el('g', { class: 'city', 'data-id': o.id, tabindex: '-1' }, cities);
      el('circle', { class: 'glow', cx: x, cy: y, r: o.hq ? 70 : 56 }, g);
      el('circle', { class: 'ring', cx: x, cy: y, r: 14 }, g);
      el('circle', { class: 'ring r2', cx: x, cy: y, r: 14 }, g);
      el('circle', { class: 'core', cx: x, cy: y, r: o.hq ? 11 : 9 }, g);
      const left = o.side === 'left';
      const dx = left ? -22 : 22, anchor = left ? 'end' : 'start';
      const name = el('text', { x: x + dx, y: y + 2, 'text-anchor': anchor }, g); name.textContent = L(o.name);
      const sub = el('text', { class: 'sub', x: x + dx, y: y + 22, 'text-anchor': anchor }, g); sub.textContent = L(o.note);
    });
    lastYear = null; lastFinal = null;
  }

  /* progress → year. 2007 … 2010 occupy most of the scroll (that is when the
     branches opened); then the counter runs to 2026 and the network connects. */
  function onProgress(p) {
    const svg = document.getElementById('vn-map');
    if (!svg || !svg.firstChild) return;
    const sticky = svg.closest('.map-sticky');
    const year = p < .1 ? 2007 : p < .62 ? 2007 + Math.floor(seg(p, .1, .62) * 4) : Math.round(2010 + seg(p, .62, .82) * 16);
    sticky.style.setProperty('--glow', (.15 + seg(p, 0, .8) * .6).toFixed(2));
    svg.querySelector('.land').style.opacity = (.25 + ease.out(seg(p, 0, .35)) * .75).toFixed(2);

    if (year !== lastYear) {
      lastYear = year;
      document.getElementById('map-year').textContent = year;
      let n = 0;
      svg.querySelectorAll('.city').forEach(g => {
        const o = DATA.offices.find(x => x.id === g.dataset.id);
        const on = o.year <= year;
        if (on && !g.classList.contains('on')) { g.classList.add('flash'); setTimeout(() => g.classList.remove('flash'), 1300); }
        g.classList.toggle('on', on);
        if (on) n++;
      });
      document.getElementById('map-branches').textContent = n;
    }
    const final = p >= .82;
    // links draw between .74 and .9
    const lk = ease.io(seg(p, .74, .9));
    svg.querySelectorAll('.link').forEach((l, i) => { l.style.strokeDashoffset = String(100 - 100 * clamp(lk * 1.4 - i * .1)); });
    if (final !== lastFinal) {
      lastFinal = final;
      svg.querySelectorAll('.net').forEach((n, i) => setTimeout(() => n.classList.toggle('on', final), final ? i * 40 : 0));
      svg.querySelector('.home').classList.toggle('on', final);
      document.getElementById('map-final').classList.toggle('on', final);
      document.getElementById('map-locations').textContent = final ? DATA.vnScale.locations : '—';
      // all six pulse together at "2026"
      if (final) svg.querySelectorAll('.city').forEach(g => { g.classList.remove('flash'); void g.getBBox(); g.classList.add('flash'); });
    }
  }

  window.VNMap = { draw, onProgress };
})();
