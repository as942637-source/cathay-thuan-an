/* =========================================================
   INCOME CHAPTER — concept visuals, never a promise.
   A. Income-structure curve (scroll-drawn, no amounts on the axis)
   B. Renewal stacking by year (illustrative index units)
   C. Part-time team reward calculator (office example, editable)
   ========================================================= */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const { clamp, seg, ease } = window.M;
  const $ = id => document.getElementById(id);
  function E(tag, attrs, parent) { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; }

  /* ---------- money format (input in million VND) ---------- */
  window.fmtVND = function (m) {
    if (window.LANG === 'zh') {
      if (m >= 100) return fmtNum(m / 100, m % 100 ? 1 : 0) + ' 億越盾';
      return fmtNum(m * 100) + ' 萬越盾';
    }
    if (m >= 1000) return fmtNum(m / 1000, m % 1000 ? 1 : 0) + ' tỷ';
    return fmtNum(m, m % 1 ? 1 : 0) + ' triệu';
  };

  /* ================= A. curve ================= */
  const X0 = 70, X1 = 980, Y0 = 60, Y1 = 470;
  const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const f1 = t => .16 + .34 * sm(t / .5) + .02 * Math.sin(t * 22);
  const f2 = t => .44 * sm((t - .42) / .46);
  const f3 = t => .32 * sm((t - .7) / .3);
  const scaleY = (Y1 - Y0) / 1.32;
  let A = null;

  function buildCurve() {
    const svg = $('income-chart');
    if (!svg) return;
    svg.innerHTML = '';
    const defs = E('defs', {}, svg);
    const cp = E('clipPath', { id: 'incClip' }, defs);
    const clipRect = E('rect', { x: X0, y: 0, width: 0, height: 520 }, cp);
    const bands = [], blabels = [];
    for (let i = 0; i < 4; i++) {
      const x = X0 + (X1 - X0) * i / 4, w = (X1 - X0) / 4;
      bands.push(E('rect', { class: 'band', x: x + 1, y: Y0 - 30, width: w - 2, height: Y1 - Y0 + 30 }, svg));
      const tl = E('text', { class: 'band-l', x: x + 12, y: Y0 - 10 }, svg);
      tl.textContent = '0' + (i + 1) + '  ' + L(DATA.incomePhases[i].title);
      blabels.push(tl);
    }
    const N = 90, xs = [...Array(N + 1)].map((_, i) => i / N);
    const X = t => X0 + (X1 - X0) * t, Y = v => Y1 - v * scaleY;
    const area = (lo, hi) => 'M' + xs.map(t => `${X(t).toFixed(1)} ${Y(hi(t)).toFixed(1)}`).join(' L') + ' L' + xs.slice().reverse().map(t => `${X(t).toFixed(1)} ${Y(lo(t)).toFixed(1)}`).join(' L') + 'Z';
    const g = E('g', { 'clip-path': 'url(#incClip)' }, svg);
    E('path', { class: 'a1', d: area(() => 0, f1) }, g);
    E('path', { class: 'a2', d: area(f1, t => f1(t) + f2(t)) }, g);
    E('path', { class: 'a3', d: area(t => f1(t) + f2(t), t => f1(t) + f2(t) + f3(t)) }, g);
    E('path', { class: 'cap', d: 'M' + xs.map(t => `${X(t).toFixed(1)} ${Y(f1(t) + f2(t) + f3(t)).toFixed(1)}`).join(' L') }, g);
    E('line', { class: 'axis', x1: X0, y1: Y1, x2: X1, y2: Y1 }, svg);
    E('line', { class: 'axis', x1: X0, y1: Y0 - 30, x2: X0, y2: Y1 }, svg);
    const at = E('text', { class: 'ax-t', x: X1, y: Y1 + 30, 'text-anchor': 'end' }, svg); at.textContent = t('income.axisT') + ' →';
    const ay = E('text', { class: 'ax-t', x: X0 - 18, y: Y1, transform: `rotate(-90 ${X0 - 18} ${Y1})` }, svg); ay.textContent = t('income.axisY') + ' →';
    const lg = E('g', { class: 'lg' }, svg);
    [['a1', 'income.l1'], ['a2', 'income.l2'], ['a3', 'income.l3']].forEach(([c, k], i) => {
      E('rect', { class: c, x: X0 + 16, y: Y0 + 14 + i * 26, width: 14, height: 14 }, lg);
      const tx = E('text', { x: X0 + 40, y: Y0 + 26 + i * 26 }, lg); tx.textContent = t(k);
    });
    const ol = $('income-phases');
    ol.innerHTML = DATA.incomePhases.map((ph, i) => `<li><b>0${i + 1}</b><h4>${L(ph.title)}</h4><p>${L(ph.text)}</p></li>`).join('');
    A = { clipRect, bands, blabels, lis: [...ol.children], last: -1 };
  }

  function onCurve(p) {
    if (!A) return;
    const d = ease.inOut(seg(p, .04, .86));
    A.clipRect.setAttribute('width', ((X1 - X0) * d + 2).toFixed(1));
    const ph = Math.min(3, Math.floor(seg(p, .04, .9) * 4 * .999));
    if (ph !== A.last) {
      A.last = ph;
      A.bands.forEach((b, i) => b.classList.toggle('on', i === ph));
      A.blabels.forEach((b, i) => b.classList.toggle('on', i <= ph));
      A.lis.forEach((li, i) => li.classList.toggle('on', i === ph));
    }
  }

  /* ================= B. renewal stack ================= */
  let selYear = 0;
  function buildRenewal() {
    const box = $('renewal');
    if (!box) return;
    const m = DATA.renewalModel;
    const totals = [];
    let html = '';
    for (let k = 0; k < m.years; k++) {
      let segs = `<i class="seg new" style="--k:${k};--j:0" data-h="${m.newPerYear[k]}"></i>`, tot = m.newPerYear[k];
      for (let j = k - 1; j >= 0; j--) { const age = k - j, v = m.newPerYear[j] * m.renewalShare[age]; tot += v; segs += `<i class="seg ren" style="--k:${k};--j:${age};--age:${age}" data-h="${v}"></i>`; }
      totals.push(tot);
      html += `<button type="button" class="rcol" data-y="${k}" aria-pressed="${k === selYear}"><span class="stackv">${segs}</span><span class="yl">${t('ren.year', { n: k + 1 })}</span></button>`;
    }
    box.innerHTML = html;
    const max = Math.max(...totals) * 1.08;
    const grow = () => box.querySelectorAll('.seg').forEach(s => { s.style.height = (s.dataset.h / max * (box.clientHeight - 40)).toFixed(1) + 'px'; });
    if (box.classList.contains('is-in')) grow(); else box.addEventListener('reveal', grow, { once: true });
    box._grow = grow;
    caption();
  }
  function caption() { const c = $('renewal-cap'); if (c) c.textContent = t('ren.year', { n: selYear + 1 }) + ' — ' + t('ren.y' + (selYear + 1)); }
  document.addEventListener('click', e => {
    const b = e.target.closest('.rcol'); if (!b) return;
    selYear = +b.dataset.y;
    document.querySelectorAll('.rcol').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    caption();
  });
  addEventListener('resize', () => { const box = $('renewal'); if (box && box._grow && box.classList.contains('is-in')) box._grow(); });

  /* ================= C. part-time reward calculator ================= */
  const MAXM = 1500; // slider max, million VND
  function ptRender() {
    const cfg = window.SITE_CONFIG.PARTTIME_PROGRAM;
    const n = +$('pt-n').value, pay = +$('pt-pay').value;
    const match = pay * (cfg.matchRatio || 0);
    $('pt-n-out').textContent = n;
    $('pt-pay-out').textContent = fmtVND(pay);
    $('pt-out').innerHTML = `
      <div><dt>${t('pt.o1')}</dt><dd>${fmtVND(pay)}<small>${t('pt.per', { v: fmtVND(Math.round(pay / n * 10) / 10) })}</small></dd></div>
      <div><dt>${t('pt.o2')}</dt><dd>${fmtVND(match)}</dd></div>
      <div class="total"><dt>${t('pt.o3')}</dt><dd>${fmtVND(pay + match)}</dd></div>`;
    $('pt-v-team').textContent = fmtVND(pay);
    $('pt-v-new').textContent = fmtVND(match);
    $('pt-bar-team').style.height = Math.max(2, clamp(pay / MAXM) * 100) + '%';
    $('pt-bar-new').style.height = Math.max(2, clamp(match / MAXM) * 100) + '%';
    const ppl = $('pt-people');
    if (ppl.children.length !== n) ppl.innerHTML = '<i></i>'.repeat(n);
    ['pt-n', 'pt-pay'].forEach(id => { const r = $(id); r.style.setProperty('--fill', ((r.value - r.min) / (r.max - r.min) * 100) + '%'); });
  }
  function ptInit() {
    const cfg = window.SITE_CONFIG.PARTTIME_PROGRAM;
    if (!ptInit.done) {
      ptInit.done = true;
      $('pt-n').value = cfg.defaultPartners;
      $('pt-pay').value = cfg.defaultTeamPayVND / 1e6;
      ['pt-n', 'pt-pay'].forEach(id => $(id).addEventListener('input', ptRender));
    }
    $('pt-confirm').innerHTML = ['period', 'conditions', 'allocation', 'cap'].map(k => {
      const v = L(cfg[k]);
      return `<li><span>${t('pt.' + k)}</span><b class="${v ? '' : 'tbc'}">${v || t('pt.tbc')}</b></li>`;
    }).join('');
    ptRender();
  }

  function init() {
    buildCurve(); buildRenewal(); ptInit();
    if (!init.bound) { init.bound = true; window.Motion.addScene($('income-scroller'), onCurve); }
  }
  window.Income = { init };
})();
