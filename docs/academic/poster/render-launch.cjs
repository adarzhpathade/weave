// Renders the launch poster to an A1-landscape PDF and a PNG preview.
// Usage (from repo root): node docs/academic/poster/render-launch.cjs
const { chromium } = require(process.cwd() + '/node_modules/playwright');
const path = require('path');
const { pathToFileURL } = require('url');
(async () => {
  const dir = path.resolve('docs/academic/poster');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 3179, height: 2245 } }); // 841x594 mm at 96 dpi
  await p.goto(pathToFileURL(path.join(dir, 'weave-poster-launch.html')).href, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const fit = await p.evaluate(() => [...document.querySelectorAll('.hero,.show,.why')].map(c => `${c.className}: content ${c.scrollHeight}px / box ${c.clientHeight}px`));
  console.log(fit.join('\n'));
  await p.pdf({ path: path.join(dir, 'Weave-Poster-Launch-A1.pdf'), preferCSSPageSize: true, printBackground: true });
  await p.screenshot({ path: path.join(dir, 'Weave-Poster-Launch-preview.png'), scale: 'css' });
  await b.close();
})();
