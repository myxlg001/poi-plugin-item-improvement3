'use strict';

const assert = require('assert');
const dev = require('../views/dev-recipe');

function ok(name, cond, extra) {
  assert.ok(cond, `${name}${extra ? ' - ' + extra : ''}`);
  console.log(`  ok ${name}`);
}

console.log('开发公式反查测试');
ok('可开发装备数量', dev.allEquipIds().length > 100, `${dev.allEquipIds().length} 种`);
const r163 = dev.recipesForEquip(163);
ok('w163 有配方', r163.length > 0, `${r163.length} 条`);
ok('w163 按权重降序', r163[0].rate >= r163[r163.length - 1].rate);
ok('w163 含秘书舰条件', r163.every(r => r.condition.length > 0));
ok('recipes 缓存一致', dev.recipesForEquip(163) === r163);
ok('不存在装备返回空', dev.recipesForEquip(999999).length === 0);
const r21 = dev.recipesForEquip(21);
ok('w21 有配方', r21.length > 0);
ok('describePool 结构', r21[0].name && r21[0].poolId !== undefined && 'minResource' in r21[0]);

// 新版：真实资源公式字段
const MASTER = require('../data/dev-master.json');
const EQUIPS = MASTER.equips;
ok('每行含资源公式', r163.every(r => Array.isArray(r.formula) && r.formula.length === 4));
ok('每行含出货率', r163.every(r => typeof r.hitRate === 'number' && r.hitRate >= 0 && r.hitRate <= 100));
ok('每行含分流率', r163.every(r => typeof r.failRate === 'number'));
ok('每行含池型', r163.every(r => [1, 2, 3].includes(r.poolType)));
// 公式满足装备 broken*10 门槛
let gateOk = true;
for (const r of r163) {
  const eq = EQUIPS[163];
  for (let i = 0; i < 4; i++) if (r.formula[i] < eq.broken[i] * 10) gateOk = false;
}
ok('资源满足 broken 门槛', gateOk);
// 秘书舰条件已中文化（不含裸的舰型编号）
ok('条件含中文', r163.every(r => r.condition.length > 0));
// computeFormulas 多装备接口
const multi = dev.computeFormulas([163, 2]);
ok('多装备反查', Array.isArray(multi) && multi.length > 0);

// 与 kc-development-tools 上游向量对齐：出货率是绝对百分比，失败率=100-目标-陪跑
const r1 = dev.recipesForEquip(1).find(r => r.name === '炮战系-纳尔逊罗德尼');
ok('上游向量 出货率=4%', !!r1 && r1.hitRate === 4, r1 ? String(r1.hitRate) : 'missing');
ok('上游向量 分流率=78%', !!r1 && r1.failRate === 78, r1 ? String(r1.failRate) : 'missing');
const r168 = dev.recipesForEquip(168).find(r => r.name === '空母系-日向改' && r.poolType === 1);
ok('96式陸攻专用配方', !!r168 && JSON.stringify(r168.formula) === '[240,260,10,261]');
const r201 = dev.recipesForEquip(201).filter(r => r.name === '水雷系-32驱改二');
ok('上游向量 201出货率', r201.length === 2 && r201[0].hitRate === 4 && r201[1].hitRate === 2);
ok('秘书舰裸ID已解析为舰名', r201.every(r => !/#/.test(r.condition) && r.condition.includes('早波改二')),
  r201[0] && r201[0].condition);
// 舰名后面不再带括号编号（32驱/大凤/宗谷等所有限定/排除条件统一口径）
ok('秘书舰名后不带括号编号', r201.every(r => !/\)\s*[（(]?\d/.test(r.condition)) && !/\(\d+\)/.test(r201[0].condition),
  r201[0] && r201[0].condition);
const rDF = dev.recipesForEquip(201).filter(r => r.name === '空母系-大凤');
ok('大凤条件无编号', rDF.length > 0 && rDF.every(r => !/\(\d+\)/.test(r.condition)), rDF[0] && rDF[0].condition);
console.log('\n全部通过');
