/* =========================================================
   MOTION SYSTEM — native scroll only.
   Nothing here listens to wheel/touch or calls preventDefault on scroll:
   the browser scrolls the window normally and we only *read* scroll position.
   - M: easing / interpolation helpers (pure functions of progress → reversible)
   - reveal (IntersectionObserver), text split (chars / words), count-up
   - one rAF loop: header, progress bar, nav, morphing edges, hero camera,
     registered scroll scenes (sticky containers → progress 0..1)
   - Flakes: canvas of 3D gold paper pieces (hero + join), paused off-screen
   ========================================================= */
(function () {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');
  if (reduced) document.documentElement.classList.add('reduced');

  /* ---------- math helpers ---------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp((p - a) / (b - a));           // normalised progress inside [a,b]
  const ease = {
    out: t => 1 - Math.pow(1 - t, 4),                          // ≈ cubic-bezier(.16,1,.3,1)
    io: t => t < .5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2,
    inOut: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    back: t => { const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  };
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const mixHex = (a, b, t) => { const A = hex(a), B = hex(b); return 'rgb(' + A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',') + ')'; };
  /* multi-stop colour ramp: stops = [[p, '#hex'], ...] */
  const ramp = (stops, p) => {
    if (p <= stops[0][0]) return mixHex(stops[0][1], stops[0][1], 0);
    for (let i = 1; i < stops.length; i++) if (p <= stops[i][0]) return mixHex(stops[i - 1][1], stops[i][1], seg(p, stops[i - 1][0], stops[i][0]));
    return mixHex(stops[stops.length - 1][1], stops[stops.length - 1][1], 0);
  };
  const hash = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
  window.M = { clamp, lerp, seg, ease, mixHex, ramp, hash, reduced };

  /* number formatting per language */
  window.fmtNum = (v, d = 0) => {
    const s = Number(v).toFixed(d);
    const [i, f] = s.split('.');
    const sep = window.LANG === 'zh' ? ',' : '.';
    const dec = window.LANG === 'zh' ? '.' : ',';
    return i.replace(/\B(?=(\d{3})+(?!\d))/g, sep) + (f ? dec + f : '');
  };

  /* ---------- text split ---------- */
  const TOKEN = /[A-Za-zÀ-ỹ0-9.,'’%+\-:;!?#$&()®]+|\s+|./gu;
  function split(root) {
    (root || document).querySelectorAll('[data-split]').forEach(el => {
      const text = el.textContent;
      if (el.dataset.splitText === text && el.querySelector('.split-w, .split-c')) return;
      const mode = el.dataset.split === 'chars' ? 'c' : 'w';
      const zh = window.LANG === 'zh' && el.dataset.i18n;
      let parts;
      if (mode === 'c') parts = [...text];
      else if (zh) parts = text.match(TOKEN) || [text];
      else parts = text.split(/(\s+)/);
      let i = 0;
      el.innerHTML = parts.map(p => {
        if (/^\s+$/.test(p)) return ' ';
        if (!p) return '';
        return `<span class="split-${mode}" aria-hidden="true"><span style="--i:${i++}">${p.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span></span>`;
      }).join('');
      el.setAttribute('aria-label', text);
      el.dataset.splitText = el.textContent;
    });
  }

  /* ---------- reveal + counters ---------- */
  function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    const to = +el.dataset.count, dec = +(el.dataset.dec || 0);
    if (reduced || !isFinite(to)) { el.textContent = fmtNum(to, dec); return; }
    const t0 = performance.now(), dur = 1700;
    const step = now => {
      const k = ease.out(clamp((now - t0) / dur));
      el.textContent = fmtNum(to * k, dec);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  let io;
  const OBSERVE = '[data-reveal], [data-split], .stairs, .gap, .ladder, .paths, .renewal-chart, .mdrt-bars, .engines li, .stat';
  function observe() {
    if (!io) io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.classList.add('is-in');
      if (el.matches('[data-count]')) countUp(el);
      el.querySelectorAll('[data-count]').forEach(countUp);
      if (el.classList.contains('paths')) el.classList.add('is-drawn');
      el.dispatchEvent(new CustomEvent('reveal'));
      io.unobserve(el);
    }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll(OBSERVE).forEach(el => { if (!el.classList.contains('is-in')) io.observe(el); });
  }

  /* ---------- scroll scenes ---------- */
  const scenes = [];
  function addScene(el, fn) { if (el) scenes.push({ el, fn, last: -1 }); }
  function sceneProgress(el) {
    const r = el.getBoundingClientRect();
    const total = r.height - innerHeight;
    return { p: total > 0 ? clamp(-r.top / total) : clamp(1 - r.top / innerHeight), r };
  }

  /* ---------- the one loop ---------- */
  let ticking = false;
  const header = () => document.querySelector('.site-header');
  const navLinks = () => [...document.querySelectorAll('.nav a')];
  function frame() {
    ticking = false;
    const y = scrollY, vh = innerHeight;
    const h = header();
    h.classList.toggle('scrolled', y > 40);
    const docH = document.documentElement.scrollHeight - vh;
    const bar = document.getElementById('progress-bar');
    if (bar) bar.style.transform = `scaleX(${docH > 0 ? clamp(y / docH) : 0})`;

    // which section is under the header → header colour + active nav
    const probe = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 68) + 4;
    let current = null;
    document.querySelectorAll('[data-section]').forEach(s => { const r = s.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) current = s; });
    let light = current && (current.classList.contains('theme-light') || current.classList.contains('theme-ivory'));
    if (current && current.id === 'why') light = document.getElementById('story-sticky').classList.contains('is-light');
    h.classList.toggle('on-light', !!light);
    const map = { home: 'home', legacy: 'legacy', women: 'legacy', paths: 'legacy', rankings: 'legacy', vietnam: 'legacy', why: 'why', costs: 'why', growth: 'career', career: 'career', ladder: 'career', income: 'career', flex: 'career', allen: 'allen', team: 'allen', join: 'join' };
    const key = current ? map[current.id] : null;
    navLinks().forEach(a => a.classList.toggle('active', key && a.getAttribute('href') === '#' + key));

    // hero camera pull-back
    const hi = document.getElementById('hero-inner');
    if (hi && !reduced) {
      const p = clamp(y / vh);
      hi.style.transform = `translateY(${p * 90}px) scale(${1 - p * .08})`;
      hi.style.opacity = String(1 - p * 1.1);
    }

    // morphing edges
    document.querySelectorAll('.edge').forEach(svg => {
      const r = svg.parentElement.getBoundingClientRect();
      if (r.top > vh + 80 || r.top < -200) return;
      const t = reduced ? 1 : ease.out(clamp(1 - r.top / vh));
      svg.firstElementChild.setAttribute('d', `M0,10 Q50,${(lerp(-10, 10, t)).toFixed(2)} 100,10 Z`);
    });

    // scenes
    scenes.forEach(s => {
      const { p, r } = sceneProgress(s.el);
      if (r.bottom < -vh * .2 || r.top > vh * 1.2) return;
      if (Math.abs(p - s.last) < .0004) return;
      s.last = p;
      s.fn(p, r);
    });
  }
  function request() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }

  /* ---------- canvas: 3D gold paper pieces ---------- */
  function Flakes(canvas, opt) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const small = innerWidth < 900;
    const N = opt.n || (small ? 34 : 72);
    const pal = ['#E6CF9B', '#C9AA70', '#9C7F47', '#F5F2EA'];
    const parts = Array.from({ length: N }, (_, i) => ({
      x: hash(i, 1) * 2 - 1, y: hash(i, 2) * 2 - 1, z: .25 + hash(i, 3) * .95,
      s: 10 + hash(i, 4) * 22, ax: hash(i, 5) * 6, ay: hash(i, 6) * 6, sp: .2 + hash(i, 7) * .6,
      c: pal[Math.floor(hash(i, 8) * (i % 5 === 0 ? 4 : 3))], v: .02 + hash(i, 9) * .05
    }));
    let w = 0, h = 0, dpr = 1, running = false, raf = 0, mx = 0, my = 0, tx = 0, ty = 0;
    function fit() {
      dpr = Math.min(2, devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function draw(time) {
      const t = time / 1000;
      tx += (mx - tx) * .04; ty += (my - ty) * .04;
      ctx.clearRect(0, 0, w, h);
      const f = Math.min(w, h) * .9;
      parts.sort((a, b) => b.z - a.z);
      for (const p of parts) {
        let yy = p.y + (opt.dir || 1) * p.v * t;
        yy = ((yy + 1) % 2 + 2) % 2 - 1;
        const z = p.z, k = f / (z * 1.6);
        const cx = w / 2 + (p.x + tx * .06 / z) * k * .9, cy = h / 2 + (yy + ty * .05 / z) * k * .7;
        if (cx < -60 || cx > w + 60 || cy < -60 || cy > h + 60) continue;
        const a = p.ax + t * p.sp, b = p.ay + t * p.sp * .7;
        const size = p.s / z;
        // triangle in 3D, rotate around x then y
        const pts = [[0, -1, 0], [.9, .7, 0], [-.9, .7, 0]].map(([x, y, zz]) => {
          let y1 = y * Math.cos(a) - zz * Math.sin(a), z1 = y * Math.sin(a) + zz * Math.cos(a);
          let x2 = x * Math.cos(b) + z1 * Math.sin(b);
          return [cx + x2 * size, cy + y1 * size];
        });
        const light = Math.abs(Math.cos(a) * Math.cos(b));        // facet facing the camera → brighter
        ctx.globalAlpha = clamp((1.3 - z) * .55) * (.35 + light * .65) * (opt.alpha || 1);
        ctx.fillStyle = p.c;
        ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); ctx.lineTo(pts[1][0], pts[1][1]); ctx.lineTo(pts[2][0], pts[2][1]); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    function loop(time) { draw(time); if (running) raf = requestAnimationFrame(loop); }
    fit();
    addEventListener('resize', () => { fit(); if (!running) draw(performance.now()); });
    if (!small) canvas.parentElement.addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    if (reduced) { draw(8000); return; }
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) { running = true; raf = requestAnimationFrame(loop); }
      else if (!e.isIntersecting) { running = false; cancelAnimationFrame(raf); }
    }).observe(canvas);
    document.addEventListener('visibilitychange', () => { if (document.hidden) { running = false; cancelAnimationFrame(raf); } });
  }

  function init() {
    split(); observe();
    addEventListener('scroll', request, { passive: true });
    addEventListener('resize', request, { passive: true });
    Flakes(document.getElementById('hero-fx'), { dir: 1 });
    Flakes(document.getElementById('join-fx'), { dir: -1, alpha: .8 });
    frame();
  }
  function refresh() { split(); observe(); scenes.forEach(s => s.last = -1); frame(); }

  window.Motion = { init, refresh, split, observe, addScene, request, countUp, frame };
})();
