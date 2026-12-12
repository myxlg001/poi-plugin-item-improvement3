'use strict';

/* 持有数/改修星汇总的单元测试 */
const assert = require('assert');
const { buildLevelSummary, buildHoldingInfo } = require('../views/holding-utils');

function eq(name, actual, expected) {
  assert.deepStrictEqual(actual, expected, `${name}: got ${JSON.stringify(actual)}`);
  console.log(`  ok ${name}`);
}

console.log('持有数/改修星汇总测试');
// 文案不写「持有」；无持有写「无」；等级 0 显示 ★0（与装备信息插件一致）。
eq('空持有', buildLevelSummary([]).text, '无');
eq('空持有 slots', buildLevelSummary([]).slots, []);
eq('undefined', buildLevelSummary(undefined).text, '无');
eq('仅未改修 ★0', buildLevelSummary([0, 0, 0]).text, '★0 ×3');
eq('混合星', buildLevelSummary([0, 4, 4, 10, 2]).text, '★0 ×1 ★2 ×1 ★4 ×2 ★max ×1');
eq('★10 记 max', buildLevelSummary([10, 10]).text, '★max ×2');
eq('单件改修', buildLevelSummary([7]).text, '★7 ×1');
// slot 结构：蓝色★ + 白色×N，等级 0 不显示 alvText。
const slotMix = buildLevelSummary([0, 2]).slots;
eq('slot ★0', { star: slotMix[0].starText, count: slotMix[0].count, alv: slotMix[0].alvText },
  { star: '★0', count: 1, alv: '' });
eq('slot ★2', { star: slotMix[1].starText, count: slotMix[1].count }, { star: '★2', count: 1 });

// 与「装备信息」插件同口径：total/active/spare、api_level(★)、api_alv(熟练度)
const items = [
  { api_id: 1, api_slotitem_id: 10, api_level: 0, api_alv: 0 },
  { api_id: 2, api_slotitem_id: 10, api_level: 4, api_alv: 7 },
  { api_id: 3, api_slotitem_id: 10, api_level: 10 },
  { api_id: 4, api_slotitem_id: 10, api_level: 0 },
];
const held = buildHoldingInfo(items, new Set([1, 2]));
eq('装备信息口径 总数', held.total, 4);
eq('装备信息口径 装备中', held.equipped, 2);
eq('装备信息口径 未装备', held.spare, 2);
eq('装备信息口径 星级/熟练度文案', held.text, '★0 ×1 ★max ×1 O ★0 ×1 alv7 ★4 ×1');
eq('文案不含「持有」', held.text.includes('持有'), false);
// 无 api_level 字段时 LevelSlot 归 ★0，仍按实例统计；不写「持有」。
const noLv = buildHoldingInfo([{ api_id: 1 }, { api_id: 2 }], []);
eq('无 level 字段按 ★0 统计', noLv.slots.map(s => [s.starText, s.count]), [['★0', 2]]);
console.log('\n全部通过');
