/**
 * 只读探测 v4：提取微头条「话题面板」的完整可用话题列表（最近使用 + 热门话题）。
 * 只 dump，不发布、不保存，结束前清空编辑器。
 * 用法: node probe-topic.mjs <n1|n2>
 */
import { config as cfg } from './lib/toutiao-config.mjs';
import path from 'path';
const CLI_SRC = 'file:///' + cfg.cliDir.replace(/\\/g, '/') + '/src/';
const { launchBrowser, closeBrowser, sleep, waitForStable, dismissOverlays } = await import(CLI_SRC + 'browser.js');
const { ensureLoggedIn } = await import(CLI_SRC + 'auth-guard.js');

const PUBLISH_URL = 'https://mp.toutiao.com/profile_v4/weitoutiao/publish';
const EDITOR = ['[contenteditable="true"]', '[class*="editor"] [contenteditable]', 'textarea'].join(', ');

const account = process.argv[2] || 'n1';
const out = { account };

const grab = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.forum-list-item')]
      .map((el) => {
        const name = el.querySelector('.forum-list-item-text')?.textContent?.trim() || '';
        const meta = (el.children[1]?.innerText || '').replace(/\s+/g, ' ').trim();
        return name ? { name, meta } : null;
      })
      .filter(Boolean)
  );

const { context, page } = await launchBrowser({ account });
try {
  await ensureLoggedIn(page);
  await page.goto(PUBLISH_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitForStable(page);
  await sleep(2000, 2800);
  await dismissOverlays(page);
  await page.waitForSelector(EDITOR, { timeout: 15000 });

  await page.click(EDITOR, { force: true });
  await sleep(300, 600);
  await page.keyboard.press('Control+a');
  await sleep(150, 300);
  await page.keyboard.press('Delete');
  await sleep(500, 800);

  // 唤起话题面板
  await page.keyboard.type('#', { delay: 120 });
  await sleep(2000, 2600);
  out.recent = await grab(page);

  // 切到「热门话题」tab
  const tab = page.locator('.byte-tabs-header-title', { hasText: '热门话题' }).first();
  if (await tab.count()) {
    await tab.click({ timeout: 5000 }).catch(() => {});
    await sleep(2000, 2600);
    out.hot = await grab(page);
  }

  await page.screenshot({ path: 'probe-topic.png' }).catch(() => {});

  await page.keyboard.press('Escape').catch(() => {});
  await sleep(300, 500);
  await page.keyboard.press('Control+a');
  await sleep(150, 300);
  await page.keyboard.press('Delete');
  await sleep(400, 700);
  out.ok = true;
} catch (e) {
  out.error = e.message;
} finally {
  await closeBrowser(context).catch(() => {});
}
console.log(JSON.stringify(out, null, 2));
