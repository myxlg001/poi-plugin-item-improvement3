'use strict';

/*
 * UI 结构回归：用最小 React mock 渲染组件树，验证
 *  1) ItemInfoRow 渲染持有/改修星徽标
 *  2) MatRow 对装备素材渲染开发角标、对消耗品不渲染
 *  3) item-info-area 的三个分支（周历/星图/开发公式）挂载正确组件
 * 用 Module._load hook 注入 poi 提供的全局依赖（react / react-bootstrap / prop-types 等）。
 */
const assert = require('assert');
const Module = require('module');
const path = require('path');

const origLoad = Module._load;
const element = (type, props, ...children) => ({ type, props: props || {}, children: children.flat() });
const Component = class Component { constructor(props) { this.props = props; this.state = {}; } setState() {} };
const reactMock = { createElement: element, Component, Fragment: 'Fragment' };

const bootstrap = new Proxy({}, { get: (_, key) => `Bootstrap.${String(key)}` });
const stubs = {
  react: reactMock,
  'prop-types': (() => {
    const any = { isRequired: 'REQ' };
    return {
      object: any, array: any, string: any, number: any, bool: any, func: any,
      arrayOf: () => any, objectOf: () => any, shape: () => any, oneOf: () => any,
    };
  })(),
  'react-bootstrap': bootstrap,
  'react-redux': { connect: () => (C) => C },
  'react-fontawesome': { __esModule: true, default: 'FontAwesome' },
  'views/components/etc/icon': { SlotitemIcon: 'SlotitemIcon', MaterialIcon: 'MaterialIcon' },
  'views/env-parts/i18next': {
    __esModule: true,
    default: { t: (key) => String(key).replace(/^data:/, '') },
  },
  reselect: { createSelector: (inputs, fn) => fn },
  lodash: new Proxy(function () {}, { get: () => () => ({}) }),
  'lodash/fp': { __esModule: true, default: new Proxy({}, { get: () => (x) => x }) },
  'views/utils/selectors': { constSelector: (s) => (s && s.$const) || {}, configSelector: () => ({}), equipsSelector: () => ({}) },
  'dom-to-image': {},
  'react-numeric-input': {},
  // ItemWrapper 的子树只需要结构，不需要真实改修数据加载（lodash mock 不支持链式）
  './improvement-data': { isImprovementAvailableOnDay: () => true },
  './improvement-data-source': { loadImprovementData: () => ({}) },
  classnames: (...args) => args.filter(Boolean).join(' '),
  'path-extra': { join: require('path').join },
};

Module._load = function (request, parent, isMain) {
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return origLoad.call(this, request, parent, isMain);
};

// poi 全局 i18n
global.window = {
  i18n: {
    'poi-plugin-item-improvement3': { __: (s, ...a) => String(s) + (a.length ? ':' + a.join(',') : '') },
    resources: { __: (s) => String(s) },
  },
  config: { get: () => null, set: () => {} },
};
global.document = { createEvent: () => ({ initEvent() {} }) };

const dir = path.resolve(__dirname, '..', 'views');
const { buildLevelSummary } = require(path.join(dir, 'holding-utils'));
const { ItemInfoRow } = require(path.join(dir, 'item-info-row'));
const { MatRow } = require(path.join(dir, 'mat-row'));

function flatten(node, out = []) {
  if (node == null || typeof node !== 'object') return out;
  out.push(node);
  (node.children || []).forEach((c) => flatten(c, out));
  return out;
}

function findAll(node, pred) {
  return flatten(node).filter(pred);
}
function holdText(node) {
  return flatten(node).map((n) => (typeof n === 'string' || typeof n === 'number' ? String(n) : (n.children || []).filter(c => typeof c === 'string' || typeof c === 'number').join(''))).join('');
}

let passed = 0;
function ok(name, cond, extra) {
  assert.ok(cond, `${name}${extra ? ' - ' + extra : ''}`);
  passed += 1;
  console.log(`  ok ${name}`);
}

