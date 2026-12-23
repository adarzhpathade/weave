// Renders the two Weave diagram pages to print-ready PDFs.
//   Weave-ER-Diagram.pdf     <- public/er/index.html            (A3 landscape)
//   Weave-Workflow-ER.pdf    <- docs/academic/diagrams/weave-flow-er.html (A1 landscape, one figure per page)
// Run from the repo root:  node docs/academic/diagrams/render-diagrams.cjs [previewDir]
// The source pages are not edited: print layout is injected at render time only.
const path = require("path");
const fs = require("fs");
const { chromium } = require(path.join(process.cwd(), "node_modules/playwright"));

const OUT = path.join(process.cwd(), "docs/academic/diagrams");
const SRC_ER = path.join(process.cwd(), "public/er/index.html");
const SRC_FLOW = path.join(process.cwd(), "docs/academic/diagrams/weave-flow-er.html");
const PREVIEW = process.argv[2] || null;
const GSAP_LOCAL = path.join(process.cwd(), "node_modules/gsap/dist/gsap.min.js");

const ER_CSS = `
@page { size: A3 landscape; margin: 10mm 10mm 20mm; }
html, body { background: #fff !important; }
body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
header .bar, header p, #panel, .btn, .hint { display: none !important; }
header .in { padding: 0 0 8px !important; display: block !important; }
header h1 { font-size: 30px !important; }
header { border-bottom: 0 !important; background: #fff !important; }
main { padding: 0 !important; max-width: none !important; }
main section { padding-top: 14px !important; }
.wrap { display: block !important; }
.card.stage { border: 0 !important; padding: 0 !important; background: none !important; }
.scroll { overflow: visible !important; display: flex; justify-content: center; }
#er { min-width: 0 !important; width: 1218px !important; height: 800px !important; }
#er .ent rect { stroke-width: 1.8 !important; }
#er .rel polygon { fill: #fff !important; }
.legend { padding: 0 !important; }
.legend div, .item, .panel li { break-inside: avoid; }
.item { transition: none !important; transform: none !important; }
footer { position: fixed; bottom: 0; left: 0; right: 0; padding: 0 0 2mm !important; margin: 0 !important; font-size: 10pt !important; background: #fff; }
`;

const FLOW_CSS = `
@page { size: A1 landscape; margin: 12mm 12mm 16mm; }
html, body { background: #fff !important; margin: 0 !important; }
body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.pp { height: 520mm; display: flex; flex-direction: column; gap: 8mm; overflow: hidden; break-after: page; page-break-after: always; }
.pp:last-child { break-after: auto; page-break-after: auto; }
.pp h2 { margin: 0; font-size: 44px; line-height: 1.1; }
.pp figure { margin: 0 !important; padding: 0 !important; border: 0 !important; background: none !important; flex: 1 1 0; min-height: 0; display: flex; flex-direction: column; }
.pp figure.legend { flex: 0 0 auto; }
.pp .scroll { flex: 1 1 0; min-height: 0; overflow: visible !important; display: flex; }
.pp svg { width: 100% !important; height: 100% !important; min-width: 0 !important; max-width: none !important; }
.pp #lg { height: 120px !important; flex: 0 0 auto; }
.pp figcaption { font-size: 20px; max-width: none; margin-top: 8px; }
.pp .hint { display: none !important; }
.pp-credit { font-size: 17px; color: #444; margin-top: auto; border-top: 1px solid #bbb; padding-top: 6px; }
`;

const FLOW_PAGES = [
  { h: "Student workflow", figs: ["wf"] },
  { h: "Behind the screens: how a request reaches the database", figs: ["sys"] },
  { h: "Notation key and simple ER diagram", figs: ["lg", "ersimple"] },
  { h: "Full ER diagram", figs: ["erall"] },
  { h: "ER part 1: college and syllabus", figs: ["er1"] },
  { h: "ER part 2: students, users and notes", figs: ["er2"] },
  { h: "ER part 3: assignments and notifications", figs: ["er3"] },
  { h: "Tables diagram: how the 19 tables connect", figs: ["erd"] },
];

async function openPage(browser, file) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  await page.route(/cdn\.jsdelivr\.net\/npm\/gsap/, (route) =>
    fs.existsSync(GSAP_LOCAL)
      ? route.fulfill({ path: GSAP_LOCAL, contentType: "application/javascript" })
      : route.continue()
  );
  await page.emulateMedia({ media: "print", reducedMotion: "reduce" });
  await page.goto("file:///" + file.replace(/\\/g, "/"), { waitUntil: "load", timeout: 45000 });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

async function renderEr(browser) {
  const page = await openPage(browser, SRC_ER);
  await page.addStyleTag({ content: ER_CSS });
  await page.evaluate(() => {
    // Interactive hints are not useful on paper; the diagram section goes first.
    const main = document.querySelector("main");
    const secs = [...main.querySelectorAll(":scope > section")];
    main.insertBefore(secs[1], secs[0]);
    secs[0].style.breakBefore = "page";
    for (const p of document.querySelectorAll("main .lead")) {
      if (/Click|Use the arrow/.test(p.textContent)) p.remove();
    }
  });
  await page.waitForTimeout(300);
  const target = path.join(OUT, "Weave-ER-Diagram.pdf");
  await page.pdf({ path: target, format: "A3", landscape: true, printBackground: true,
    margin: { top: "10mm", right: "10mm", bottom: "20mm", left: "10mm" } });
  if (PREVIEW) await page.screenshot({ path: path.join(PREVIEW, "er-print-view.png"), fullPage: true });
  await page.close();
  return target;
}

async function renderFlow(browser) {
  const page = await openPage(browser, SRC_FLOW);
  await page.addStyleTag({ content: FLOW_CSS });
  await page.evaluate((spec) => {
    const credit = document.querySelector("footer").innerHTML;
    const box = document.createElement("div");
    for (const s of spec) {
      const pp = document.createElement("div");
      pp.className = "pp";
      const h = document.createElement("h2");
      h.textContent = s.h;
      pp.appendChild(h);
      for (const id of s.figs) {
        const fig = document.getElementById(id).closest("figure");
        pp.appendChild(fig);
      }
      const c = document.createElement("div");
      c.className = "pp-credit";
      c.innerHTML = credit;
      pp.appendChild(c);
      box.appendChild(pp);
    }
    document.body.replaceChildren(box);
  }, FLOW_PAGES);
  await page.waitForTimeout(300);
  const target = path.join(OUT, "Weave-Workflow-ER.pdf");
  await page.pdf({ path: target, format: "A1", landscape: true, printBackground: true,
    margin: { top: "12mm", right: "12mm", bottom: "16mm", left: "12mm" } });
  if (PREVIEW) {
    const pps = await page.$$(".pp");
    for (let i = 0; i < pps.length; i++) {
      await pps[i].screenshot({ path: path.join(PREVIEW, `flow-page-${i + 1}.png`) });
    }
  }
  await page.close();
  return target;
}

(async () => {
  if (PREVIEW) fs.mkdirSync(PREVIEW, { recursive: true });
  const browser = await chromium.launch();
  try {
    console.log("wrote", await renderEr(browser));
    console.log("wrote", await renderFlow(browser));
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
