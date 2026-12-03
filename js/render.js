/* =========================================================
   RENDERERS — data.js → DOM. Re-run on language change.
   Internal status labels (FACT/PENDING…) are never shown to candidates;
   PENDING items are skipped, sources open in the modal.
   ========================================================= */
(function () {
  const $ = id => document.getElementById(id);
  const src = id => id ? `<a class="src-link" href="#src-${id}">${t('ui.source')}</a>` : '';
  const val = v => (v && typeof v === 'object') ? L(v) : v;
  const numHTML = (v, cls) => typeof v === 'number' ? `<span class="${cls || ''}" data-count="${v}">${fmtNum(v)}</span>` : `<span class="${cls || ''}">${val(v)}</span>`;
  const R = {};

  R.timeline = () => {
    $('tl-list').innerHTML = DATA.timeline.filter(x => x.status !== 'PENDING').map((x, i) =>
      `<li class="tl-item" data-year="${x.year}"><span class="y">${x.year}</span><h3>${L(x.title)}</h3><p>${L(x.text)}</p>${src(x.sourceId)}</li>`).join('');
  };
  /* sticky year follows the item in the middle of the screen */
  let lastY = null;
  R.onTimeline = () => {
    const items = document.querySelectorAll('.tl-item');
    if (!items.length) return;
    const mid = innerHeight * .55;
    let cur = items[0], n = 0;
    items.forEach((it, i) => { const r = it.getBoundingClientRect(); const lit = r.top < mid; it.classList.toggle('lit', lit); if (lit) { cur = it; n = i; } });
    const y = cur.dataset.year;
    const yEl = $('tl-year');
    if (y !== lastY) { lastY = y; yEl.textContent = y; yEl.classList.remove('flip'); void yEl.offsetWidth; yEl.classList.add('flip'); }
    $('tl-fill').style.transform = `scaleX(${(n + 1) / items.length})`;
  };

  R.rankings = () => {
    $('rank-list').innerHTML = DATA.rankings.slice(1).map(r =>
      `<li data-reveal><span class="rv">${r.prefix || ''}${typeof r.value === 'number' ? `<span data-count="${r.value}">${fmtNum(r.value)}</span>` : val(r.value)}${r.suffix ? val(r.suffix) : ''}</span>
       <span class="rl">${L(r.label)}${r.detail ? `<small>${L(r.detail)}</small>` : ''}</span><span class="ry">${r.year} ${src(r.sourceId)}</span></li>`).join('');
  };
  R.stats = () => {
    $('stat-band').innerHTML = DATA.stats.map(s =>
      `<div class="stat" data-reveal><b>${s.prefix ? `<span class="pre">${val(s.prefix)}</span>` : ''}${numHTML(s.value)}${s.suffix ? `<small>${val(s.suffix)}</small>` : ''}</b><span>${L(s.label)} · ${s.year}</span></div>`).join('');
  };
  R.engines = () => {
    $('engines').innerHTML = DATA.engines.map(e => `<li><span class="ek">${e.key}</span><div><p class="et">${L(e.title)}</p><p class="ed">${L(e.text)}</p></div></li>`).join('');
  };

  R.costs = () => {
    $('cost-heads').innerHTML = DATA.costHeadlines.map(c =>
      `<div class="ch-fig" data-reveal><b>${window.LANG === 'zh' && c.valueZh ? c.valueZh : c.value}</b><span class="u">${L(c.unit)}</span><p>${L(c.label)}</p><a href="#src-${c.sourceId}">${t('ui.source')} ↗</a></div>`).join('');
    $('cost-table').innerHTML = '<tbody>' + DATA.costs.map(c => `<tr><td>${L(c.item)}</td><td>${L(c.range)}</td><td><a href="#src-${c.sourceId}">${t('ui.source')}</a></td></tr>`).join('') + '</tbody>';
  };
  R.gap = () => {
    const g = DATA.gap, have = Math.round(g.now), target = g.target;
    $('gap-dots').innerHTML = Array.from({ length: 100 }, (_, i) => `<i style="--i:${i}" class="${i < have ? 'have' : i < target ? 'target' : ''}"></i>`).join('');
  };

  R.growth = () => {
    $('stairs').innerHTML = DATA.education.map((e, i) => `<li style="--i:${i}"><b>0${i + 1}</b><span>${L(e)}</span></li>`).join('');
    const max = Math.max(...DATA.mdrt.map(m => m.value));
    $('mdrt-bars').innerHTML = DATA.mdrt.map(m => `<div class="mbar"><span>${m.year}</span><span class="tr"><i data-w="${(m.value / max * 100).toFixed(1)}"></i></span><b>${fmtNum(m.value)}</b></div>`).join('');
    const bars = $('mdrt-bars');
    const fillBars = () => bars.querySelectorAll('i').forEach(i => { i.style.width = i.dataset.w + '%'; });
    if (bars.classList.contains('is-in')) fillBars(); else bars.addEventListener('reveal', fillBars, { once: true });
    $('certs').innerHTML = DATA.certs.map(c => `<li><b>${c.prefix || ''}<span data-count="${c.value}">${fmtNum(c.value)}</span></b><span>${c.label} · ${L(c.sub)}</span></li>`).join('');
  };

  /* licence exam: "everyone takes it" */
  R.exam = () => {
    const E = DATA.examMarket;
    if (!E || !$('exam-month')) return;
    const m = E.month;
    const big = $('exam-month'); big.dataset.count = m.value; big.textContent = fmtNum(m.value);
    $('exam-month-label').textContent = L(m.label);
    $('exam-month-period').innerHTML = `${L(m.period)} · ${src(m.sourceId)}`;
    const items = E.stats.filter(x => x.status !== 'PENDING');
    if (E.cathay && E.cathay.status !== 'PENDING') items.push(E.cathay);
    $('exam-stats').innerHTML = items.map(x => `<li data-reveal><b data-count="${x.value}">${fmtNum(x.value)}</b><span>${L(x.label)}</span>${src(x.sourceId)}</li>`).join('');
    $('exam-steps').innerHTML = E.steps.map((st, i) => `<li><b>0${i + 1}</b><span>${L(st)}</span></li>`).join('') +
      `<li class="exam-steps-src">${src(E.stepsSourceId)}</li>`;
    // one dot ≈ 100 candidates; the gold dot is the reader
    const n = Math.round(m.value / 100);
    const you = Math.floor(n * 0.62);
    let dots = '';
    for (let i = 0; i < n; i++) dots += i === you ? `<i class="you" style="--i:${i}"><em>${t('exam.you')}</em></i>` : `<i style="--i:${i}"></i>`;
    $('exam-dots').innerHTML = dots;
  };

  /* ladders */
  let picked = { kind: 'sales', i: 0 };
  R.ladder = () => {
    $('ladder-sales').innerHTML = DATA.ladder.map((l, i) => `<li style="display:contents"><button type="button" style="--i:${i}" data-kind="sales" data-i="${i}" aria-pressed="false"><b>${l.code}</b></button></li>`).join('');
    $('ladder-mgmt').innerHTML = DATA.mgmt.map((m, i) => `<li><button type="button" data-kind="mgmt" data-i="${i}" aria-pressed="false"><b>${m.code}</b><span>${L(m.name)}</span></button></li>`).join('');
    R.rankPanel();
  };
  R.rankPanel = () => {
    document.querySelectorAll('[data-kind]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === picked.kind && +b.dataset.i === picked.i)));
    const d = picked.kind === 'sales' ? DATA.ladder[picked.i] : DATA.mgmt[picked.i];
    $('rank-panel').innerHTML = `<span class="code">${d.code}</span><h4>${L(d.name)}</h4><p>${L(d.position)}</p><p class="fine">${t('career.pending')}</p>`;
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-kind]'); if (!b) return;
    picked = { kind: b.dataset.kind, i: +b.dataset.i }; R.rankPanel();
  });

  /* Allen — horizontal camera on desktop, vertical on phones */
  R.allen = () => {
    const J = DATA.journey;
    $('allen-track').innerHTML = J.map((j, i) => `
      <article class="ap" data-i="${i}">
        <span class="ap-year" aria-hidden="true">${j.date.split('.')[0]}</span>
        <div class="ap-copy"><span class="d">${j.date}</span><h3>${L(j.title)}</h3><p>${L(j.text)}</p></div>
        <div class="ap-media ${j.images.length > 1 ? 'two' : ''}">${j.images.map(im => `
          <figure class="${im.portrait ? 'portrait' : ''}" data-lightbox tabindex="0"><img src="${im.src}" alt="${L(im.alt)}" loading="lazy"><figcaption>${L(im.cap)}</figcaption></figure>`).join('')}</div>
      </article>`).join('');
    $('allen-ticks').innerHTML = J.map((j, i) => `<li style="left:${(i / (J.length - 1) * 100).toFixed(2)}%">${j.date}</li>`).join('');
    R.sizeAllen();
  };
  const desktopAllen = () => innerWidth > 900;
  R.sizeAllen = () => {
    const sc = $('allen-scroller'), tr = $('allen-track');
    if (!sc || !tr) return;
    if (!desktopAllen()) { sc.style.height = ''; tr.style.transform = ''; return; }
    const dist = Math.max(0, tr.scrollWidth - innerWidth + 80);
    sc.style.height = (innerHeight + dist * 1.1) + 'px';
  };
  let lastTick = -1;
  R.onAllen = p => {
    if (!desktopAllen()) return;
    const tr = $('allen-track');
    const dist = Math.max(0, tr.scrollWidth - innerWidth + 80);
    tr.style.transform = `translate3d(${(-dist * p).toFixed(1)}px,0,0)`;
    $('allen-fill').style.transform = `scaleX(${p})`;
    const n = DATA.journey.length, k = Math.min(n - 1, Math.round(p * (n - 1)));
    if (k !== lastTick) { lastTick = k; document.querySelectorAll('#allen-ticks li').forEach((li, i) => li.classList.toggle('on', i <= k)); }
    document.querySelectorAll('.ap').forEach(ap => {
      const r = ap.getBoundingClientRect();
      const c = (r.left + r.width / 2 - innerWidth / 2) / innerWidth;   // -1..1 around centre
      const y = ap.querySelector('.ap-year');
      if (y) y.style.transform = `translateX(${(c * 120).toFixed(1)}px)`;
      ap.style.opacity = (1 - Math.min(.6, Math.abs(c) * .7)).toFixed(2);
    });
  };

  R.stories = () => {
    $('stories').innerHTML = DATA.stories.map(s => `
      <article class="story-item ${s.image.portrait ? 'portrait' : ''}">
        <figure class="si-media" data-lightbox tabindex="0" data-reveal="clip"><img src="${s.image.src}" alt="${L(s.image.alt)}" loading="lazy"><figcaption class="sr">${L(s.title)}</figcaption></figure>
        <div class="si-card" data-reveal><span class="k">${s.key}</span><h3>${L(s.title)}</h3><p>${L(s.text)}</p></div>
      </article>`).join('');
  };

  R.zalo = () => {
    const c = window.SITE_CONFIG, z = $('zalo');
    const qr = c.ZALO_QR_IMAGE ? `<figure class="qr-card"><img class="qr" src="${c.ZALO_QR_IMAGE}" alt="${t('join.qr')}" width="984" height="1200" loading="lazy" decoding="async"><figcaption>${t('join.scan')}</figcaption></figure>` : '';
    z.innerHTML = c.ZALO_CONTACT_URL
      ? `<a class="btn btn-gold" href="${c.ZALO_CONTACT_URL}" target="_blank" rel="noopener" data-zalo><span>${t('join.btn')}</span><i aria-hidden="true">→</i></a>${qr}`
      : qr || `<span class="btn" aria-disabled="true" role="link" data-zalo>${t('join.btn')}</span><p class="pending-note">${t('join.pending')}</p>`;
    if (c.OFFICE_ADDRESS) z.insertAdjacentHTML('beforeend', `<p class="fine">${L(c.OFFICE_ADDRESS)}</p>`);
  };

  R.sources = () => {
    $('src-list').innerHTML = DATA.sources.map(s => `<li id="src-${s.id}"><div>${L(s.title)}${s.url ? `<br><a href="${s.url}" target="_blank" rel="noopener">${s.url}</a>` : ''}<small>${t('src.accessed')}: ${s.accessed}${s.note ? ' · ' + L(s.note) : ''}</small></div></li>`).join('');
  };

  R.all = () => { R.timeline(); R.rankings(); R.stats(); R.engines(); R.costs(); R.gap(); R.growth(); R.exam(); R.ladder(); R.allen(); R.stories(); R.zalo(); R.sources(); };
  window.Render = R;
})();