console.log('UI 结构回归测试');

// 1) 持有/改修星徽标
const row = new ItemInfoRow({
  currentPlan: { star: 4, actualCount: 1, planCount: 2 },
  assistantText: '', icon: 1, name: 'test',
  equip: { api_type: [1, 1, 1, 1, 0], api_houg: 6, api_raig: 3, api_leng: 2 },
  levels: [0, 4, 4, 10],
});
row.state = {};
const rowTree = row.render();
const holding = findAll(rowTree, (n) => n.props && n.props.className === 'imp3-holding');
ok('ItemInfoRow 渲染持有徽标', holding.length === 1);
const lvSlots = findAll(holding[0], (n) => n.props && n.props.className === 'imp3-lv-slot');
const countSlots = findAll(holding[0], (n) => n.props && n.props.className === 'imp3-count-slot');
ok('每档改修星渲染蓝色★slot', lvSlots.length === 3 && lvSlots.map(n => n.children.join('')).join(',') === '★0,★4,★max',
  lvSlots.map(n => n.children.join('')).join(','));
ok('每档对应白色×count slot', countSlots.map(n => n.children.join('')).join(',') === '×1,×2,×1',
  countSlots.map(n => n.children.join('')).join(','));
ok('持有文案不含「持有/未装备」', !holdText(holding[0]).includes('持有') && !holdText(holding[0]).includes('未装备'));

// 行容器带 imp3-row（CSS 响应式布局，学改修2，不锁死列宽）
ok('行容器使用 imp3-row 对齐类', rowTree.props.className === 'item-simple-info imp3-row');
// 持有星级应在 item-name 之外的独立单元格，且 icon 包在 tooltip 触发器里
const holdingCell = findAll(rowTree, (n) => n.props && n.props.className === 'imp3-holding-cell');
ok('持有徽标在独立单元格', holdingCell.length === 1 && findAll(holdingCell[0], (n) => n.props && n.props.className === 'imp3-holding').length === 1);
const nameNode = findAll(rowTree, (n) => n.props && n.props.className === 'item-name');
ok('持有徽标已移出装备名下方', findAll(nameNode[0], (n) => n.props && n.props.className === 'imp3-holding').length === 0);
// 改修计划列（改修2 的 absolute + flex:1 结构）仍在，星数贴中线左
const planCells = findAll(rowTree, (n) => n.props && n.props.className === 'item-plan');
ok('改修计划列保留', planCells.length === 1 && planCells[0].children.some((c) => c && c.props && c.props.className === 'star-text'));
const triggers = findAll(rowTree, (n) => n.type === 'Bootstrap.OverlayTrigger');
ok('装备图标带属性提示触发器', triggers.length === 1);
ok('属性提示挂在图标包裹层上', findAll(triggers[0], (n) => n.props && n.props.className === 'imp3-equip-icon-wrap').length === 1);
const tipOverlay = triggers[0].props.overlay;
ok('提示层是 Tooltip', !!tipOverlay && tipOverlay.type === 'Bootstrap.Tooltip');
ok('提示层含装备属性文本', flatten(tipOverlay).some((n) => (n.children || []).join('').includes('Firepower')));

// 无持有
const row2 = new ItemInfoRow({ currentPlan: {}, assistantText: '', icon: 1, name: 'x', levels: [] });
row2.state = {};
const holding2 = findAll(row2.render(), (n) => n.props && n.props.className === 'imp3-holding');
ok('无持有显示「无」', holdText(holding2[0]).includes('无') && findAll(holding2[0], (n) => n.props && n.props.className === 'imp3-no-holding').length === 1);

