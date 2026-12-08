// 网页正文配图抓取：打开页面→滚到底触发懒加载→收集图片→下载大图
// 用法：node grab-article-img.mjs <输出目录> <url1> [url2 ...]
// 依赖解析：playwright-extra 从 config.json 的 cliDir/node_modules 加载，任意目录可运行
import { createRequire } from 'module';
import { config as cfg } from './lib/toutiao-config.mjs';
import path from 'path';
const require2 = createRequire(path.join(cfg.cliDir, 'package.json'));
const { chromium } = require2('playwright-extra');
const StealthPlugin = require2('puppeteer-extra-plugin-stealth');
import fs from 'fs';

chromium.use(StealthPlugin());

const outDir = process.argv[2];
const urls = process.argv.slice(3);
if (!outDir || urls.length === 0) {
  console.error('用法: node grab-article-img.mjs <输出目录> <url1> [url2 ...]');
  process.exit(1);
}
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  headless: true,
  args: ['--disable-blink-features=AutomationControlled', '--no-first-run', '--no-default-browser-check'],
});

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

for (const [ui, url] of urls.entries()) {
  console.log(`\n=== [${ui + 1}/${urls.length}] ${url} ===`);
  const ctx = await browser.newContext({
    userAgent: UA,
    viewport: { width: 1440, height: 900 },
    locale: 'zh-CN',
  });
  const page = await ctx.newPage();
  const imgUrls = new Set();
  // 抓 network 层看到的所有图片响应
  page.on('response', (r) => {
    const u = r.url();
    if (/\.(jpg|jpeg|png|webp)(\?|$)/i.test(u)) imgUrls.add(u);
  });

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(2500);
    // 滚动触发懒加载
    for (let i = 0; i < 12; i++) {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.9));
      await page.waitForTimeout(700);
    }
    await page.waitForTimeout(1500);

    // 从 DOM 里再收集一遍（补 network 层漏掉的 data-src / srcset）
    const domImgs = await page.evaluate(() =>
      Array.from(document.querySelectorAll('img'))
        .flatMap((im) => [im.src, im.getAttribute('data-src'), im.getAttribute('data-original'), im.srcset])
        .filter(Boolean)
        .flatMap((s) => s.split(',').map((x) => x.trim().split(' ')[0]))
        .filter((u) => /^https?:/.test(u))
    );
    domImgs.forEach((u) => imgUrls.add(u));

    const title = (await page.title()).slice(0, 40);
    console.log(`标题: ${title}`);

    // 过滤：去掉图标/表情/头像/logo/1px 之类
    const cands = [...imgUrls].filter((u) => {
      if (/logo|icon|emoji|avatar|qrcode|qr_|blank|spacer|1x1|loading|ad[_-]?|badge/i.test(u)) return false;
      return true;
    });

    console.log(`候选图 ${cands.length} 张，开始下载并筛尺寸…`);
    let saved = 0;
    for (const [ii, u] of cands.entries()) {
      if (saved >= 8) break;
      try {
        const resp = await ctx.request.get(u, { timeout: 20000 });
        if (!resp.ok()) continue;
        const buf = await resp.body();
        if (buf.length < 15000) continue; // 太小一定是图标
        const ct = (resp.headers()['content-type'] || '').toLowerCase();
        if (!/image\//.test(ct)) continue;
        let ext = 'jpg';
        if (/png/.test(ct)) ext = 'png';
        else if (/webp/.test(ct)) ext = 'webp';
        const name = `${String(ui + 1).padStart(2, '0')}_${String(ii + 1).padStart(2, '0')}.${ext}`;
        fs.writeFileSync(path.join(outDir, name), buf);
        saved++;
        console.log(`  ✅ ${name}  ${(buf.length / 1024).toFixed(0)}KB  ${u.slice(0, 110)}`);
      } catch (e) {
        /* 跳过单张失败 */
      }
    }
    console.log(`本篇保存 ${saved} 张`);
  } catch (e) {
    console.log(`❌ 失败: ${e.message.slice(0, 120)}`);
  } finally {
    await ctx.close();
  }
}

await browser.close();
console.log('\n完成');
