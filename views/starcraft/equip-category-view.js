"use strict";

exports.__esModule = true;
exports.EquipCategoryView = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _icon = require("views/components/etc/icon");

var _reactFontawesome = _interopRequireDefault(require("react-fontawesome"));

var _reactBootstrap = require("react-bootstrap");

var _lodash = _interopRequireDefault(require("lodash"));

var _equipListView = require("./equip-list-view");

var _utils = require("./utils");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

// props:
// - collapsed
// - equipLevels
// - equipType
// - onToggle
// - plans
// - viewMode
class EquipCategoryView extends _react.Component {
  render() {
    const {
      equipType: et,
      collapsed,
      viewMode,
      plans
    } = this.props;
    return _react.default.createElement("div", null, _react.default.createElement(_reactBootstrap.Button, {
      onClick: this.props.onToggle,
      style: {
        width: '100%',
        margin: '2px',
        display: 'flex',
        alignItems: 'center'
      }
    }, !viewMode && _react.default.createElement(_reactFontawesome.default, {
      className: "eqcat-collapse-toggle",
      style: {
        marginRight: '10px'
      },
      name: collapsed ? 'chevron-right' : 'chevron-down'
    }), _react.default.createElement("div", {
      style: {
        flex: 1,
        textAlign: 'left'
      }
    }, et.api_name), _react.default.createElement("div", null, Array.from(new Set(et.equips.map(e => e.iconId))).map(iconId => _react.default.createElement(_icon.SlotitemIcon, {
      key: iconId,
      slotitemId: iconId,
      className: "equip-icon"
    })))), _react.default.createElement(_reactBootstrap.Collapse, {
      timeout: 100,
      "in": !collapsed
    }, _react.default.createElement("div", {
      style: {
        paddingLeft: '20px'
      }
    }, _react.default.createElement(_equipListView.EquipListView, {
      viewMode: viewMode,
      plans: plans,
      equips: et.equips
    }))));
  }

}

exports.EquipCategoryView = EquipCategoryView;
Object.defineProperty(EquipCategoryView, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    collapsed: _propTypes.default.bool.isRequired,
    viewMode: _propTypes.default.bool.isRequired,
    onToggle: _propTypes.default.func.isRequired,
    equipType: _propTypes.default.shape({
      api_id: _propTypes.default.number.isRequired,
      api_name: _propTypes.default.string.isRequired,
      equips: _propTypes.default.arrayOf(_propTypes.default.object).isRequired
    }).isRequired,
    plans: _propTypes.default.object.isRequired
  }
});