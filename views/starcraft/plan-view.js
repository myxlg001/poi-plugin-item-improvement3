"use strict";

exports.__esModule = true;
exports.PlanView = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactBootstrap = require("react-bootstrap");

var _utils = require("./utils");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

const {
  __
} = window.i18n['poi-plugin-item-improvement3'];

class PlanView extends _react.Component {
  constructor(...args) {
    var _temp;

    return _temp = super(...args), Object.defineProperty(this, "handleRemove", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        const {
          mstId,
          star
        } = this.props;
        (0, _utils.removeEquipPlan)(mstId, star);
      }
    }), _temp;
  }

  render() {
    const {
      star,
      planCount,
      actualCount,
      viewMode
    } = this.props;
    const done = actualCount >= planCount;
    return _react.default.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        fontSize: '16px'
      }
    }, _react.default.createElement("div", {
      key: "1",
      style: {
        flex: 1
      },
      className: "star-text"
    }, (0, _utils.starText)(star)), _react.default.createElement("div", {
      key: "2",
      style: {
        flex: 1,
        display: 'flex',
        justifyContent: viewMode ? 'flex-end' : 'flex-start'
      }
    }, _react.default.createElement("div", {
      className: done ? 'text-success' : 'text-danger'
    }, actualCount), _react.default.createElement("div", {
      style: {
        marginLeft: '2px'
      }
    }, "/", planCount < 9999 ? planCount : '∞')), !viewMode && _react.default.createElement("div", {
      key: "3"
    }, _react.default.createElement(_reactBootstrap.Button, {
      onClick: this.handleRemove,
      bsStyle: "warning"
    }, __('Remove'))));
  }

}

exports.PlanView = PlanView;
Object.defineProperty(PlanView, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    mstId: _propTypes.default.number.isRequired,
    star: _propTypes.default.number.isRequired,
    planCount: _propTypes.default.number.isRequired,
    actualCount: _propTypes.default.number.isRequired,
    viewMode: _propTypes.default.bool.isRequired
  }
});