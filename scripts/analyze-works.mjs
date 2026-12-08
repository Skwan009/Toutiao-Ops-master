#!/usr/bin/env node
// analyze-works.mjs — 全量作品快照自动解析与账号状态诊断（只读）
// 依据 ops-rules/账号状态判定.md 与 ops-rules/选题与排重.md 固化计算规则，
// 替代每次手工编写一次性解析脚本，避免 bool(imageList) 误判与跨龄期累计数误比。
//
// 用法：
//   node scripts/analyze-works.mjs <账号名|快照JSON路径> [--limit 20] [--json]

import fs from 'fs';
import path from 'path';
import { config as cfg } from './lib/toutiao-config.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const limitIdx = args.indexOf('--limit');
const limit = limitIdx >= 0 ? Math.max(1, Number(args[limitIdx + 1]) || 20) : 20;
const targetArg = args.find((a, i) => !a.startsWith('--') && (limitIdx < 0 || i !== limitIdx + 1)) || cfg.defaultAccount || 'n1';

const snapshotPath = targetArg.endsWith('.json')
  ? path.resolve(targetArg)
  : path.join(cfg.snapshotDir, `${targetArg}_all_raw_latest.json`);

if (!fs.existsSync(snapshotPath)) {
  console.error(`FAIL: 未找到快照文件：${snapshotPath}`);
  console.error(`请先运行：node scripts/toutiao-fetch-all.mjs ${targetArg}`);
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(snapshotPath, 'utf8').replace(/^\uFEFF/, ''));
const items = Array.isArray(raw.items) ? raw.items : [];
const fetchedAtMs = raw.fetchedAt ? Date.parse(raw.fetchedAt) : Date.now();
const nowMs = Number.isFinite(fetchedAtMs) ? fetchedAtMs : Date.now();

function unwrapCell(entry) {
  const cell = entry?.assembleCell || entry || {};
  const itemCell = cell.itemCell || cell;
  const base = itemCell.baseInfo || itemCell;
  const counter = itemCell.itemCounter || {};
  const review = itemCell.reviewInfo || {};
  const suppression = itemCell.suppressionInfo || {};
  const imgList = itemCell.imageList || {};

  const gid = String(
    itemCell.gidStr || base.gidStr || itemCell.gid || base.gid || entry?.gidStr || ''
  );
  const publishSec = Number(
    itemCell.publishTime || base.publishTime || itemCell.createTime || base.createTime || 0
  );
  const vl = itemCell.visibilityLevel ?? base.visibilityLevel ?? null;
  const show = Number(counter.showCount ?? itemCell.showCount ?? 0);
  const read = Number(counter.readCount ?? itemCell.readCount ?? 0);
  const digg = Number(counter.diggCount ?? itemCell.diggCount ?? 0);
  const comment = Number(counter.commentCount ?? itemCell.commentCount ?? 0);
  const reviewStatus = review.status ?? null;
  const suppressReason = String(suppression.reason || suppression.reasonText || '').trim();

  // 判图铁律：只看 staggerFeedCover[0].url 是否为非空字符串，禁用 bool(imageList)
  const coverUrl = String(imgList?.staggerFeedCover?.[0]?.url || '').trim();
  const hasImage = coverUrl.length > 0;

  const text = String(
    itemCell.title || itemCell.abstract || itemCell.content || base.title || base.content || ''
  )
    .replace(/\s+/g, ' ')
    .trim();

  const hours = publishSec > 0 ? Math.max(0.1, (nowMs - publishSec * 1000) / 3600000) : null;
  const showPerHour = hours ? Number((show / hours).toFixed(1)) : null;
  const ctr = show > 0 ? Number(((read / show) * 100).toFixed(2)) : 0;

  // 单稿定性（严格对齐 ops-rules/账号状态判定.md）
  let verdict = '正常';
  let action = '继续观察';
  if (reviewStatus === 3) {
    if (show === 0 && hours !== null && hours < 24) {
      verdict = '审核态(ri=3)';
      action = '别删，等满24h';
    } else if (show === 0 && hours !== null && hours >= 24) {
      verdict = '真死稿(ri=3)';
      action = '确认无量可酌情清理（勿频繁删稿）';
    } else if (show > 0 && hours !== null && hours >= 18) {
      verdict = '真受限(ri=3)';
      action = '受限持续18h+，勿频繁批量删稿';
    } else {
      verdict = '受限观察(ri=3)';
      action = '等满18~24h再定性';
    }
  } else if (vl === 69) {
    verdict = '爆款加权(vl=69)';
    action = '复盘复用';
  } else if (vl === 60) {
    verdict = '加权(vl=60)';
    action = '复盘复用';
  } else if (vl === 20) {
    verdict = '降权仍有分发(vl=20)';
    action = '排查题材/表达';
  } else if (vl === 15) {
    verdict = hours !== null && hours < 24 ? '刚发/待观察(vl=15)' : '受限(vl=15)';
    action = hours !== null && hours < 24 ? '满24h看给量' : '复盘原因';
  } else if (vl === 45) {
    verdict = suppressReason ? `受限(vl=45:${suppressReason})` : '待观察(vl=45空reason)';
    action = suppressReason ? '按原因排查' : '等满24h再定性';
  } else if (vl === 40) {
    verdict = '正常(vl=40)';
    action = '—';
  } else if (vl !== null) {
    verdict = `其他(vl=${vl})`;
    action = '人工核验';
  }

  return {
    gid,
    publishTime: publishSec ? new Date(publishSec * 1000).toISOString().slice(0, 16).replace('T', ' ') : '',
    hours: hours !== null ? Number(hours.toFixed(1)) : null,
    vl,
    reviewStatus,
    suppressReason,
    hasImage,
    coverUrl,
    show,
    read,
    digg,
    comment,
    showPerHour,
    ctr,
    verdict,
    action,
    snippet: text.slice(0, 32),
  };
}

