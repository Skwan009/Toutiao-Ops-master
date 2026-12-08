/**
 * 运行时目录统一入口。
 *
 * 所有运行时产物（核验快照、推荐结果、外部热点缓存）一律写 `~/.toutiao-ops/`，
 * 不写包内：全局安装后 `node_modules` 通常只读，写入会静默失败。
 */
import { homedir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { existsSync, mkdirSync, readFileSync } from 'fs';

function loadSuiteAccountsDir() {
  try {
    const suiteRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
    const cfgPath = join(suiteRoot, 'config.json');
    if (existsSync(cfgPath)) {
      const parsed = JSON.parse(readFileSync(cfgPath, 'utf8').replace(/^\uFEFF/, '')) || {};
      if (typeof parsed.accountsDir === 'string' && parsed.accountsDir.trim()) {
        return parsed.accountsDir.trim();
      }
    }
  } catch {}
  return '';
}

/** 运行时根目录（优先 TOUTIAO_OPS_HOME -> 套件 config.json accountsDir -> ~/.toutiao-ops） */
export const BASE_DIR =
  process.env.TOUTIAO_OPS_HOME || loadSuiteAccountsDir() || join(homedir(), '.toutiao-ops');

/**
 * 取运行时子目录，并确保其存在。
 * @param {...string} parts 子路径片段，如 runtimeDir('verify')
 * @returns {string} 绝对路径
 */
export function runtimeDir(...parts) {
  const dir = join(BASE_DIR, ...parts);
  mkdirSync(dir, { recursive: true });
  return dir;
}
