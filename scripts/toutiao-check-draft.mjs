// toutiao-check-draft.mjs
// 目的：诊断指定账号草稿箱，确认是否有脏草稿或"两次发布叠在一起"的重复内容。
// 背景（2026-10-04）：头条发布页会自动恢复上次未发布的草稿内容 → 重试发布时可能叠正文。
// 用法: node toutiao-check-draft.mjs <账号名> [可选关键词]

import { config as cfg } from './lib/toutiao-config.mjs';
import path from 'path';
const CLI = cfg.cliDir;
const { launchBrowser, closeBrowser, waitForStable, sleep, dismissOverlays } = await import(
  'file:///' + CLI.replace(/\\/g, '/') + '/src/browser.js'
);
const fs = await import('fs');

const account = process.argv[2] || cfg.defaultAccount || 'n1';
const keyword = process.argv[3] || '';
const DRAFT_PAGE = 'https://mp.toutiao.com/profile_v4/manage/content/all?enter_from=left_menu';

const { context, page } = await launchBrowser({ account });
try {
  await page.goto(DRAFT_PAGE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await waitForStable(page);
  await sleep(2000, 3000);
  await dismissOverlays(page);

  // 点击"草稿"页签
  const tabClicked = await page
    .locator('text=草稿')
    .first()
    .click({ timeout: 5000 })
    .then(() => true)
    .catch(() => false);

  await sleep(2500, 3500);
  await dismissOverlays(page);

  const info = await page.evaluate((kw) => {
    const bodyText = document.body.innerText || '';
    const needLogin = /扫码登录|验证码登录|立即登录/.test(bodyText);
    const isEmpty = /暂无草稿|没有草稿|暂无数据|暂无内容|共\s*0\s*条/.test(bodyText);
    const countMatch = bodyText.match(/共\s*(\d+)\s*条/);
    const draftCount = countMatch ? Number(countMatch[1]) : (isEmpty ? 0 : null);

    // 抓取看起来像草稿条目的区块
    const blocks = Array.from(document.querySelectorAll('div,section,li'))
      .map((e) => (e.innerText || '').trim())
      .filter((t) => t.length > 40 && t.length < 4000);
    // 去重：只留最长的若干条
    const uniq = [...new Set(blocks)].sort((a, b) => b.length - a.length).slice(0, 6);

    // 通用重复检测：若任意一段 >=25 字的非空白行在页面中重复出现，视为疑似叠稿
    const longLines = bodyText
      .split('\n')
      .map((s) => s.trim())
      .filter((s) => s.length >= 25 && !/^(作品管理|草稿箱|头条号|发布时间)/.test(s));
    const lineCounts = new Map();
    for (const l of longLines) lineCounts.set(l, (lineCounts.get(l) || 0) + 1);
    const repeatedLines = [...lineCounts.entries()]
      .filter(([, c]) => c >= 2)
      .map(([line, count]) => ({ line: line.slice(0, 80), count }));

    let keywordHitCount = null;
    if (kw) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      keywordHitCount = (bodyText.match(new RegExp(escaped, 'g')) || []).length;
    }

    return {
      needLogin,
      isEmpty,
      draftCount,
      pageTextHead: bodyText.slice(0, 1200),
      candidates: uniq,
      keyword: kw || null,
      keywordHitCount,
      repeatCheck: repeatedLines.length > 0 || (keywordHitCount !== null && keywordHitCount >= 2),
      repeatedLines: repeatedLines.slice(0, 5),
    };
  }, keyword);

  console.log('=== 草稿页签点击:', tabClicked, '===');
  if (info.needLogin) console.log('=== ⚠️ 检测到登录页提示，会话可能已过期 ===');
  console.log('=== 草稿箱状态:', info.isEmpty ? '已归零 (0 条)' : (info.draftCount !== null ? `共 ${info.draftCount} 条` : '请结合下方文本确认'), '===');
  if (keyword) {
    console.log(`=== 关键词 "${keyword}" 出现次数: ${info.keywordHitCount} ===`);
  }
  console.log('=== 内容重复检测:', info.repeatCheck ? '⚠️ 检测到疑似重复内容' : '未见重复', '===');
  console.log('\n=== 页面文本（前1200 字）===\n' + info.pageTextHead);
  console.log('\n=== 候选区块（前3 条）===');
  info.candidates.slice(0, 3).forEach((t, i) => console.log(`--- ${i + 1} ---\n${t.slice(0, 700)}`));

  const outPath = path.join(cfg.snapshotDir, 'draft_check_' + account + '.json');
  fs.writeFileSync(outPath, JSON.stringify(info, null, 1), 'utf8');
  console.log('\n已落盘: ' + outPath);
} finally {
  await closeBrowser(context);
}