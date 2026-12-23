// Renders the project report HTML to A4 PDF with page numbers.
// Usage (repo root): node docs/academic/report/render.cjs <html> <scratchDir> [outPdf]
//
// 1. Renders the HTML with no footer, so the body layout is final.
// 2. Reads the PDF text per page and finds each TOC, figure and table entry (data-key).
// 3. Writes those page numbers into the HTML and renders again until the numbers are stable.
// 4. Stamps the footer numbers (roman for front matter, arabic from Chapter 1) with pypdf.
const { chromium } = require(process.cwd() + '/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const [, , inHtml, scratchArg, outArg] = process.argv;
if (!inHtml || !scratchArg) {
  console.error('usage: node render.cjs <html> <scratchDir> [outPdf]');
  process.exit(1);
}
const SRC = path.resolve(inHtml);
const SCRATCH = path.resolve(scratchArg);
const REPORT_DIR = path.dirname(SRC);
const OUT_PDF = path.resolve(outArg || path.join(REPORT_DIR, 'Weave-Project-Report.pdf'));
fs.mkdirSync(SCRATCH, { recursive: true });

const norm = (s) => s.replace(/[^A-Za-z0-9]/g, '');
const roman = (n) => {
  const map = [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  let out = '';
  for (const [v, sym] of map) while (n >= v) { out += sym; n -= v; }
  return out;
};
const PG_RE = /<span class="pg" data-key="([^"]*)" data-zone="(\w+)" data-cur="(\w+)">[^<]*<\/span>/g;

async function renderPdf(html, pdfPath, footer) {
  const base = pathToFileURL(REPORT_DIR + path.sep).href;
  const tmp = path.join(SCRATCH, 'render-' + (footer ? 'overlay' : 'body') + '.html');
  fs.writeFileSync(tmp, html.replace('<head>', `<head><base href="${base}">`));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load', timeout: 120000 });
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => Promise.all([document.fonts.ready,
    ...[...document.images].map((i) => (i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; })))]));
  await page.pdf({ path: pdfPath, format: 'A4', preferCSSPageSize: true, printBackground: !footer, timeout: 180000 });
  await browser.close();
}

function pageTexts(pdfPath) {
  const txt = path.join(SCRATCH, path.basename(pdfPath) + '.txt');
  execFileSync('pdftotext', ['-enc', 'UTF-8', pdfPath, txt]);
  const parts = fs.readFileSync(txt, 'utf8').split('\f');
  if (parts[parts.length - 1].trim() === '') parts.pop();
  return parts.map(norm);
}

