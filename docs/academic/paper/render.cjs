const { chromium } = require(process.cwd() + '/node_modules/playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(require('url').pathToFileURL(path.resolve(process.argv[2])).href);
  await p.pdf({ path: process.argv[3], format: 'A4', preferCSSPageSize: true, printBackground: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;text-align:center;font-size:8pt;font-family:Times New Roman">' + '<span class="pageNumber"></span></div>' });
  await b.close();
})();
