/* =========================================================
   Medical cost & household-pressure SIMULATOR (illustration).
   Amounts in million VND. Assumptions: DATA.scenarios / DATA.bhytOptions.
   ========================================================= */
(function () {
  const $ = id => document.getElementById(id);
  const ids = ['c-scenario', 'c-months', 'c-income', 'c-loss', 'c-other', 'c-bhyt'];

  function options() {
    const sc = $('c-scenario'), bh = $('c-bhyt');
    const sv = sc.value, bv = bh.value;
    sc.innerHTML = DATA.scenarios.map(s => `<option value="${s.id}">${L(s.name)}</option>`).join('');
    bh.innerHTML = DATA.bhytOptions.map(b => `<option value="${b.id}">${L(b.name)}</option>`).join('');
    sc.value = sv || DATA.scenarios[1].id;
    bh.value = bv || DATA.bhytOptions[1].id;
  }

  function compute() {
    const s = DATA.scenarios.find(x => x.id === $('c-scenario').value);
    const rate = DATA.bhytOptions.find(x => x.id === $('c-bhyt').value).rate;
    const months = +$('c-months').value, income = +$('c-income').value;
    const loss = +$('c-loss').value / 100, otherM = +$('c-other').value;
    let medical = 0, bhyt = 0;
    s.oneTime.forEach(i => { medical += i.amount; bhyt += i.amount * i.eligible * rate; });
    s.monthly.forEach(i => { const m = Math.min(months, i.maxMonths || months); const a = i.amount * m; medical += a; bhyt += a * i.eligible * rate; });
    const oop = medical - bhyt, incomeLoss = income * loss * months, other = otherM * months;
    const total = oop + incomeLoss + other;
    return { months, income, loss, otherM, medical, bhyt, oop, incomeLoss, other, total, monthsOfIncome: income ? total / income : 0 };
  }

  const money = v => fmtNum(Math.round(v), 0);
  function render() {
    const r = compute(), u = t('ui.calc.unit');
    $('o-months').textContent = `${r.months} ${t('ui.calc.month')}`;
    $('o-income').textContent = `${r.income} ${u}`;
    $('o-loss').textContent = `${Math.round(r.loss * 100)}%`;
    $('o-other').textContent = `${fmtNum(r.otherM, r.otherM % 1 ? 1 : 0)} ${u}`;
    const pct = v => (r.total ? v / r.total * 100 : 0).toFixed(1) + '%';
    const cell = (k, v) => `<div class="calc-cell"><span>${t(k)}</span><b>${money(v)}</b></div>`;
    $('calc-out').innerHTML = cell('ui.calc.medical', r.medical) + cell('ui.calc.bhytPaid', r.bhyt) + cell('ui.calc.oop', r.oop) + cell('ui.calc.incomeLoss', r.incomeLoss) + cell('ui.calc.otherOut', r.other) +
      `<div class="calc-total"><b>${money(r.total)}<small>${u}</small></b><p class="pressure">${t('ui.calc.total')} · ${t('ui.calc.pressure', { m: fmtNum(r.monthsOfIncome, 1) })}</p></div>
       <div class="stack" aria-hidden="true"><i class="s1" style="width:${pct(r.oop)}"></i><i class="s2" style="width:${pct(r.incomeLoss)}"></i><i class="s3" style="width:${pct(r.other)}"></i></div>`;
    ['c-months', 'c-income', 'c-loss', 'c-other'].forEach(id => { const x = $(id); x.style.setProperty('--fill', ((x.value - x.min) / (x.max - x.min) * 100) + '%'); });
  }

  function init() {
    options(); render();
    if (!init.bound) { init.bound = true; ids.forEach(id => $(id).addEventListener('input', render)); }
  }
  window.Calculator = { init, compute };
})();
