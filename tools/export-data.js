// Exports js/data.js to data/*.json (reference copies for review / other tools).
// The site itself reads js/data.js so it also works from file:// without fetch().
// Usage: node tools/export-data.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.resolve(__dirname, '..');
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8'), ctx);
const D = ctx.window.DATA;
const out = {
  'timeline.json': D.timeline,
  'offices.json': { scale: D.vnScale, branches: D.offices, home: D.homeOffice },
  'market-statistics.json': { gap: D.gap, costHeadlines: D.costHeadlines, costs: D.costs, scenarios: D.scenarios, bhytOptions: D.bhytOptions },
  'brand-and-scale.json': { rankings: D.rankings, stats: D.stats, engines: D.engines, mdrt: D.mdrt, certs: D.certs },
  'sources.json': D.sources
};
fs.mkdirSync(path.join(root, 'data'), { recursive: true });
for (const [f, v] of Object.entries(out)) fs.writeFileSync(path.join(root, 'data', f), JSON.stringify(v, null, 2) + '\n');
console.log('Wrote', Object.keys(out).join(', '));
