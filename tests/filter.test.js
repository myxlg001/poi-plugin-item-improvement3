'use strict';

/*
 * 装备类别过滤栏回归：
 *  1) 分类口径对拍装备信息插件（we/Te/S/ee）
 *  2) rowPassesFilter 按 detail 勾选过滤
 *  3) FilterBar 渲染含 14 大类、全选/全不选、折叠；不含锁定/可装备舰种
 *  4) config 读写与 onChange 回调
 */
const assert = require('assert');
const Module = require('module');
const path = require('path');

let passed = 0;
const ok = (name, cond, extra) => {
  assert.ok(cond, name + (extra ? ' :: ' + extra : ''));
  passed += 1;
  console.log('  ok', name);
};

const dir = path.resolve(__dirname, '..', 'views');
const cat = require(path.join(dir, 'equip-category'));

// ---- 1) 分类对拍上游 ----
const S = { 128: 38, 281: 38, 465: 38, 142: 93, 460: 93, 151: 94, 561: 91 };
const ee = [
  { equipTypes: [1, 2, 3, 4], iconType: 16, result: 81 },
  { equipTypes: [6, 56], iconType: 45, result: 82 },
  { equipTypes: [7, 57], iconType: 58, result: 83 },
  { equipTypes: [8, 58], iconType: 46, result: 84 },
  { equipTypes: [10], iconType: 50, result: 85 }
];
const upstreamWe = (r) => {
  const t = r.api_type[2], n = r.api_type[3];
  const o = ee.find(x => x.iconType === n && x.equipTypes.includes(t));
  return o ? o.result : (S[r.api_id] !== undefined ? S[r.api_id] : r.api_type[2]);
};
const Te = {};
cat.CATEGORIES.forEach(c => c.details.forEach(d => { Te[d.id] = d.equipTypes; }));
const inv = {};
Object.keys(Te).forEach(id => Te[id].forEach(et => { (inv[et] = inv[et] || []).push(Number(id)); }));
const upstreamDetails = (r) => (inv[upstreamWe(r)] || []).slice().sort((a, b) => a - b);

const rows = [];
for (const t of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 29, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 46, 47, 48, 49, 50, 51, 52, 53, 54, 56, 58, 59, 81, 82, 83, 84, 85, 91, 93, 94, 95]) {
  for (const icon of [0, 16, 45, 46, 50, 58]) rows.push({ api_id: 9999, api_type: [0, 0, t, icon] });
}
for (const id of Object.keys(S)) rows.push({ api_id: +id, api_type: [0, 0, 99, 0] });
let badCat = 0, badDetail = 0;
for (const r of rows) {
  if (cat.categoryIdOf(r) !== upstreamWe(r)) badCat += 1;
  if (cat.detailIdsOfRow(r).sort((a, b) => a - b).join(',') !== upstreamDetails(r).join(',')) badDetail += 1;
}
ok('分类 categoryIdOf 对拍上游', badCat === 0, `${rows.length} 行, 差异 ${badCat}`);
ok('detail 归属对拍上游', badDetail === 0, `${rows.length} 行, 差异 ${badDetail}`);
ok('14 大类 / 45 detail', cat.CATEGORIES.length === 14 && cat.ALL_DETAIL_IDS.length === 45);

// ---- 2) 过滤逻辑 ----
const allOn = cat.normalizeDetailSelections(null);
ok('缺省全选', cat.ALL_DETAIL_IDS.every(id => allOn[id] === true));
const onlyMainGun = cat.normalizeDetailSelections(Object.fromEntries(cat.ALL_DETAIL_IDS.map(id => [id, false])));
onlyMainGun[41] = true; // 小口径主炮
ok('勾选小口径主炮 -> 该类通过', cat.rowPassesFilter({ api_id: 9999, api_type: [0, 0, 1, 0] }, onlyMainGun) === true);
ok('勾选小口径主炮 -> 中口径被过滤', cat.rowPassesFilter({ api_id: 9999, api_type: [0, 0, 2, 0] }, onlyMainGun) === false);
ok('未归类装备始终显示', cat.rowPassesFilter({ api_id: 9999, api_type: [0, 0, 200, 0] }, onlyMainGun) === true);

