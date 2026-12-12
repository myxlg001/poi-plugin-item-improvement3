'use strict';

/*
 * ItemWrapper 折叠行为 jsdom 回归（真实 React 事件冒泡）：
 *  - 点顶部装备行（表头）→ 展开/收起
 *  - 点展开区内的表格/计划控件 → 不收起
 * 运行：node tests/item-wrapper-collapse.test.js
 */
const assert = require('assert');
const Module = require('module');
const path = require('path');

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

// react-bootstrap 替换成透传 onClick/className 的真实 DOM 组件，
// Collapse 按 in 决定挂载，便于用真实事件验证折叠边界。
const Div = ({ children, ...props }) => React.createElement('div', props, children);
const Collapse = ({ in: show, children }) => (show ? React.createElement('div', { className: 'collapse-body' }, children) : null);
const HeaderStub = ({ id, name }) => React.createElement('div', { className: 'item-simple-info' }, `${id}:${name}`);
const DetailStub = () => React.createElement('div', { className: 'detail-table' }, 'detail');
const EquipStub = () => React.createElement('div', { className: 'plan-view' }, 'plan');

const origLoad = Module._load;
const stubs = {
  react: React,
  'react-dom': require(path.join(NM, 'react-dom')),
  'react-dom/client': ReactDOMClient,
  'react-bootstrap': { ListGroup: Div, ListGroupItem: Div, Collapse },
  'react-redux': { connect: () => (C) => C },
  'prop-types': (() => {
    const validator = () => null;
    validator.isRequired = validator;
    const validators = new Proxy({}, { get: () => validator });
    return new Proxy({}, { get: (_, key) => key === '__esModule' ? true : key === 'default' ? validators : validator });
  })(),
  './item-info-row': { ItemInfoRow: HeaderStub },
  './detail-row': { DetailRow: DetailStub },
  './starcraft/equip-view': { EquipView: EquipStub },
  './selectors': { itemLevelStatFactory: () => () => [], itemHoldingFactory: () => () => null },
};
Module._load = function (request) {
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return origLoad.apply(this, arguments);
};

const { ItemWrapper } = require('../views/item-wrapper');
const props = {
  row: { id: 117, api_name: '試製46cm連装砲', api_type: [0, 0, 0, 3], assistantTextByDay: {} },
  day: 0, plans: {}, levels: [], holding: null,
};

const root = ReactDOMClient.createRoot(document.getElementById('root'));
React.act(() => root.render(React.createElement(ItemWrapper, props)));

const q = (sel) => document.querySelector(sel);
assert.ok(q('.expandable'), '容器已渲染');
assert.ok(q('.item-simple-info'), '表头已渲染');
assert.strictEqual(q('.collapse-body'), null, '初始为收起');

// 点表头 → 展开
React.act(() => q('.item-simple-info').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })));
assert.ok(q('.collapse-body'), '点表头后展开');
assert.ok(q('.detail-table') && q('.plan-view'), '展开区含详情表与计划控件');

// 点展开区内的详情表 → 不折叠
React.act(() => q('.detail-table').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })));
assert.ok(q('.collapse-body'), '点展开区详情表不折叠');

// 点展开区内的计划控件 → 不折叠
React.act(() => q('.plan-view').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })));
assert.ok(q('.collapse-body'), '点展开区计划控件不折叠');

// 再点表头 → 收起
React.act(() => q('.item-simple-info').dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })));
assert.strictEqual(q('.collapse-body'), null, '再点表头后收起');

React.act(() => root.unmount());
console.log('ItemWrapper 折叠 jsdom 事件回归通过（表头切换 / 展开区不误折叠）');
