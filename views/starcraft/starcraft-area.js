"use strict";

exports.__esModule = true;
exports.StarcraftArea = void 0;

var _domToImage = _interopRequireDefault(require("dom-to-image"));

var _lodash = _interopRequireDefault(require("lodash"));

var _electron = require("electron");

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactRedux = require("react-redux");

var _createStore = require("views/create-store");

var _fp = _interopRequireDefault(require("lodash/fp"));

var _equiptype = require("./equiptype");

var _equipCategoryView = require("./equip-category-view");

var _controlPanel = require("./control-panel");

var _divider = require("../divider");

var _selectors = require("../selectors");

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _extends() { _extends = Object.assign || function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }

const {
  $
} = window;
window.store = _createStore.store;
$('#fontawesome-css').setAttribute('href', require.resolve('font-awesome/css/font-awesome.css'));

class Starcraft extends _react.Component {
  static prepareAutoCollapse(props) {
    const equipTypeCollapsed = {};
    const {
      equipTypes,
      plans
    } = props;
    Object.keys(equipTypes).forEach(k => {
      const et = equipTypes[k];
      equipTypeCollapsed[k] = !et.equips.some(equip => plans[equip.id]);
    });
    return {
      equipTypeCollapsed
    };
  }

  constructor(props) {
    super();
    Object.defineProperty(this, "handleToggle", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: k => () => {
        this.setState(prevState => {
          const newState = _extends({}, prevState);

          newState.equipTypeCollapsed = _extends({}, prevState.equipTypeCollapsed);
          newState.equipTypeCollapsed[k] = !prevState.equipTypeCollapsed[k];
          return newState;
        });
      }
    });
    Object.defineProperty(this, "handleControlAction", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: action => {
        const {
          equipTypes
        } = this.props;

        if (action === _controlPanel.ActionTypes.DEFAULT) {
          this.setState(Starcraft.prepareAutoCollapse(this.props));
          return;
        }

        if (action === _controlPanel.ActionTypes.EXPAND_ALL || action === _controlPanel.ActionTypes.COLLAPSE_ALL) {
          // 用枚举判断折叠状态
          const collapsed = action === _controlPanel.ActionTypes.COLLAPSE_ALL;
          const equipTypeCollapsed = {};
          Object.keys(equipTypes).forEach(k => {
            equipTypeCollapsed[k] = collapsed;
          });
          this.setState({
            equipTypeCollapsed
          });
          return;
        }

        console.error(`undefined action: ${action}`);
      }
    });
    Object.defineProperty(this, "handleToggleViewMode", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        this.setState({
          viewMode: !this.state.viewMode
        });
      }
    });
    Object.defineProperty(this, "updateRef", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: newRef => {
        this.viewRef = newRef;
      }
    });
    Object.defineProperty(this, "handleRefToImage", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        if (this.viewRef) {
          _domToImage.default.toPng(this.viewRef).then(dataUrl => {
            _electron.remote.getCurrentWebContents().downloadURL(dataUrl);
          });
        }
      }
    });
    this.state = _extends({}, Starcraft.prepareAutoCollapse(props), {
      viewMode: false
    });
    this.viewRef = null;
  }

  componentDidUpdate(prevProps) {
    if (_lodash.default.isEqual(prevProps.plans, this.props.plans) && _lodash.default.isEqual(prevProps.equipTypes, this.props.equipTypes)) {
      return;
    }

    const prevAutoCollapsed = Starcraft.prepareAutoCollapse(prevProps).equipTypeCollapsed;
    const nextAutoCollapsed = Starcraft.prepareAutoCollapse(this.props).equipTypeCollapsed;
    this.setState(prevState => {
      const equipTypeCollapsed = _extends({}, prevState.equipTypeCollapsed);

      let changed = false;
      Object.keys(nextAutoCollapsed).forEach(k => {
        if (!(k in equipTypeCollapsed) || prevAutoCollapsed[k] !== nextAutoCollapsed[k]) {
          equipTypeCollapsed[k] = nextAutoCollapsed[k];
          changed = true;
        }
      });
      Object.keys(equipTypeCollapsed).forEach(k => {
        if (!(k in nextAutoCollapsed)) {
          delete equipTypeCollapsed[k];
          changed = true;
        }
      });
      return changed ? {
        equipTypeCollapsed
      } : null;
    });
  }

  render() {
    const {
      equipTypes,
      plans
    } = this.props;
    const {
      equipTypeCollapsed,
      viewMode
    } = this.state;
    return _react.default.createElement("div", {
      id: "starcraft-root",
      style: {
        margin: '5px 10px 5px 5px'
      }
    }, _react.default.createElement(_controlPanel.ControlPanel, {
      viewMode: viewMode,
      onToggleViewMode: this.handleToggleViewMode,
      onControlAction: this.handleControlAction,
      onExportAsImage: this.handleRefToImage
    }), _react.default.createElement(_divider.Divider, null), _react.default.createElement("div", {
      ref: this.updateRef
    }, Object.keys(equipTypes).map(k => {
      const et = equipTypes[k];
      return _react.default.createElement(_equipCategoryView.EquipCategoryView, {
        viewMode: viewMode,
        key: et.api_id,
        collapsed: Boolean(equipTypeCollapsed[k]),
        onToggle: this.handleToggle(k),
        equipType: et,
        plans: plans
      });
    })));
  }

}

Object.defineProperty(Starcraft, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    $equips: _propTypes.default.object.isRequired,
    equipTypes: _propTypes.default.objectOf(_propTypes.default.shape({
      api_id: _propTypes.default.number.isRequired,
      api_name: _propTypes.default.string.isRequired,
      equips: _propTypes.default.arrayOf(_propTypes.default.object).isRequired
    })).isRequired,
    plans: _propTypes.default.object.isRequired
  }
});
const StarcraftArea = (0, _reactRedux.connect)(state => {
  //sort item by normalType -> detailType -> nameString
  const rawData = (0, _selectors.baseImprovementDataSelector)(state);

  const sortedEquip = _fp.default.flow(_fp.default.sortBy([row => row.api_type[2], row => row.api_type[3], row => row.api_name]))(rawData);

  const mergedEquipTypes = (0, _equiptype.prepareEquipTypeInfo)(sortedEquip, state.const.$equipTypes);
  return {
    equipTypes: mergedEquipTypes,
    plans: (0, _selectors.starCraftPlanSelector)(state),
    $equips: sortedEquip
  };
})(Starcraft);
exports.StarcraftArea = StarcraftArea;