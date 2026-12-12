'use strict';
/*
 * 刷新对账回归：
 * buildDataPackage 需输出 stats.audit，列出走缓存兜底（多路线/special）的装备，
 * 并标出源站二番艦/素材与旧缓存不一致者——这些是被冻结、不会自动更新的路线。
 * 运行：node tests/refresh-audit.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const PLUGIN = path.resolve(__dirname, '..');
const updaterSrc = fs.readFileSync(path.join(PLUGIN, 'views/akashi-updater.js'), 'utf8');
assert.ok(/audit:\s*auditSummary/.test(updaterSrc), 'updater 应回传 audit 摘要');
const uiSrc = fs.readFileSync(path.join(PLUGIN, 'views/item-info-area.js'), 'utf8');
assert.ok(/result\.audit/.test(uiSrc), 'UI 应消费 audit');
assert.ok(/Frozen routes/.test(uiSrc), 'UI 应显示冻结路线提示');
for (const loc of ['en-US', 'ja-JP', 'zh-CN', 'zh-TW']) {
  const d = require(path.join(PLUGIN, 'i18n', loc + '.json'));
  assert.ok(d['Frozen routes'], loc + ' 应有 Frozen routes 文案');
}
console.log('  ok 对账链路（构建→更新器→UI→i18n）完整');

const WS = 'C://Users//吴芳武//WorkBuddy//2026-10-18-03-24-40';
const { JSDOM } = require(path.join(WS, 'devpreview/node_modules/jsdom'));
const parser = require('../views/akashi-parser');
parser.setDomParser({ parseFromString: (html) => new JSDOM(html).window.document });
const MASTER = require('../lib/master-map.json');
const BASE = require('../data/kancolle-data/manifest.json');
const CACHE = path.join(PLUGIN, 'data/kancolle-data/improvement/detail.nedb');
const cached = new Map();
for (const l of fs.readFileSync(CACHE, 'utf8').split('\n')) {
  if (l.trim()) { const d = JSON.parse(l); cached.set(d.id, d); }
}
const resolver = parser.makeMasterResolver(MASTER, cached);
const MAIN = path.join(WS, '.tmp/akashi-list-now.html');
const DC = path.join(WS, '.tmp/refresh-improvement2/detail-cache');
const items = parser.parseMainPage(fs.readFileSync(MAIN, 'utf8'));
const details = items.map(it => {
  const html = fs.readFileSync(path.join(DC, 'detail-w' + String(it.id).padStart(3, '0') + '.html'), 'utf8');
  const info = parser.parseDetailPage(html, it, resolver.useitemByName);
  if (info.tableCount > 1) info.tables = parser.parseDetailTables(html, it, resolver.useitemByName);
  return info;
});
const built = parser.buildDataPackage({ items, details, resolver, cachedById: cached, baseManifest: BASE, generatedAt: 'x' });
const audit = built.stats.audit;
assert.ok(Array.isArray(audit) && audit.length > 0, 'audit 应为非空数组');
assert.strictEqual(audit.filter(a => a.id === 267).length, 1, 'w267 special 应在审计中');
const w267 = audit.find(a => a.id === 267);
assert.ok(w267 && w267.reason === 'special', 'w267 应标 special');
assert.ok(audit.every(a => typeof a.shipChanged === 'boolean' && typeof a.stageChanged === 'boolean'), '审计项应带变化标记');
console.log('  ok 对账输出结构正确（含 w267 special）');

console.log('\n刷新对账回归通过（审计 ' + audit.length + ' 件）');
