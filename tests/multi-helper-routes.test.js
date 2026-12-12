/*
 * 多段「二番艦指定」拆分回归：
 * w063 B型改二有两段指定（夕立改二/綾波改二/江風改二 → C型改二；狭霧 → B型改四），
 * 必须拆成两条独立路线，各带各的二番艦，不能合并成一条共用混表。
 * C型改三(470)本来就是两条路线，数据保持不变。
 * 运行：node tests/multi-helper-routes.test.js
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const read = () => fs.readFileSync(path.join(__dirname, '../data/kancolle-data/improvement/detail.nedb'), 'utf8')
  .split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
const rows = read();
const find = id => rows.find(o => o.id === id);
const names = r => (r.shipWeekList || []).map(s => s.text);
const targets = r => (r.stageList || []).map(s => s.targetWeapon && s.targetWeapon.id).filter(Boolean);

const b63 = find(63);
assert.strictEqual(b63.improvementList.length, 2, 'B型改二必须拆成 2 条路线');
const route0 = b63.improvementList[0];
const route1 = b63.improvementList[1];
assert.deepStrictEqual(names(route0), ['夕立改二', '綾波改二', '江風改二'], '路线0 只带夕立组');
assert.deepStrictEqual(names(route1), ['狭霧'], '路线1 只带狭霧');
assert.deepStrictEqual(targets(route0), [266], '路线0 进化到 C型改二');
assert.deepStrictEqual(targets(route1), [296], '路线1 进化到 B型改四');
assert.ok(route1.shipWeekList.every(s => s.week.every(Boolean)), '狭霧为全周可改修');

const c470 = find(470);
assert.strictEqual(c470.improvementList.length, 2, 'C型改三保持 2 条路线不变');
assert.deepStrictEqual(targets(c470.improvementList[1]), [529], 'C型改三路线1 进化到 C型改三H');

// 全库多段指定装备（16 个）逐件核对：指定舰必须按段匹配到带括号注释的表项，
// 不能丢舰、不能回退整张表（二号舰乱用）。
const expectations = {
  3: [['冬月', '吹雪改二(改三/護不可)'], ['涼月', '白雪改二', '花月']],
  16: [['鳳翔', '龍鳳(改～不可)'], ['蒼龍', '飛龍']],
  25: [['千歳甲(航～不可)', '千代田甲(航～不可)', '秋津洲改', '瑞穂'], ['利根', '筑摩'], ['由良改二偵']],
  26: [['伊勢改(改二不可)', '日向改(改二不可)', '最上改'], ['最上改二']],
  30: [['伊勢・伊勢改二', '伊勢改', '日向', '日向改(改二不可)'], ['最上(改二/特不可)', '最上改二特', '青葉改', '青葉改偵']],
  46: [['夕張', '五十鈴改二'], ['五十鈴改二', '香取改', '時雨', '時雨改三']],
  68: [['あきつ丸', '皐月改二', '阿武隈改二'], ['龍田改二', '鬼怒改二'], ['浦波改二', '神州丸', '清霜改二丁']],
  73: [['長門', '陸奥', '陸奥改二', '大和', '大和改二/重', '武蔵(改二不可)'], ['Conte di Cavour']],
  103: [['比叡改二'], ['榛名改二(乙/丙不可)']],
  234: [['大和改', '武蔵改'], ['大和改二', '武蔵改二']],
  236: [['長門改二'], ['陸奥改二']],
  266: [['満潮改二', '荒潮改二', '村雨改二', '雪風改(丹陽/改二不可)'], ['親潮改二', '早潮改二', '天津風改二', '春雨改二', '時雨改三']],
  294: [['浦波改二', '深雪改二'], ['磯波改二']],
  297: [['吹雪(改三/護不可)', '白雪', '深雪', '磯波改二', '白雪改二'], ['浦波', '磯波改']],
  414: [['Helena', 'Northampton'], ['Phoenix']],
};
for (const idStr of Object.keys(expectations)) {
  const o = find(+idStr);
  assert.ok(o, `w${idStr} 应存在`);
  const want = expectations[idStr];
  assert.strictEqual(o.improvementList.length, want.length, `w${idStr} 路线数应为 ${want.length}`);
  want.forEach((segment, i) => {
    assert.deepStrictEqual(names(o.improvementList[i]), segment, `w${idStr} 路线${i} 二番艦应按段匹配，不能丢舰/平摊`);
  });
}

console.log('多段二番艦拆分回归通过（含全库 16 件核对）');
