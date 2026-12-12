'use strict';

/*
 * 工具栏布局回归（用户反馈：按钮名字改「更新数据」、搜索栏更长；按钮位置最终定为顶栏贴右）：
 *  1) 更新按钮固定在顶栏 Nav 右侧（所有页签都在顶栏）
 *  2) 不再作为 FilterBar 的 children 传给过滤栏
 *  3) 搜索框宽度加宽、zh-CN 按钮名为「更新数据」、版本已递增
 * 运行：node tests/toolbar-layout.test.js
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
assert.ok(/const refreshControl = _react\.default\.createElement\("div", \{\s*className: "imp3-refresh-wrap"/.test(areaSrc),
  '应把更新按钮抽成 refreshControl');
assert.ok(/\}, __\('Development Formula'\)\)\), refreshControl\)\)\),/.test(areaSrc),
  '更新按钮应是 improvement-toolbar 的直接子元素（Nav 之后，贴右）');
assert.ok(/className: "vertical-center",\s*fluid: true/.test(areaSrc),
  '顶栏 Grid 应为 fluid 全宽，按钮才能与全宽的过滤栏搜索框右缘对齐');
const fbCall = areaSrc.slice(areaSrc.indexOf('_filterBar.FilterBar, {'), areaSrc.indexOf('className: "list-container"'));
assert.ok(!/refreshControl/.test(fbCall), '不应把 refreshControl 作为 FilterBar 的 children 传入');
const toolbarBlock = areaSrc.slice(areaSrc.indexOf('className: "improvement-toolbar"'), areaSrc.indexOf('className: "main-nav"'));
assert.ok(!/refreshControl/.test(toolbarBlock), '顶栏工具栏容器本身不应再包一层按钮');
console.log('  ok 更新按钮位置：顶栏右侧');

const fbSrc = read(path.join(dir, 'filter-bar.js'));
const headStart = fbSrc.indexOf('className: "imp3-filter-head"');
const headEnd = fbSrc.indexOf('className: "imp3-filter-body"');
const head = fbSrc.slice(headStart, headEnd);
assert.ok(!/this\.props\.children/.test(head), '过滤栏 head 不应渲染更新按钮');
console.log('  ok 过滤栏 head：不含更新按钮');

const css = read(path.join(root, 'assets', 'main.css'));
const searchRule = css.slice(css.indexOf('.imp3-filter-search {'), css.indexOf('}', css.indexOf('.imp3-filter-search {')));
const width = Number((searchRule.match(/width:\s*(\d+)px/) || [])[1]);
assert.ok(width >= 320, `搜索框应加长到 >=320px，实际 ${width}px`);
assert.ok(/margin-right:\s*0/.test(searchRule) && !/margin-right:\s*-30px/.test(searchRule),
  '搜索框不应使用负 margin（过滤栏 overflow:auto 会裁掉），右缘靠自身 30px 缩进与按钮对齐');
assert.ok(/\.imp3-refresh-wrap \.imp3-refresh-note \{[^}]*max-width: 240px/.test(css),
  '顶栏更新提示应限宽避免撑破顶栏');
// 素材名 hover 的开发提示样式（用户反馈：图标缩小、资源数字加粗、出货率不与铝同排）
const devTipIcon = css.slice(css.indexOf('.imp3-dev-tip-icon {'), css.indexOf('}', css.indexOf('.imp3-dev-tip-icon {')));
assert.ok(/width:\s*14px/.test(devTipIcon) && /height:\s*14px/.test(devTipIcon),
  '开发提示资源图标应缩小到 14px');
const devTipRes = css.slice(css.indexOf('.imp3-dev-tip-res {'), css.indexOf('}', css.indexOf('.imp3-dev-tip-res {')));
assert.ok(/font-weight:\s*600/.test(devTipRes), '开发提示资源用量数字应加粗');
const devTipRate = css.slice(css.indexOf('.imp3-dev-tip-rate {'), css.indexOf('}', css.indexOf('.imp3-dev-tip-rate {')));
assert.ok(/flex:\s*0 0 100%/.test(devTipRate),
  '开发提示出货率/失败率应 flex:0 0 100% 独占一行（flex-basis:100% 单独会被 flex-shrink 压缩，仍贴铝）');
// Tooltip 由 OverlayTrigger portal 到 document.body，不在 #item-improvement 内；
// 选择器若带 #item-improvement 前缀会全不匹配，图标/加粗/换行三效果一起失效。
assert.ok(!/#item-improvement \.imp3-dev-tip/.test(css),
  'dev-tip 选择器不得带 #item-improvement 前缀（tooltip 挂在 body，前缀会导致样式全失效）');
console.log(`  ok 搜索框宽度 ${width}px`);

const zh = JSON.parse(read(path.join(root, 'i18n', 'zh-CN.json')));
assert.strictEqual(zh['Refresh Data'], '更新数据', 'zh-CN 按钮文案应为「更新数据」');
const pkg = JSON.parse(read(path.join(root, 'package.json')));
assert.strictEqual(pkg.version, '3.1.51', '版本应递增到 3.1.51');
// 真正根因（用户点醒：搜索栏同为一份 CSS 却一直贴右）：按钮和搜索栏用同一套 flex 机制。
// 搜索栏能贴右是因其容器无 flex:1 元素；按钮这边 Nav 的 margin-left 断点补偿（flex 里的 margin
// 会吃剩余空间）+ 旧的 flex:1 令按钮的 margin-left:auto 拿不到空间，才停在页签后。
// 修法：① Nav 用 position:relative+left 位移（不吃 flex 空间）；② 按钮与搜索框同样用 flex 流
// margin-left:auto 推右（v3.1.48）——废弃 absolute 定位链（基准在 main-nav/toolbar/Grid 间飘移）。
const refreshBlock = css.slice(css.indexOf('.imp3-refresh-wrap {'), css.indexOf('}', css.indexOf('.imp3-refresh-wrap {')));
assert.ok(!/margin-left:\s*auto/.test(refreshBlock) && !/margin-right:\s*30px/.test(refreshBlock),
  '更新按钮的 margin 定位已移入 JSX 内联，CSS 里不应再留会与内联打架的 margin');
assert.ok(/#item-improvement \.improvement-toolbar \.main-nav \{[\s\S]{0,120}?flex:\s*0 1 auto/.test(css),
  'Nav 不应 flex:1 抢光剩余空间，否则按钮 margin-left:auto 失效');
// 星期标签的 container 位置补偿必须用 left（视觉位移，不占 flex 空间），不能用 margin-left。
assert.ok(/@media \(min-width: 1200px\) \{[\s\S]*?main-nav \{ position: relative; left: calc\(\(100% - 1140px\) \/ 2\)/.test(css)
  && /@media \(min-width: 992px\) and \(max-width: 1199px\) \{[\s\S]*?main-nav \{ position: relative; left: calc\(\(100% - 940px\) \/ 2\)/.test(css)
  && /@media \(min-width: 768px\) and \(max-width: 991px\) \{[\s\S]*?main-nav \{ position: relative; left: calc\(\(100% - 720px\) \/ 2\)/.test(css),
  '星期标签补偿应用 position:relative+left（不占 flex 空间），不能用 margin-left 吃掉按钮的剩余空间');
assert.ok(!/@media \(min-width: 1200px\) \{[\s\S]*?main-nav \{ margin-left/.test(css),
  '星期标签补偿不得再用 margin-left（会令按钮贴右失效）');
// v3.1.49：按钮 absolute 相对根节点 #item-improvement（全宽、内联 relative）。
// 根因：.vertical-center{display:flex} 把 Col/toolbar 压到半窗宽（v3.1.48 实测按钮右缘 x1635
// vs 搜索框 x2040），任何以 toolbar 为基准的定位全废。根节点无 display:flex、必然全宽。
const btnInline = areaSrc.slice(areaSrc.indexOf('className: "imp3-refresh-wrap"'), areaSrc.indexOf('className: "imp3-refresh-wrap"') + 400);
assert.ok(/position: 'absolute'/.test(btnInline) && /right: 30/.test(btnInline) && /top: 8/.test(btnInline),
  '更新按钮应 absolute / right:30 / top:8，相对全宽根节点贴右并落在顶栏');
assert.ok(!/marginLeft: 'auto'/.test(btnInline),
  '更新按钮不应再用 margin-left:auto（toolbar 半宽时会把它挤到第二行）');
// 根节点必须内联 relative 作基准，中间 Grid/Col/toolbar 必须显式 static 防抢基准。
assert.ok(/id: "item-improvement",[\s\S]{0,160}?position: 'relative'/.test(areaSrc),
  '根节点 #item-improvement 必须内联 position:relative 作按钮 absolute 的唯一全宽基准');
assert.ok(/className: "vertical-center"[\s\S]{0,120}?position: 'static'/.test(areaSrc),
  '顶栏 Grid 必须显式 position:static，不能抢走根节点的定位基准');
assert.ok(/xs: 12,[\s\S]{0,140}?position: 'static'/.test(areaSrc),
  '顶栏 Col 必须显式 position:static，不能抢走根节点的定位基准');
assert.ok(/className: "improvement-toolbar",[\s\S]{0,80}?position: 'static'/.test(areaSrc),
  'toolbar 必须显式 position:static，不能抢走根节点的定位基准');
// 窄窗回归（用户反馈：窗口窄时「更新数据」按钮被压在「星级争霸」上重叠）：
// nav 必须 overflow:hidden 兜底，li 不收缩，并按断点隐藏前置星期标签，
// 保证「全部装备/星级争霸/开发公式」+ 按钮在窄窗都不重叠。
assert.ok(/#item-improvement \.main-nav \{[^}]*overflow: hidden/.test(css),
  'main-nav 应 overflow:hidden，防止溢出的标签压到右侧按钮上');
assert.ok(/#item-improvement \.main-nav > li \{[^}]*flex: 0 0 auto/.test(css),
  'nav 标签应不收缩，避免文字被压扁');
assert.ok(/@media \(max-width: 1199px\) \{[\s\S]*?main-nav > li:nth-child\(-n\+2\) \{ display: none/.test(css)
  && /@media \(max-width: 991px\) \{[\s\S]*?main-nav > li:nth-child\(-n\+4\) \{ display: none/.test(css)
  && /@media \(max-width: 767px\) \{[\s\S]*?main-nav > li:nth-child\(-n\+6\) \{ display: none/.test(css)
  && /@media \(max-width: 519px\) \{[\s\S]*?main-nav > li:nth-child\(-n\+7\) \{ display: none/.test(css),
  '窄窗应按断点逐级隐藏前置星期标签，保留筛选页签与按钮');
assert.ok(/#item-improvement \.imp3-filter-bar \{[^}]*margin:\s*0 15px/.test(css)
  && /#item-improvement \.imp3-filter-bar \{[^}]*padding:\s*0\.5em 15px/.test(css),
  '过滤栏应保留 margin/padding 15px（搜索框用负 margin 抵消以对齐按钮）');
assert.ok(!/__\('Refreshing data\.\.\.'\)/.test(areaSrc), '刷新提示应复用已有 Refreshing... key');
assert.ok(!fs.existsSync(path.join(dir, 'data-updater.js')), 'data-updater.js 死代码应已删除');
assert.ok(!('test' in pkg.scripts), '坏掉的 npm test 脚本应已删除');
console.log('  ok 文案与版本');

// ---- 渲染树检查：更新按钮在顶栏 Nav 之后，且不在 FilterBar 里 ----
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
  'react-redux': { connect: () => (C) => C },
  'react-fontawesome': { __esModule: true, default: 'FontAwesome' },
  'views/components/etc/icon': { SlotitemIcon: 'SlotitemIcon', MaterialIcon: 'MaterialIcon' },
  'views/env-parts/i18next': { __esModule: true, default: { t: (key) => String(key).replace(/^data:/, '') } },
  reselect: { createSelector: (inputs, fn) => fn },
  lodash: require(path.join('C:\\Users\\吴芳武\\WorkBuddy\\2026-10-18-03-24-40', '.tmp/alias-tools/node_modules/lodash')),
  'lodash/fp': { __esModule: true, default: new Proxy({}, { get: () => (x) => x }) },
  'views/utils/selectors': { constSelector: (s) => (s && s.$const) || {}, configSelector: () => ({}), equipsSelector: () => ({}) },
  'dom-to-image': {},
  'react-numeric-input': {},
  './improvement-data': { isImprovementAvailableOnDay: () => true },
  './improvement-data-source': { refreshAkashiData: async () => ({ status: 'updated' }) },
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
const flatten = (node, out = []) => {
  if (node == null || typeof node !== 'object') return out;
  out.push(node);
  (node.children || []).forEach((c) => flatten(c, out));
  return out;
};
const comp = new ItemInfoArea({ data: [], equipTypes: {}, plans: {}, idByDay: {}, dispatch: () => {} });
comp._mounted = true;
comp.getRows = () => [];
const nodes = flatten(comp.render());
const filterBar = nodes.find((n) => n.type === 'FilterBar');
assert.ok(filterBar, '应渲染 FilterBar');
assert.ok(!(filterBar.children || []).some((c) => c.props && c.props.className === 'imp3-refresh-wrap'),
  'FilterBar children 不应包含更新按钮');
const refreshWrap = nodes.find((n) => n.props && n.props.className === 'imp3-refresh-wrap');
assert.ok(refreshWrap, '渲染树应包含更新按钮容器');
// 关键回归：更新按钮必须是 improvement-toolbar 的直接子元素、Nav 的兄弟，
// 不能被塞进 Nav(<ul>) 里——否则 main-nav{flex:1} 撑开时按钮会紧跟标签，贴不到右边缘。
const toolbar = nodes.find((n) => n.props && n.props.className === 'improvement-toolbar');
assert.ok(toolbar, '应渲染 improvement-toolbar');
const navNode = (toolbar.children || []).find((c) => c.props && c.props.className === 'main-nav');
assert.ok(navNode, 'toolbar 应含 main-nav');
assert.ok((navNode.children || []).every((c) => !(c.props && c.props.className === 'imp3-refresh-wrap')),
  '更新按钮不能是 Nav 的子元素');
assert.ok((toolbar.children || []).some((c) => c === refreshWrap),
  '更新按钮应是 improvement-toolbar 的直接子元素（Nav 兄弟）');
console.log('  ok 渲染树：更新按钮是 toolbar 直接子元素、Nav 兄弟（贴右）');
if (comp.refreshNoteTimer) clearTimeout(comp.refreshNoteTimer);
console.log('工具栏布局回归通过');
