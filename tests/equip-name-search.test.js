'use strict';
/*
 * 装备名中文搜索回归：
 * 用户用中文（12cm单装炮 / 零式舰战52型 / 三连装机枪）要能搜到
 * poi 里的日文装备名（12cm単装砲 / 零式艦戦52型 / 25mm三連装機銃）。
 * 两条路径：① poi 官方简体名表（ID→中文）；② 日文汉字→简体字符归一。
 * 运行：node tests/equip-name-search.test.js
 */
const assert = require('assert');
const path = require('path');
const { matchesEquipQuery, normalize, chineseName, ZH_NAMES } = require('../views/equip-name-search');

let passed = 0;
const ok = (name, cond, extra) => {
  assert.ok(cond, `${name}${extra ? ' - ' + extra : ''}`);
  passed += 1;
  console.log(`  ok ${name}`);
};

// 1) 简体名表
ok('官方简体名表已固化且量足够', Object.keys(ZH_NAMES).length >= 690, `${Object.keys(ZH_NAMES).length}`);
ok('ID→中文名命中', chineseName(1) === '12cm单装炮', chineseName(1));
ok('ID→中文名命中(舰战)', chineseName(21) === '零式舰战52型', chineseName(21));

// 2) 字符归一
ok('単装砲→单装炮', normalize('12cm単装砲') === '12cm单装炮', normalize('12cm単装砲'));
ok('全角括号归一', normalize('（酸素）') === '(酸素)', normalize('（酸素）'));

// 3) 中文搜日文名（核心需求）
const cases = [
  [1, '12cm単装砲', '12cm单装炮'],
  [3, '10cm連装高角砲', '高角炮'],
  [21, '零式艦戦52型', '零式舰战52型'],
  [40, '25mm三連装機銃', '三连装机枪'],
  [13, '61cm三連装魚雷', '鱼雷'],
  [267, '12.7cm連装砲D型改二', '连装炮D'],
  [121, '94式高射装置', '高射'],
];
for (const [id, jp, query] of cases) {
  ok(`中文「${query}」搜到「${jp}」`, matchesEquipQuery(id, jp, query) === true);
}

// 4) 日文原样仍能搜到（零退化）
ok('日文名原样可搜', matchesEquipQuery(3, '10cm連装高角砲', '連装高角砲') === true);
ok('ID 可搜', matchesEquipQuery(3, '10cm連装高角砲', '3') === true);

// 5) 不应误命中
ok('无关词不误命中', matchesEquipQuery(1, '12cm単装砲', '连装') === false);

// 6) 两处搜索都已接入
const dir = path.resolve(__dirname, '..', 'views');
const fs = require('fs');
const devSrc = fs.readFileSync(path.join(dir, 'dev-recipe-area.js'), 'utf8');
const infoSrc = fs.readFileSync(path.join(dir, 'item-info-area.js'), 'utf8');
ok('开发搜索接入中文匹配', /_equipNameSearch\.matchesEquipQuery\)\(item\.id, item\.name, query\)/.test(devSrc));
ok('改修搜索接入中文匹配', /_equipNameSearch\.matchesEquipQuery\)\(row\.id, row\.api_name/.test(infoSrc));

console.log(`\n全部通过：${passed} 项`);
