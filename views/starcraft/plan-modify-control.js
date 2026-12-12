"use strict";

exports.__esModule = true;
exports.PlanModifyControl = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactFontawesome = _interopRequireDefault(require("react-fontawesome"));

var _lodash = _interopRequireDefault(require("lodash"));

var _reactBootstrap = require("react-bootstrap");

var _reactNumericInput = _interopRequireDefault(require("react-numeric-input"));

var _utils = require("./utils");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

const {
  __
} = window.i18n['poi-plugin-item-improvement3']; // props:
// - plans: star to plan count

class PlanModifyControl extends _react.Component {
  constructor() {
    super();
    Object.defineProperty(this, "getCurrentAction", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        const {
          star,
          planCount,
          isInfinity
        } = this.state;
        const oldPlanCount = this.props.plans[star];
        const shouldRemove = planCount === 0 && !isInfinity;

        if (!isInfinity && !shouldRemove && !(0, _utils.isValidPlanCount)(planCount)) {
          return 'invalid';
        }

        if (oldPlanCount) {
          // we are editing an existing one
          return shouldRemove ? 'remove' : 'modify';
        } else {
          // we are creating a new one
          return shouldRemove ? 'invalid' : 'add';
        }
      }
    });
    Object.defineProperty(this, "handleChangeStar", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: e => {
        const star = parseInt(e.target.value, 10);
        this.setState({
          star
        });
      }
    });
    Object.defineProperty(this, "handleChangeCount", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: valAsNum => {
        // note that 'valAsNum' could be 'null'
        this.setState({
          planCount: valAsNum
        });
      }
    });
    Object.defineProperty(this, "handleAction", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: (action, {
        star,
        planCount,
        isInfinity
      }) => () => {
        if (action === 'invalid') return;
        const mstId = this.props.mstId;

        if (action === 'add' || action === 'modify') {
          (0, _utils.setEquipPlan)(mstId, star, isInfinity ? _utils.infinityNum : planCount);
          return;
        }

        if (action === 'remove') {
          (0, _utils.removeEquipPlan)(mstId, star);
          return;
        }

        console.error(`undefined action: ${action}`);
      }
    });
    this.state = {
      star: 0,
      planCount: 1,
      isInfinity: true
    };
  } // The button action depends on current state


  render() {
    const action = this.getCurrentAction();
    const [faIcon, btnStyle, btnText] = action === 'add' ? ['plus', 'primary', 'Add'] : action === 'remove' ? ['minus', 'warning', 'Remove'] : action === 'modify' ? ['pencil', 'success', 'Modify'] : action === 'invalid' ? ['ban', 'danger', 'Invalid'] : console.error(`invalid action: ${action}`);
    const checkboxText = 'Infinity';
    return _react.default.createElement("div", {
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: '50px'
      }
    }, _react.default.createElement(_reactFontawesome.default, {
      style: {
        marginRight: '10px',
        maxWidth: '100px'
      },
      name: faIcon
    }), _react.default.createElement(_reactBootstrap.FormControl, {
      value: this.state.star,
      onChange: this.handleChangeStar,
      style: {
        flex: 1,
        marginRight: '10px',
        maxWidth: '100px'
      },
      componentClass: "select"
    }, _lodash.default.range(0, 10 + 1).map(star => _react.default.createElement("option", {
      key: star,
      value: star
    }, (0, _utils.starText)(star)))), _react.default.createElement("div", {
      style: {
        flex: 1,
        marginRight: '10px',
        maxWidth: '100px'
      }
    }, _react.default.createElement(_reactNumericInput.default, {
      onChange: this.handleChangeCount,
      min: 0,
      disabled: this.state.isInfinity,
      value: this.state.planCount,
      className: "form-control"
    })), _react.default.createElement("div", {
      style: {
        flex: 1,
        marginRight: '10px',
        maxWidth: '100px',
        display: 'flex',
        alignItems: 'center'
      }
    }, _react.default.createElement(_reactBootstrap.Checkbox, {
      checked: this.state.isInfinity,
      onChange: () => this.setState({
        isInfinity: !this.state.isInfinity
      })
    }, __(checkboxText))), _react.default.createElement(_reactBootstrap.Button, {
      style: {
        width: '25%',
        maxWidth: '100px'
      },
      disabled: action === 'invalid',
      onClick: this.handleAction(action, this.state),
      bsStyle: btnStyle
    }, __(btnText)));
  }

}

exports.PlanModifyControl = PlanModifyControl;
Object.defineProperty(PlanModifyControl, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    mstId: _propTypes.default.number.isRequired,
    plans: _propTypes.default.object.isRequired
  }
});