'use strict';
/*
 * 并列改修表回归：
 * w121 94式高射装置在 akashi-list 有并列两张资源表：
 *   表0 秋月组8舰 → MAX 进化 w122（10cm連装高角砲＋高射装置）
 *   表1 摩耶改二  → MAX 进化 w130（12.7cm高角砲＋高射装置）
 * 两张表必须各自成独立路线、各带各的二番艦，且表1 的 MAX 进化段不能丢。
 * 同时校验：全库 383 件中只有 w121 是多表，其余单表零退化。
 * 运行：node tests/multi-table-routes.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const WS = 'C://Users//吴芳武//WorkBuddy//2026-10-18-03-24-40';
const { JSDOM } = require(path.join(WS, 'devpreview/node_modules/jsdom'));
const parser = require('../views/akashi-parser');
parser.setDomParser({ parseFromString: (html) => new JSDOM(html).window.document });
const MASTER = require('../lib/master-map.json');
const DC = path.join(WS, '.tmp/refresh-improvement2/detail-cache');

let passed = 0;
const ok = (name, cond, extra) => {
  assert.ok(cond, `${name}${extra ? ' - ' + extra : ''}`);
  passed += 1;
  console.log(`  ok ${name}`);
};

function readDetail(id) {
  return fs.readFileSync(path.join(DC, `detail-w${String(id).padStart(3, '0')}.html`), 'utf8');
}

// 1) w121 双表
const tables = parser.parseDetailTables(readDetail(121), { id: 121, name: '' }, MASTER.useitemByName);
ok('w121 解析出 2 张并列资源表', tables.length === 2, `${tables.length}`);
ok('表0 二番艦为秋月组 8 舰', tables[0].detailSupports.length === 8
  && tables[0].detailSupports[0].name === '秋月', JSON.stringify(tables[0].detailSupports.map(s => s.name)));
ok('表1 二番艦仅摩耶改二', tables[1].detailSupports.length === 1
  && tables[1].detailSupports[0].name === '摩耶改二', JSON.stringify(tables[1].detailSupports.map(s => s.name)));
const t1max = tables[1].stageList.find(s => !s.stageText);
ok('表1 保留 MAX 进化段（旧缓存缺失）', !!t1max && t1max.targetWeapon.id === 130,
  t1max && JSON.stringify(t1max.targetWeapon));
ok('表1 MAX 消耗 12.7cm連装高角砲 ×2', !!t1max && t1max.consumables[0].id === 10
  && t1max.consumables[0].count === 2, t1max && JSON.stringify(t1max.consumables));

// 2) 全库单表零退化
let multi = 0;
let singleDiff = 0;
for (const f of fs.readdirSync(DC)) {
  const m = f.match(/^detail-w(\d+)\.html$/);
  if (!m) continue;
  const id = Number(m[1]);
  const html = fs.readFileSync(path.join(DC, f), 'utf8');
  const many = parser.parseDetailTables(html, { id, name: '' }, MASTER.useitemByName);
  if (many.length > 1) { multi += 1; continue; }
  const one = parser.parseDetailPage(html, { id, name: '' }, MASTER.useitemByName);
  const sig = (info) => JSON.stringify([info.baseResource, info.stageList, info.detailSupports, info.special]);
  if (sig(one) !== sig(many[0])) singleDiff += 1;
}
ok('全库仅 w121 为多表', multi === 1, `${multi}`);
ok('382 件单表解析零退化', singleDiff === 0, `${singleDiff}`);

console.log(`\n全部通过：${passed} 项`);
