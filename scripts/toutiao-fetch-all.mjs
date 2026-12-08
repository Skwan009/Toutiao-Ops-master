// toutiao-fetch-all.mjs
// 目的：拉取指定账号「从头到尾」的全部作品数据。
//
// 背景（2026-10-01 实测）：
//   CLI 自带的 content list 只被动监听首屏响应，返回结构是 data[i].assembleCell 包装，
//   且永远只有 10 条（--page 参数没有接进接口调用，第 2 页与第 1 页完全相同）。
//   实测该接口支持 count 参数放大：count=100 时一次性返回全部作品（n1 = 31 条）。
//   接口：GET https://mp.toutiao.com/api/feed/mp_provider/v1/
//
// 用法: node toutiao-fetch-all.mjs <n1|n2> [输出文件路径]

import { config as cfg } from './lib/toutiao-config.mjs';
import path from 'path';
const CLI = cfg.cliDir;
const { launchBrowser, waitForStable, sleep, dismissOverlays } = await import(
  'file:///' + CLI.replace(/\\/g, '/') + '/src/browser.js'
);
const fs = await import('fs');

const account = process.argv[2] || 'n1';
const outFile =
  process.argv[3] ||
  path.join(cfg.snapshotDir, account + '_all_raw_latest.json');
const CONTENT_PAGE = 'https://mp.toutiao.com/profile_v4/manage/content/all';

const { context, page } = await launchBrowser({ account });
try {
  let firstFeedUrl = null;
  let resolveUrl = null;
  const urlReady = new Promise((r) => (resolveUrl = r));

  page.on('response', (res) => {
    const u = res.url();
    if (u.includes('/api/feed/mp_provider/') && !firstFeedUrl) {
      firstFeedUrl = u;
      if (resolveUrl) resolveUrl(u);
    }
  });

  // 最多尝试 3 次进入页面捕获 feed 请求（偶发页面不触发接口调用）
  for (let attempt = 1; attempt <= 3 && !firstFeedUrl; attempt++) {
    if (attempt > 1) console.log('  第 ' + attempt + ' 次尝试捕获 feed 请求...');
    await page.goto(CONTENT_PAGE, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitForStable(page);
    await sleep(2000, 3000);
    await dismissOverlays(page);
    await Promise.race([urlReady, new Promise((r) => setTimeout(r, 20000))]);
    if (!firstFeedUrl) {
      // 滚动一下触发懒加载，再等一轮
      try {
        await page.evaluate(() => window.scrollTo(0, 600));
        await sleep(1500, 2500);
        await Promise.race([urlReady, new Promise((r) => setTimeout(r, 8000))]);
      } catch {}
    }
  }
  if (!firstFeedUrl) {
    console.log('FAIL: 未捕获到 feed 接口 URL');
    process.exit(1);
  }

  const result = await page.evaluate(
    async ({ firstUrl, maxPages }) => {
      const all = [];
      const pages = [];
      const base = new URL(firstUrl);
      base.searchParams.set('count', '100');
      let offset = '0';
      let guard = 0;

      while (guard++ < maxPages) {
        base.searchParams.set('offset', offset);
        let j;
        try {
          const res = await fetch(base.toString(), { credentials: 'include' });
          if (!res.ok) {
            pages.push({ offset, error: 'HTTP ' + res.status });
            break;
          }
          j = await res.json();
        } catch (e) {
          pages.push({ offset, error: String(e).slice(0, 120) });
          break;
        }

        const arr = j.data || [];
        let totalCount = null;
        try {
          const p = j.api_base_info && j.api_base_info.app_extra_params;
          if (p) totalCount = JSON.parse(p).total_count;
        } catch {}

        pages.push({
          offset,
          got: arr.length,
          hasMore: j.has_more,
          nextOffset: j.offset,
          totalCount,
        });
        all.push(...arr);

        if (!j.has_more) break;
        const next = String(j.offset || '');
        if (!next || next === offset || arr.length === 0) break;
        offset = next;
        await new Promise((r) => setTimeout(r, 900 + Math.random() * 800));
      }
      return { all, pages };
    },
    { firstUrl: firstFeedUrl, maxPages: 10 }
  );

  const payload = {
    account,
    fetchedAt: new Date().toISOString(),
    pages: result.pages,
    itemCount: result.all.length,
    items: result.all,
  };
  fs.writeFileSync(outFile, JSON.stringify(payload, null, 1), 'utf8');

  console.log('=== 翻页轨迹 ===');
  result.pages.forEach((m, i) =>
    console.log(
      '  p' +
        (i + 1) +
        ' offset=' +
        m.offset +
        ' 本页=' +
        (m.got != null ? m.got : '-') +
        ' hasMore=' +
        m.hasMore +
        ' total_count=' +
        m.totalCount +
        (m.error ? ' ERROR=' + m.error : '')
    )
  );
  console.log('=== 合计抓取: ' + result.all.length + ' 条 ===');
  console.log('已落盘: ' + outFile);
} finally {
  await context.close();
}
