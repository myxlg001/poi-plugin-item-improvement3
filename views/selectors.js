"use strict";

exports.__esModule = true;
exports.itemHoldingFactory = exports.itemLevelStatFactory = exports.improveItemIdsByDaySelector = exports.improvementDataSelector = exports.baseImprovementDataSelector = exports.equipLevelStatSelector = exports.equipAvailableSelector = exports.starCraftPlanSelector = exports.$shipsSelector = void 0;

var _lodash = _interopRequireDefault(require("lodash"));

var _reselect = require("reselect");

var _selectors = require("views/utils/selectors");

var _utils = require("./starcraft/utils");

var _improvementDataSource = require("./improvement-data-source");

var _improvementData = require("./improvement-data");

var _holdingUtils = require("./holding-utils");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _extends() { _extends = Object.assign || function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }

const localImprovementDataSelector = () => (0, _improvementDataSource.getLocalImprovementData)();

const $shipsSelector = (0, _reselect.createSelector)([_selectors.constSelector], $const => _lodash.default.get($const, '$ships', {}));
exports.$shipsSelector = $shipsSelector;

const localizeResourceName = name => window.i18n.resources.__(name);

const shipNameResolverSelector = (0, _reselect.createSelector)([$shipsSelector], $ships => (0, _improvementData.createShipNameResolver)($ships, localizeResourceName));
const listProjectionSelector = (0, _reselect.createSelector)([localImprovementDataSelector], ({
  list
}) => (0, _improvementData.normalizeListProjection)(list));
const starCraftPlanSelector = (0, _reselect.createSelector)([_selectors.configSelector], config => (0, _utils.normalizeStoredPlans)(_lodash.default.get(config, _utils.keyPlans, {})));
exports.starCraftPlanSelector = starCraftPlanSelector;
const equipAvailableSelector = (0, _reselect.createSelector)([_selectors.equipsSelector], equips => (0, _lodash.default)(equips).filter({
  api_level: 0
}).groupBy('api_slotitem_id').value());
exports.equipAvailableSelector = equipAvailableSelector;
const equipLevelStatSelector = (0, _reselect.createSelector)([_selectors.equipsSelector], equips => (0, _lodash.default)(equips).groupBy('api_slotitem_id').mapValues(items => (0, _lodash.default)(items).map(item => item.api_level || 0).value()).value()); // Detail normalization remains compatible with the legacy anchor ID + Wiki text shape.
// The list summary itself is supplied by the backend list projection.

exports.equipLevelStatSelector = equipLevelStatSelector;
const baseImprovementDataSelector = (0, _reselect.createSelector)([_selectors.constSelector, localImprovementDataSelector, shipNameResolverSelector, listProjectionSelector], ($const, {
  items
}, resolveShipName, listProjection) => (0, _lodash.default)(items).values().map(item => {
  const normalized = (0, _improvementData.buildImprovementItem)(item, _lodash.default.get($const, ['$equips', item.id], {}), resolveShipName);
  return _extends({}, normalized, {
    assistantTextByDay: listProjection.assistantTextByItemId[item.id] || normalized.assistantTextByDay
  });
}).value());
exports.baseImprovementDataSelector = baseImprovementDataSelector;
const improvementDataSelector = (0, _reselect.createSelector)([baseImprovementDataSelector, starCraftPlanSelector, equipLevelStatSelector], (data, plans, levels) => (0, _lodash.default)(data).map(item => {
  const {
    id
  } = item;

  if (!plans[id] || _lodash.default.keys(plans[id]).length === 0) {
    return item;
  }

  const itemLevels = levels[id] || [];
  const isNotFull = (0, _lodash.default)(plans[id]).entries().some(([star, count]) => count > itemLevels.filter(lv => lv >= parseInt(star, 10)).length);
  return _extends({}, item, {
    priority: isNotFull ? 2 : 1
  });
}).value()); // The backend owns the list projection. The selector only exposes its item IDs.

exports.improvementDataSelector = improvementDataSelector;
const improveItemIdsByDaySelector = (0, _reselect.createSelector)([listProjectionSelector], projection => projection.itemIdsByDay);
exports.improveItemIdsByDaySelector = improveItemIdsByDaySelector;

const arrayResultWrapper = selector => (0, _selectors.createDeepCompareArraySelector)(selector, result => result);

const itemLevelStatFactory = _lodash.default.memoize(id => arrayResultWrapper((0, _reselect.createSelector)([equipLevelStatSelector], equipLevels => equipLevels[id] || [])));

exports.itemLevelStatFactory = itemLevelStatFactory;

// 持有数/装备中/改修星/熟练度：与「装备信息」插件同一口径。
const equipInstancesSelector = (0, _reselect.createSelector)([_selectors.equipsSelector], equips => {
  const groups = {};
  for (const key of Object.keys(equips || {})) {
    const item = equips[key];
    if (!item || typeof item.api_slotitem_id !== 'number') continue;
    const id = item.api_slotitem_id;
    (groups[id] || (groups[id] = [])).push(item);
  }
  return groups;
});

const equippedInstanceIdsSelector = (0, _reselect.createSelector)([
  _selectors.shipsSelector,
  state => state && state.info && state.info.airbase,
], (ships, airbase) => {
  const ids = new Set();
  for (const key of Object.keys(ships || {})) {
    const ship = ships[key];
    if (!ship) continue;
    for (const slot of ship.api_slot || []) if (slot > 0) ids.add(slot);
    if (ship.api_slot_ex > 0) ids.add(ship.api_slot_ex);
  }
  for (const squad of airbase || []) {
    for (const plane of (squad && squad.api_plane_info) || []) {
      if (plane && plane.api_slotid > 0) ids.add(plane.api_slotid);
    }
  }
  return ids;
});

const itemHoldingFactory = _lodash.default.memoize(id => (0, _reselect.createSelector)(
  [equipInstancesSelector, equippedInstanceIdsSelector],
  (groups, equippedIds) => (0, _holdingUtils.buildHoldingInfo)(groups[id] || [], equippedIds),
));

exports.itemHoldingFactory = itemHoldingFactory;