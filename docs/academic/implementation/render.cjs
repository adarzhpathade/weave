const { chromium } = require(process.cwd() + '/node_modules/playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const [, , inHtml, outPdf] = process.argv;
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(require('url').pathToFileURL(path.resolve(inHtml)).href, { waitUntil: 'load', timeout: 60000 });
  await p.emulateMedia({ media: 'print' });
  await p.pdf({
    path: outPdf,
    format: 'A4',
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate:
      '<div style="width:100%;font-size:8pt;font-family:Arial,Helvetica,sans-serif;color:#5a5a5f;text-align:center">' +
      'Weave - Implementation Document (v1.0) &nbsp;|&nbsp; Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
    timeout: 120000,
  });
  await b.close();
  const buf = fs.readFileSync(outPdf);
  const pages = (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  console.log('pages:', pages);
})();
