#!/usr/bin/env node
// Screenshots every example page in both variants (needs a Playwright Chromium).
// Usage: node scripts/screenshot.mjs [distDir] [chromiumExecutable]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const dist = path.resolve(process.argv[2] || 'dist');
const exe = process.argv[3] || path.join(os.homedir(), '.cache/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-linux64/chrome-headless-shell');
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
fs.mkdirSync(path.join(dist, 'screenshots'), { recursive: true });
for (const v of ['bem', 'classless', 'lean']) for (const n of ['short', 'medium', 'long']) {
  await page.goto('file://' + path.join(dist, 'pages', v, `${n}.html`));
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: path.join(dist, 'screenshots', `${n}-${v}.png`), fullPage: true });
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  console.log(v.padEnd(10), n.padEnd(7), 'height', h);
}
await browser.close();
