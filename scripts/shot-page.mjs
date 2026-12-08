// shot-page.mjs — 长页截图：大视口 + 文本锚点定位（政府公示页表格/条款截取）
// 用法: node shot-page.mjs <url> <out> "<锚点文字>" [上下留白] [上方额外高度] [账号]
import { createRequire } from 'module';
import path from 'path';

import { config as cfg } from './lib/toutiao-config.mjs';
const CLI_DIR = cfg.cliDir;
const CLI_SRC = 'file:///' + CLI_DIR.replace(/\\/g, '/') + '/src/';
const { resolveChromiumExecutablePath, acquireProfileLock, releaseProfileLock, getBrowserDataDir } = await import(
  CLI_SRC + 'browser.js'
);
const require = createRequire(path.join(CLI_DIR, 'package.json'));
const { chromium } = require('playwright-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
chromium.use(StealthPlugin());
process.env.PLAYWRIGHT_BROWSERS_PATH = process.env.PLAYWRIGHT_BROWSERS_PATH || cfg.playwrightDir || '';

const URL_ = process.argv[2];
const OUT = process.argv[3];
const ANCHOR = process.argv[4] || '';
const PAD = Number(process.argv[5] || 260);
const ACCOUNT = process.argv[6] || cfg.defaultAccount;

const lockFile = await acquireProfileLock(ACCOUNT);
let ctx;
try {
  ctx = await chromium.launchPersistentContext(
    getBrowserDataDir(ACCOUNT),
    {
      executablePath: resolveChromiumExecutablePath(), headless: true,
      viewport: { width: 1280, height: 3200 }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai',
      args: ['--disable-blink-features=AutomationControlled', '--no-first-run', '--no-sandbox', '--no-proxy-server', '--disable-gpu'],
      ignoreDefaultArgs: ['--enable-automation'], ignoreHTTPSErrors: true,
    }
  );
} catch (e) {
  releaseProfileLock(lockFile);
  throw e;
}
const page = ctx.pages()[0] || await ctx.newPage();
try {
  await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(2500);
  // 触发懒加载：整体滚一遍
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8;
    for (let y = 0; y < document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(800);

  const box = await page.evaluate((anchor) => {
    if (!anchor) return null;
    const all = Array.from(document.querySelectorAll('p,div,span,td,li'));
    const el = all.find((e) => (e.innerText || '').includes(anchor) && e.innerText.length < 900);
    if (!el) return null;
    // 向上找最近的、能同时容纳表格和该文字的容器
    let node = el;
    for (let i = 0; i < 4 && node.parentElement; i++) node = node.parentElement;
    const r = el.getBoundingClientRect();
    const pr = node.getBoundingClientRect();
    return {
      anchorTop: r.top + window.scrollY,
      anchorBottom: r.bottom + window.scrollY,
      parentTop: pr.top + window.scrollY,
      pageH: document.documentElement.scrollHeight,
    };
  }, ANCHOR);

  console.log('anchor box:', JSON.stringify(box));
  const top = Math.max(0, (box ? box.anchorTop : 0) - PAD);
  const h = Math.min(1400, (box ? box.anchorBottom : 1200) - top + 120);
  const clip = { x: 0, y: top, width: 1280, height: h };
  console.log('clip:', JSON.stringify(clip));
  await page.screenshot({ path: OUT, clip });
  console.log('saved ->', OUT);
} catch (e) {
  console.log('ERR:', e.message);
} finally {
  await ctx.close().catch(() => {});
  releaseProfileLock(lockFile);
}
