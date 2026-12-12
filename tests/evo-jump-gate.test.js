'use strict';

/*
 * ItemInfoArea.handleJumpToEquip 行为回归：
 *  - 今天不可改修 → 就地提示（写入 jumpFeedback，含 sourceId），不切星期/不清搜索/不写 focus，且不调 poi toast
 *  - 今天可改修 → 正常跳转，星期保持不变，就地写 success 提示
 * 运行：node tests/evo-jump-gate.test.js
 */
const assert = require('assert');
const Module = require('module');
const path = require('path');

const origLoad = Module._load;
const element = (type, props, ...children) => ({ type, props: props || {}, children: children.flat() });
class Component {
  constructor(props) { this.props = props; }
  setState(patch) { Object.assign(this.state, patch); }
}
const reactMock = { createElement: element, Component, Fragment: 'Fragment' };
const bootstrap = new Proxy({}, { get: (_, key) => `Bootstrap.${String(key)}` });
const validator = () => null;
validator.isRequired = validator;
const validators = {
  object: validator, array: validator, string: validator, number: validator,
  bool: validator, func: validator,
  arrayOf: () => validator, objectOf: () => validator, shape: () => validator, oneOf: () => validator,
};
const propTypes = Object.assign({ __esModule: true, default: validators }, validators);

const stubs = {
  react: reactMock,
  'prop-types': propTypes,
  'react-bootstrap': bootstrap,
  'react-redux': { connect: () => (C) => C },
  'lodash/fp': { __esModule: true, default: new Proxy({}, { get: () => (x) => x }) },
  'path-extra': { join: path.join },
  './item-wrapper': { ItemWrapper: 'ItemWrapper' },
  './starcraft/starcraft-area': { StarcraftArea: 'StarcraftArea' },
  './dev-recipe-area': { DevRecipeArea: 'DevRecipeArea' },
  './filter-bar': { FilterBar: 'FilterBar', FILTER_CONFIG_KEY: 'test.detailCategories' },
  './data-updater': { DATA_UPDATED_EVENT: 'test-data-updated' },
  './starcraft/utils': { migrateStarcraftPlans: () => {} },
  './selectors': {
    starCraftPlanSelector: () => ({}),
    improvementDataSelector: () => [],
    improveItemIdsByDaySelector: () => ({}),
  },
  'views/utils/selectors': { constSelector: () => ({}) },
};
Module._load = function (request) {
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return origLoad.apply(this, arguments);
};

let toastMsg = null;
let toastOpts = null;
global.window = {
  i18n: {
    'poi-plugin-item-improvement3': { __: (s) => String(s) },
    resources: { __: (s) => String(s) },
  },
  config: { get: () => null, set: () => {} },
  toast: (msg, opts) => { toastMsg = msg; toastOpts = opts; },
};
global.document = { createEvent: () => ({ initEvent() {} }) };

const { ItemInfoArea } = require('../views/item-info-area');
const data = [{ id: 267, api_name: '12.7cm連装砲D型改二', api_type: [0, 0, 3, 3] }];
const idByDay = { 0: [267], 1: [266], 2: [267] };
const area = new ItemInfoArea({ data, idByDay, dispatch: () => {}, equipTypes: {}, plans: {} });

// 今天不可改修
area.state = { day: 1, query: '旧搜索', focus: null, jumpFeedback: null };
area.handleJumpToEquip(267, 266);
assert.strictEqual(area.state.focus, null, '不写 focus');
assert.strictEqual(area.state.day, 1, '星期不变');
assert.strictEqual(area.state.query, '旧搜索', '搜索词不变');
assert.ok(area.state.jumpFeedback && area.state.jumpFeedback.kind === 'warning', '就地 warning 提示');
assert.strictEqual(area.state.jumpFeedback.sourceId, 266, '提示携带源装备 id，就地显示');
assert.strictEqual(area.state.jumpFeedback.text, 'Not available today', '提示文案');
assert.strictEqual(toastMsg, null, '不调用 poi toast');
console.log('  ok 今日不可改修→就地提示且不跳，不碰 poi toast');

// 今天可改修
toastMsg = null;
area.state = { day: 0, query: '旧搜索', focus: null, jumpFeedback: null };
area.handleJumpToEquip(267, 266);
assert.ok(area.state.focus && area.state.focus.id === 267, '写入目标 focus');
assert.strictEqual(area.state.day, 0, '星期保持不变，不顺延');
assert.strictEqual(area.state.query, '', '清空搜索词保证目标可见');
assert.ok(area.state.jumpFeedback && area.state.jumpFeedback.kind === 'success', '就地 success 提示');
assert.strictEqual(area.state.jumpFeedback.sourceId, 266, 'success 提示也落在源装备行');
assert.strictEqual(toastMsg, null, '不调用 poi toast');
console.log('  ok 今日可改修→跳转且星期不变，就地 success 提示');

Module._load = origLoad;
console.log('进化装备跳转星期门槛回归通过');
