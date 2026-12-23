// Renders the classic-design poster to an A1-landscape PDF + PNG, and checks text size and fit.
// Usage (from repo root): node docs/academic/poster/render-classic.cjs
const { chromium } = require(process.cwd() + '/node_modules/playwright');
const path = require('path');
const { pathToFileURL } = require('url');
(async () => {
  const dir = path.resolve('docs/academic/poster');
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 3179, height: 2245 } }); // 841x594 mm at 96 dpi
  await p.goto(pathToFileURL(path.join(dir, 'weave-poster-classic.html')).href, { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const res = await p.evaluate(() => {
    const MIN = 37.3; // 28pt at 96 dpi
    const small = new Map();
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode; const t = n.textContent.trim();
      if (!t || n.parentElement.closest('script,style')) continue;
      const px = parseFloat(getComputedStyle(n.parentElement).fontSize);
      if (px < MIN - 0.1) small.set(t.slice(0, 40), px.toFixed(1) + 'px');
    }
    const fit = [...document.querySelectorAll('.col')].map((c, i) => {
      const cs = getComputedStyle(c), box = c.getBoundingClientRect();
      const last = [...c.children].filter(e => getComputedStyle(e).position !== 'absolute').pop().getBoundingClientRect();
      const first = [...c.children][0].getBoundingClientRect();
      return `col${i + 1}: free space between sections ok=${last.bottom <= box.bottom - parseFloat(cs.paddingBottom) + 1}  content bottom ${Math.round(last.bottom)} / limit ${Math.round(box.bottom - parseFloat(cs.paddingBottom))}`;
    });
    const gaps = [...document.querySelectorAll('.col')].map((c, i) => {
      const kids = [...c.children].filter(e => getComputedStyle(e).position !== 'absolute');
      const g = kids.slice(1).map((k, j) => Math.round(k.getBoundingClientRect().top - kids[j].getBoundingClientRect().bottom));
      return `col${i + 1} gaps(px): ${g.join(', ')}`;
    });
    return { small: [...small], fit, gaps };
  });
  console.log('text under 28pt:', res.small.length ? JSON.stringify(res.small) : 'none');
  console.log(res.fit.join('\n')); console.log(res.gaps.join('\n'));
  await p.pdf({ path: path.join(dir, 'Weave-Poster-Classic-A1.pdf'), preferCSSPageSize: true, printBackground: true });
  await p.screenshot({ path: path.join(dir, 'Weave-Poster-Classic-preview.png'), scale: 'css' });
  await b.close();
})();