// 装备信息口径：持有总数 + 熟练度分组（不再显示未装备数）
const holdingText = require('../views/holding-utils').buildHoldingInfo([
  { api_id: 10, api_level: 4, api_alv: 7 },
], []);
const row3 = new ItemInfoRow({
  currentPlan: {}, assistantText: '', icon: 1, name: 'air',
  levels: [4], holding: holdingText,
});
row3.state = {};
const holding3 = findAll(row3.render(), (n) => n.props && n.props.className === 'imp3-holding');
ok('装备信息口径 不写「持有」', !holdText(holding3[0]).includes('持有'));
ok('装备信息口径 不显示未装备数', !holdText(holding3[0]).includes('未装备'));
ok('不显示灰色 alv 熟练度字', findAll(holding3[0], (n) => n.props && n.props.className === 'imp3-alv-slot').length === 0);
ok('装备信息口径 ★4 slot 显示', findAll(holding3[0], (n) => n.props && n.props.className === 'imp3-lv-slot').some(n => n.children.join('') === '★4'));
// 持有区不再有 hover title（用户：鼠标放上去不要再显示一遍，多此一举）
ok('持有区无 hover title', findAll(rowTree, (n) => n.props && n.props.className === 'imp3-holding' && n.props.title !== undefined).length === 0);

// 同一改修星的不同 alv 合并计数（去掉灰字后不能出现多段相同 ★）
const mixedRow = new ItemInfoRow({
  currentPlan: { star: 0, actualCount: 0, planCount: 0 },
  assistantText: '', icon: 1, name: 'mix', equip: {}, levels: [],
  holding: {
    total: 6, slots: [
      { key: 'a', alvText: 'alv2', starText: '★0', count: 1 },
      { key: 'b', alvText: 'alv6', starText: '★0', count: 1 },
      { key: 'c', alvText: 'alv7', starText: '★0', count: 2 },
      { key: 'd', alvText: 'alv7', starText: '★6', count: 1 },
    ], text: '',
  },
});
mixedRow.state = {};
const mixedTree = mixedRow.render();
const mixedStars = findAll(mixedTree, (n) => n.props && n.props.className === 'imp3-lv-slot').map(n => n.children.join(''));
const mixedCounts = findAll(mixedTree, (n) => n.props && n.props.className === 'imp3-count-slot').map(n => n.children.join(''));
ok('同改修星合并为一段', mixedStars.join(',') === '★0,★6', mixedStars.join(','));
ok('同改修星数量累加', mixedCounts.join(',') === '×4,×1', mixedCounts.join(','));

// 2) MatRow 可开发装备名染金（无下划线、无「开发」字样）
const commonProps = {
  stageText: '★1', rowCnt: 1, isFirst: true, day: 0,
  assistants: [], development: [0, 0], improvement: [0, 0], upgrade: {},
};
const matWithEquip = MatRow(Object.assign({}, commonProps, {
  items: [{ type: 'item', id: 163, icon: 1, name: '装备', count: 1 }],
}));
const devNames = findAll(matWithEquip, (n) => n.props && n.props.className === 'imp3-dev-name');
ok('可开发装备名渲染金色 class', devNames.length === 1);
// 资源图标走 HTML tooltip（title 属性放不了图标），结构与装备属性提示一致
const devTriggers = findAll(matWithEquip, (n) => n.type === 'Bootstrap.OverlayTrigger');
ok('金色装备名挂 HTML tooltip（无 title 属性）', devTriggers.length > 0 && !devNames[0].props.title);
const devTipNode = devTriggers[0].props.overlay;
ok('tooltip 是 Tooltip 节点', devTipNode && devTipNode.type === 'Bootstrap.Tooltip');
const devTipText = holdText(devTipNode);
ok('tooltip 含秘书舰/出货率/失败率', /秘书舰:/.test(devTipText) && /出货率 \d+%/.test(devTipText) && /失败率 \d+%/.test(devTipText));
ok('tooltip 无池名/抬头/尾注等废话', !/开发公式 \d+ 条|详见|资源 |^· /m.test(devTipText));
ok('tooltip 最多 3 条', findAll(devTipNode, (n) => n.props && n.props.className === 'imp3-dev-tip-row').length <= 3);
const devResIcons = findAll(devTipNode, (n) => n.type === 'MaterialIcon');
ok('tooltip 用资源图标且每条目只显示油弹钢铝四种', devResIcons.length > 0 && devResIcons.length % 4 === 0 && [1, 2, 3, 4].every((id, i) => devResIcons[i].props.materialId === id));
ok('tooltip 无「油/弹/钢/铝」文字标签', !/[油弹钢铝]\d/.test(devTipText));
ok('不再渲染「开发」字样角标', findAll(matWithEquip, (n) => n.props && n.props.className === 'imp3-dev-badge').length === 0);
ok('装备图标不再带下划线 class', findAll(matWithEquip, (n) => n.props && n.props.className === 'imp3-dev-equip').length === 0);

