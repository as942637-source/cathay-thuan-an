/* =========================================================
   End-to-end check with a real browser — zero npm dependencies.
   Drives installed Chrome/Edge in headless mode over the DevTools Protocol
   (the same protocol Playwright uses), so nothing has to be downloaded.

   Usage:  node tools/serve.js 8080      (in another terminal)
           node tools/e2e.js [outDir] [baseUrl]
   Output: screenshots per viewport + a JSON report (outDir/report.json).
   ========================================================= */
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const OUT = path.resolve(process.argv[2] || 'e2e-out');
const BASE = process.argv[3] || 'http://localhost:8080/';
const PORT = 9333;
const BROWSERS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium'
];
const VIEWPORTS = [
  { name: 'desktop-1920', w: 1920, h: 1080, mobile: false },
  { name: 'laptop-1440', w: 1440, h: 900, mobile: false },
  { name: 'mobile-390', w: 390, h: 844, mobile: true }
];
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const exe = BROWSERS.find(p => fs.existsSync(p));
  if (!exe) throw new Error('No Chrome/Edge found');
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'cdp-'));
  const proc = spawn(exe, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars=false', 'about:blank'], { stdio: 'ignore' });
  let ver;
  for (let i = 0; i < 50 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { await sleep(200); } }
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  const page = targets.find(t => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0; const pending = new Map(); const errors = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const { res, rej } = pending.get(m.id); pending.delete(m.id); m.error ? rej(new Error(m.error.message)) : res(m.result); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(m.params.entry.text + ' ' + (m.params.entry.url || ''));
    if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'error' || m.params.type === 'warning')) errors.push(m.params.args.map(a => a.value).join(' '));
  });
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async expr => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description); return r.result.value; };
  const shot = async name => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 72 }); fs.writeFileSync(path.join(OUT, name + '.jpg'), Buffer.from(r.data, 'base64')); };
  const frames = n => evaluate(`new Promise(r => { let k = ${n}; const f = () => (--k ? requestAnimationFrame(f) : r(1)); requestAnimationFrame(f); })`);
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');

  const report = { base: BASE, date: new Date().toISOString(), viewports: {} };

  for (const vp of VIEWPORTS) {
    const R = report.viewports[vp.name] = { checks: {}, stops: [] };
    errors.length = 0;
    await send('Emulation.setDeviceMetricsOverride', { width: vp.w, height: vp.h, deviceScaleFactor: 1, mobile: vp.mobile });
    await send('Emulation.setTouchEmulationEnabled', { enabled: vp.mobile, maxTouchPoints: vp.mobile ? 5 : 1 });
    await send('Page.navigate', { url: BASE + '?lang=vi' });
    await sleep(2500);
    await evaluate(`document.fonts.ready.then(() => 1)`);

    /* --- static checks --- */
    R.checks.noHorizontalOverflow = await evaluate(`document.documentElement.scrollWidth <= innerWidth`);
    R.checks.rootIsScroller = await evaluate(`document.scrollingElement === document.documentElement && getComputedStyle(document.body).overflowY !== 'hidden' && getComputedStyle(document.documentElement).overflowY !== 'hidden'`);
    R.checks.pageHeight = await evaluate(`document.documentElement.scrollHeight`);
    R.checks.brokenImages = await evaluate(`[...document.images].filter(i => i.complete && i.naturalWidth === 0 && i.src).map(i => i.src)`);
    R.checks.missingI18n = await evaluate(`[...document.querySelectorAll('[data-i18n]')].filter(e => !e.textContent.trim() || e.textContent === e.dataset.i18n).map(e => e.dataset.i18n)`);
    R.checks.internalLabelsVisible = await evaluate(`(document.body.innerText.match(/\\b(FACT|PENDING|ESTIMATE)\\b|Đang xác minh|已查證|未查證|待確認/g) || []).length`);
    R.checks.officeListRemoved = await evaluate(`!document.getElementById('office-list')`);

    /* --- native scroll: mouse wheel must move the page --- */
    await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: vp.w / 2, y: vp.h / 2, deltaX: 0, deltaY: 600 });
    await sleep(600);
    R.checks.wheelScrolls = await evaluate(`scrollY > 0`);
    await evaluate(`scrollTo(0, 0)`);
    if (vp.mobile) {
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 700 }] });
      for (let k = 1; k <= 8; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 200, y: 700 - k * 50 }] }); await sleep(16); }
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(700);
      R.checks.touchScrolls = await evaluate(`scrollY > 0`);
      await evaluate(`scrollTo(0, 0)`);
    }
    // the whole document can be traversed: jump to the end and back
    R.checks.reachesBottom = await evaluate(`(scrollTo(0, document.documentElement.scrollHeight), new Promise(r => setTimeout(() => r(Math.abs(scrollY + innerHeight - document.documentElement.scrollHeight) < 4), 300)))`);
    await evaluate(`scrollTo(0, 0)`);

    /* --- scroll stops: screenshots + scene state --- */
    const stops = await evaluate(`(() => {
      const top = el => el.getBoundingClientRect().top + scrollY;
      const sc = (id, p) => { const e = document.getElementById(id); return top(e) + p * (e.offsetHeight - innerHeight); };
      const at = (sel, off = 0) => top(document.querySelector(sel)) + off;
      return [
        ['00-hero', 0], ['01-legacy', at('#legacy', 60)], ['02-timeline', at('#timeline', innerHeight * .9)], ['03-women', at('#women', 40)],
        ['04-paths', at('#paths', 40)], ['05-rank', at('#rankings', 40)], ['06-ranklist', at('#rank-list', -100)], ['07-stats', at('#stat-band', -200)], ['08-engines', at('#engines', -200)],
        ['10-map-a', sc('map-scroller', .05)], ['11-map-b', sc('map-scroller', .45)], ['12-map-final', sc('map-scroller', .95)],
        ['20-story-01', sc('story', .03)], ['21-story-01b', sc('story', .16)], ['22-story-02', sc('story', .36)], ['23-story-03', sc('story', .56)],
        ['24-story-04', sc('story', .73)], ['25-story-05', sc('story', .86)], ['26-story-final', sc('story', .985)],
        ['30-costs', at('#costs', 60)], ['31-calc', at('#calc', -80)], ['32-gap', at('#gap', -120)],
        ['40-growth', at('#growth', 60)], ['41-stairs', at('#stairs', -160)], ['42-mdrt', at('.mdrt', -120)],
        ['50-age', at('#career', 60)], ['51-age-1', sc('age-scroller', .06)], ['52-age-2', sc('age-scroller', .28)], ['53-age-3', sc('age-scroller', .45)], ['54-age-4', sc('age-scroller', .62)], ['55-age-5', sc('age-scroller', .82)], ['56-age-final', sc('age-scroller', .97)],
        ['60-ladder', at('#ladder', 60)], ['61-ladders', at('.ladders', -120)],
        ['70-income-a', sc('income-scroller', .15)], ['71-income-b', sc('income-scroller', .55)], ['72-income-c', sc('income-scroller', .95)], ['73-renewal', at('#renewal-wrap', -120)], ['74-pt', at('#pt', 40)], ['75-pt-calc', at('.pt-grid', -120)],
        ['80-flex', at('#flex', 60)],
        ['90-allen-0', sc('allen-scroller', 0)], ['91-allen-1', sc('allen-scroller', .3)], ['92-allen-2', sc('allen-scroller', .6)], ['93-allen-3', sc('allen-scroller', 1)],
        ['95-team', at('#team', 60)], ['96-team-2', at('#stories', 400)], ['98-join', at('#join', 0)]
      ];
    })()`);
    for (const [name, y] of stops) {
      await evaluate(`scrollTo(0, ${Math.max(0, Math.round(y))})`);
      await frames(3); await sleep(1300);
      const state = await evaluate(`({
        y: scrollY,
        overflowX: document.documentElement.scrollWidth > innerWidth,
        story: document.querySelector('#sc-num') && document.querySelector('#sc-num').textContent,
        mapYear: document.getElementById('map-year').textContent,
        mapLit: document.querySelectorAll('#vn-map .city.on').length,
        ageStage: [...document.querySelectorAll('#age-steps li')].findIndex(l => l.classList.contains('on')),
        offscreenText: [...document.querySelectorAll('h1,h2,h3,h4,p,li,b,span')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.top < innerHeight && r.bottom > 0 && (r.right > innerWidth + 2 || r.left < -2) && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.allen-track,.hero-title,.dip-word,.ap-year,.nav,.engines,.rank-num,.tl-year,.mdrt-big,.story-final') }).map(e => (e.className || e.tagName) + ':' + e.textContent.trim().slice(0, 30)).slice(0, 5)
      })`);
      R.stops.push(Object.assign({ name }, state));
      await shot(`${vp.name}-${name}`);
    }

    /* --- compare slider: mouse drag, keyboard, touch --- */
    await evaluate(`document.getElementById('compare').scrollIntoView({block:'center'})`); await sleep(1400);
    const box = await evaluate(`(() => { const r = document.getElementById('compare').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
    const cy = box.y + box.h / 2;
    const y0 = await evaluate('scrollY');
    if (!vp.mobile) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + box.w * .5, y: cy });
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x + box.w * .5, y: cy, button: 'left', clickCount: 1 });
      for (let k = 1; k <= 10; k++) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x + box.w * (.5 - k * .03), y: cy, button: 'left', buttons: 1 });
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x + box.w * .2, y: cy, button: 'left', clickCount: 1 });
      R.checks.compareMouseDrag = await evaluate(`Math.round(Compare.get())`);
      await evaluate(`document.querySelector('.compare-handle').focus()`);
      for (let k = 0; k < 3; k++) { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); }
      R.checks.compareKeyboard = await evaluate(`Math.round(Compare.get())`);
    } else {
      await evaluate(`Compare.set(50)`);
      // horizontal swipe on the photo → moves divider, page does not scroll
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.w * .5, y: cy }] });
      for (let k = 1; k <= 10; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.w * (.5 + k * .035), y: cy }] }); await sleep(16); }
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(300);
      R.checks.compareTouchDrag = await evaluate(`Math.round(Compare.get())`);
      R.checks.compareTouchDidNotScroll = (await evaluate('scrollY')) === y0;
      // vertical swipe on the photo → page scrolls, divider unchanged
      const before = await evaluate(`Math.round(Compare.get())`);
      await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.w * .5, y: cy + 60 }] });
      for (let k = 1; k <= 10; k++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + box.w * .5 + 2, y: cy + 60 - k * 22 }] }); await sleep(16); }
      await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await sleep(700);
      R.checks.compareVerticalSwipeScrollsPage = (await evaluate('scrollY')) > y0;
      R.checks.compareVerticalSwipeKeepsDivider = (await evaluate(`Math.round(Compare.get())`)) === before;
    }

    /* --- part-time calculator --- */
    R.checks.ptDefault = await evaluate(`document.getElementById('pt-out').innerText.replace(/\\s+/g, ' ')`);
    R.checks.ptChanged = await evaluate(`(() => { const n = document.getElementById('pt-n'), p = document.getElementById('pt-pay'); n.value = 20; p.value = 600; n.dispatchEvent(new Event('input')); p.dispatchEvent(new Event('input')); const s = document.getElementById('pt-out').innerText.replace(/\\s+/g, ' '); n.value = 10; p.value = 300; p.dispatchEvent(new Event('input')); n.dispatchEvent(new Event('input')); return s; })()`);
    R.checks.zalo = await evaluate(`(() => { const z = document.getElementById('zalo'), q = z.querySelector('img.qr'), a = z.querySelector('a[data-zalo]'); return { qr: q ? q.getAttribute('src') : null, link: a ? a.href : null, disabledButton: !!z.querySelector('[aria-disabled]') }; })()`);

    /* --- language switch: no reload, keeps place --- */
    await evaluate(`document.getElementById('costs').scrollIntoView()`); await sleep(1200);
    const lang = await evaluate(`(async () => {
      window.__noReload = 1;
      const a = document.querySelector('#costs h2'); const t0 = a.getBoundingClientRect().top;
      document.querySelector('.lang [data-lang=zh]').click();
      await new Promise(r => setTimeout(r, 600));
      const t1 = document.querySelector('#costs h2').getBoundingClientRect().top;
      return { noReload: window.__noReload === 1, htmlLang: document.documentElement.lang, url: location.search, stored: localStorage.getItem('cathay-ta-lang'), drift: Math.round(t1 - t0), title: document.querySelector('#costs h2').getAttribute('aria-label') };
    })()`);
    R.checks.langSwitch = lang;
    await shot(`${vp.name}-zz-zh-costs`);
    await evaluate(`scrollTo(0, 0)`); await sleep(1200); await shot(`${vp.name}-zz-zh-hero`);
    const st = await evaluate(`(() => { const e = document.getElementById('story'); return e.getBoundingClientRect().top + scrollY + .36 * (e.offsetHeight - innerHeight); })()`);
    await evaluate(`scrollTo(0, ${Math.round(st)})`); await frames(3); await sleep(1300); await shot(`${vp.name}-zz-zh-story`);
    R.checks.missingI18nZh = await evaluate(`[...document.querySelectorAll('[data-i18n]')].filter(e => !e.textContent.trim() || e.textContent === e.dataset.i18n).map(e => e.dataset.i18n)`);
    await evaluate(`document.querySelector('.lang [data-lang=vi]').click()`);
    R.errors = errors.slice();
  }
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  ws.close(); proc.kill();
  console.log(JSON.stringify(Object.fromEntries(Object.entries(report.viewports).map(([k, v]) => [k, { checks: v.checks, errors: v.errors, problems: v.stops.filter(s => s.overflowX || s.offscreenText.length).map(s => ({ n: s.name, o: s.overflowX, t: s.offscreenText })) }])), null, 1));
}
main().catch(e => { console.error(e); process.exit(1); });
