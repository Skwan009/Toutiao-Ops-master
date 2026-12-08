/**
 * 只读探测：打开指定后台页，截图 + dump 可见文本（用于确认发布是否真的生效）。
 * 不输入、不点击、不发布。
 * 用法: node probe-page-shot.mjs <n1|n2> <publish|list> [outName]
 */
import { config as cfg } from './lib/toutiao-config.mjs';
import path from 'path';
const CLI_SRC = 'file:///' + cfg.cliDir.replace(/\\/g, '/') + '/src/';
const { launchBrowser, closeBrowser, sleep, waitForStable, dismissOverlays } = await import(CLI_SRC + 'browser.js');
const { ensureLoggedIn } = await import(CLI_SRC + 'auth-guard.js');

const URLS = {
  publish: 'https://mp.toutiao.com/profile_v4/weitoutiao/publish',
  list: 'https://mp.toutiao.com/profile_v4/weitoutiao',
};
const account = process.argv[2] || 'n1';
const which = process.argv[3] || 'list';
const outName = process.argv[4] || `probe_${which}_${account}`;
const SHOT = path.join(cfg.snapshotDir, `${outName}.png`);
const out = { account, which, url: URLS[which] };

const { context, page } = await launchBrowser({ account });
try {
  await ensureLoggedIn(page);
  await page.goto(URLS[which], { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitForStable(page).catch(() => {});
  await sleep(4000, 5000);
  await dismissOverlays(page).catch(() => {});
  await sleep(2000, 3000);

  const info = await page.evaluate(() => {
    const txt = (document.body.innerText || '').replace(/[ \t]+/g, ' ');
    return {
      url: location.href,
      bodyLen: txt.length,
      body: txt.slice(0, 2500),
      edCount: document.querySelectorAll('[contenteditable="true"]').length,
      edText: (document.querySelector('[contenteditable="true"]')?.innerText || '').slice(0, 200),
    };
  }).catch((e) => ({ error: e.message }));

  out.page = info;
  await page.screenshot({ path: SHOT }).catch(() => {});
  out.shot = SHOT;
  out.ok = true;
} catch (e) {
  out.error = e.message;
} finally {
  await closeBrowser(context).catch(() => {});
}
console.log(JSON.stringify(out, null, 2));
