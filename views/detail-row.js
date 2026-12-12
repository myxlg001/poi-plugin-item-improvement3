"use strict";

exports.__esModule = true;
exports.DetailRow = void 0;

var _react = _interopRequireDefault(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactBootstrap = require("react-bootstrap");

var _lodash = _interopRequireDefault(require("lodash"));

var _reactRedux = require("react-redux");

var _icon = require("views/components/etc/icon");

var _selectors = require("views/utils/selectors");

var _matRow = require("./mat-row");

var _selectors2 = require("./selectors");

var _improvementData = require("./improvement-data");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

const {
  __
} = window.i18n['poi-plugin-item-improvement3'];
const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const fallbackName = itemId => `#${itemId}`;

const parseItem = ($equips, $useitems, itemId, count, type, useitemAvailable, available) => {
  if (type === 1) {
    return {
      icon: itemId,
      name: _lodash.default.get($useitems, [itemId, 'api_name']) || fallbackName(itemId),
      count,
      id: itemId,
      type: 'useitem',
      available: useitemAvailable[itemId] ? useitemAvailable[itemId].api_count : 0
    };
  }

  return {
    icon: _lodash.default.get($equips, [itemId, 'api_type', 3]) || null,
    name: _lodash.default.get($equips, [itemId, 'api_name']) || fallbackName(itemId),
    count,
    id: itemId,
    type: 'item',
    available: available[itemId] ? available[itemId].length : 0
  };
};

const buildAssistants = assistantList => (assistantList || []).map(assistant => ({
  key: assistant.identity,
  name: assistant.displayText,
  days: assistant.days,
  dayText: assistant.fullWeek ? '' : `(${assistant.days.map(i => __(WEEKDAY[i])).join(' / ')})`
}));

const ImprovementRouteTable = ({
  improvement,
  routeIndex,
  day,
  $equips,
  $useitems,
  useitemAvailable,
  available,
  onJump,
  jumpTargetIds
}) => {
  const {
    stageList = [],
    assistantList = [],
    baseResource = []
  } = improvement;
  if (stageList.length === 0 || assistantList.length === 0) {
    return null;
  }

  const assistants = buildAssistants(assistantList);

  const rows = stageList.map((stage, index, arr) => {
    const items = (stage.consumables || []).map(consumable => parseItem($equips, $useitems, consumable.id, consumable.count, consumable.type, useitemAvailable, available));
    // 改修到特定★数所需的追加素材（新型兵装資材/緊急修理資材/戦闘糧食等），
    // 原网站在消费装备格里单独占一行显示。带 star 字段供 MatRow 前缀「★N」。
    const addMaterials = (stage.addMaterials || []).map(add => Object.assign(
      parseItem($equips, $useitems, add.id, add.count, add.type, useitemAvailable, available),
      { star: add.star }
    ));

    const itemId = _lodash.default.get(stage, 'targetWeapon.id', 0);

    const upgradeInfo = {
      icon: itemId > 0 ? _lodash.default.get($equips, [itemId, 'api_type', 3]) || null : 0,
      id: itemId,
      level: _lodash.default.get(stage, 'targetWeapon.level', 0),
      name: itemId > 0 ? _lodash.default.get($equips, [itemId, 'api_name']) || fallbackName(itemId) : ''
    };
    return _react.default.createElement(_matRow.MatRow, {
      isFirst: index === 0,
      isLast: index === arr.length - 1,
      rowCnt: stageList.length,
      stageText: stage.stageText,
      development: [stage.industryResource[0], stage.industryResource[1]],
      improvement: [stage.industryResource[2], stage.industryResource[3]],
      items: items,
      addMaterials: addMaterials,
      upgrade: upgradeInfo,
      assistants: assistants,
      day: day,
      onJump: onJump,
      jumpTargetIds: jumpTargetIds,
      key: `${improvement.routeId || routeIndex}-${stage.stageText}-${index}`
    });
  });
  const [fuel = 0, ammo = 0, steel = 0, bauxite = 0] = baseResource;
  return _react.default.createElement("div", {
    className: "improvement-route-table",
    key: improvement.routeId || routeIndex
  }, _react.default.createElement(_reactBootstrap.Table, {
    width: "100%",
    bordered: true,
    condensed: true,
    className: "detail-table"
  }, _react.default.createElement("thead", null, _react.default.createElement("tr", null, _react.default.createElement("th", {
    style: {
      width: '20%'
    }
  }), _react.default.createElement("th", {
    style: {
      width: '33%'
    }
  }, _react.default.createElement("span", null, _react.default.createElement(_icon.MaterialIcon, {
    materialId: 1,
    className: "equip-icon"
  }), fuel), _react.default.createElement("span", null, _react.default.createElement(_icon.MaterialIcon, {
    materialId: 2,
    className: "equip-icon"
  }), ammo), _react.default.createElement("span", null, _react.default.createElement(_icon.MaterialIcon, {
    materialId: 3,
    className: "equip-icon"
  }), steel), _react.default.createElement("span", null, _react.default.createElement(_icon.MaterialIcon, {
    materialId: 4,
    className: "equip-icon"
  }), bauxite)), _react.default.createElement("th", {
    style: {
      width: '7%'
    }
  }, _react.default.createElement(_icon.MaterialIcon, {
    materialId: 7,
    className: "equip-icon"
  })), _react.default.createElement("th", {
    style: {
      width: '7%'
    }
  }, _react.default.createElement(_icon.MaterialIcon, {
    materialId: 8,
    className: "equip-icon"
  })), _react.default.createElement("th", {
    style: {
      width: '33%'
    }
  }, __('Equipment')))), _react.default.createElement("tbody", null, rows)));
};

ImprovementRouteTable.propTypes = {
  improvement: _propTypes.default.object.isRequired,
  routeIndex: _propTypes.default.number.isRequired,
  day: _propTypes.default.number.isRequired,
  $equips: _propTypes.default.object.isRequired,
  $useitems: _propTypes.default.object.isRequired,
  useitemAvailable: _propTypes.default.object.isRequired,
  available: _propTypes.default.object.isRequired,
  onJump: _propTypes.default.func,
  jumpTargetIds: _propTypes.default.object
};
const DetailRow = (0, _reactRedux.connect)(state => ({
  $const: (0, _selectors.constSelector)(state) || {},
  useitemAvailable: _lodash.default.get(state, 'info.useitems', {}),
  available: (0, _selectors2.equipAvailableSelector)(state)
}))(({
  row,
  day,
  $const: {
    $equips = {},
    $useitems = {}
  },
  useitemAvailable,
  available,
  onJump,
  jumpTargetIds
}) => {
  const visibleImprovements = (row.improvementList || []).filter(improvement => (0, _improvementData.isImprovementAvailableOnDay)(improvement, day));

  if (visibleImprovements.length === 0) {
    return null;
  }

  return _react.default.createElement("div", {
    className: "improvement-route-list"
  }, visibleImprovements.map((improvement, routeIndex) => _react.default.createElement(ImprovementRouteTable, {
    improvement: improvement,
    routeIndex: routeIndex,
    day: day,
    $equips: $equips,
    $useitems: $useitems,
    useitemAvailable: useitemAvailable,
    available: available,
    onJump: onJump,
    jumpTargetIds: jumpTargetIds,
    key: improvement.routeId || routeIndex
  })));
});
exports.DetailRow = DetailRow;
DetailRow.propTypes = {
  id: _propTypes.default.number.isRequired
};
