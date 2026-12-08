#!/usr/bin/env node
// lint-draft.mjs — 发布前稿件红线静态校验（只读，零依赖）
// 依据 SKILL.md §5 与 ops-rules/选题与排重.md 固化可量化校验规则，
// 在发布前拦截字数超限、禁标点、首句过长、话题未双挂、标题党禁词等问题。
//
// 用法：
//   node scripts/lint-draft.mjs <稿件路径.txt> [--json]

import fs from 'fs';
import path from 'path';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const fileArg = args.find((a) => !a.startsWith('--'));

if (!fileArg) {
  console.error('用法: node scripts/lint-draft.mjs <稿件路径.txt> [--json]');
  process.exit(2);
}

const filePath = path.resolve(fileArg);
if (!fs.existsSync(filePath)) {
  console.error(`FAIL: 文件不存在：${filePath}`);
  process.exit(2);
}

const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
const trimmed = raw.trim();
const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);

const errors = [];
const warnings = [];

// 1. 字数校验（按非空白字符计）
const charCount = trimmed.replace(/\s+/g, '').length;
if (charCount === 0) {
  errors.push('正文为空');
} else if (charCount > 1500) {
  errors.push(`正文字数 ${charCount} 超过平台红线（1500 字）`);
} else if (charCount > 800) {
  warnings.push(`正文字数 ${charCount} 超过舒适区（800 字），建议精简`);
}

// 2. 禁中文顿号与全角引号（发布端格式要求）
const dunhaoCount = (trimmed.match(/、/g) || []).length;
if (dunhaoCount > 0) {
  errors.push(`检测到 ${dunhaoCount} 处中文顿号（、），红线禁用`);
}
const fullQuoteCount = (trimmed.match(/[“”]/g) || []).length;
if (fullQuoteCount > 0) {
  errors.push(`检测到 ${fullQuoteCount} 处全角双引号（“”），红线禁用`);
}

// 3. 话题双挂检查（开篇 + 结尾各含 #话题#）
const topicRe = /#[^#\n]{2,30}#/g;
const allTopics = trimmed.match(topicRe) || [];
const firstLineHasTopic = lines.length > 0 && topicRe.test(lines[0]);
const lastLineHasTopic = lines.length > 0 && /#[^#\n]{2,30}#/.test(lines[lines.length - 1]);
if (!firstLineHasTopic) {
  warnings.push('首行未检测到 #话题# 标签（规范要求首行手写 #话题#）');
}
if (!lastLineHasTopic || allTopics.length < 2) {
  warnings.push(`话题双挂不足（当前检测到 ${allTopics.length} 处 #话题#，规范要求开篇+结尾各一次）`);
}

// 4. 首句长度 ≤25 字 & 前12字含数字/反差
const contentFirstLine =
  lines.find((l) => l.replace(/#[^#\n]{2,30}#/g, '').trim().length > 0) || '';
const cleanFirstLine = contentFirstLine.replace(/#[^#\n]{2,30}#/g, '').trim();
const firstSentence = (cleanFirstLine.split(/[。！？!?]/)[0] || '').trim();
if (firstSentence.length > 25) {
  warnings.push(`首句长 ${firstSentence.length} 字（超过 25 字建议上限）：“${firstSentence.slice(0, 30)}...”`);
}
const head12 = firstSentence.slice(0, 12);
const hasDigitInHead12 = /[\d一二两三四五六七八九十百千万亿%]/.test(head12);
if (firstSentence && !hasDigitInHead12) {
  warnings.push(`首句前 12 字（“${head12}”）未见数字，请确认是否已有强反差`);
}

// 5. 标题党禁词
const bannedHype = ['震惊', '重磅', '全网', '血本无归'];
const hitHype = bannedHype.filter((w) => trimmed.includes(w));
if (hitHype.length > 0) {
  errors.push(`命中标题党禁词：${hitHype.join('、')}`);
}

// 6. 「不是X是Y」/「不是X而是Y」每篇至多 1 处
const notButMatches = trimmed.match(/不是[^。！？\n]{1,20}[，,]?\s*(?:而)?是/g) || [];
if (notButMatches.length > 1) {
  warnings.push(`检测到 ${notButMatches.length} 处「不是X(而)是Y」句式（红线要求每篇至多 1 处）`);
}

const report = {
  file: filePath,
  ok: errors.length === 0,
  charCount,
  topicCount: allTopics.length,
  firstSentenceLen: firstSentence.length,
  errors,
  warnings,
};

if (asJson) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`=== 稿件静态红线校验：${path.basename(filePath)} ===`);
  console.log(`字数：${charCount} | 首句：${firstSentence.length} 字 | 话题标签：${allTopics.length} 处`);
  if (errors.length) {
    console.log('\n❌ 阻断错误（必须修复）：');
    errors.forEach((e) => console.log('  - ' + e));
  }
  if (warnings.length) {
    console.log('\n⚠️ 提醒项（建议人工复核）：');
    warnings.forEach((w) => console.log('  - ' + w));
  }
  if (!errors.length && !warnings.length) {
    console.log('\n✅ 全部静态红线校验通过！');
  }
}

process.exit(errors.length === 0 ? 0 : 1);