// Returns, for each data-key match in document order, the physical page index (0-based), or null.
function locate(html, pages) {
  const bodyStart = pages.findIndex((t) => t.includes('CHAPTER1'));
  const tocPage = pages.findIndex((t) => t.includes('TABLEOFCONTENTS'));
  if (bodyStart < 0 || tocPage < 0) throw new Error('could not find body start or contents page');
  const cursors = { toc: bodyStart, fig: bodyStart, tab: bodyStart };
  const found = [];
  const matches = [...html.matchAll(PG_RE)];
  for (const m of matches) {
    const key = norm(m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
    const zone = m[2];
    const cur = m[3];
    let from, to;
    if (zone === 'front') { from = 1; to = bodyStart - 1; }
    else if (zone === 'lists' || zone === 'tail') { from = tocPage; to = pages.length - 1; }
    else { from = cursors[cur]; to = pages.length - 1; }
    let hit = -1;
    for (let p = from; p <= to; p++) {
      if (pages[p].includes(key)) { hit = p; break; }
    }
    if (hit >= 0 && zone === 'body') cursors[cur] = hit;
    found.push(hit);
  }
  return { found, matches, bodyStart };
}

function labelFor(p, bodyStart) {
  if (p < 0) return '?';
  if (p >= bodyStart) return String(p - bodyStart + 1);
  return roman(p);
}

function fill(html, found, matches, bodyStart) {
  let i = 0;
  return html.replace(PG_RE, (m, key, zone, cur) => {
    const label = labelFor(found[i++], bodyStart);
    return `<span class="pg" data-key="${key}" data-zone="${zone}" data-cur="${cur}">${label}</span>`;
  });
}

(async () => {
  let html = fs.readFileSync(SRC, 'utf8');
  let prev = null;
  let pdfPath = path.join(SCRATCH, 'pass.pdf');
  let stable = false;
  for (let pass = 1; pass <= 4 && !stable; pass++) {
    await renderPdf(html, pdfPath, false);
    const pages = pageTexts(pdfPath);
    const { found, bodyStart } = locate(html, pages);
    const labels = found.map((p) => labelFor(p, bodyStart)).join(',');
    console.log(`pass ${pass}: ${pages.length} pages, body starts at physical page ${bodyStart + 1}`);
    if (labels === prev) { stable = true; }
    prev = labels;
    // Fill numbers from the current layout, then check again on the next pass.
    const filled = fill(html, found, [...html.matchAll(PG_RE)], bodyStart);
    html = filled;
    if (!stable && pass === 4) console.log('warning: numbers did not settle');
  }
  // Final verification render with the filled numbers.
  await renderPdf(html, pdfPath, false);
  const pages = pageTexts(pdfPath);
  const { found, matches, bodyStart } = locate(html, pages);
  const missing = found.map((p, i) => (p < 0 ? matches[i][1] : null)).filter(Boolean);
  const mismatch = [];
  let k = 0;
  html.replace(PG_RE, (m, key, zone, cur) => {
    const shown = m.match(/>([^<]*)<\/span>$/)[1];
    if (shown !== labelFor(found[k], bodyStart)) mismatch.push(key);
    k++;
    return m;
  });
  console.log('entries:', found.length, 'missing:', missing.length, 'mismatch:', mismatch.length);
  if (missing.length) console.log('missing keys:', missing.slice(0, 20));
  if (mismatch.length) console.log('mismatch keys:', mismatch.slice(0, 20));

  // Write the filled HTML back into the report folder.
  fs.writeFileSync(SRC, html);

  // Footer overlay: one page per physical page, labels only (no cover label).
  const labels = [];
  for (let p = 0; p < pages.length; p++) {
    labels.push(p === 0 ? '' : labelFor(p, bodyStart));
  }
  const ov = labels.map((l, i) =>
    `<div class="ov">${l ? `<span>${l}</span>` : ''}</div>`).join('\n');
  const overlayHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@page { size: A4; margin: 0; }
html, body { margin: 0; padding: 0; }
.ov { position: relative; width: 210mm; height: 296mm; overflow: hidden; break-after: page; }
.ov span { position: absolute; left: 0; right: 0; bottom: 11mm; text-align: center; font-family: "Times New Roman", Times, serif; font-size: 11pt; }
.ov:last-child { break-after: auto; }
</style></head><body>${ov}</body></html>`;
  const ovPdf = path.join(SCRATCH, 'overlay.pdf');
  const ovHtmlPath = path.join(SCRATCH, 'overlay.html');
  fs.writeFileSync(ovHtmlPath, overlayHtml);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(pathToFileURL(ovHtmlPath).href, { waitUntil: 'load' });
  await page.pdf({ path: ovPdf, format: 'A4', preferCSSPageSize: true, printBackground: false });
  await browser.close();

  const merge = `
import sys
from pypdf import PdfReader, PdfWriter
base = PdfReader(sys.argv[1]); ov = PdfReader(sys.argv[2])
if len(base.pages) != len(ov.pages):
    raise SystemExit("page count mismatch %d vs %d" % (len(base.pages), len(ov.pages)))
w = PdfWriter()
for b, o in zip(base.pages, ov.pages):
    b.merge_page(o)
    w.add_page(b)
for p in w.pages:
    p.compress_content_streams()
w.compress_identical_objects(remove_duplicates=True, remove_unreferenced=True)
w.add_metadata({"/Title": "Weave: Minor Project Report", "/Author": "Team DevZ", "/Subject": "Minor project report, Department of Computer Science and Information Technology"})
with open(sys.argv[3], "wb") as f:
    w.write(f)
print("pages", len(w.pages))
`;
  const mergePy = path.join(SCRATCH, 'merge.py');
  fs.writeFileSync(mergePy, merge);
  const out = execFileSync('python', [mergePy, pdfPath, ovPdf, OUT_PDF], { encoding: 'utf8' });
  console.log(out.trim());
  console.log('written:', OUT_PDF);
  console.log('body pages:', pages.length - bodyStart, 'front pages:', bodyStart - 1);
})().catch((e) => { console.error('FATAL', e.stack || e.message); process.exit(1); });
