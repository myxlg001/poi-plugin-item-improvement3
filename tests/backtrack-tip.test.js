'use strict';
/*
 * 右键回溯提示语中文回归：
 * 之前 item-info-row.js 用 window.i18n.resources.__('Backtrack to previous improvement')
 * 翻译插件文案，而 resources 命名空间只放装备名 → 原样显示英文 key。
 * 现在改用插件命名空间，并带内置中文兜底（独立窗口未加载插件 i18n 时也显示中文）。
 * 运行：node tests/backtrack-tip.test.js
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const Module = require('module').Module;
const dir = path.resolve(__dirname, '..', 'views');
const src = fs.readFileSync(path.join(dir, 'item-info-row.js'), 'utf8');

let passed = 0;
const ok = (name, cond) => { assert.ok(cond, name); passed += 1; console.log(`  ok ${name}`); };

ok('回溯 tooltip 不再用 resources 命名空间翻译插件文案',
  !/resources\.__\('Backtrack to previous improvement'\)/.test(src));
ok('回溯 tooltip 走插件命名空间/兜底 tr',
  /__imp3\('Backtrack to previous improvement'\)/.test(src));
ok('内置中文兜底存在',
  src.includes("'Backtrack to previous improvement': '回溯到上一级改修（右键装备名）'"));

// 真实渲染：即使 resources.__ 只装装备名、插件命名空间缺失，tooltip 也应是中文
const element = (type, props, ...children) => ({ type, props: props || {}, children: children.flat() });
const reactMock = {
  createElement: element,
  Fragment: 'Fragment',
  Component: class { constructor(props) { this.props = props; this.state = {}; } setState() {} },
};
const bootstrap = new Proxy({}, { get: (_, key) => `Bootstrap.${String(key)}` });
const any = { isRequired: 'REQ' };
const stubs = {
  react: reactMock,
  'prop-types': { object: any, array: any, string: any, number: any, bool: any, func: any, arrayOf: () => any, objectOf: () => any, shape: () => any, oneOf: () => any },
  'react-bootstrap': bootstrap,
  'react-fontawesome': { __esModule: true, default: 'FontAwesome' },
  'views/components/etc/icon': { SlotitemIcon: 'SlotitemIcon' },
  'views/env-parts/i18next': { __esModule: true, default: { t: (k) => String(k).replace(/^data:/, '') } },
  'views/utils/selectors': { constSelector: () => ({}), configSelector: () => ({}), equipsSelector: () => ({}) },
  lodash: new Proxy(function () {}, { get: () => () => ({}) }),
  'lodash/fp': { __esModule: true, default: new Proxy({}, { get: () => (x) => x }) },
  reselect: { createSelector: (inputs, fn) => fn },
  'dom-to-image': {},
  'react-numeric-input': {},
  lodash: new Proxy(function () {}, { get: () => () => ({}) }),
  classnames: (...args) => args.filter(Boolean).join(' '),
  'path-extra': { join: require('path').join },
};
global.window = {
  i18n: {
    resources: { __: (s) => (s === '12cm単装砲' ? '12cm单装炮' : s) },
    // 插件命名空间存在但 __ 原样返回英文 key（模拟独立窗口 i18n 未翻译）
    'poi-plugin-item-improvement3': { __: (s) => String(s) },
  },
  config: { get: () => null, set: () => {} },
};
global.document = { createEvent: () => ({ initEvent() {} }) };
const origLoad = Module._load;
Module._load = function (request) {
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return origLoad.apply(this, arguments);
};
const { ItemInfoRow } = require(path.join(dir, 'item-info-row'));
Module._load = origLoad;
const rowInst = new ItemInfoRow({
  currentPlan: { star: 0, actualCount: 0, planCount: 0 },
  assistantText: '', icon: 1, name: '12cm単装砲',
  equip: { api_type: [1, 1, 1, 1, 0], api_houg: 6, api_raig: 3, api_leng: 2 },
  levels: [], onBacktrack: () => {},
});
rowInst.state = {};
const row = rowInst.render();
function findAll(node, pred, out = []) {
  if (node == null || typeof node !== 'object') return out;
  if (pred(node)) out.push(node);
  (node.children || []).forEach(c => findAll(c, pred, out));
  return out;
}
const nameDivs = findAll(row, n => n.props && n.props.className === 'item-name imp3-item-name-backtrack');
ok('装备名节点存在', nameDivs.length === 1);
ok('回溯 tooltip 显示中文（独立窗口兜底）',
  nameDivs[0].props.title === '回溯到上一级改修（右键装备名）', nameDivs[0].props.title);

console.log(`\n全部通过：${passed} 项`);
