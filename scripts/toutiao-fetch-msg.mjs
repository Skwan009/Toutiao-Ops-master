// toutiao-fetch-msg.mjs
// 目的：读取头条创作者后台「消息中心」，找官方推流计划/话题推送。
// 背景：10-04 与10-06 两次官方话题推送都是用户在 App 截图告知的，
//   CLI 无消息中心能力 → 写此脚本直接读页面，节省用户截图这一步。
// 用法: node toutiao-fetch-msg.mjs <n1|n2> [hot|all]

import { config as cfg } from './lib/toutiao-config.mjs';
import path from 'path';
const CLI = cfg.cliDir;
const { launchBrowser, waitForStable, sleep, dismissOverlays } = await import(
  'file:///' + CLI + '/src/browser.js'
);
const fs = await import('fs');

const account = process.argv[2] || 'n1';
const want = process.argv[3] || 'hot';
const MSG_PAGE = 'https://mp.toutiao.com/profile_v4/notice';

// 消息中心可能的入口路径，按优先级试
const CANDIDATES = [
  'https://mp.toutiao.com/profile_v4/notice',
  'https://mp.toutiao.com/profile_v4/notice/notice',
  'https://mp.toutiao.com/profile_v4/message',
  'https://mp.toutiao.com/profile_v4/im',
];

const { context, page } = await launchBrowser({ account });
const result = { account, tried: [], pages: [], hot: [] };

try {
  for (const url of CANDIDATES) {
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await waitForStable(page);
      await sleep(1800, 2600);
      await dismissOverlays(page);

      // 消息中心是 SPA，列表异步加载 → 必须点侧栏「消息」才出内容
      const clicked = await page
        .locator('a:has-text("消息"), div:has-text("消息"):not(:has(a))')
        .first()
        .click({ timeout: 6000 })
        .then(() => true)
        .catch(() => false);
      if (clicked) {
        await sleep(2500, 3500);
        await dismissOverlays(page);
        // 滚到底触发懒加载
        for (let i = 0; i < 3; i++) {
          await page.mouse.wheel(0, 1200).catch(() => {});
          await sleep(700, 1100);
        }
      }

      const info = await page.evaluate(() => {
        const body = document.body.innerText || '';
        return {
          url: location.href,
          len: body.length,
          clicked: true,
          head: body.slice(0, 6000),
        };
      });
      result.tried.push({ url, finalUrl: info.url, ok: info.len > 500, clicked });
      result.pages.push(info);
      if (info.len > 1200) break;
    } catch (e) {
      result.tried.push({ url, error: String(e).slice(0, 120) });
    }
  }

  // 从拿到的页面里提取疑似推流/话题条目
  const all = result.pages.map((p) => p.head || '').join('\n---\n');
  const KEY = /(话题|流量|扶持|加热|邀请|速递|官方|小助手|奖励|活动)/;
  const lines = all.split('\n').map((l) => l.trim()).filter((l) => l.length > 6);
  const seen = new Set();
  result.hot = lines
    .filter((l) => KEY.test(l))
    .filter((l) => {
      if (seen.has(l)) return false;
      seen.add(l);
      return true;
    })
    .slice(0, 40);

  console.log('=== 尝试的 URL ===');
  result.tried.forEach((t) =>
    console.log('  ', t.url, '->', t.finalUrl || t.error || '', t.ok ? '✅有内容' : '❌')
  );
  console.log('\n=== 疑似推流/话题条目（' + result.hot.length + '）===');
  result.hot.forEach((l, i) => console.log(`  ${i + 1}. ${l}`));
  if (!result.hot.length) console.log('  （未提取到，可能是页面结构变了或需登录）');

  fs.writeFileSync(
    path.join(cfg.snapshotDir, 'msg_' + account + '.json'),
    JSON.stringify(result, null, 1),
    'utf8'
  );
  console.log('\n已落盘: msg_' + account + '.json');
} finally {
  await context.close();
}