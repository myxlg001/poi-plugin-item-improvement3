"use strict";

exports.__esModule = true;
exports.EquipListView = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactBootstrap = require("react-bootstrap");

var _lodash = _interopRequireDefault(require("lodash"));

var _equipView = require("./equip-view");

var _addNewEquipView = require("./add-new-equip-view");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

function _extends() { _extends = Object.assign || function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }

class EquipListView extends _react.Component {
  shouldComponentUpdate(nextProps) {
    return this.props.viewMode !== nextProps.viewMode || !_lodash.default.isEqual(this.props.equips, nextProps.equips) || !_lodash.default.isEqual(this.props.plans, nextProps.plans);
  }

  render() {
    const {
      equips,
      plans,
      viewMode
    } = this.props;
    const equipList = [];
    const equipListNoPlan = [];
    equips.forEach(e => {
      if (plans[e.id]) {
        equipList.push(_extends({}, e, {
          plans: plans[e.id]
        }));
      } else {
        equipListNoPlan.push(e);
      }
    });
    return _react.default.createElement(_reactBootstrap.ListGroup, {
      style: {
        marginBottom: 0
      }
    }, equipList.map(e => _react.default.createElement(_reactBootstrap.ListGroupItem, {
      style: {
        padding: 0
      },
      key: e.id
    }, _react.default.createElement(_equipView.EquipView, {
      viewMode: viewMode,
      mstId: e.id // 保持原始mstId
      ,
      name: e.name,
      iconId: e.iconId,
      plans: plans[e.id] // 单独传入对应的计划

    }))), !viewMode && equipListNoPlan.length > 0 && _react.default.createElement(_reactBootstrap.ListGroupItem, {
      style: {
        padding: 0
      },
      key: "noplan"
    }, _react.default.createElement(_addNewEquipView.AddNewEquipView, {
      equips: equipListNoPlan
    })));
  }

}

exports.EquipListView = EquipListView;
Object.defineProperty(EquipListView, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    viewMode: _propTypes.default.bool.isRequired,
    equips: _propTypes.default.arrayOf(_propTypes.default.shape({
      id: _propTypes.default.number.isRequired,
      name: _propTypes.default.string.isRequired,
      iconId: _propTypes.default.number.isRequired
    })).isRequired,
    plans: _propTypes.default.object.isRequired // 保留，用于判断哪些有计划

  }
});