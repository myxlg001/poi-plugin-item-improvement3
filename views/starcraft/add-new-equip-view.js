"use strict";

exports.__esModule = true;
exports.AddNewEquipView = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactFontawesome = _interopRequireDefault(require("react-fontawesome"));

var _reactBootstrap = require("react-bootstrap");

var _utils = require("./utils");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

const {
  __
} = window.i18n['poi-plugin-item-improvement3'];

class AddNewEquipView extends _react.Component {
  constructor(...args) {
    var _temp;

    return _temp = super(...args), Object.defineProperty(this, "state", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: {
        selected: null
      }
    }), Object.defineProperty(this, "handleChange", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: e => {
        this.setState({
          selected: e.target.value || null
        });
      }
    }), Object.defineProperty(this, "handleAddNewEquip", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        const {
          selected
        } = this.state;
        if (!selected) return;
        (0, _utils.addNewEquipPlan)(selected);
        this.setState({
          selected: null
        });
      }
    }), _temp;
  }

  render() {
    const {
      equips
    } = this.props;
    const {
      selected
    } = this.state;
    return _react.default.createElement("div", {
      style: {
        display: 'flex',
        margin: '5px',
        fontSize: '12px',
        alignItems: 'center'
      }
    }, _react.default.createElement(_reactFontawesome.default, {
      style: {
        marginRight: '10px'
      },
      name: "plus"
    }), _react.default.createElement(_reactBootstrap.FormControl, {
      componentClass: "select",
      style: {
        marginRight: '10px',
        fontSize: '14px'
      },
      value: selected || '',
      onChange: this.handleChange
    }, _react.default.createElement("option", {
      value: ""
    }, __('New equipment plan')), equips.map(equip => _react.default.createElement("option", {
      key: equip.id,
      value: equip.id
    }, `${equip.id}: ${equip.name}`))), _react.default.createElement(_reactBootstrap.Button, {
      disabled: !selected,
      onClick: this.handleAddNewEquip,
      bsStyle: "primary"
    }, __('Add')));
  }

}

exports.AddNewEquipView = AddNewEquipView;
Object.defineProperty(AddNewEquipView, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    equips: _propTypes.default.arrayOf(_propTypes.default.shape({
      id: _propTypes.default.number.isRequired,
      name: _propTypes.default.string.isRequired,
      iconId: _propTypes.default.number.isRequired
    })).isRequired
  }
});