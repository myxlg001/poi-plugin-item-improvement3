'use strict';
/*
 * 原格式下的二番艦数据匹配回归：
 * - 二番艦显示恢复"整条路线共用一张二番艦表"的原插件格式，按星期过滤
 * - 多段「二番艦指定」的装备（如 w063 B型改二）按段拆成独立路线（见 multi-helper-routes.test.js）
 * - 数据包保留源站字段：helperKind / imgKey(舰名图) / weekKind(星期格路线色)
 * 运行：node tests/stage-assistant.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const rows = fs.readFileSync(path.join(__dirname, '../data/kancolle-data/improvement/detail.nedb'), 'utf8')
  .split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));

// 源站字段保留：二番艦带舰名图 imgKey 与路线色 weekKind
const generalWithImg = [];
for (const o of rows) {
  for (const imp of o.improvementList || []) {
    for (const sw of imp.shipWeekList || []) {
      if (sw.imgKey) generalWithImg.push(sw);
    }
  }
}
assert.ok(generalWithImg.length > 0, '二番艦数据应保留源站舰名图 imgKey');
assert.ok(generalWithImg.every(sw => ['kind1', 'kind2', 'kind3'].indexOf(sw.weekKind || 'kind1') >= 0),
  'weekKind 应为源站路线色 kind1/kind2/kind3');

// 带「二番艦指定」的阶段保留 helperKind；能匹配到舰名的应挂上 shipWeekList
let helperStages = 0;
let attachedStages = 0;
for (const o of rows) {
  for (const imp of o.improvementList || []) {
    for (const st of imp.stageList || []) {
      if ((st.helperNames || []).length) {
        helperStages += 1;
        assert.ok(st.helperKind, '指定阶段应保留 helperKind');
        if ((st.shipWeekList || []).length) attachedStages += 1;
      }
    }
  }
}
assert.ok(helperStages > 0, '应有带二番艦指定的阶段');
assert.ok(attachedStages > 0, '应有成功挂上 shipWeekList 的指定阶段');

console.log('原格式二番艦数据匹配回归通过');
