// toutiao-config.mjs — 套件统一配置加载器
// 用法：import { config, SUITE_ROOT } from './lib/toutiao-config.mjs'
// 优先级：config.json > 默认值（SUITE_ROOT 内相对路径）
import fs from 'fs';
import path from 'path';
import { homedir } from 'os';
import url from 'url';

const SUITE_ROOT = path.resolve(
  path.dirname(url.fileURLToPath(import.meta.url)),
  '..', '..'
);

const DEFAULTS = {
  // CLI 目录（含 src/browser.js，发布/拉数据的会话与浏览器全在这里）
  cliDir: path.join(SUITE_ROOT, 'cli'),
  // 数据快照输出目录（全量列表/草稿检查/消息抓取的 JSON 落盘处）
  snapshotDir: path.join(SUITE_ROOT, 'snapshots'),
  // 账号会话根目录（auth login 的浏览器数据与二维码截图在此）
  accountsDir: path.join(homedir(), '.toutiao-ops'),
  // Playwright 浏览器目录（留空则用环境变量 PLAYWRIGHT_BROWSERS_PATH 或系统默认）
  playwrightDir: '',
  // 配图默认下载目录
  mediaDir: path.join(SUITE_ROOT, 'media'),
  // 运营台账目录（排重表、配图使用台账）
  ledgerDir: path.join(SUITE_ROOT, 'ledgers'),
  // 默认账号名
  defaultAccount: 'n1',
};

let cfg = { ...DEFAULTS };
const cfgPath = path.join(SUITE_ROOT, 'config.json');
if (fs.existsSync(cfgPath)) {
  const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8').replace(/^\uFEFF/, ''));
  // 空字符串或注释字段视为未配置，回落默认值
  for (const [k, v] of Object.entries(parsed)) {
    if (k.startsWith('_')) continue;
    if (v === '' || v === null || v === undefined) continue;
    cfg[k] = v;
  }
}

// 确保快照目录存在（无论 config.json 是否存在）
try { fs.mkdirSync(cfg.snapshotDir, { recursive: true }); } catch {}

// 把配置同步到环境变量，确保 cli/src/browser.js 与 scripts/* 使用同一套路径
if (cfg.playwrightDir && !process.env.PLAYWRIGHT_BROWSERS_PATH) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = cfg.playwrightDir;
}
if (cfg.accountsDir && !process.env.TOUTIAO_OPS_HOME) {
  process.env.TOUTIAO_OPS_HOME = cfg.accountsDir;
}

export { cfg as config, SUITE_ROOT };
export default cfg;
