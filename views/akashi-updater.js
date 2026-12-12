"use strict";

/*
 * akashi-updater.js
 * 装备改修3 的数据更新器：直接从 https://akashi-list.me/ 抓取当前改修表，
 * 生成符合 data-package-validator 契约的数据包并原子激活。
 * 不再依赖停更的 npm 数据包。
 */

exports.__esModule = true;
exports.AKASHI_UPDATED_EVENT = exports.runAkashiUpdate = exports.fetchText = void 0;

const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

const dataPackage = require('./data-package');
const validator = require('./data-package-validator');
const parser = require('./akashi-parser');

const SITE_ORIGIN = 'https://akashi-list.me';
const MAIN_URL = `${SITE_ORIGIN}/`;
const DETAIL_URL = (id) => `${SITE_ORIGIN}/detail/w${String(id).padStart(3, '0')}.html`;
const AKASHI_UPDATED_EVENT = 'poi-plugin-item-improvement3:akashi-updated';
exports.AKASHI_UPDATED_EVENT = AKASHI_UPDATED_EVENT;

const REQUEST_TIMEOUT_MS = 20000;
const MASTER_MAP = require('../lib/master-map.json');
const BASE_MANIFEST = require('../data/kancolle-data/manifest.json');

function requestViaHttps(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error(`Too many redirects: ${url}`));
    const req = https.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; poi-plugin-item-improvement3/3.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(requestViaHttps(new URL(res.headers.location, url).toString(), redirects + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}: ${url}`));
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.setTimeout(REQUEST_TIMEOUT_MS, () => req.destroy(new Error(`Timeout: ${url}`)));
    req.on('error', reject);
  });
}

function requestViaXhr(url) {
  return new Promise((resolve, reject) => {
    const xhr = new window.XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.timeout = REQUEST_TIMEOUT_MS;
    xhr.onload = () => {
      if (xhr.status === 200) resolve(xhr.responseText);
      else reject(new Error(`XHR HTTP ${xhr.status}: ${url}`));
    };
    xhr.onerror = () => reject(new Error(`XHR failed: ${url}`));
    xhr.ontimeout = () => reject(new Error(`XHR timeout: ${url}`));
    xhr.send();
  });
}

const fetchText = async (url) => {
  // akashi-list 偶发单页超时/抖动；重试几次，避免一个页面拖垮整批抓取。
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      if (typeof window !== 'undefined' && typeof window.XMLHttpRequest === 'function') {
        try {
          return await requestViaXhr(url);
        } catch (e) {
          // fall through to https (works in Node main process)
        }
      }
      return await requestViaHttps(url);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
};
exports.fetchText = fetchText;

function ensureDir(directory) {
  if (fs.existsSync(directory)) return;
  const parent = path.dirname(directory);
  if (parent !== directory) ensureDir(parent);
  try {
    fs.mkdirSync(directory);
  } catch (e) {
    if (!fs.existsSync(directory)) throw e;
  }
}

function writeJsonAtomic(filePath, value) {
  ensureDir(path.dirname(filePath));
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2));
  try {
    fs.renameSync(tmp, filePath);
  } catch (e) {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    fs.renameSync(tmp, filePath);
  }
}

function mapWithConcurrency(items, limit, fn) {
  const result = new Array(items.length);
  let cursor = 0;
  async function worker() {
    for (;;) {
      const index = cursor++;
      if (index >= items.length) return;
      result[index] = await fn(items[index], index);
    }
  }
  return Promise.all(Array.from({ length: Math.min(limit, items.length || 1) }, worker)).then(() => result);
}

function readCachedById() {
  const cachedById = new Map();
  try {
    const paths = dataPackage.getImprovementDataPaths();
    const content = fs.readFileSync(paths.detailPath, 'utf8');
    for (const line of content.split('\n')) {
      if (!line.trim()) continue;
      const item = JSON.parse(line);
      cachedById.set(item.id, item);
    }
  } catch (e) {
    // 空缓存是合法的
  }
  return cachedById;
}

/*
 * 执行完整更新。返回 { status, version, itemCount, error }。
 * 参数 opts:
 *   mainHtml, detailHtmlById  —— 可注入 HTML，供测试使用
 *   onProgress(msg)           —— 进度回调
 */
async function runAkashiUpdate(opts = {}) {
  const onProgress = opts.onProgress || (() => {});
  try {
    onProgress('抓取 akashi-list 主页');
    const mainHtml = opts.mainHtml || (await fetchText(MAIN_URL));
    if (!mainHtml || mainHtml.length < 1000) throw new Error('主页内容过短，疑似抓取失败');

    const items = parser.parseMainPage(mainHtml);
    if (!items.length) throw new Error('主页未解析到任何可改修装备');
    onProgress(`主页解析到 ${items.length} 件可改修装备`);

    const cachedById = readCachedById();
    const resolver = parser.makeMasterResolver(MASTER_MAP, cachedById);

    onProgress('逐件抓取改修详情');
    const details = await mapWithConcurrency(items, 6, async (item, index) => {
      if (index % 50 === 0) onProgress(`抓取详情 ${index}/${items.length}`);
      const html = opts.detailHtmlById && opts.detailHtmlById[item.id]
        ? opts.detailHtmlById[item.id]
        : await fetchText(DETAIL_URL(item.id));
      if (!html || html.length < 1000) throw new Error(`详情 w${item.id} 内容过短`);
      const info = parser.parseDetailPage(html, item, resolver.useitemByName);
      // 并列多表装备（如 w121）：把每张表的独立解析结果挂上，供 buildDataPackage 逐表成路线。
      if (info.tableCount > 1) {
        try {
          info.tables = parser.parseDetailTables(html, item, resolver.useitemByName);
        } catch (e) { /* 多表解析失败时保留主表，走原兜底 */ }
      }
      return info;
    });

    const now = new Date();
    const generatedAt = now.toISOString();
    const built = parser.buildDataPackage({
      items,
      details,
      resolver,
      cachedById,
      baseManifest: BASE_MANIFEST,
      generatedAt,
    });
    onProgress(`生成 ${built.stats.itemCount} 条记录`);

    const version = `akashi-${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}-${String(now.getUTCHours()).padStart(2, '0')}${String(now.getUTCMinutes()).padStart(2, '0')}${String(now.getUTCSeconds()).padStart(2, '0')}`;
    built.manifest.packageVersion = version;
    built.list.metadata.dataVersion = generatedAt;
    built.list.metadata.generatedAt = generatedAt;

    // 写入新版本目录
    const finalRoot = dataPackage.getCachedVersionRoot(version);
    const stagingRoot = path.join(dataPackage.getDataCacheRoot(), 'versions', `.staging-${version}-${process.pid}-${Date.now()}`);
    if (fs.existsSync(stagingRoot)) fs.rmSync(stagingRoot, { recursive: true, force: true });
    ensureDir(path.join(stagingRoot, 'improvement'));
    const iconSrc = path.join(dataPackage.getBundledDataRoot(), 'assets', 'useitem');
    const iconDst = path.join(stagingRoot, 'assets', 'useitem');
    ensureDir(iconDst);
    if (fs.existsSync(iconSrc)) {
      for (const name of fs.readdirSync(iconSrc)) {
        fs.copyFileSync(path.join(iconSrc, name), path.join(iconDst, name));
      }
    }
    fs.writeFileSync(path.join(stagingRoot, 'improvement', 'detail.nedb'), built.detailContent);
    fs.writeFileSync(path.join(stagingRoot, 'improvement', 'list.json'), built.listContent);
    for (const rel of ['improvement/list.json', 'improvement/detail.nedb']) {
      const buf = fs.readFileSync(path.join(stagingRoot, rel));
      built.manifest.files = built.manifest.files || {};
      built.manifest.files[rel] = {
        sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        bytes: buf.length,
      };
    }
    fs.writeFileSync(path.join(stagingRoot, 'manifest.json'), JSON.stringify(built.manifest, null, 2) + '\n');

    const validated = validator.validateDataRoot(stagingRoot);
    if (fs.existsSync(finalRoot)) fs.rmSync(finalRoot, { recursive: true, force: true });
    fs.renameSync(stagingRoot, finalRoot);

    writeJsonAtomic(dataPackage.getActivePointerPath(), { version, activatedAt: Date.now(), source: 'akashi-list' });
    writeJsonAtomic(path.join(dataPackage.getDataCacheRoot(), 'update-state.json'), {
      checkedAt: Date.now(),
      lastSource: 'akashi-list',
      lastVersion: version,
      lastItemCount: built.stats.itemCount,
      lastError: null,
    });
    dataPackage.resetDataPackageResolution();

    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof document !== 'undefined') {
      const event = document.createEvent('Event');
      event.initEvent(AKASHI_UPDATED_EVENT, false, false);
      window.dispatchEvent(event);
    }

    onProgress(`完成：${version}（${built.stats.itemCount} 条）`);
    const audit = (built.stats && built.stats.audit) || [];
    const auditSummary = {
      total: audit.length,
      shipChanged: audit.filter(a => a.shipChanged).length,
      stageChanged: audit.filter(a => a.stageChanged).length,
      items: audit.filter(a => a.shipChanged || a.stageChanged).map(a => ({
        id: a.id, name: a.name, reason: a.reason, routeCount: a.routeCount,
        shipChanged: a.shipChanged, stageChanged: a.stageChanged,
      })),
    };
    return { status: 'updated', version, itemCount: built.stats.itemCount, validated, audit: auditSummary };
  } catch (error) {
    try {
      writeJsonAtomic(path.join(dataPackage.getDataCacheRoot(), 'update-state.json'), {
        checkedAt: Date.now(), lastError: error.message,
      });
    } catch (e) { /* ignore */ }
    return { status: 'error', error: error.message };
  }
}
exports.runAkashiUpdate = runAkashiUpdate;
