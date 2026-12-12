"use strict";

exports.__esModule = true;
exports.MatRow = void 0;

var _react = _interopRequireDefault(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactFontawesome = _interopRequireDefault(require("react-fontawesome"));

var _reactBootstrap = require("react-bootstrap");

var _icon = require("views/components/etc/icon");

var _useitemIcon = require("./useitem-icon");

var _devRecipe = require("./dev-recipe");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

// 装备素材的开发公式 hover 提示：只保留秘书舰/油弹钢铝/出货率/失败率。
// recipesForEquip 已按出货率降序、同率按省资源排序；按秘书舰条件去重后取前 3 条，
// 避免同一条件的两种配方（如 byOil/bySteel）占满提示。
const DEV_TIP_LIMIT = 3;
function devRecipeTips(item) {
  if (item.type !== 'item') return [];
  const recipes = (0, _devRecipe.recipesForEquip)(item.id);
  const seen = new Set();
  const out = [];
  for (const r of recipes) {
    const cond = r.condition || '任意秘书舰';
    if (seen.has(cond)) continue;
    seen.add(cond);
    out.push({
      condition: cond,
      formula: (r.formula || []).slice(0, 4),
      hitRate: r.hitRate,
      failRate: r.failRate,
    });
    if (out.length >= DEV_TIP_LIMIT) break;
  }
  return out;
}

// 资源图标沿用改修2 / poi 资源栏同一套：MaterialIcon materialId 1=油 2=弹 3=钢 4=铝。
// 用 HTML tooltip（而非 title 属性）才能在提示里放图标。
const RES_MATERIAL_IDS = [1, 2, 3, 4];
function devTipOverlay(item, tips) {
  return _react.default.createElement(_reactBootstrap.Tooltip, {
    id: `imp3-dev-tip-${item.id}`,
    className: 'imp3-dev-tip'
  }, _react.default.createElement("div", null, tips.map((t, i) => _react.default.createElement("div", {
    key: i,
    className: 'imp3-dev-tip-row'
  }, _react.default.createElement("div", {
    className: 'imp3-dev-tip-cond'
  }, `秘书舰: ${t.condition}`), _react.default.createElement("div", {
    className: 'imp3-dev-tip-line'
  }, RES_MATERIAL_IDS.map((mid, j) => _react.default.createElement("span", {
    key: mid,
    className: 'imp3-dev-tip-res'
  }, _react.default.createElement(_icon.MaterialIcon, {
    materialId: mid,
    className: 'imp3-dev-tip-icon'
  }), (t.formula[j] || 0))), _react.default.createElement("span", {
    className: 'imp3-dev-tip-rate'
  }, `出货率 ${t.hitRate}% · 失败率 ${t.failRate}%`))))));
}

function _extends() { _extends = Object.assign || function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; _extends = Object.assign; return _extends.apply(this, arguments); }

function _objectWithoutProperties(source, excluded) { if (source == null) return {}; var target = {}; var sourceKeys = Object.keys(source); var key, i; for (i = 0; i < sourceKeys.length; i++) { key = sourceKeys[i]; if (excluded.indexOf(key) >= 0) continue; target[key] = source[key]; } if (Object.getOwnPropertySymbols) { var sourceSymbolKeys = Object.getOwnPropertySymbols(source); for (var i = 0; i < sourceSymbolKeys.length; i++) { key = sourceSymbolKeys[i]; if (excluded.indexOf(key) >= 0) continue; if (!Object.prototype.propertyIsEnumerable.call(source, key)) continue; target[key] = source[key]; } } return target; }

const {
  __
} = window.i18n['poi-plugin-item-improvement3'];
const {
  __: __r
} = window.i18n.resources;

const ItemIcon = (_ref) => {
  let {
    item
  } = _ref,
      props = _objectWithoutProperties(_ref, ["item"]);

  if (item.type === 'useitem') {
    return _react.default.createElement(_useitemIcon.UseitemIcon, _extends({
      useitemId: item.icon,
      className: "useitem"
    }, props));
  }

  if (item.icon) {
    return _react.default.createElement(_icon.SlotitemIcon, _extends({
      slotitemId: item.icon,
      className: "equip-icon"
    }, props));
  }

  return _react.default.createElement("span", {
    className: "missing-equip-icon"
  }, `#${item.id}`);
};

ItemIcon.propTypes = {
  item: _propTypes.default.shape({
    id: _propTypes.default.number.isRequired,
    type: _propTypes.default.string.isRequired,
    icon: _propTypes.default.number
  }).isRequired // React Elements

};

const MatRow = ({
  stageText,
  rowCnt,
  isFirst,
  day,
  assistants,
  upgrade,
  items,
  addMaterials,
  development,
  improvement,
  onJump,
  jumpTargetIds
}) => {
  let hishoCol = assistants.map(assistant => (assistant.days.includes(day) || day === -1) && _react.default.createElement("div", {
    className: "hisho-col",
    key: assistant.key
  }, assistant.name, day === -1 && _react.default.createElement(_react.default.Fragment, null, _react.default.createElement("br", null), _react.default.createElement("span", {
    className: "available-days"
  }, assistant.dayText))));
  let stageRow = '';
  let star = '';

  if (stageText) {
    stageRow = _react.default.createElement("span", null, stageText, " ");
  } else if (upgrade.name) {
    if (upgrade.level) {
      star = _react.default.createElement("span", null, " ", _react.default.createElement(_reactFontawesome.default, {
        name: "star"
      }), ` ${upgrade.level}`);
    }

    const upgradeName = window.i18n.resources.__(upgrade.name);
    const jumpable = upgrade.id > 0 && jumpTargetIds && typeof jumpTargetIds.has === 'function'
      && jumpTargetIds.has(upgrade.id) && typeof onJump === 'function';
    // 只有存在改修页的进化目标才给跳转；没有改修数据的目标保持纯文字。
    const nameNode = jumpable
      ? _react.default.createElement("a", {
        href: "#",
        className: "imp3-evo-link",
        title: __('Jump to improvement page'),
        onClick: (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          onJump(upgrade.id);
        }
      }, upgradeName)
      : upgradeName;
    stageRow = _react.default.createElement("div", null, !!upgrade.icon && _react.default.createElement(_icon.SlotitemIcon, {
      slotitemId: upgrade.icon,
      className: "equip-icon"
    }), nameNode, star);
  } else {
    return null;
  }

  return _react.default.createElement("tr", null, isFirst && _react.default.createElement("td", {
    rowSpan: rowCnt
  }, hishoCol), _react.default.createElement("td", null, stageRow), _react.default.createElement("td", null, development[0], "(", development[1], ")"), _react.default.createElement("td", null, improvement[0], "(", improvement[1], ")"), _react.default.createElement("td", null, _react.default.createElement("div", null, items.map(item => {
    const tips = devRecipeTips(item);
    // 改修3 口径：可开发装备不再给图标加下划线、也不写「开发」字样，
    // 只把装备名渲染成金色；hover 名字用 HTML tooltip 展示资源图标+出货率。
    const nameNode = _react.default.createElement("span", {
      className: tips.length ? "imp3-dev-name" : undefined
    }, __r(item.name));
    const nameWithTip = tips.length
      ? _react.default.createElement(_reactBootstrap.OverlayTrigger, {
        placement: "top",
        overlay: devTipOverlay(item, tips)
      }, nameNode)
      : nameNode;
    return _react.default.createElement("div", {
      key: `${item.type}-${item.id}`
    }, item.count, " \xD7", _react.default.createElement(ItemIcon, {
      item: item
    }), nameWithTip, typeof item.available === 'number' && __('Available', item.available));
  })), (addMaterials || []).map(item => _react.default.createElement("div", {
      className: "imp3-add-material",
      key: `add-${item.star}-${item.type}-${item.id}`
    }, _react.default.createElement("span", {
      className: "imp3-add-star"
    }, "★", item.star), item.count, " \xD7", _react.default.createElement(ItemIcon, {
      item: item
    }), _react.default.createElement("span", null, __r(item.name))))));
};

exports.MatRow = MatRow;
MatRow.propTypes = {
  stageText: _propTypes.default.string.isRequired,
  rowCnt: _propTypes.default.number,
  day: _propTypes.default.number.isRequired,
  development: _propTypes.default.arrayOf(_propTypes.default.number).isRequired,
  improvement: _propTypes.default.arrayOf(_propTypes.default.number).isRequired,
  items: _propTypes.default.arrayOf(_propTypes.default.object).isRequired,
  addMaterials: _propTypes.default.arrayOf(_propTypes.default.object),
  onJump: _propTypes.default.func,
  jumpTargetIds: _propTypes.default.object,
  upgrade: _propTypes.default.shape({
    level: _propTypes.default.number.isRequired,
    icon: _propTypes.default.number,
    id: _propTypes.default.number.isRequired,
    name: _propTypes.default.string.isRequired
  }).isRequired,
  assistants: _propTypes.default.arrayOf(_propTypes.default.shape({
    key: _propTypes.default.string.isRequired,
    name: _propTypes.default.string.isRequired,
    days: _propTypes.default.arrayOf(_propTypes.default.number).isRequired,
    fullWeek: _propTypes.default.bool,
    dayText: _propTypes.default.string.isRequired
  })).isRequired
};