const parsed = items.map(unwrapCell);

// 弹性死线：近 12 篇（剔展现 < 200）滚动中位点开率 ÷ 3
const eligibleForMedian = parsed.filter((x) => x.show >= 200).slice(0, 12);
const sortedCtrs = eligibleForMedian.map((x) => x.ctr).sort((a, b) => a - b);
const medianCtr =
  sortedCtrs.length === 0
    ? null
    : sortedCtrs.length % 2 === 1
    ? sortedCtrs[(sortedCtrs.length - 1) / 2]
    : Number(((sortedCtrs[sortedCtrs.length / 2 - 1] + sortedCtrs[sortedCtrs.length / 2]) / 2).toFixed(2));
const deadLineCtr = medianCtr !== null ? Number((medianCtr / 3).toFixed(2)) : null;

// 补充死稿/标题问题标记
for (const row of parsed) {
  row.titleSuspect = false;
  if (
    row.hours !== null &&
    row.hours >= 24 &&
    row.show >= 200 &&
    row.show < 500 &&
    row.ctr < 1 &&
    row.reviewStatus !== 3 &&
    !row.suppressReason
  ) {
    row.titleSuspect = true;
    row.verdict += ' / 疑似标题停推';
  } else if (
    deadLineCtr !== null &&
    row.hours !== null &&
    row.hours >= 24 &&
    row.show >= 500 &&
    row.show < 3000 &&
    row.ctr < deadLineCtr
  ) {
    row.verdict += ' / 低于死线';
  }
}

const summary = {
  account: raw.account || targetArg,
  fetchedAt: raw.fetchedAt || null,
  totalCount: parsed.length,
  withImageCount: parsed.filter((x) => x.hasImage).length,
  textOnlyCount: parsed.filter((x) => !x.hasImage).length,
  ri3Count: parsed.filter((x) => x.reviewStatus === 3).length,
  medianCtr12: medianCtr,
  deadLineCtr,
  items: parsed.slice(0, limit),
};

if (asJson) {
  console.log(JSON.stringify(summary, null, 2));
  process.exit(0);
}

console.log(`=== 账号作品诊断：${summary.account}（共 ${summary.totalCount} 条，展示前 ${summary.items.length} 条）===`);
console.log(
  `快照时间：${summary.fetchedAt || '未知'} | 带图：${summary.withImageCount} | 纯文字：${summary.textOnlyCount} | ri=3：${summary.ri3Count}`
);
console.log(
  `近12篇(展现>=200)点开率中位：${medianCtr !== null ? medianCtr + '%' : '样本不足'} | 弹性死线(÷3)：${deadLineCtr !== null ? deadLineCtr + '%' : '—'}`
);
console.log('');
console.log('| 发布时间(UTC) | 龄(h) | 图 | vl | ri | 展现 | 时均展现 | 阅读 | 点开% | 定性 | 摘要 |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|');
for (const it of summary.items) {
  console.log(
    `| ${it.publishTime || '-'} | ${it.hours ?? '-'} | ${it.hasImage ? '图' : '文'} | ${it.vl ?? '-'} | ${it.reviewStatus ?? '-'} | ${it.show} | ${it.showPerHour ?? '-'} | ${it.read} | ${it.ctr}% | ${it.verdict} | ${it.snippet.replace(/\|/g, '｜')} |`
  );
}
