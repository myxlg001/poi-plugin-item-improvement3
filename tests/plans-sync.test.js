"use strict";
// 验证改修计划从改修2 同步到改修3 的逻辑。

const assert = require('assert');

// 提供最小 lodash stub（poi 运行时全局提供）
const Module = require('module');
const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'lodash') {
    return {
      isPlainObject: (o) => Object.prototype.toString.call(o) === '[object Object]',
      isEqual: (a, b) => JSON.stringify(a) === JSON.stringify(b),
    };
  }
  return origLoad.apply(this, arguments);
};

// 模拟 poi 的 window.config（内存 Map）
const mem = new Map();
const config = {
  get: (k, def) => (mem.has(k) ? mem.get(k) : def),
  set: (k, v) => mem.set(k, v),
};
global.window = {
  config,
  i18n: {
    resources: { __: (s) => s },
    'poi-plugin-item-improvement3': { __: (s) => s },
  },
};

// 改修2 的示例计划（真实结构：装备id -> {星: 数量}）
const v2Plans = { '35': { '0': 10000 }, '52': { '10': 2 }, '517': { '4': 3 } };
mem.set('plugin.poi-plugin-starcraft.plans', v2Plans);

const utils = require('../views/starcraft/utils');
utils.migrateStarcraftPlans();

const synced = utils.getRawStarcraftPlans();
console.log('同步后的计划', JSON.stringify(synced));
assert.strictEqual(synced['35']['0'], 10000, '计划 35 应同步');
assert.strictEqual(synced['52']['10'], 2, '计划 52 应同步');
assert.strictEqual(synced['517']['4'], 3, '计划 517 应同步');
assert.strictEqual(mem.get('plugin.poi-plugin-starcraft3.plansSyncedFromV2'), true, '应标记为已同步');

// 二次运行不应覆盖用户后续修改
utils.migrateStarcraftPlans();
mem.set('plugin.poi-plugin-starcraft3.plans', { '99': { '10': 1 } });
utils.migrateStarcraftPlans();
assert.strictEqual(mem.get('plugin.poi-plugin-starcraft3.plans')['99']['10'], 1, '已同步后用户改的计划不应被覆盖');

// 改修2 原数据未被改动
assert.deepStrictEqual(mem.get('plugin.poi-plugin-starcraft.plans'), v2Plans, '改修2 计划应保持不变');

console.log('改修计划同步测试全部通过');
