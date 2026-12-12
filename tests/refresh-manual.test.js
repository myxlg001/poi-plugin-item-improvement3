'use strict';

/*
 * 手动刷新数据回归：
 *  1) improvement-data-source.js 不再有 setTimeout/setInterval 自动抓取调度
 *  2) 工具栏渲染「刷新数据」按钮，点击调用 refreshAkashiData
 *  3) 刷新成功后 dispatch DATA_UPDATED 让界面重渲染；失败时只显示提示、不 dispatch
 * 运行：node tests/refresh-manual.test.js
 */
const assert = require('assert');
const Module = require('module');
const path = require('path');
const fs = require('fs');

const dir = path.resolve(__dirname, '..', 'views');

// 1) 静态检查：自动调度已移除
const dsSrc = fs.readFileSync(path.join(dir, 'improvement-data-source.js'), 'utf8');
assert.ok(!/setInterval\s*\(/.test(dsSrc), '数据源不应有 setInterval 自动刷新');
assert.ok(!/setTimeout\s*\(\s*run/.test(dsSrc), '数据源不应有 setTimeout 延迟自动刷新');
assert.ok(/refreshAkashiData/.test(dsSrc), '应导出手动刷新接口 refreshAkashiData');
console.log('  ok 数据源无自动调度');

// 2) 用 React mock 渲染 ItemInfoArea，捕获按钮
const origLoad = Module._load;
const element = (type, props, ...children) => ({ type, props: props || {}, children: children.flat() });
class Component {
  constructor(props) { this.props = props; this.state = {}; }
  setState(next) { this.state = Object.assign({}, this.state, typeof next === 'function' ? next(this.state) : next); }
}
const reactMock = { createElement: element, Component, Fragment: 'Fragment' };
const bootstrap = new Proxy({}, { get: (_, key) => `Bootstrap.${String(key)}` });
const any = { isRequired: 'REQ' };
const propTypes = {
  object: any, array: any, string: any, number: any, bool: any, func: any,
  arrayOf: () => any, objectOf: () => any, shape: () => any, oneOf: () => any,
};

let refreshCalls = 0;
let refreshResult = { status: 'updated' };
const stubs = {
  react: reactMock,
  'prop-types': propTypes,
  'react-bootstrap': bootstrap,
  'react-redux': { connect: () => (C) => C },
  'react-fontawesome': { __esModule: true, default: 'FontAwesome' },
  'views/components/etc/icon': { SlotitemIcon: 'SlotitemIcon', MaterialIcon: 'MaterialIcon' },
  'views/env-parts/i18next': {
    __esModule: true,
    default: { t: (key) => String(key).replace(/^data:/, '') },
  },
  reselect: { createSelector: (inputs, fn) => fn },
  lodash: require(path.join('C:\\Users\\吴芳武\\WorkBuddy\\2026-10-18-03-24-40', '.tmp/alias-tools/node_modules/lodash')),
  'lodash/fp': { __esModule: true, default: new Proxy({}, { get: () => (x) => x }) },
  'views/utils/selectors': { constSelector: (s) => (s && s.$const) || {}, configSelector: () => ({}), equipsSelector: () => ({}) },
  'dom-to-image': {},
  'react-numeric-input': {},
  './improvement-data': { isImprovementAvailableOnDay: () => true },
  './improvement-data-source': {
    refreshAkashiData: async () => { refreshCalls += 1; return refreshResult; },
  },
  './useitem-icon': { UseitemIcon: 'UseitemIcon' },
  './dev-recipe': { recipesForEquip: () => [] },
  './starcraft/starcraft-area': { StarcraftArea: 'StarcraftArea' },
  './dev-recipe-area': { DevRecipeArea: 'DevRecipeArea' },
  './item-wrapper': { ItemWrapper: 'ItemWrapper' },
  './filter-bar': { FilterBar: 'FilterBar' },
  electron: { shell: { openExternal() {} }, remote: {} },
  './selectors': {
    improvementDataSelector: () => [],
    improveItemIdsByDaySelector: () => [],
    itemLevelStatFactory: () => () => [],
    equipLevelStatSelector: () => ({}),
    itemHoldingFactory: () => () => [],
  },
  classnames: (...args) => args.filter(Boolean).join(' '),
  'path-extra': { join: require('path').join },
};
Module._load = function (request, parent, isMain) {
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return origLoad.call(this, request, parent, isMain);
};

global.window = {
  i18n: {
    'poi-plugin-item-improvement3': { __: (s) => String(s) },
    resources: { __: (s) => String(s) },
  },
  config: { get: () => null, set: () => {} },
  addEventListener: () => {}, removeEventListener: () => {},
};
global.document = { createEvent: () => ({ initEvent() {} }) };

const { ItemInfoArea } = require(path.join(dir, 'item-info-area'));

function flatten(node, out = []) {
  if (node == null || typeof node !== 'object') return out;
  out.push(node);
  (node.children || []).forEach((c) => flatten(c, out));
  return out;
}

let dispatched = [];
const props = {
  data: [], equipTypes: {}, plans: {}, idByDay: {},
  dispatch: (a) => dispatched.push(a),
};
const comp = new ItemInfoArea(props);
comp._mounted = true;
comp.getRows = () => [];
const tree = comp.render();
const nodes = flatten(tree);
const refreshBtn = nodes.find(n => n.props && n.props.className === 'imp3-refresh-btn');
assert.ok(refreshBtn, '工具栏应渲染 imp3-refresh-btn 按钮');
assert.strictEqual(typeof refreshBtn.props.onClick, 'function', '按钮应绑定 onClick');
console.log('  ok 工具栏渲染手动刷新按钮');

(async () => {
  // 成功路径：调用刷新 + dispatch 重渲染
  await comp.handleRefreshData();
  assert.strictEqual(refreshCalls, 1, '点击应调用一次 refreshAkashiData');
  assert.ok(dispatched.some(a => a.type === 'poi-plugin-item-improvement3/DATA_UPDATED'), '成功后应 dispatch DATA_UPDATED');
  assert.strictEqual(comp.state.refreshing, false, '刷新结束应清除 refreshing');
  assert.strictEqual(comp.state.refreshNote, 'Data updated', '应显示成功提示');
  console.log('  ok 刷新成功触发数据重载');

  // 失败路径：只提示，不 dispatch
  refreshResult = { status: 'error', error: 'boom' };
  dispatched = [];
  await comp.handleRefreshData();
  assert.strictEqual(refreshCalls, 2, '再次点击应再调用一次');
  assert.strictEqual(dispatched.length, 0, '失败时不应 dispatch 重渲染');
  assert.ok(/Refresh failed/.test(comp.state.refreshNote), '失败应显示失败提示');
  console.log('  ok 刷新失败只提示不重渲染');

  if (comp.refreshNoteTimer) clearTimeout(comp.refreshNoteTimer);
  console.log('手动刷新回归通过');
})().catch((e) => { console.error(e); process.exitCode = 1; });
