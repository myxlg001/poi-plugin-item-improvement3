'use strict';
/*
 * 端到端复现：真实 ItemInfoArea → ItemWrapper → DetailRow → MatRow，
 * 忠实模拟 poi 的 react-bootstrap（ListGroupItem 是类组件，ref 拿实例，
 * onClick 时渲染成 button，id 透传到 DOM），点击进化名验证：
 *   - onJump 是否回传到 ItemInfoArea
 *   - focus 是否写入
 *   - 目标行是否展开
 *   - scrollIntoView 是否被调用
 *   - 提示是否就地出现在被点击的源装备行（.imp3-jump-feedback），且不走 poi toast
 * 运行：node tests/evo-jump-e2e.test.js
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

let toastCalls = [];
global.window.i18n = {
  'poi-plugin-item-improvement3': { __: (s) => String(s) },
  resources: { __: (s) => String(s) },
};
global.window.config = { get: () => null, set: () => {} };
global.window.toast = (...a) => { toastCalls.push(a); };
let scrollCount = 0;
let scrollOptions = [];
dom.window.HTMLElement.prototype.scrollIntoView = function (opts) { scrollCount += 1; scrollOptions.push(opts); };
// jsdom 没有真实布局：给目标行和列表容器造一个可计算的相对位置，验证会直接滚 .list-container。
dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
  const box = document.querySelector('.list-container');
  const scrolled = box ? box.scrollTop : 0;
  if (this.id === 'imp3-item-266') return { top: 300 - scrolled, height: 40, bottom: 340 - scrolled, left: 0, right: 100, width: 100 };
  if (this.id === 'imp3-item-267') return { top: 800 - scrolled, height: 60, bottom: 860 - scrolled, left: 0, right: 100, width: 100 };
  if (this.classList && this.classList.contains('list-container')) return { top: 100, height: 400, bottom: 500, left: 0, right: 100, width: 100 };
  return { top: 0, height: 0, bottom: 0, left: 0, right: 0, width: 0 };
};
dom.window.requestAnimationFrame = (cb) => { cb(); return 1; };

// 忠实模拟 poi 的 react-bootstrap：ListGroupItem 是类组件，ref 拿实例（非 DOM），
// 有 onClick 就渲染 button，透传 id/className 到 DOM。
class ListGroupItem extends React.Component {
  render() {
    const { children, onClick, id, className, style } = this.props;
    return React.createElement(onClick ? 'button' : 'div', { onClick, id, className, style }, children);
  }
}
const ListGroup = ({ children, className }) => React.createElement('div', { className }, children);
const Collapse = ({ in: show, children }) => (show ? React.createElement('div', { className: 'collapse-body' }, children) : null);
const bootstrap = {
  ListGroup, ListGroupItem, Collapse,
  Grid: ({ children, className, style }) => React.createElement('div', { className, style }, children),
  Col: ({ children }) => React.createElement('div', null, children),
  Nav: ({ children }) => React.createElement('div', null, children),
  NavItem: ({ children }) => React.createElement('div', null, children),
  Table: ({ children, className, width, bordered, condensed }) => React.createElement('table', { className }, children),
};

const Div = ({ children, ...props }) => React.createElement('div', props, children);
const HeaderStub = ({ id, name, onBacktrack }) => React.createElement('div', {
  className: 'item-simple-info'
}, React.createElement('div', {
  className: 'item-name imp3-item-name-backtrack',
  onContextMenu: ev => { if (onBacktrack) onBacktrack(ev); }
}, `${id}:${name}`));
const EquipStub = () => React.createElement('div', { className: 'plan-view' }, 'plan');
const iconStub = { SlotitemIcon: () => null, MaterialIcon: () => null };
const useitemIconStub = { UseitemIcon: () => null };
const faStub = { __esModule: true, default: () => React.createElement('span', { className: 'fa-star' }) };
const validator = () => null; validator.isRequired = validator;
const validators = {
  object: validator, array: validator, string: validator, number: validator, bool: validator, func: validator,
  arrayOf: () => validator, objectOf: () => validator, shape: () => validator, oneOf: () => validator,
};
const propTypesStub = Object.assign({ __esModule: true, default: validators }, validators);

// 真实数据（最小）：266 的 MAX 阶段升级到 267；fixture 让 266 当天可见、267 当天可改修
const data = [
  {
    id: 266, api_name: '12.7cm連装砲C型改二', api_type: [0, 0, 3, 3], priority: 0,
    assistantTextByDay: { 0: '充足' },
    improvementList: [{
      routeId: 1,
      shipWeekList: [],
      stageList: [{
        stageText: '', industryResource: [10, 10, 10, 0], consumables: [],
        targetWeapon: { id: 267, level: 0 }, addMaterials: [],
        assistantList: [{
          identity: 'stage-266', displayText: '阶段秘书266',
          days: [0, 1, 2, 3, 4, 5, 6], dayText: '',
        }],
      }],
    }],
  },
  {
    id: 267, api_name: '12.7cm連装砲D型改二', api_type: [0, 0, 3, 3], priority: 0,
    assistantTextByDay: { 0: '充足' },
    improvementList: [{
      routeId: 2,
      shipWeekList: [],
      stageList: [{
        stageText: '★0~6', industryResource: [10, 10, 10, 0], consumables: [],
        targetWeapon: { id: 0, level: 0 }, addMaterials: [],
      }],
    }],
  },
];
// isImprovementAvailableOnDay 依赖 assistantList（由 normalizeImprovement 生成），
// 这里直接给 improvement 注入 assistantList
data.forEach(row => row.improvementList.forEach(imp => {
  imp.assistantList = [{ week: { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true }, days: [0,1,2,3,4,5,6], fullWeek: true, identity: 'x', displayText: '充足' }];
}));
const idByDayAll = {};
for (let d = 0; d <= 6; d++) idByDayAll[d] = [266, 267];
idByDayAll[-1] = [266, 267];

const stubs = {
  react: React,
  'react-dom': require(path.join(NM, 'react-dom')),
  'react-dom/client': ReactDOMClient,
  'react-bootstrap': bootstrap,
  'react-redux': { connect: (mapState) => (C) => (props) => {
    const state = Object.assign({}, props, {
      data: props.data || data, idByDay: props.idByDay || idByDayAll,
      info: { useitems: {} },
    });
    return React.createElement(C, Object.assign({}, props, mapState ? mapState(state, props) : {}));
  } },
  'react-fontawesome': faStub,
  'prop-types': propTypesStub,
  'views/components/etc/icon': iconStub,
  './useitem-icon': useitemIconStub,
  './dev-recipe': { recipesForEquip: () => [] },
  './item-info-row': { ItemInfoRow: HeaderStub },
  './starcraft/equip-view': { EquipView: EquipStub },
  './starcraft/starcraft-area': { StarcraftArea: () => null },
  './dev-recipe-area': { DevRecipeArea: () => null },
  './filter-bar': { FilterBar: () => null, FILTER_CONFIG_KEY: 'test.cats' },
  './equip-category': { ALL_DETAIL_IDS: [3], normalizeDetailSelections: () => ({}), rowPassesFilter: () => true },
  './data-updater': { DATA_UPDATED_EVENT: 'test-data-updated' },
  './starcraft/utils': { migrateStarcraftPlans: () => {} },
  './selectors': {
    starCraftPlanSelector: () => ({}),
    improvementDataSelector: (s) => s.data,
    improveItemIdsByDaySelector: (s) => s.idByDay,
    itemLevelStatFactory: () => () => [],
    itemHoldingFactory: () => () => null,
    constSelector: () => ({ $equips: {}, $useitems: {} }),
    equipAvailableSelector: () => ({}),
  },
  './improvement-data': { isImprovementAvailableOnDay: (imp, day) => day === -1 || (imp.assistantList || []).some(a => !!(a.week || {})[day]) },
  'views/utils/selectors': { constSelector: () => ({ $equipTypes: {}, $equips: {}, $useitems: {} }) },
  'lodash/fp': { __esModule: true, default: require(path.join(WS, '.tmp/alias-tools/node_modules/lodash/fp')) },
  'path-extra': { join: path.join },
  lodash: require(path.join(WS, '.tmp/alias-tools/node_modules/lodash')),
};

const origLoad = Module._load;
Module._load = function (request) {
  if (Object.prototype.hasOwnProperty.call(stubs, request)) return stubs[request];
  return origLoad.apply(this, arguments);
};

const { ItemInfoArea } = require('../views/item-info-area');

const root = ReactDOMClient.createRoot(document.getElementById('root'));

// 场景1：星期天(0)，266 与 267 当天都可改修 → 点击 266 的进化名应写 focus、展开 267、滚动
let day = 0;
React.act(() => root.render(React.createElement(ItemInfoArea, {
  data, idByDay: idByDayAll, dispatch: () => {}, equipTypes: {}, plans: {},
  defaultDay: day,
})));
// ItemInfoArea 内部 day 来自 getJSTDayofWeek，测试里手动改 state
const areaEl = root._internalRoot?.current?.child;
// 直接拿实例不方便，改用 DOM：先点表头展开 266
const header266 = document.getElementById('imp3-item-266');
assert.ok(header266, '渲染出 266 表头');
const listBox = document.querySelector('.list-container');
assert.ok(listBox, '渲染出 .list-container 滚动容器');
Object.defineProperty(listBox, 'scrollHeight', { value: 2000, configurable: true });
Object.defineProperty(listBox, 'clientHeight', { value: 400, configurable: true });
listBox.style.overflowY = 'scroll';
React.act(() => header266.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })));
const stageHisho = document.querySelector('.collapse-body .hisho-col');
assert.ok(stageHisho && stageHisho.textContent.trim(), '二番艦列正常渲染（整条路线共用全局二番艦表）');
const link = document.querySelector('a.imp3-evo-link');
assert.ok(link, '进化名渲染成链接');
React.act(() => link.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true })));
console.log('  scrollCount after jump:', scrollCount, 'toastCalls:', toastCalls.length);

// 目标展开 + 滚动 + 就地成功提示（挂在源装备 266 行，不依赖 window.toast）
assert.ok(scrollCount >= 1, '可改修时滚动定位到目标');
assert.ok(listBox.scrollTop > 0, '逐层滚动祖先容器，把目标行带到点击处附近');
// 源行在屏幕 y=300，目标原本 y=800：滚动后目标应落到源行附近（≈y=308），而不是列表顶部。
assert.ok(listBox.scrollTop >= 400 && listBox.scrollTop <= 560, `目标滚动到点击处附近，实际 scrollTop=${listBox.scrollTop}`);
assert.ok(!/目标不在当前列表|Jump target not in list/.test(document.body.textContent), '目标明明在列表里，绝不报“目标不在当前列表”');
assert.ok(scrollOptions.some(o => o && o.block === 'nearest'), 'scrollIntoView 用 nearest 就近滚动，不打乱顺序');
const headers = Array.from(document.querySelectorAll('#item-improvement .imp3-item-header'));
assert.deepStrictEqual(headers.map(h => h.id), ['imp3-item-266', 'imp3-item-267'], '列表顺序保持不变，不靠临时置顶');
const noticeOk = document.querySelector('#imp3-item-266 .imp3-jump-feedback-success')
  || Array.from(document.querySelectorAll('.imp3-jump-feedback-success'))[0];
assert.ok(noticeOk, '可改修跳转后在被点击的源装备行显示就地成功提示');
assert.ok(/267|連装砲/.test(noticeOk.textContent), '就地提示含目标装备信息');
assert.strictEqual(toastCalls.length, 0, '不调用 poi toast');
console.log('  ok 可改修→展开+滚动+就地成功提示:', noticeOk.textContent);

// 场景2：目标当天不可改修 → 显示插件内 warning 横幅（即使 toast 是 noop）
React.act(() => root.unmount());
const idByDayNo = { 0: [266], 1: [266, 267], 2: [266], 3: [266], 4: [266], 5: [266], 6: [266], '-1': [266, 267] };
const root2 = ReactDOMClient.createRoot(document.getElementById('root'));
React.act(() => root2.render(React.createElement(ItemInfoArea, {
  data, idByDay: idByDayNo, dispatch: () => {}, equipTypes: {}, plans: {},
})));
const header266b = document.getElementById('imp3-item-266');
React.act(() => header266b.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })));
const link2 = document.querySelector('a.imp3-evo-link');
assert.ok(link2, '进化名仍是链接（能否跳转由星期决定，而非是否渲染链接）');
React.act(() => link2.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true })));
const noticeWarn = document.querySelector('#imp3-item-266 .imp3-jump-feedback-warning')
  || Array.from(document.querySelectorAll('.imp3-jump-feedback-warning'))[0];
assert.ok(noticeWarn, '当日不可改修→在被点击的源装备行显示就地 warning 提示');
assert.strictEqual(toastCalls.length, 0, '不调用 poi toast');
console.log('  ok 不可改修→就地 warning 提示:', noticeWarn.textContent);
React.act(() => root2.unmount());

// 场景3：右键装备名回溯。267 有两个来源（266 / 268）时应弹出选择框，选谁就跳谁。
const row268 = {
  id: 268, api_name: '甲標的 乙型', api_type: [0, 0, 3, 3], priority: 0,
  assistantTextByDay: { 0: '充足' },
  improvementList: [{
    routeId: 3,
    shipWeekList: [],
    stageList: [{
      stageText: '', industryResource: [10, 10, 10, 0], consumables: [],
      targetWeapon: { id: 267, level: 0 }, addMaterials: [],
    }],
  }],
};
row268.improvementList[0].assistantList = [{
  week: { 0: true, 1: true, 2: true, 3: true, 4: true, 5: true, 6: true },
  days: [0, 1, 2, 3, 4, 5, 6], fullWeek: true, identity: 'x', displayText: '充足',
}];
const dataMulti = data.concat([row268]);
const idByDayMulti = {};
for (let d = 0; d <= 6; d++) idByDayMulti[d] = [266, 267, 268];
idByDayMulti[-1] = [266, 267, 268];
const root3 = ReactDOMClient.createRoot(document.getElementById('root'));
React.act(() => root3.render(React.createElement(ItemInfoArea, {
  data: dataMulti, idByDay: idByDayMulti, dispatch: () => {}, equipTypes: {}, plans: {},
})));
const name267 = document.querySelector('#imp3-item-267 .item-name');
assert.ok(name267, '渲染出装备名（右键入口）');
React.act(() => name267.dispatchEvent(new dom.window.MouseEvent('contextmenu', {
  bubbles: true, cancelable: true, clientX: 120, clientY: 240,
})));
const menu = document.querySelector('.imp3-parent-menu');
assert.ok(menu, '多来源分支弹出选择框');
const menuItems = Array.from(document.querySelectorAll('.imp3-parent-menu-item'));
assert.strictEqual(menuItems.length, 2, '选择框列出两个上一级来源');
assert.ok(menuItems.some(el => /連装砲C/.test(el.textContent)) && menuItems.some(el => /乙型/.test(el.textContent)),
  '选择框含两个来源分支的名称');
const pick268 = menuItems.find(el => /乙型/.test(el.textContent));
React.act(() => pick268.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true })));
assert.ok(!document.querySelector('.imp3-parent-menu'), '选中后选择框关闭');
const noticeMulti = document.querySelector('#imp3-item-267 .imp3-jump-feedback-success');
assert.ok(noticeMulti && /268|乙型/.test(noticeMulti.textContent), '回溯后在被右键的装备行就地提示目标');
React.act(() => root3.unmount());

// 场景4：只有一个来源时右键直接回溯，不弹选择框。
const root4 = ReactDOMClient.createRoot(document.getElementById('root'));
React.act(() => root4.render(React.createElement(ItemInfoArea, {
  data, idByDay: idByDayAll, dispatch: () => {}, equipTypes: {}, plans: {},
})));
const name267b = document.querySelector('#imp3-item-267 .item-name');
React.act(() => name267b.dispatchEvent(new dom.window.MouseEvent('contextmenu', {
  bubbles: true, cancelable: true, clientX: 100, clientY: 200,
})));
assert.ok(!document.querySelector('.imp3-parent-menu'), '单来源不弹选择框');
const noticeSingle = document.querySelector('#imp3-item-267 .imp3-jump-feedback-success');
assert.ok(noticeSingle && /266|連装砲C/.test(noticeSingle.textContent), '单来源直接回溯到 266');
React.act(() => root4.unmount());

// 进化链接只变色：不再有虚线下划线，hover 也不加下划线。
const css = require('fs').readFileSync(path.join(__dirname, '../assets/main.css'), 'utf8');
const linkBlock = css.match(/#item-improvement \.imp3-evo-link \{[^}]*\}/);
const hoverBlock = css.match(/#item-improvement \.imp3-evo-link:hover \{[^}]*\}/);
assert.ok(linkBlock && !/border-bottom|text-decoration:\s*underline/.test(linkBlock[0]), '进化链接无虚线/下划线');
assert.ok(hoverBlock && !/text-decoration:\s*underline/.test(hoverBlock[0]), '进化链接 hover 不加下划线');
console.log('  ok 右键回溯（单来源直接跳 / 多来源选择框）与链接样式');

Module._load = origLoad;
console.log('e2e 复现完成');