// ---- 3) FilterBar 渲染结构（mock React） ----
const origLoad = Module._load;
const element = (type, props, ...children) => ({ type, props: props || {}, children: children.flat() });
class Component {
  constructor(props) { this.props = props; this.state = {}; }
  setState(next) { this.state = Object.assign({}, this.state, typeof next === 'function' ? next(this.state) : next); }
  forceUpdate() {}
}
const reactMock = { createElement: element, Component, Fragment: 'Fragment' };
const bootstrap = new Proxy({}, { get: (_, key) => `Bootstrap.${String(key)}` });
const any = { isRequired: 'REQ' };
const stubs = {
  react: reactMock,
  'prop-types': { object: any, array: any, string: any, number: any, bool: any, func: any, arrayOf: () => any, objectOf: () => any, shape: () => any, oneOf: () => any },
  'react-bootstrap': bootstrap,
  'react-redux': { connect: () => (C) => C },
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

const { FilterBar, FILTER_CONFIG_KEY } = require(path.join(dir, 'filter-bar'));
// 模拟 poi constSelector 的 $equipTypes：id -> { api_name }。原版 label 取 api_name 走 resources 翻译。
const equipTypes = {
  1: { api_name: '小口径主炮' }, 2: { api_name: '中口径主炮' }, 3: { api_name: '大口径主炮' },
  6: { api_name: '舰上战斗机' }, 7: { api_name: '舰上攻击机' }, 8: { api_name: '舰上轰炸机' },
  12: { api_name: '电探' }, 14: { api_name: '爆雷' }, 47: { api_name: '陆上攻击机' },
};
const fb = new FilterBar({ data: [], equipTypes, onChange: () => {} });
const tree = fb.render();
const flatten = (n, out = []) => { if (n == null || typeof n !== 'object') return out; out.push(n); (n.children || []).forEach(c => flatten(c, out)); return out; };
const nodes = flatten(tree);
const byText = (txt) => nodes.filter(n => n.children && n.children.some(c => c === txt));

ok('过滤栏容器存在', nodes.some(n => n.props && n.props.id === 'item-improvement-filter'));
ok('全选按钮', byText('Select All').length >= 1);
ok('全不选按钮', byText('Deselect All').length >= 1);
// 改修列表搜索框：放在 head 内、「全不选」之后，输入回调把 query 传回父级
const searchInputs = nodes.filter(n => n.type === 'input' && n.props && typeof n.props.className === 'string' && n.props.className.indexOf('imp3-filter-search') >= 0);
ok('改修搜索框存在', searchInputs.length === 1 && searchInputs[0].props.type === 'text');
let queried = null;
const fbSearch = new FilterBar({ data: [], equipTypes, onQueryChange: (q) => { queried = q; } });
fbSearch.handleQuery({ target: { value: '炮' } });
ok('搜索输入回调传 query', queried === '炮' && fbSearch.state.query === '炮');
ok('过滤设置标题', byText('Filter Setting').length >= 1);
const catButtons = nodes.filter(n => n.props && typeof n.props.className === 'string' && n.props.className.indexOf('imp3-filter-cat') >= 0);
ok('14 个大类按钮', catButtons.length === 14, `实际 ${catButtons.length}`);
const allText = nodes.map(n => typeof n === 'string' ? n : '').join(' ');
ok('无「锁定」按钮', !/Locked|Unlocked/.test(allText));
ok('无「可装备舰种」按钮', !/Equippable by/.test(allText));
// 照搬装备信息插件布局：所有大类 group 平级（Ke flex-wrap），detail 按钮与大类按钮同级、不再有竖排 details 容器
ok('无竖排 details 容器', !nodes.some(n => n.props && n.props.className === 'imp3-filter-details'));
const groups = nodes.filter(n => n.props && n.props.className === 'imp3-filter-groups');
ok('存在一个 flex-wrap 分组容器', groups.length === 1);
const groupNodes = nodes.filter(n => n.props && n.props.className === 'imp3-filter-group');
ok('14 个大类 ButtonGroup 平级', groupNodes.length === 14, `实际 ${groupNodes.length}`);
const detailNodes = nodes.filter(n => n.props && typeof n.props.className === 'string' && n.props.className.indexOf('imp3-filter-detail-label') === 0);
ok('detail 文案为具体类型名（非大类重复）', detailNodes.length === 45 && detailNodes.every(n => typeof n.children[0] === 'string' && n.children[0].length > 0), `detail=${detailNodes.length}`);
ok('大类名走插件 i18n 键', nodes.some(n => n.props && n.props.title === 'Carrier Fighters'));
// 回归：label 必须是 $equipTypes[id].api_name（如「舰上战斗机」），不是裸数字 id（6/7/8）
const detailLabels = detailNodes.map(n => n.children[0]);
ok('detail 用 api_name 而非数字 id', detailLabels.includes('舰上战斗机') && detailLabels.includes('小口径主炮') && !detailLabels.includes('6') && !detailLabels.includes('1'), detailLabels.slice(0, 8).join(','));

// config 写入 + 回调
let changed = false;
const fb2 = new FilterBar({ data: [], onChange: () => { changed = true; } });
fb2.commit(cat.normalizeDetailSelections({ 41: false }));
ok('config 写入 detailCategories', !!store[FILTER_CONFIG_KEY] && store[FILTER_CONFIG_KEY][41] === false);
ok('onChange 回调触发', changed === true);

// 回归：右键「仅选中该项」必须先把所有 detail 置 false，否则 normalize 会把未定义项补 true 变成全选
const fb3 = new FilterBar({ data: [], onChange: () => {} });
fb3.handleToggleDetail([11], true, true); // 右键 detail 11（equipTypes 6/56 舰上战斗机）
const onlySel = store[FILTER_CONFIG_KEY];
const onIds = cat.ALL_DETAIL_IDS.filter(id => onlySel[id] === true);
ok('右键仅选中：只有目标 detail 为 true', onIds.length === 1 && onIds[0] === 11, `on=${onIds.join(',')}`);
ok('右键仅选中：过滤真的生效（舰战显示/主炮隐藏）',
  cat.rowPassesFilter({ api_id: 9999, api_type: [0, 0, 6, 0] }, onlySel) === true &&
  cat.rowPassesFilter({ api_id: 9999, api_type: [0, 0, 1, 0] }, onlySel) === false);
// 左键单个取消不应影响其他项（原版 {...t} 语义）——先重置为全选，避免受上面右键写入的 config 影响
store[FILTER_CONFIG_KEY] = cat.normalizeDetailSelections(null);
const fb4 = new FilterBar({ data: [], onChange: () => {} });
fb4.handleToggleDetail([11], false, false);
const offSel = store[FILTER_CONFIG_KEY];
ok('左键取消单项：仅该项变 false', offSel[11] === false && offSel[21] === true && offSel[41] === true);

Module._load = origLoad;
console.log(`\n全部通过：${passed} 项`);
