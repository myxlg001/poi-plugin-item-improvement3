"use strict";

exports.__esModule = true;
exports.ActionLabels = exports.ActionTypes = exports.ControlPanel = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactBootstrap = require("react-bootstrap");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

function _extends() { _extends = Object.assign || function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }

const {
  __
} = window.i18n['poi-plugin-item-improvement3']; // 枚举：逻辑使用

const ActionTypes = {
  DEFAULT: 'DEFAULT',
  EXPAND_ALL: 'EXPAND_ALL',
  COLLAPSE_ALL: 'COLLAPSE_ALL' // 显示文本：i18n 使用

};
exports.ActionTypes = ActionTypes;
const ActionLabels = {
  [ActionTypes.DEFAULT]: __('Default'),
  [ActionTypes.EXPAND_ALL]: __('Expand All'),
  [ActionTypes.COLLAPSE_ALL]: __('Collapse All')
};
exports.ActionLabels = ActionLabels;

class ControlPanel extends _react.Component {
  constructor(...args) {
    var _temp;

    return _temp = super(...args), Object.defineProperty(this, "handleAction", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: action => () => {
        this.props.onControlAction(action);
      }
    }), _temp;
  }

  render() {
    const {
      viewMode
    } = this.props;
    const btnStyle = {
      marginRight: '5px'
    };
    const labelStyle = {
      marginRight: '5px',
      marginLeft: '5px',
      paddingTop: '5px',
      width: '60px'
    };
    return _react.default.createElement("div", {
      style: {
        display: 'flex',
        marginBottom: '10px',
        flexDirection: 'column'
      }
    }, _react.default.createElement("div", {
      style: {
        display: 'flex',
        marginBottom: '2px',
        alignItems: 'center'
      }
    }, _react.default.createElement("div", {
      style: _extends({}, labelStyle)
    }, __('Content')), _react.default.createElement(_reactBootstrap.Button, {
      style: _extends({}, btnStyle),
      onClick: this.handleAction(ActionTypes.DEFAULT),
      title: __('Expand only non-empty categories')
    }, ActionLabels[ActionTypes.DEFAULT]), _react.default.createElement(_reactBootstrap.Button, {
      style: _extends({}, btnStyle),
      onClick: this.handleAction(ActionTypes.EXPAND_ALL)
    }, ActionLabels[ActionTypes.EXPAND_ALL]), _react.default.createElement(_reactBootstrap.Button, {
      style: _extends({}, btnStyle),
      onClick: this.handleAction(ActionTypes.COLLAPSE_ALL)
    }, ActionLabels[ActionTypes.COLLAPSE_ALL])), _react.default.createElement("div", {
      style: {
        display: 'flex',
        marginBottom: '2px',
        alignItems: 'center'
      }
    }, _react.default.createElement("div", {
      style: _extends({}, labelStyle)
    }, __('View')), _react.default.createElement(_reactBootstrap.Button, {
      style: _extends({}, btnStyle),
      onClick: this.props.onToggleViewMode,
      active: viewMode
    }, __('View Mode')), viewMode && _react.default.createElement(_reactBootstrap.Button, {
      style: _extends({}, btnStyle),
      onClick: this.props.onExportAsImage
    }, __('Export as Image'))));
  }

}

exports.ControlPanel = ControlPanel;
Object.defineProperty(ControlPanel, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    viewMode: _propTypes.default.bool.isRequired,
    onControlAction: _propTypes.default.func.isRequired,
    onToggleViewMode: _propTypes.default.func.isRequired,
    onExportAsImage: _propTypes.default.func.isRequired // 使用枚举触发操作

  }
});