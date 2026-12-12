"use strict";

// 插件文案必须用插件自己的命名空间；resources 命名空间只放装备名，
// 之前用 resources.__('Backtrack...') 会原样返回英文 key。
// 独立窗口若未加载插件 i18n，则退回内置中文兜底。
const __imp3 = (() => {
  const fallback = { 'Backtrack to previous improvement': '回溯到上一级改修（右键装备名）' };
  return (key) => {
    try {
      const ns = window.i18n && window.i18n['poi-plugin-item-improvement3'];
      if (ns && typeof ns.__ === 'function') {
        const v = ns.__(key);
        if (v && v !== key) return v;
      }
    } catch (e) { /* 独立窗口缺命名空间时走兜底 */ }
    return fallback[key] || key;
  };
})();

exports.__esModule = true;
exports.ItemInfoRow = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactBootstrap = require("react-bootstrap");

var _icon = require("views/components/etc/icon");

var _utils = require("./starcraft/utils");

var _holdingUtils = require("./holding-utils");
const buildLevelSummary = _holdingUtils.buildLevelSummary;

var _equipTooltip = require("./equip-tooltip");
const getItemData = _equipTooltip.getItemData;

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

// OverlayTrigger 需要一个可挂 ref 的 DOM 子节点，图标外面套一层 span。
const iconWithIconWrapper = icon => _react.default.createElement("span", {
  className: "imp3-equip-icon-wrap"
}, icon);

// 改修3 最终口径：持有区只按改修星统计，蓝色★N + 白色×N。
// 不显示熟练度（alv）灰字（用户明确不要）；同一星数的不同 alv 组合并计数，
// 否则去掉 alv 前缀后同一星数会重复出现多段（如 ★0×9 ★0×1 ★0×2）。
const mergeSlotsByStar = (slots) => {
  const byStar = new Map();
  for (const slot of slots || []) {
    const key = slot.starText;
    if (!byStar.has(key)) byStar.set(key, { key, starText: slot.starText, count: 0 });
    byStar.get(key).count += slot.count || 0;
  }
  return Array.from(byStar.values());
};

const renderLevelSlots = (slots) => mergeSlotsByStar(slots).map((slot, i) => _react.default.createElement("span", {
  className: "imp3-lv-group",
  key: slot.key || i
}, _react.default.createElement("span", {
  className: "imp3-lv-slot"
}, slot.starText), _react.default.createElement("span", {
  className: "imp3-count-slot"
}, `×${slot.count}`)));

class ItemInfoRow extends _react.Component {
  constructor(...args) {
    var _temp;

    return _temp = super(...args), Object.defineProperty(this, "state", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: {
        collapsed: false
      }
    }), Object.defineProperty(this, "handleExpanded", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        this.setState({
          collapsed: !this.state.collapsed
        });
      }
    }), _temp;
  }

  render() {
    const {
      star,
      actualCount,
      planCount
    } = this.props.currentPlan;
    const done = actualCount >= planCount;
    const summary = this.props.holding || buildLevelSummary(this.props.levels);
    // 改修3 口径：不写「持有」，按改修星分组显示「蓝色★N + 白色×N」（与装备信息插件一致）。
    // 全部没有（无持有实例）时只写「无」。
    const slots = summary.slots || [];
    const hasHolding = summary.total > 0 && slots.length > 0;
    const fullText = hasHolding ? (summary.text || '') : '无';
    const equipInfo = this.props.equip || {};
    const equipData = getItemData(equipInfo);
    const tipId = `imp3-equip-tip-${equipInfo.id || this.props.icon}`;
    const equipIcon = _react.default.createElement(_icon.SlotitemIcon, {
      slotitemId: this.props.icon,
      className: "equip-icon"
    });
    const iconWithTip = equipData.length > 0
      ? _react.default.createElement(_reactBootstrap.OverlayTrigger, {
        placement: "top",
        overlay: _react.default.createElement(_reactBootstrap.Tooltip, {
          id: tipId,
          className: "imp3-equip-tip"
        }, _react.default.createElement("div", null, equipData.map((line, i) => _react.default.createElement("div", {
          key: i
        }, line))))
      }, iconWithIconWrapper(equipIcon))
      : iconWithIconWrapper(equipIcon);
    // 列顺序与改修2 一致：图标 → 装备名 → 持有 → 改修计划 → 秘书舰。
    // 布局学改修2 的百分比锚定：持有/计划在 CSS 里用 absolute + 百分比定位，
    // 随窗口宽度按比例伸缩（不再用固定 px 把右边三列锁死），各行左边缘对齐；
    // 秘书舰 margin-left:auto 贴最右。DOM 顺序保持不变。
    const planCell = _react.default.createElement("div", {
      className: "item-plan"
    }, _react.default.createElement("div", {
      key: "1",
      className: "star-text"
    }, planCount ? (0, _utils.starText)(star) : ''), _react.default.createElement("div", {
      key: "2",
      className: "imp3-plan-count"
    }, planCount ? [_react.default.createElement("div", {
      className: done ? 'text-success' : 'text-danger',
      key: 'a'
    }, actualCount), _react.default.createElement("div", {
      className: "text-divider",
      key: 'b'
    }, "/"), _react.default.createElement("div", {
      key: 'c'
    }, planCount < 9999 ? planCount : '∞')] : []));
    const holdingContent = hasHolding
      ? renderLevelSlots(slots)
      : _react.default.createElement("span", {
        className: "imp3-no-holding"
      }, fullText);
    return _react.default.createElement("div", {
      className: "item-simple-info imp3-row"
    }, iconWithTip, _react.default.createElement("div", {
      className: "item-name imp3-item-name-backtrack",
      title: __imp3('Backtrack to previous improvement'),
      onContextMenu: (ev) => {
        if (typeof this.props.onBacktrack !== 'function') return;
        ev.preventDefault();
        ev.stopPropagation();
        this.props.onBacktrack(ev);
      }
    }, window.i18n.resources.__(this.props.name)), _react.default.createElement("div", {
      className: "imp3-holding-cell"
    }, _react.default.createElement("div", {
      className: "imp3-holding"
    }, holdingContent)), planCell, _react.default.createElement("div", {
      className: "item-hisho"
    }, this.props.assistantText));
  }

}

exports.ItemInfoRow = ItemInfoRow;
Object.defineProperty(ItemInfoRow, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    currentPlan: _propTypes.default.object.isRequired,
    assistantText: _propTypes.default.string.isRequired,
    icon: _propTypes.default.number.isRequired,
    name: _propTypes.default.string.isRequired,
    equip: _propTypes.default.object,
    levels: _propTypes.default.array,
    holding: _propTypes.default.object,
    onBacktrack: _propTypes.default.func
  }
});

exports.buildLevelSummary = buildLevelSummary;