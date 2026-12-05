/* =========================================================
   Soundtrack test — drives the real page in Chromium (Playwright) and checks
   the music system against the 12 scenarios in docs/SOUNDTRACK.md, plus an
   offline render that measures clipping, clicks and loudness per scene.

   Usage:   npm i -D playwright   (once; or use a global install)
            node tools/soundtrack-test.js [outDir]
   Output:  console summary + outDir/soundtrack-report.json (default test-results/)
   Runs its own static server on port 8911.
   ========================================================= */
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'test-results'));
const PORT = 8911, BASE = `http://localhost:${PORT}/`;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.wav': 'audio/wav' };
const sleep = ms => new Promise(r => setTimeout(r, ms));

const results = [];
function check(name, ok, detail) { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail != null ? '  — ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); }

/* sample the engine every 100 ms while `fn` runs: never more than 2 scenes
   sounding, and no scene's gain moving faster than a fade allows */
async function watch(page, fn) {
  const samples = [];
  let on = true;
  const loop = (async () => { while (on) { samples.push(await page.evaluate(() => { const s = Soundtrack.state(); return s.engine ? s.engine.players : []; })); await sleep(100); } })();
  await fn();
  on = false; await loop;
  let maxSounding = 0, maxStep = 0;
  for (let i = 0; i < samples.length; i++) {
    maxSounding = Math.max(maxSounding, samples[i].filter(p => p.gain > .001).length);
    if (i) for (const p of samples[i]) { const q = samples[i - 1].find(x => x.id === p.id); if (q) maxStep = Math.max(maxStep, Math.abs(p.gain - q.gain)); }
  }
  return { maxSounding, maxStep: +maxStep.toFixed(3), samples: samples.length };
}
const state = page => page.evaluate(() => Soundtrack.state());
async function scrollToSection(page, id, frac) {
  await page.evaluate(([id, frac]) => { const el = document.getElementById(id); const top = el.getBoundingClientRect().top + scrollY; scrollTo(0, top + (frac || 0) * el.offsetHeight - innerHeight * .3); }, [id, frac]);
}
async function scrollToStory(page, p) {
  await page.evaluate(p => { const el = document.getElementById('story'); const top = el.getBoundingClientRect().top + scrollY; scrollTo(0, top + p * (el.offsetHeight - innerHeight)); }, p);
}
async function waitScene(page, id, ms) {
  const t0 = Date.now();
  while (Date.now() - t0 < (ms || 6000)) { const s = await state(page); if (s.engine && s.engine.target === id) return true; await sleep(100); }
  return false;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); res.end(buf); });
  }).listen(PORT);

  // the browser's normal rule: no sound without a user gesture
  const browser = await chromium.launch({ args: ['--autoplay-policy=user-gesture-required'] });
  const errors = [];
  const newPage = async (opts) => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1440, height: 900 } }, opts || {}));
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
    return page;
  };

  /* ---- offline render: clipping / clicks / loudness ---- */
  {
    const page = await newPage();
    await page.goto(BASE);
    const r = await page.evaluate(async () => {
      const S = window.Soundtrack, sr = 44100;
      async function render(steps, dur) {
        const ctx = new OfflineAudioContext(2, sr * dur, sr), E = new S.Engine(ctx, { volume: .49 });
        const sc = id => id && S.CFG.scenes.find(s => s.id === id);
        const marks = new Set(); for (let t = .25; t < dur; t += .25) marks.add(+t.toFixed(2)); steps.forEach(s => s.at && marks.add(s.at));
        let maxPlayers = 0;
        [...marks].sort((a, b) => a - b).forEach(t => ctx.suspend(t).then(() => { steps.filter(s => s.at === t).forEach(s => E.go(sc(s.to))); E.pump(); maxPlayers = Math.max(maxPlayers, E.players.filter(p => p.valueAt(t) > .001).length); ctx.resume(); }));
        E.go(sc(steps[0].to)); E.pump();
        const L = (await ctx.startRendering()).getChannelData(0);
        let peak = 0, sum = 0, jump = 0, nan = 0;
        for (let i = 2; i < L.length; i++) { const x = L[i]; if (!isFinite(x)) { nan++; continue; } peak = Math.max(peak, Math.abs(x)); sum += x * x; jump = Math.max(jump, Math.abs(x - 2 * L[i - 1] + L[i - 2])); }
        return { peak: +peak.toFixed(3), rmsDb: +(10 * Math.log10(sum / L.length)).toFixed(1), jump: +jump.toFixed(3), nan, maxPlayers };
      }
      const out = {};
      for (const s of S.CFG.scenes) out[s.id] = await render([{ at: 0, to: s.id }], 24);
      out._stress = await render([{ at: 0, to: 'family' }, { at: 6, to: 'risk' }, { at: 6.7, to: 'origami' }, { at: 7.4, to: 'protection' }, { at: 8.1, to: 'career' }, { at: 9, to: 'protection' }, { at: 10.5, to: 'family' }, { at: 13, to: null }, { at: 14, to: 'team' }, { at: 15, to: 'finale' }, { at: 15.2, to: 'team' }], 22);
      return out;
    });
    const scenes = Object.entries(r).filter(([k]) => k[0] !== '_');
    const loud = scenes.map(([, v]) => v.rmsDb);
    check('Offline: no clipping (peak < 0.9) in any scene', scenes.every(([, v]) => v.peak < .9), scenes.map(([k, v]) => `${k} ${v.peak}`).join(', '));
    check('Offline: no clicks (sample-to-sample jump < 0.15) in any scene', scenes.every(([, v]) => v.jump < .15 && v.nan === 0), scenes.map(([k, v]) => `${k} ${v.jump}`).join(', '));
    check('Offline: scenes within 3 dB of each other in loudness', Math.max(...loud) - Math.min(...loud) <= 3, scenes.map(([k, v]) => `${k} ${v.rmsDb} dB`).join(', '));
    check('Offline stress (11 changes incl. reversals and silence): no clicks, no clipping, ≤ 2 scenes sounding', r._stress.jump < .15 && r._stress.peak < .9 && r._stress.maxPlayers <= 2, r._stress);
    results.offline = r;
    await page.context().close();
  }

  /* ---- 1. first visit (startMode 'auto') ---- */
  const page = await newPage();
  await page.goto(BASE);
  await sleep(1500);
  let s = await state(page);
  check('1. First visit: no choice card (music starts by itself)', !(await page.isVisible('.snd-intro')));
  check('1. First visit, browser blocks sound at load: nothing plays yet, control says "tap to hear music"', !s.playing && s.status === 'waiting' && /Chạm vào trang để nghe nhạc/.test(await page.textContent('.snd-btn')), { status: s.status, audio: s.audio });
  await page.screenshot({ path: path.join(OUT, 'soundtrack-waiting.png') });

  /* ---- 2. first interaction anywhere starts the music ---- */
  await page.mouse.click(700, 420);
  await sleep(1500);
  s = await state(page);
  check('2. First click anywhere on the page: audio running, opening scene playing', s.playing && s.audio === 'running' && s.engine.target === 'opening', { audio: s.audio, target: s.engine && s.engine.target, players: s.engine && s.engine.players });
  check('2. Started once only (no duplicate start)', s.engine.log.length === 1, s.engine.log);

  /* ---- 3. sad (family) → protection, scrolled slowly through the story ---- */
  await scrollToStory(page, .05);
  check('3a. Family scene detected at the start of the origami story', await waitScene(page, 'family'));
  const w3 = await watch(page, async () => {
    for (const p of [.3, .5, .7, .9]) { await scrollToStory(page, p); await sleep(2200); }
    await waitScene(page, 'protection');
  });
  s = await state(page);
  const seq = s.engine.log.map(l => l.to).join(' → ');
  check('3. Family → risk → origami → protection, in order, as the reader scrolls', /family → risk → origami → protection/.test(seq), seq);
  check('3. During the story: ≤ 2 scenes sounding at any moment, no gain jumps (≤ 0.25 per 100 ms)', w3.maxSounding <= 2 && w3.maxStep <= .25, w3);

  /* ---- 4. protection → team ---- */
  const w4 = await watch(page, async () => { await scrollToSection(page, 'allen', .1); await waitScene(page, 'team', 8000); await sleep(3500); });
  s = await state(page);
  check('4. Protection → team introduction', s.engine.target === 'team' && s.active === 'team', { target: s.engine.target, log: s.engine.log.slice(-3) });
  check('4. Transition smooth (≤ 2 sounding, no jumps)', w4.maxSounding <= 2 && w4.maxStep <= .25, w4);

  /* ---- 5. fast scroll top → bottom ---- */
  await scrollToSection(page, 'home'); await waitScene(page, 'opening', 8000); await sleep(3500);
  let before = (await state(page)).engine.log.length;
  const w5 = await watch(page, async () => {
    const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (let i = 1; i <= 24; i++) { await page.evaluate(y => scrollTo(0, y), H * i / 24); await sleep(45); }
    await waitScene(page, 'finale', 6000); await sleep(1500);
  });
  s = await state(page);
  const fast = s.engine.log.slice(before).map(l => l.to);
  check('5. Fast scroll through all 9 scenes: one change only (straight to the final scene)', fast.length === 1 && fast[0] === 'finale', fast);
  check('5. Fast scroll: ≤ 2 sounding, no jumps', w5.maxSounding <= 2 && w5.maxStep <= .25, w5);

  /* ---- 6. scroll back up: previous scene returns, and resumes where it was ---- */
  await scrollToSection(page, 'team', .3);
  check('6. Scrolling back up returns to the previous scene (team)', await waitScene(page, 'team', 6000));
  await sleep(500);
  s = await state(page);
  const teamPlayer = s.engine.players.find(p => p.id === 'team');
  check('6. Team scene resumes from where it left off (position: resume), not from bar 0', teamPlayer && teamPlayer.bar > 3, teamPlayer);

  /* ---- 12. in and out of the same scene repeatedly ---- */
  before = s.engine.log.length;
  const w12 = await watch(page, async () => {
    for (let i = 0; i < 6; i++) { await scrollToSection(page, i % 2 ? 'team' : 'join', .3); await sleep(300); }       // quicker than the dwell: ignored
    await scrollToSection(page, 'team', .3); await sleep(1500);
    for (let i = 0; i < 4; i++) { await scrollToSection(page, i % 2 ? 'team' : 'join', .3); await sleep(1200); }      // slower: each one counts
    await sleep(3500);
  });
  s = await state(page);
  const rep = s.engine.log.slice(before).map(l => l.to);
  check('12. Repeated in/out of a scene: quick flicks ignored, slow ones followed in order', rep.join(',') === 'finale,team,finale,team', rep);
  check('12. Repeated in/out: ≤ 2 sounding, no jumps, no duplicate players', w12.maxSounding <= 2 && w12.maxStep <= .25 && new Set(s.engine.players.map(p => p.id)).size === s.engine.players.length, Object.assign({ players: s.engine.players }, w12));

  /* ---- 10. language switch ---- */
  before = s.engine.log.length;
  await page.click('.lang button[data-lang="zh"]');
  await sleep(1200);
  s = await state(page);
  await page.click('.snd-btn');
  const zhPanel = await page.textContent('#snd-panel');
  check('10. Language switch: music keeps playing, no scene change', s.playing && s.engine.log.length === before, { log: s.engine.log.slice(before) });
  check('10. Language switch: panel in Chinese (配樂 / 目前場景 / 團隊)', /配樂/.test(zhPanel) && /目前場景/.test(zhPanel) && /團隊/.test(zhPanel), zhPanel.slice(0, 80));
  await page.screenshot({ path: path.join(OUT, 'soundtrack-panel-zh.png') });

  /* ---- 11. resize ---- */
  before = s.engine.log.length;
  await page.setViewportSize({ width: 900, height: 700 }); await sleep(600);
  await page.setViewportSize({ width: 1440, height: 900 }); await sleep(1500);
  s = await state(page);
  check('11. Window resize: no spurious scene change, still playing', s.playing && s.engine.log.length === before, s.engine.log.slice(before));

  /* ---- 9. file track that fails to load (network down) → built-in fallback ---- */
  await page.evaluate(() => {
    Soundtrack.CFG.TRACKS.familyFile = { kind: 'file', src: 'assets/audio/does-not-exist.m4a', fallback: 'family', title: 'test', creator: 'test', source: 'test', license: 'test', commercial: true };
    Soundtrack.CFG.scenes.find(s => s.id === 'family').track = 'familyFile';
  });
  await page.context().setOffline(true);
  await scrollToStory(page, .05);
  const fb = await waitScene(page, 'family', 6000);
  await sleep(1500);
  s = await state(page);
  check('9. Music file unavailable (offline): falls back to the built-in score, status says so', fb && s.status === 'fallback' && s.engine.players.some(p => p.id === 'family' && p.gain > 0), { status: s.status, players: s.engine.players });
  await page.context().setOffline(false);

  /* ---- 9b. a real file loads, loops and crossfades the same way ---- */
  // serve a 3-second test WAV (soft 220 Hz tone) at a same-origin path
  const sr = 22050, n = sr * 3, wav = Buffer.alloc(44 + n * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sr, 24); wav.writeUInt32LE(sr * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) wav.writeInt16LE(Math.round(Math.sin(2 * Math.PI * 220 * i / sr) * 6000), 44 + i * 2);
  await page.route('**/assets/audio/test-tone.wav', r => r.fulfill({ status: 200, contentType: 'audio/wav', body: wav }));
  await page.evaluate(() => { Soundtrack.CFG.TRACKS.familyFile.src = 'assets/audio/test-tone.wav'; });
  await scrollToSection(page, 'costs', .3); await waitScene(page, 'risk', 6000); await sleep(4500);
  await scrollToStory(page, .05);
  await waitScene(page, 'family', 6000); await sleep(3000);
  s = await state(page);
  check('9b. Licensed-file path: file decodes, loops and fades in like the built-in scores', s.status === 'playing' && s.engine.players.some(p => p.id === 'family' && p.gain > .3), { status: s.status, players: s.engine.players });

  /* ---- 7. manual off ---- */
  if (!(await page.isVisible('#snd-panel'))) await page.click('.snd-btn');
  await page.click('.snd-toggle');
  await sleep(1500);
  s = await state(page);
  check('7. Music off from the panel: stops within ~1 s, audio suspended', !s.playing && s.audio === 'suspended' && s.engine.players.length === 0, { audio: s.audio, players: s.engine.players });
  await scrollToSection(page, 'team', .3); await sleep(2000);
  s = await state(page);
  check('7. Music off: later scene changes stay silent', !s.playing && s.engine.players.length === 0 && s.audio === 'suspended');
  check('7. Music off: choice remembered as "off" for this session', (await page.evaluate(() => JSON.parse(sessionStorage.getItem('cathay-soundtrack')).choice)) === 'off');
  await page.reload(); await sleep(2000);
  s = await state(page);
  await page.mouse.click(700, 420); await sleep(1200);
  s = await state(page);
  check('7. After reload in the same session: switched-off music does not auto-start, even after a click', s.audio === 'none' && !s.playing && s.status === 'muted', s);

  /* ---- keyboard ---- */
  await page.focus('.snd-btn'); await page.keyboard.press('Enter'); await sleep(200);
  const opened = await page.isVisible('#snd-panel');
  await page.keyboard.press('Escape'); await sleep(200);
  const closed = !(await page.isVisible('#snd-panel'));
  const focusBack = await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('snd-btn'));
  check('Keyboard: Enter opens the panel, Escape closes it and returns focus', opened && closed && focusBack);
  await page.context().close();

  /* ---- 8. mobile: autoplay rules ---- */
  const mob = await newPage(Object.assign({}, devices['Pixel 7']));
  await mob.goto(BASE); await sleep(1200);
  await mob.evaluate(() => scrollTo(0, 400)); await sleep(800);
  s = await state(mob);
  check('8. Mobile: page load and scrolling alone do not play sound (browser rule)', !s.playing && s.audio !== 'running', { audio: s.audio, status: s.status });
  await mob.tap('body', { position: { x: 200, y: 300 } }); await sleep(1500);
  s = await state(mob);
  check('8. Mobile: the first tap anywhere starts the music', s.playing && s.audio === 'running', { audio: s.audio });
  const box = await mob.locator('.snd-btn').boundingBox();
  check('8. Mobile: control is a 44 px round button in the corner', box && Math.round(box.width) === 44 && box.x > 300, box);
  await mob.evaluate(() => scrollTo(0, 0)); await sleep(300);
  await mob.screenshot({ path: path.join(OUT, 'soundtrack-mobile.png') });
  await mob.context().close();

  /* ---- 8b. browsers that allow autoplay: music starts at load with no interaction ---- */
  const free = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const fp = await (await free.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  fp.on('pageerror', e => errors.push(e.message));
  await fp.goto(BASE); await sleep(2000);
  s = await state(fp);
  check('8b. Where the browser allows autoplay: music starts at load, no click needed', s.playing && s.audio === 'running' && s.engine.target === 'opening', { audio: s.audio, status: s.status });
  await free.close();

  /* ---- reduced motion ---- */
  const rm = await newPage({ reducedMotion: 'reduce' });
  await rm.goto(BASE); await sleep(600);
  await rm.mouse.click(700, 420); await sleep(800);
  const anim = await rm.evaluate(() => getComputedStyle(document.querySelector('.snd-btn .snd-eq i')).animationName);
  check('Reduced motion: music allowed, sound-wave icon does not animate', anim === 'none', anim);
  await rm.context().close();

  /* ---- browser without Web Audio ---- */
  const na = await newPage();
  await na.addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; });
  await na.goto(BASE); await sleep(1500);
  s = await state(na);
  const naCard = await na.isVisible('.snd-intro');
  await na.click('.snd-btn');
  const naStatus = await na.textContent('.snd-status');
  check('No Web Audio: no card, control says "not supported", site works', !naCard && /không hỗ trợ/.test(naStatus) && s.audio === 'none', naStatus);
  await na.context().close();

  check('No page errors during the whole run', errors.length === 0, errors);
  await browser.close(); server.close();
  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} passed`);
  fs.writeFileSync(path.join(OUT, 'soundtrack-report.json'), JSON.stringify({ date: new Date().toISOString(), pass, total: results.length, results, offline: results.offline }, null, 2));
  process.exit(pass === results.length ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });
