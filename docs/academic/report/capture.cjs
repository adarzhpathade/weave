// Captures app screenshots for the project report (light theme only).
// Run from the repo root: node docs/academic/report/capture.cjs
const { chromium } = require(process.cwd() + '/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const OUT = path.resolve(__dirname, 'img');
const BASE = 'http://localhost:3001';
const T = 120000;

async function shoot(page, name, url, opts = {}) {
  try {
    await page.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: T });
    await page.waitForLoadState('networkidle', { timeout: T }).catch(() => {});
    await page.waitForTimeout(1200);
    const file = path.join(OUT, name + '.png');
    await page.screenshot({ path: file, fullPage: false });
    console.log('OK', name, page.url());
    return page.url();
  } catch (e) {
    console.log('SKIP', name, String(e.message).split('\n')[0]);
    return null;
  }
}

async function firstHref(page, url, re) {
  await page.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: T });
  await page.waitForLoadState('networkidle', { timeout: T }).catch(() => {});
  const hrefs = await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')));
  return hrefs.find((h) => re.test(h || '')) || null;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
  });
  await ctx.addInitScript(() => { try { localStorage.setItem('weave-theme', 'light'); } catch (e) {} });
  const page = await ctx.newPage();

  // Sign in with the demo account (email only, no code).
  await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: T });
  const email = page.locator('input[type="email"]').first();
  await email.waitFor({ timeout: T });
  await email.fill('demo.student@weave.test');
  await page.waitForFunction(() => document.querySelector('form') && !!Object.keys(document.querySelector('form')).find(k=>k.startsWith('__react')) , null, { timeout: T }).catch(()=>{});
  await page.waitForTimeout(1500);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/home/, { timeout: T });
  await page.waitForLoadState('networkidle', { timeout: T }).catch(() => {});
  console.log('signed in at', page.url());

  await shoot(page, 'phone-home', '/home');
  await shoot(page, 'phone-subjects', '/subjects');
  const subj = await firstHref(page, '/subjects', /^\/subjects\/[^/]+$/);
  if (subj) await shoot(page, 'phone-subject-detail', subj);
  else console.log('SKIP phone-subject-detail: no subject link found');
  await shoot(page, 'phone-notes', '/notes');
  const note = await firstHref(page, '/notes', /^\/notes\/(?!new)[^/?]+$/);
  if (note) await shoot(page, 'phone-note', note);
  else console.log('SKIP phone-note: no note link found');
  await shoot(page, 'phone-assignments', '/assignments');
  await shoot(page, 'phone-graph', '/graph');
  await shoot(page, 'phone-profile', '/profile');

  const dctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await dctx.addInitScript(() => { try { localStorage.setItem('weave-theme', 'light'); } catch (e) {} });
  const dpage = await dctx.newPage();
  await dpage.goto(BASE + '/login', { waitUntil: 'domcontentloaded', timeout: T });
  const de = dpage.locator('input[type="email"]').first();
  await de.waitFor({ timeout: T });
  await de.fill('demo.student@weave.test');
  await dpage.waitForFunction(() => document.querySelector('form') && !!Object.keys(document.querySelector('form')).find(k=>k.startsWith('__react')) , null, { timeout: T }).catch(()=>{});
  await dpage.waitForTimeout(1500);
  await dpage.locator('form button[type="submit"]').first().click();
  await dpage.waitForURL(/\/home/, { timeout: T });
  await shoot(dpage, 'desktop-home', '/home');
  await shoot(dpage, 'desktop-notes', '/notes');
  const dnote = await firstHref(dpage, '/notes', /^\/notes\/(?!new)[^/?]+$/);
  if (dnote) await shoot(dpage, 'desktop-note-editor', dnote);
  else console.log('SKIP desktop-note-editor: no note link found');

  await browser.close();
})().catch((e) => { console.error('FATAL', e.message); process.exit(1); });
