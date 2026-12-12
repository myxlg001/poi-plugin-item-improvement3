'use strict';

/* 装备图标 tooltip 数据：与 poi 装备信息插件 / 主程序 getItemData 同口径。 */
const assert = require('assert');
const Module = require('module');
const path = require('path');

const origLoad = Module._load;
const translations = {
  'data:HP': 'HP', 'data:Armor': 'Armor', 'data:Firepower': 'Firepower',
  'data:Torpedo': 'Torpedo', 'data:Speed': 'Speed', 'data:Bombing': 'Bombing',
  'data:AA': 'AA', 'data:ASW': 'ASW', 'data:Accuracy': 'Accuracy',
  'data:Evasion': 'Evasion', 'data:LOS': 'LOS', 'data:Luck': 'Luck',
  'data:Range': 'Range', 'data:Short': 'Short', 'data:Medium': 'Medium',
  'data:Long': 'Long', 'data:Very Long': 'Very Long',
  'data:Anti-Bomber': 'Anti-Bomber', 'data:Interception': 'Interception',
};
Module._load = function (request, parent, isMain) {
  if (request === 'views/env-parts/i18next') {
    return { __esModule: true, default: { t: (k) => translations[k] || k } };
  }
  return origLoad.call(this, request, parent, isMain);
};

const { getItemData } = require('../views/equip-tooltip');

let passed = 0;
const ok = (name, cond, extra) => {
  assert.ok(cond, `${name}${extra ? ' - ' + extra : ''}`);
  passed += 1;
  console.log(`  ok ${name}`);
};

console.log('装备图标属性提示数据回归');

const gun = {
  api_type: [1, 1, 1, 1, 0],
  api_taik: 0, api_souk: 1, api_houg: 6, api_raig: 0,
  api_baku: 0, api_tyku: 2, api_leng: 2,
};
ok('只列非零属性', JSON.stringify(getItemData(gun)) === JSON.stringify(['Armor +1', 'Firepower +6', 'AA +2', 'Range Medium']), JSON.stringify(getItemData(gun)));

const landBase = {
  api_type: [1, 1, 1, 1, 0],
  api_type2: 48,
  api_houg: 9, api_houm: 3, api_houk: 2,
};
landBase.api_type = [1, 1, 48, 1, 0];
ok('陆上攻击机命中/回避改对爆/迎击', JSON.stringify(getItemData(landBase)) === JSON.stringify(['Firepower +9', 'Anti-Bomber +3', 'Interception +2']), JSON.stringify(getItemData(landBase)));

ok('空装备无提示', getItemData({}).length === 0 && getItemData(null).length === 0);
console.log(`\n全部通过：${passed} 项`);
