'use strict';

/*
 * 进化装备跳转回归：
 *  1) canJumpOnDay 的星期门槛（今天可改修才允许跳，不顺延、不切全部）
 *  2) MatRow 进化目标名：有改修页才渲染链接，左键点击把目标 id 回调给上层
 *  3) ItemWrapper 收到 focus 后自动展开目标行并滚动，其它行不受影响
 * 运行：node tests/evo-jump.test.js
 */
const assert = require('assert');
const Module = require('module');
const path = require('path');

const { canJumpOnDay } = require('../views/evo-jump');

const idByDay = {
  0: [266, 267],
  1: [266],
  2: [266, 267],
  3: [266],
  4: [266, 267],
  5: [266],
  6: [266],
};
assert.strictEqual(canJumpOnDay(0, 267, idByDay), true, '今天可改修→允许跳转');
assert.strictEqual(canJumpOnDay(1, 267, idByDay), false, '今天不可改修→不跳转');
assert.strictEqual(canJumpOnDay(5, 267, idByDay), false, '周末不可改修也不顺延');
assert.strictEqual(canJumpOnDay(3, 999, idByDay), false, '目标无改修行→不跳转');
assert.strictEqual(canJumpOnDay(-1, 999, idByDay), true, '全部装备视图不是具体某天，允许跳转');
assert.strictEqual(canJumpOnDay(1, 0, idByDay), false, '无效目标 id 不跳转');
console.log('  ok canJumpOnDay 星期门槛');

const WS = 'C:\\Users\\吴芳武\\WorkBuddy\\2026-10-18-03-24-40';
const NM = path.join(WS, 'devpreview/node_modules');
const React = require(path.join(NM, 'react'));
const ReactDOMClient = require(path.join(NM, 'react-dom/client'));
const { JSDOM } = require(path.join(NM, 'jsdom'));

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>');
global.window = dom.window;
global.document = dom.window.document;
global.IS_REACT_ACT_ENVIRONMENT = true;
global.window.i18n = {
  'poi-plugin-item-improvement3': { __: (s) => String(s) },
  resources: { __: (s) => String(s) },
};
let scrollCount = 0;
dom.window.HTMLElement.prototype.scrollIntoView = function () { scrollCount += 1; };
// item-wrapper 用双重 requestAnimationFrame 延后定位（等 Collapse 展开后 DOM 稳定），
// 测试里让 rAF 同步执行，否则同步断言拿不到滚动调用。
dom.window.requestAnimationFrame = (cb) => { cb(); return 1; };

const Div = React.forwardRef(({ children, ...props }, ref) => React.createElement('div', Object.assign({ ref }, props), children));
const Collapse = ({ in: show, children }) => (show ? React.createElement('div', { className: 'collapse-body' }, children) : null);
const HeaderStub = ({ id, name }) => React.createElement('div', { className: 'item-simple-info' }, `${id}:${name}`);
const EquipStub = () => React.createElement('div', { className: 'plan-view' }, 'plan');
const iconStub = { SlotitemIcon: () => null };
const useitemIconStub = { UseitemIcon: () => null };
const faStub = { __esModule: true, default: () => React.createElement('span', { className: 'fa-star' }) };

const validator = () => null;
validator.isRequired = validator;
const validators = {
  object: validator, array: validator, string: validator, number: validator,
  bool: validator, func: validator,
  arrayOf: () => validator, objectOf: () => validator, shape: () => validator, oneOf: () => validator,
};
const propTypesStub = Object.assign({ __esModule: true, default: validators }, validators);

const origLoad = Module._load;
const stubs = {
  react: React,
  'react-dom': require(path.join(NM, 'react-dom')),
  'react-dom/client': ReactDOMClient,
  'react-bootstrap': { ListGroup: Div, ListGroupItem: Div, Collapse },
  'react-redux': { connect: () => (C) => C },
  'react-fontawesome': faStub,
  'prop-types': propTypesStub,
  'views/components/etc/icon': iconStub,
  './useitem-icon': useitemIconStub,
  './dev-recipe': { recipesForEquip: () => [] },
  './item-info-row': { ItemInfoRow: HeaderStub },
  './detail-row': { DetailRow: () => React.createElement('div', { className: 'detail-table' }, 'detail') },
  './starcraft/equip-view': { EquipView: EquipStub },
  './selectors': { itemLevelStatFactory: () => () => [], itemHoldingFactory: () => () => null },
};
Module._load = function (request) {
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return origLoad.apply(this, arguments);
};

const { MatRow } = require('../views/mat-row');
const { ItemWrapper } = require('../views/item-wrapper');

const matProps = {
  stageText: '',
  rowCnt: 1,
  isFirst: true,
  day: 0,
  assistants: [{ key: 'a', name: '満潮改二', days: [0], dayText: '(日)', fullWeek: false }],
  upgrade: { id: 267, name: '12.7cm連装砲D型改二', icon: 3, level: 0 },
  items: [],
  addMaterials: [],
  development: [10, 50],
  improvement: [10, 5],
};

let jumped = null;
const root = ReactDOMClient.createRoot(document.getElementById('root'));
const renderMatRow = (jumpTargetIds) => React.createElement('table', null,
  React.createElement('tbody', null,
    React.createElement(MatRow, Object.assign({}, matProps, {
      onJump: (id) => { jumped = id; },
      jumpTargetIds,
    }))));
React.act(() => root.render(renderMatRow(new Set([267]))));
const link = document.querySelector('a.imp3-evo-link');
assert.ok(link, '有改修页的进化目标渲染成链接');
assert.strictEqual(link.textContent, '12.7cm連装砲D型改二');
React.act(() => link.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true })));
assert.strictEqual(jumped, 267, '左键点击回调目标装备 id');
console.log('  ok MatRow 进化名可点击并回传 id');

React.act(() => root.render(renderMatRow(new Set())));
assert.strictEqual(document.querySelector('a.imp3-evo-link'), null, '无改修页的目标保持纯文字');
console.log('  ok 无改修数据的进化目标不可跳');

const baseRow = { api_name: '装备', api_type: [0, 0, 0, 3], assistantTextByDay: {} };
const wrapProps = (id, focusId, focusToken) => ({
  row: Object.assign({ id }, baseRow),
  day: 0,
  plans: {},
  levels: [],
  holding: null,
  focusId,
  focusToken,
  onJump: () => {},
  jumpTargetIds: new Set([267]),
});
React.act(() => root.render(React.createElement('div', null,
  React.createElement(ItemWrapper, { key: 266, ...wrapProps(266, 267, 1) }),
  React.createElement(ItemWrapper, { key: 267, ...wrapProps(267, 267, 1) }),
)));
const bodies = document.querySelectorAll('.collapse-body');
assert.strictEqual(bodies.length, 1, '只有目标行被展开');
const focused = document.getElementById('imp3-item-267');
assert.ok(focused && focused.className.includes('imp3-jump-target'), '目标行带落点高亮');
assert.ok(scrollCount >= 1, '目标行调用 scrollIntoView');
console.log('  ok 跳转目标自动展开并滚动定位');

React.act(() => root.unmount());
Module._load = origLoad;
console.log('进化装备跳转回归通过');
