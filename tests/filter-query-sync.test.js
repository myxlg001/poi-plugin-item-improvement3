'use strict';

/*
 * 切页搜索词同步回归（用户反馈：改修页搜索后切到开发页再切回，
 * 搜索框空了但下方列表仍是筛选后的结果）：
 *  1) FilterBar 搜索框显示值优先取父级 props.query（单一数据源）
 *  2) ItemInfoArea 渲染 FilterBar 时把 state.query 传下去
 *  3) 模拟重新挂载：本地 state.query 为空、父级有词时，输入框仍显示父级词
 *  4) 进化跳转清词时，FilterBar 同步通知父级清空
 * 运行：node tests/filter-query-sync.test.js
 */
const assert = require('assert');
const Module = require('module');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'views');
const read = (p) => fs.readFileSync(p, 'utf8');

// ---- 静态检查 ----
const areaSrc = read(path.join(dir, 'item-info-area.js'));
const fbCall = areaSrc.slice(areaSrc.indexOf('_filterBar.FilterBar, {'), areaSrc.indexOf('className: "list-container"'));
assert.ok(/query: this\.state\.query/.test(fbCall), 'ItemInfoArea 应把 state.query 传给 FilterBar');
const fbSrc = read(path.join(dir, 'filter-bar.js'));
assert.ok(/typeof this\.props\.query === 'string' \? this\.props\.query : this\.state\.query/.test(fbSrc),
  'FilterBar 搜索框应优先读父级 props.query');
console.log('  ok 静态：query 单一数据源链路');

// ---- 渲染检查（React mock） ----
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
const stubs = {
  react: reactMock,
  'prop-types': propTypes,
  'react-bootstrap': bootstrap,
  'views/components/etc/icon': { SlotitemIcon: 'SlotitemIcon' },
  classnames: (...a) => a.filter(Boolean).join(' '),
};
Module._load = function (request, parent, isMain) {
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return origLoad.call(this, request, parent, isMain);
};
const store = {};
global.window = {
  i18n: {
    'poi-plugin-item-improvement3': { __: (s) => String(s) },
    resources: { __: (s) => String(s) },
  },
  config: { get: (k, d) => (k in store ? store[k] : d), set: (k, v) => { store[k] = v; } },
};

const { FilterBar } = require(path.join(dir, 'filter-bar'));

const flatten = (n, out = []) => { if (n == null || typeof n !== 'object') return out; out.push(n); (n.children || []).forEach(c => flatten(c, out)); return out; };
const searchValue = (tree) => {
  const input = flatten(tree).find(n => n.type === 'input' && n.props && typeof n.props.className === 'string' && n.props.className.indexOf('imp3-filter-search') >= 0);
  return input && input.props.value;
};

// 1) 父级有词：即使本地 state.query 为空（模拟重新挂载），输入框也显示父级词
const remounted = new FilterBar({ data: [], equipTypes: {}, query: '零式舰战' });
assert.strictEqual(remounted.state.query, '', '本地 state 初始应为空（模拟重新挂载）');
assert.strictEqual(searchValue(remounted.render()), '零式舰战', '输入框应显示父级保存的搜索词');
console.log('  ok 重新挂载后输入框显示父级搜索词');

// 2) 父级未提供 query 时回退到本地 state（兼容独立使用场景）
const local = new FilterBar({ data: [], equipTypes: {} });
local.handleQuery({ target: { value: '炮' } });
assert.strictEqual(searchValue(local.render()), '炮', '无父级 query 时输入框用本地 state');
console.log('  ok 无父级 query 时回退本地 state');

// 3) 父级 query 变化时输入框跟随（父级 setState → 重渲染）
const controlled = new FilterBar({ data: [], equipTypes: {}, query: 'A' });
controlled.props = Object.assign({}, controlled.props, { query: 'B' });
assert.strictEqual(searchValue(controlled.render()), 'B', '父级 query 更新后输入框应跟随');
console.log('  ok 父级 query 更新后输入框跟随');

// 4) 进化跳转清词：resetToken 变化时同步通知父级把 query 也清掉
let cleared = null;
const jump = new FilterBar({
  data: [], equipTypes: {}, query: '要清掉的词',
  resetToken: 1, resetCategories: false,
  onQueryChange: (q) => { cleared = q; },
  onChange: () => {},
});
jump.componentDidUpdate({ resetToken: 0, query: '要清掉的词' });
assert.strictEqual(cleared, '', '清本地词时应同步通知父级清空 query');
console.log('  ok 跳转清词同步通知父级');

Module._load = origLoad;
console.log('切页搜索词同步回归通过');
