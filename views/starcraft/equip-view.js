"use strict";

exports.__esModule = true;
exports.EquipView = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactRedux = require("react-redux");

var _reactBootstrap = require("react-bootstrap");

var _icon = require("views/components/etc/icon");

var _planView = require("./plan-view");

var _planModifyControl = require("./plan-modify-control");

var _utils = require("./utils");

var _selectors = require("../selectors");

var _class, _temp2;

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

function _extends() { _extends = Object.assign || function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }

const {
  __
} = window.i18n['poi-plugin-item-improvement3']; // props:
// - mstId, name, iconId, plans, viewMode

const EquipView = (0, _reactRedux.connect)((state, {
  mstId
}) => ({
  levels: (0, _selectors.itemLevelStatFactory)(mstId)(state)
}))((_temp2 = _class = class EquipView extends _react.Component {
  constructor(...args) {
    var _temp;

    return _temp = super(...args), Object.defineProperty(this, "handleRemove", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: mstId => () => {
        (0, _utils.removeEquipPlans)(mstId);
      }
    }), _temp;
  }

  render() {
    const {
      mstId,
      name,
      iconId,
      plans,
      levels,
      viewMode
    } = this.props; // sort plans because its is not guaranteed to be ordered.

    const planArr = Object.keys(plans).map(k => {
      const star = parseInt(k, 10);
      const planCount = plans[k];
      const actualCount = levels.filter(lvl => lvl >= star).length;
      return {
        star,
        planCount,
        actualCount
      };
    });
    planArr.sort((x, y) => x.star - y.star);
    if (viewMode && planArr.length === 0) return null;
    return _react.default.createElement("div", null, !this.props.hideTitle && _react.default.createElement("div", {
      style: {
        display: 'flex',
        borderBottom: 'solid 1px #666',
        alignItems: 'center'
      }
    }, _react.default.createElement(_icon.SlotitemIcon, {
      slotitemId: iconId,
      className: "equip-icon"
    }), _react.default.createElement("div", {
      style: {
        flex: 1
      }
    }, name), // allow an equipment entity to be removed when it's empty
    planArr.length === 0 && _react.default.createElement(_reactBootstrap.Button, {
      onClick: this.handleRemove(mstId),
      style: {
        margin: '5px'
      },
      bsStyle: "warning"
    }, __('Remove'))), _react.default.createElement("div", {
      onClick: e => e.stopPropagation(),
      style: {
        width: '80%',
        maxWidth: '500px',
        margin: 'auto',
        marginBottom: '2px',
        marginTop: '2px'
      }
    }, planArr.map(args => _react.default.createElement(_planView.PlanView, _extends({
      viewMode: this.props.viewMode,
      mstId: mstId,
      key: `plan-${mstId}-${args.star}`
    }, args))), !this.props.viewMode && _react.default.createElement(_planModifyControl.PlanModifyControl, {
      mstId: mstId,
      plans: plans
    })));
  }

}, Object.defineProperty(_class, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    mstId: _propTypes.default.number.isRequired,
    iconId: _propTypes.default.number.isRequired,
    viewMode: _propTypes.default.bool.isRequired,
    name: _propTypes.default.string.isRequired,
    levels: _propTypes.default.arrayOf(_propTypes.default.number).isRequired,
    plans: _propTypes.default.object.isRequired,
    hideTitle: _propTypes.default.bool
  }
}), Object.defineProperty(_class, "defaultProps", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    hideTitle: false
  }
}), _temp2));
exports.EquipView = EquipView;