const matWithUseitem = MatRow(Object.assign({}, commonProps, {
  items: [{ type: 'useitem', id: 2, icon: 2, name: '素材', count: 1 }],
}));
const devNames2 = findAll(matWithUseitem, (n) => n.props && n.props.className === 'imp3-dev-name');
ok('消耗品装备名不染金', devNames2.length === 0);

// 2b) 特定★追加素材（新型兵装資材/緊急修理資材等）在消费装备格里渲染
const matWithAdd = MatRow(Object.assign({}, commonProps, {
  items: [{ type: 'item', id: 41, icon: 41, name: '甲標的 甲型', count: 2 }],
  addMaterials: [
    { type: 'useitem', id: 94, icon: 94, name: '新型兵装資材', count: 1, star: 7 },
    { type: 'useitem', id: 91, icon: 91, name: '緊急修理資材', count: 3, star: 9 },
  ],
}));
const addRows = findAll(matWithAdd, (n) => n.props && n.props.className === 'imp3-add-material');
ok('追加素材渲染成独立行', addRows.length === 2);
const addStars = findAll(matWithAdd, (n) => n.props && n.props.className === 'imp3-add-star').map(n => n.children.join(''));
ok('追加素材带★N前缀', addStars.join(',') === '★7,★9', addStars.join(','));

// 3) 主界面三分支 + 开发公式 NavItem
const areaSrc = require('fs').readFileSync(path.join(dir, 'item-info-area.js'), 'utf8');
// 改修列表搜索：state.query 参与 getRows 过滤，并把回调传给 FilterBar
ok('getRows 含装备名/ID 搜索过滤（中文+日文归一）', /this\.state\.query\.trim\(\)/.test(areaSrc)
  && /_equipNameSearch\.matchesEquipQuery\)\(row\.id, row\.api_name/.test(areaSrc));
