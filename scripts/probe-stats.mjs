/**
 * 只读：打开微头条管理页，解析每条的 发布时间 / 状态 / 展现 / 阅读 / 点赞 / 评论。
 * 用法: node probe-stats.mjs <n1|n2> [outName]
 * 输出: 结构化 JSON（落盘到 config.json 的 snapshotDir）
 */
import fs from 'fs';
import { config as cfg } from './lib/toutiao-config.mjs';
import path from 'path';
const CLI_SRC = 'file:///' + cfg.cliDir.replace(/\\/g, '/') + '/src/';
const { launchBrowser, closeBrowser, sleep, waitForStable, dismissOverlays } = await import(CLI_SRC + 'browser.js');
const { ensureLoggedIn } = await import(CLI_SRC + 'auth-guard.js');

const account = process.argv[2] || 'n1';
const outName = process.argv[3] || `stats_${account}`;
const OUT = path.join(cfg.snapshotDir, outName + '.json');
const URL = 'https://mp.toutiao.com/profile_v4/weitoutiao';

const { context, page } = await launchBrowser({ account });
let result = { account, items: [] };
try {
  await ensureLoggedIn(page);
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitForStable(page).catch(() => {});
  await sleep(4000, 5000);
  await dismissOverlays(page).catch(() => {});
  await sleep(2000, 3000);

  const raw = await page.evaluate(() => (document.body.innerText || '').replace(/[ \t]+/g, ' '));
  // 按 "展现 N阅读 M点赞 K评论 J" 切段，向上找最近的 时间 + 状态
  const lines = raw.split('\n').map((s) => s.trim()).filter(Boolean);
  const statRe = /展现\s*([\d.万]+)\s*阅读\s*([\d.万]+)\s*点赞\s*([\d.万]+)\s*评论\s*([\d.万]+)/;
  const timeRe = /^(\d{2}-\d{2} \d{2}:\d{2})$/;
  const num = (s) => {
    if (!s) return 0;
    if (s.includes('万')) return Math.round(parseFloat(s) * 10000);
    return parseInt(s, 10) || 0;
  };
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(statRe);
    if (!m) continue;
    // 向上最多回看 12 行找发布时间与状态
    let time = '', status = '';
    for (let k = i - 1; k >= Math.max(0, i - 12); k--) {
      if (!time && timeRe.test(lines[k])) time = lines[k];
      if (!status && /^(已发布|审核中|审核未通过|仅我可见)$/.test(lines[k])) status = lines[k];
      if (time && status) break;
    }
    result.items.push({
      time, status,
      show: num(m[1]), read: num(m[2]), digg: num(m[3]), comment: num(m[4]),
    });
  }
  result.count = result.items.length;
} catch (e) {
  result.error = e.message;
} finally {
  await closeBrowser(context).catch(() => {});
}
fs.writeFileSync(OUT, JSON.stringify(result, null, 2), 'utf-8');
// 精简打印
console.log(`=== ${account} 解析 ${result.items.length} 条 ===`);
const num = (n) => String(n).padStart(6);
console.log('时间           状态       展现   阅读  点开%   赞   评');
for (const it of result.items) {
  const rate = it.show ? (it.read / it.show * 100).toFixed(1) : '0.0';
  console.log(`${(it.time || '??').padEnd(14)}${(it.status || '?').padEnd(10)}${num(it.show)}${num(it.read)}${rate.padStart(6)}%${num(it.digg)}${num(it.comment)}`);
}
console.log('已落盘:', OUT);
