/* =========================================================
   Boot + global UI: language switch (keeps place), nav, compare slider,
   lightbox, sources modal, scene registration.
   ========================================================= */
(function () {
  /* anti-framing: GitHub Pages cannot send X-Frame-Options, so refuse to run inside another site's frame */
  if (window.top !== window.self) { try { window.top.location.replace(window.self.location.href); } catch (e) { document.documentElement.style.display = 'none'; return; } }
  const $ = s => document.querySelector(s);
  /* forms are calculators only: never submit anywhere */
  document.querySelectorAll('form').forEach(f => f.addEventListener('submit', e => e.preventDefault()));
  const reduced = window.M.reduced;

  function renderEverything() {
    applyI18n();
    Render.all();
    VNMap.draw();
    Calculator.init();
    Income.init();
    document.title = LANG === 'zh' ? '國泰人壽順安辦公室 — A Career That Changes Lives' : 'Cathay Life Thuận An — A Career That Changes Lives';
  }

  /* ---------- language switch: remember the first visible element, restore its offset ---------- */
  function anchorSnapshot() {
    const cands = document.querySelectorAll('main h2, main h3, main p, main li, main figure');
    for (const el of cands) {
      const r = el.getBoundingClientRect();
      if (r.top >= 64 && r.top < innerHeight && r.height > 0) return { el, top: r.top, path: pathOf(el) };
    }
    return null;
  }
  function pathOf(el) { const parts = []; while (el && el.id !== 'main' && el.parentElement) { parts.unshift([...el.parentElement.children].indexOf(el)); el = el.parentElement; } return parts; }
  function fromPath(path) { let el = document.getElementById('main'); for (const i of path) { if (!el || !el.children[i]) return null; el = el.children[i]; } return el; }

  document.addEventListener('langchange', () => {
    const y0 = scrollY;
    const snap = anchorSnapshot();
    renderEverything();
    Origami.relabel();
    Motion.split();
    document.querySelectorAll('[data-reveal], [data-split]').forEach(n => { const r = n.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) n.classList.add('is-in'); });
    document.querySelectorAll('[data-count]').forEach(n => { n.dataset.done = '1'; });
    Render.sizeAllen();
    if (snap) {
      const el = document.contains(snap.el) ? snap.el : fromPath(snap.path);
      if (el) window.scrollTo({ top: scrollY + el.getBoundingClientRect().top - snap.top, behavior: 'instant' });
    } else window.scrollTo({ top: y0, behavior: 'instant' });
    Motion.refresh();
  });
  document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));

  /* ---------- nav ---------- */
  const burger = $('.burger'), nav = $('#nav'), header = $('.site-header');
  function closeNav() { nav.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); header.classList.remove('menu-open'); }
  burger.addEventListener('click', () => { const open = !nav.classList.contains('open'); nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); header.classList.toggle('menu-open', open); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeNav(); });
  /* in-page links: smooth scroll by JS (no CSS scroll-behavior, so the scrollbar and
     programmatic scrolls always behave natively) */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute('href').startsWith('#src-')) return;
    const id = a.getAttribute('href').slice(1), target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault(); closeNav();
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  });

  /* ---------- compare slider: Pointer Events, horizontal only ----------
     The frame uses touch-action: pan-y, so a vertical swipe still scrolls the page.
     A horizontal drag (or any drag on the handle) moves the divider. Keyboard: ← → Home End. */
  (function compare() {
    const cmp = document.getElementById('compare');
    if (!cmp) return;
    const handle = cmp.querySelector('.compare-handle');
    let pos = 50, drag = null;
    const set = v => { pos = Math.max(0, Math.min(100, v)); cmp.style.setProperty('--pos', pos + '%'); handle.setAttribute('aria-valuenow', String(Math.round(pos))); };
    const fromX = x => { const r = cmp.getBoundingClientRect(); return (x - r.left) / r.width * 100; };
    cmp.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const onHandle = !!e.target.closest('.compare-handle');
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, active: e.pointerType === 'mouse' || onHandle };
      if (drag.active) { cmp.setPointerCapture(e.pointerId); cmp.classList.add('dragging'); set(fromX(e.clientX)); if (e.pointerType === 'mouse') e.preventDefault(); }
    });
    cmp.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.active) {
        const dx = Math.abs(e.clientX - drag.x0), dy = Math.abs(e.clientY - drag.y0);
        if (dy > 10 && dy > dx) { drag = null; return; }           // vertical intent → let the page scroll
        if (dx > 8 && dx > dy) { drag.active = true; cmp.setPointerCapture(e.pointerId); cmp.classList.add('dragging'); }
        else return;
      }
      set(fromX(e.clientX));
    });
    const end = () => { drag = null; cmp.classList.remove('dragging'); };
    cmp.addEventListener('pointerup', end); cmp.addEventListener('pointercancel', end); cmp.addEventListener('lostpointercapture', end);
    handle.addEventListener('keydown', e => {
      const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -20, PageUp: 20 }[e.key];
      if (step != null) { e.preventDefault(); set(pos + step); }
      else if (e.key === 'Home') { e.preventDefault(); set(0); }
      else if (e.key === 'End') { e.preventDefault(); set(100); }
    });
    cmp.addEventListener('dragstart', e => e.preventDefault());
    window.Compare = { set, get: () => pos };
  })();

  /* ---------- lightbox ---------- */
  const lb = $('#lightbox');
  function openLightbox(fig) {
    const img = fig.querySelector('img'), cap = fig.querySelector('figcaption');
    $('#lightbox-img').src = img.currentSrc || img.src; $('#lightbox-img').alt = img.alt;
    $('#lightbox-cap').textContent = cap ? cap.textContent : '';
    if (lb.showModal) lb.showModal();
  }
  document.addEventListener('click', e => { const f = e.target.closest('[data-lightbox]'); if (f) openLightbox(f); });
  document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-lightbox]')) { e.preventDefault(); openLightbox(e.target); } });
  lb.addEventListener('click', e => { if (e.target === lb) lb.close(); });

  /* ---------- licence-exam CTA: open the chat assistant when it is available, else go to Join ---------- */
  const examCta = $('#exam-cta');
  if (examCta) examCta.addEventListener('click', e => {
    if (window.CathayChat && document.getElementById('cathay-chat') && document.getElementById('cathay-chat').style.display !== 'none') { e.preventDefault(); window.CathayChat.open(); }
  });

  /* ---------- sources ---------- */
  const sm = $('#sources-modal');
  $('#open-sources').addEventListener('click', () => sm.showModal && sm.showModal());
  sm.addEventListener('click', e => { if (e.target === sm) sm.close(); });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#src-"]'); if (!a) return;
    e.preventDefault();
    sm.showModal();
    const li = document.getElementById(a.getAttribute('href').slice(1));
    document.querySelectorAll('.src-list li.hl').forEach(x => x.classList.remove('hl'));
    if (li) { li.classList.add('hl'); li.scrollIntoView({ block: 'center' }); }
  });

  /* ---------- boot ---------- */
  renderEverything();
  Origami.init();
  Motion.addScene(document.getElementById('map-scroller'), p => VNMap.onProgress(p));
  Motion.addScene(document.getElementById('timeline'), () => Render.onTimeline());
  Motion.addScene(document.getElementById('allen-scroller'), p => Render.onAllen(p));
  addEventListener('resize', () => { Render.sizeAllen(); Motion.request(); });
  addEventListener('load', () => { Render.sizeAllen(); Motion.refresh(); });
  Motion.init();
  /* the hero is on screen at load: never let its first frame wait on the IntersectionObserver */
  document.querySelectorAll("#home [data-reveal], #home [data-split]").forEach(n => n.classList.add("is-in"));
})();