ok('FilterBar 收到 onQueryChange 回调', /onQueryChange:\s*this\.handleQueryChange/.test(areaSrc));
// 进化装备跳转：星期门槛 + 就地提示（不碰 poi toast）
ok('跳转先判今日可改修', areaSrc.includes('_evoJump.canJumpOnDay'));
ok('提示就地写入 jumpFeedback（含 sourceId），不用全局横幅、不调 poi toast',
  areaSrc.includes("setJumpFeedback(sourceId, 'warning', __('Not available today')")
  && areaSrc.includes("jumpFeedback: { sourceId, kind, text")
  && !/window\.toast\(/.test(areaSrc)
  && !areaSrc.includes('imp3-notice'));
ok('跳转成功就地显示已跳转到', /setJumpFeedback\(sourceId, 'success', __\('Jumped to'\)/.test(areaSrc));
ok('跳转写入 focus 并传给 ItemWrapper', /focus:[\s\S]{0,140}token/.test(areaSrc)
  && /focusId: focus[\s\S]{0,200}focusToken/.test(areaSrc));
ok('跳转不清空星期只清搜索词', !areaSrc.includes('nextDay') && /query: '',[\s\S]{0,80}focus: \{/.test(areaSrc));
ok('跳转时 FilterBar 收到清空筛选信号', /resetToken: focus[\s\S]{0,120}resetCategories/.test(areaSrc));
const wrapperSrc = require('fs').readFileSync(path.join(dir, 'item-wrapper.js'), 'utf8');
ok('ItemWrapper 注入 sourceId 后传 onJump，并带 jumpTargetIds',
  /targetId => onJump\(targetId, row\.id\)/.test(wrapperSrc)
  && /onJump:\s*handleJump,[\s\S]{0,80}jumpTargetIds/.test(wrapperSrc));
ok('ItemWrapper 在被点击的源装备表头就地渲染 jumpFeedback',
  /jumpFeedback:\s*jumpFeedback && jumpFeedback\.sourceId === row\.id/.test(
    require('fs').readFileSync(path.join(dir, 'item-info-area.js'), 'utf8'))
  && wrapperSrc.includes('imp3-jump-feedback-${jumpFeedback.kind}'));
ok('主界面引入开发公式组件', areaSrc.includes('dev-recipe-area'));
ok('主界面含开发公式 NavItem', areaSrc.includes("eventKey: 11") && areaSrc.includes("__('Development Formula')"));
ok('day===11 走 DevRecipeArea 分支', areaSrc.includes('day === 11') && areaSrc.includes('_devRecipeArea.DevRecipeArea'));
ok('更新日志功能已取消', !areaSrc.includes('changelog') && !areaSrc.includes("What's New") && !areaSrc.includes('ChangelogModal'));

// 4) DevRecipeArea 渲染真实资源公式表
const { DevRecipeArea } = require('../views/dev-recipe-area');
const devArea = new DevRecipeArea({ equips: {} });
devArea.state = { query: '', selectedId: 163, sortKey: 'hitRate', sortDir: -1 };
const devTree = devArea.render();
const table = findAll(devTree, (n) => n.props && n.props.className && n.props.className.includes('imp3-dev-table'));
ok('DevRecipeArea 渲染配方表', table.length === 1);
// 表头照搬装备开发计算器：秘书舰/油/弹/钢/铝/总资源/池类型/出货率/失败率（9 列）
const headerRow = findAll(devTree, (n) => n.type === 'tr' && n.children && n.children.some(c => c && c.type === 'th'));
const headerTexts = headerRow.length ? headerRow[0].children.filter(c => c && c.type === 'th').map(th => th.children.filter(x => typeof x === 'string').join('').replace(/[▼▲]\s*$/, '').trim()) : [];
ok('表头照搬别人9列(i18n key)', headerTexts.slice(0, 9).join('|') === 'Secretary ship|Fuel|Ammo|Steel|Bauxite|Total resources|Pool type|Hit rate|Fail rate', headerTexts.join('|'));
// 资源拆成油/弹/钢/铝四列 + 总资源列
const resCells = findAll(devTree, (n) => n.props && n.props.className === 'imp3-dev-res');
ok('资源拆为四列+总资源', resCells.length >= 5 * 1, `res=${resCells.length}`);
const totalCells = findAll(devTree, (n) => n.props && typeof n.props.className === 'string' && n.props.className.indexOf('imp3-dev-total') >= 0);
ok('总资源列存在', totalCells.length >= 1);
// 单独用一条配方测 renderTable，避免 findAll 跨行混格
const oneTable = devArea.renderTable([{ name: '测试池', condition: '任意', formula: [10, 10, 30, 10], total: 60, poolType: 3, hitRate: 6, failRate: 68 }], 'hitRate', -1);
const oneRes = findAll(oneTable, (n) => n.props && typeof n.props.className === 'string' && n.props.className.indexOf('imp3-dev-res') === 0);
const firstRowRes = oneRes.map(c => c.children.join(''));
ok('四列资源+总资源为数字', firstRowRes.length === 5 && firstRowRes.every(x => /^\d+$/.test(x)) && firstRowRes.join('/') === '10/10/30/10/60', firstRowRes.join('/'));
// 池类型用「铝/弹/油钢」，不再用「铝系/弹系/燃钢系」
const allDevText = JSON.stringify(devTree);
ok('池类型叫法改为铝/弹/油钢', !/铝系|弹系|燃钢系|分流率/.test(allDevText));

// 4b) 可开发装备候选：学装备开发计算器的分组胶囊按钮（图标+名称+持有角标）
const devEquips = {
  163: { api_name: '甲装备', api_type: [0, 0, 1, 3] },
  164: { api_name: '乙装备', api_type: [0, 0, 1, 3] },
  165: { api_name: '丙装备', api_type: [0, 0, 2, 5] },
};
const devArea2 = new DevRecipeArea({ equips: devEquips, instances: {} });
devArea2.state = { query: '', selectedId: 163, sortKey: 'hitRate', sortDir: -1 };
// 直接测候选按钮结构（render 会按配方过滤假 ID，这里只验证 UI 布局）
const devTree2 = devArea2.renderCandidates(
  [
    { id: 163, name: '甲装备', type: 1, iconType: 3 },
    { id: 164, name: '乙装备', type: 1, iconType: 3 },
    { id: 165, name: '丙装备', type: 2, iconType: 5 },
  ],
  163,
  '',
  { 163: 2, 164: 0, 165: 1 },
);
const groupNodes = findAll(devTree2, (n) => n.props && n.props.className === 'imp3-dev-group');
ok('候选按装备大类分组', groupNodes.length === 2, `groups=${groupNodes.length}`);
const chipNodes = findAll(devTree2, (n) => n.props && typeof n.props.className === 'string' && n.props.className.indexOf('imp3-dev-item') === 0);
ok('候选渲染为胶囊按钮', chipNodes.length >= 3, `chips=${chipNodes.length}`);
const titledChips = chipNodes.filter(n => typeof n.props.title === 'string');
ok('候选名 title 不带括号编号', titledChips.length > 0 && titledChips.every(n => !/（ID|\(\d+\)/.test(n.props.title)),
  titledChips[0] && titledChips[0].props.title);
const chipIcons = findAll(devTree2, (n) => n.type === 'SlotitemIcon');
ok('胶囊带装备图标', chipIcons.length >= 3 && chipIcons[0].props.slotitemId === 3, `icons=${chipIcons.length}`);
const invNodes = findAll(devTree2, (n) => n.props && n.props.className === 'imp3-dev-inv');
ok('胶囊带持有数角标', invNodes.length >= 3 && invNodes.some(n => n.children.join('') === '2'));
ok('零持有角标灰显', invNodes.some(n => n.props['data-zero'] === true));

// 4c) 候选不再被 slice 截断：搜索匹配 70 件应全部渲染（旧版截到 40/60 导致末尾装备缺失）
const manyEquips = {};
for (let i = 1; i <= 70; i++) manyEquips[5000 + i] = { api_name: `测试装备${i}`, api_type: [0, 0, 1, 3] };
const devArea3 = new DevRecipeArea({ equips: manyEquips, instances: {} });
devArea3.state = { query: '测试装备', selectedId: 0, sortKey: 'hitRate', sortDir: -1 };
const manyTree = devArea3.renderCandidates(
  Object.keys(manyEquips).map(id => ({ id: Number(id), name: manyEquips[id].api_name, type: 1, iconType: 3 })),
  0, '测试装备', {});
const manyInv = findAll(manyTree, (n) => n.props && n.props.className === 'imp3-dev-inv');
ok('候选无 slice 截断（70 件全渲染）', manyInv.length === 70, `inv=${manyInv.length}`);
ok('dev-recipe-area 源码不含候选 slice', !/\.slice\(0,\s*q\s*\?/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'views', 'dev-recipe-area.js'), 'utf8')));

// 4c-2) 开发搜索只出可开发装备：搜索分支必须先过配方判断
const { recipesForEquip: rfe } = require('../views/dev-recipe');
const mixEquips = {
  1: { api_name: '测试可开发炮', api_type: [0, 0, 1, 3] },
  999999: { api_name: '测试不可开发炮', api_type: [0, 0, 1, 3] },
};
const devSearch = new DevRecipeArea({ equips: mixEquips, instances: {} });
devSearch.state = { query: '测试', selectedId: 0, sortKey: 'hitRate', sortDir: -1 };
const searchTree = devSearch.render();
const searchHint = findAll(searchTree, (n) => n.props && n.props.className === 'imp3-dev-hint')[0];
ok('开发搜索只匹配可开发装备（无配方的不出现）',
  rfe(1).length > 0 && rfe(999999).length === 0 && searchHint && /Matched 1 items/.test(searchHint.children.join('')),
  searchHint ? searchHint.children.join('') : 'no hint');

// 4d) 药丸改矩形 + 同款特效移植：CSS 回归（按钮长方形、特效保留、筛选栏加 hover/内描边）
const cssText = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'main.css'), 'utf8');
const devItemBlock = (cssText.match(/#item-improvement \.imp3-dev-item \{([\s\S]*?)\}/) || [])[1] || '';
ok('开发页按钮为长方形（无 999px 药丸圆角）', /border-radius:\s*3px/.test(devItemBlock) && !/999px/.test(devItemBlock));
ok('开发页按钮保留 hover/选中过渡特效', /transition:\s*background-color/.test(devItemBlock) && /\.imp3-dev-item\.active[\s\S]{0,200}box-shadow:\s*inset/.test(cssText));
const filterBlock = (cssText.match(/#item-improvement \.imp3-filter-head button,[\s\S]*?\.imp3-filter-detail \{([\s\S]*?)\}/) || [])[1] || '';
ok('筛选栏按钮加同款过渡特效', /transition:\s*background-color/.test(filterBlock));
ok('筛选栏选中态有内描边特效', /\.imp3-filter-cat\.on,[\s\S]{0,200}box-shadow:\s*inset/.test(cssText));
// 筛选栏选中态与开发页统一为青色系（深青底 + #45a9a5 内描边），不再用 blueprint 蓝
const filterOn = (cssText.match(/#item-improvement \.imp3-filter-cat\.on,[\s\S]*?\}/) || [])[0] || '';
ok('筛选栏选中态用青色系与开发页一致', /rgba\(69,\s*169,\s*165/.test(filterOn) && /#45a9a5/.test(filterOn) && !/#137cbd/.test(filterOn));
ok('筛选栏有未选中 hover 变亮规则', /\.imp3-filter-cat:hover:not\(\.on\)/.test(cssText));
ok('CSS 无残留 999px 药丸圆角', !/border-radius:\s*999px/.test(cssText));

// 4e) 表格照搬别人样式：表头数据左对齐不错位 + 分隔线/底色/排序高亮
const css4e = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'main.css'), 'utf8');
ok('数据列左对齐（与表头一致，无上下错位）', /\.imp3-dev-table \.imp3-dev-res \{[\s\S]*?text-align:\s*left/.test(css4e) && !/\.imp3-dev-res \{[\s\S]*?text-align:\s*right/.test(css4e));
ok('表格有分隔线', /\.imp3-dev-table td \{\s*padding: 8px;\s*text-align: left;\s*border-bottom/.test(css4e));
ok('表头有底色+行hover+容器边框', /\.imp3-dev-table th \{\s*background-color/.test(css4e) && /\.imp3-dev-table tbody tr:hover/.test(css4e) && /\.imp3-dev-table \{[\s\S]*?box-shadow/.test(css4e));
ok('排序列 aria-sort 强调色高亮', /th\[aria-sort="descending"\]/.test(css4e));
const oneTable2 = devArea.renderTable([{ name: '测试池', formula: [10,10,30,10], total: 60, poolType: 3, hitRate: 6, failRate: 68 }], 'hitRate', -1);
const sortTh = findAll(oneTable2, (n) => n.type === 'th' && n.props && n.props['aria-sort'] === 'descending');
ok('激活排序列 th 带 aria-sort', sortTh.length === 1);

// 4f) 筛选栏大类/顶部按钮 inline-flex 居中（修「対潜|ソナー」上下歪 1.5px）
const css4f = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'main.css'), 'utf8');
const catBlock = (css4f.match(/#item-improvement \.imp3-filter-cat \{([\s\S]*?)\}/) || [])[1] || '';
ok('大类按钮 inline-flex 垂直居中（与 detail 同基线）', /display:\s*inline-flex/.test(catBlock) && /align-items:\s*center/.test(catBlock) && /justify-content:\s*center/.test(catBlock));
ok('顶部 head 按钮同样 inline-flex 居中', /\.imp3-filter-head button \{[\s\S]*?inline-flex[\s\S]*?align-items:\s*center/.test(css4f));
// 4g) 筛选栏与列表左边缘对齐：filter-bar margin15 + padding15 == list-container padding15 + margin15
const fbRule = (css4f.match(/#item-improvement \.imp3-filter-bar \{[\s\S]*?margin:\s*0 15px[\s\S]*?\}/) || [])[0] || '';
const fbPadRule = (css4f.match(/#item-improvement \.imp3-filter-bar \{[\s\S]*?padding:\s*0\.5em 15px[\s\S]*?\}/) || [])[0] || '';
ok('筛选栏加 margin 0 15px 与列表缩进一致', /margin:\s*0 15px/.test(fbRule));
ok('筛选栏左右 padding 15px（15+15=列表 Grid15+margin15）', /padding:\s*0\.5em 15px/.test(fbPadRule));

// 4h) 折叠只由表头触发：展开区点击不再收起
// ItemWrapper 的子组件此处只需占位；上面已用真实 ItemInfoRow 验证过行内结构。
stubs['./selectors'] = { itemLevelStatFactory: () => () => [], itemHoldingFactory: () => () => null };
stubs['./detail-row'] = { DetailRow: 'DetailRow' };
stubs['./starcraft/equip-view'] = { EquipView: 'EquipView' };
const { ItemWrapper } = require('../views/item-wrapper');
const wrapperProps = {
  row: { id: 117, api_name: '試製46cm連装砲', api_type: [0, 0, 0, 3], assistantTextByDay: {} },
  day: 0, plans: {}, levels: [], holding: null,
};
const wrapper = new ItemWrapper(wrapperProps);
const wrapperTree = wrapper.render();
ok('ListGroup 容器不再挂 onClick', wrapperTree.type === 'Bootstrap.ListGroup' && !wrapperTree.props.onClick);
const headerItem = findAll(wrapperTree, (n) => n.props && n.props.className === 'imp3-item-header');
ok('表头 ListGroupItem 挂折叠 onClick', headerItem.length === 1 && headerItem[0].props.onClick === wrapper.handleClick);
const collapseNode = findAll(wrapperTree, (n) => n.type === 'Bootstrap.Collapse')[0];
ok('展开区内无折叠 onClick', !!collapseNode && findAll(collapseNode, (n) => n.props && n.props.onClick === wrapper.handleClick).length === 0);
const css4h = require('fs').readFileSync(require('path').join(__dirname, '..', 'assets', 'main.css'), 'utf8');
ok('手型光标只在表头 hover 时出现', /#item-improvement \.expandable \.imp3-item-header:hover \{\s*cursor:\s*pointer/.test(css4h) && !/#item-improvement \.expandable:hover/.test(css4h));

// 5) buildLevelSummary 一致性
ok('汇总函数导出', typeof buildLevelSummary === 'function');

console.log(`\n全部通过：${passed} 项`);
