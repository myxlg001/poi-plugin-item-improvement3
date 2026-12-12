"use strict";

exports.__esModule = true;
exports.normalizeListProjection = exports.listViewIndexForDay = exports.buildImprovementItem = exports.buildAssistantTextByDay = exports.isImprovementAvailableOnDay = exports.isAssistantAvailableOnDay = exports.normalizeImprovement = exports.normalizeAssistant = exports.createShipNameResolver = exports.normalizeShipIds = exports.normalizeWeek = void 0;

var _lodash = _interopRequireDefault(require("lodash"));

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _extends() { _extends = Object.assign || function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }

const WEEKDAY_COUNT = 7;

const ALL_DAYS = _lodash.default.range(WEEKDAY_COUNT);

const SUMMARY_DAYS = ALL_DAYS.concat(-1);
const DEFAULT_NAME_SEPARATOR = ' / ';

const normalizePositiveInteger = value => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const normalizeText = value => typeof value === 'string' ? value.trim() : '';

const normalizeWeek = week => ALL_DAYS.map(day => Boolean((week || [])[day]));

exports.normalizeWeek = normalizeWeek;

const normalizeShipIds = shipWeek => {
  const rawIds = shipWeek.shipIds || shipWeek.ids || shipWeek.id || [];
  const values = Array.isArray(rawIds) ? rawIds : [rawIds];
  return (0, _lodash.default)(values).map(normalizePositiveInteger).filter(id => id !== null).uniq().value();
};

exports.normalizeShipIds = normalizeShipIds;

const isExplicitlyResolved = shipWeek => shipWeek.idsComplete === true || shipWeek.resolved === true;

const isSingleIdTextExact = (sourceText, ships) => ships.length === 1 && sourceText === ships[0].canonicalName;

const createShipNameResolver = ($ships = {}, localizeName = name => name) => shipId => {
  const ship = $ships[shipId] || {};
  const canonicalName = normalizeText(ship.api_name);
  const localizedName = canonicalName ? normalizeText(localizeName(canonicalName)) : '';
  return {
    id: shipId,
    canonicalName: canonicalName || null,
    displayName: localizedName || canonicalName || `#${shipId}`,
    found: Boolean(canonicalName)
  };
};

exports.createShipNameResolver = createShipNameResolver;

const normalizeAssistant = (shipWeek = {}, resolveShipName) => {
  const shipIds = normalizeShipIds(shipWeek);
  const ships = shipIds.map(resolveShipName);
  const sourceText = normalizeText(shipWeek.rawText || shipWeek.text);
  const canonicalText = ships.map(ship => ship.canonicalName || `#${ship.id}`).join(DEFAULT_NAME_SEPARATOR);
  const localText = ships.map(ship => ship.displayName).join(DEFAULT_NAME_SEPARATOR);
  const idsComplete = isExplicitlyResolved(shipWeek) || shipIds.length > 1 || !sourceText || isSingleIdTextExact(sourceText, ships);
  const displayText = idsComplete && localText ? localText : sourceText || localText;
  const week = normalizeWeek(shipWeek.week);
  const days = ALL_DAYS.filter(day => week[day]);
  const identity = idsComplete && shipIds.length > 0 ? `ids:${shipIds.join(',')}` : `source:${sourceText || shipIds.join(',')}`;
  return {
    source: shipWeek,
    sourceText,
    imgKey: normalizeText(shipWeek.imgKey),
    weekKind: normalizeText(shipWeek.weekKind) || 'kind1',
    shipIds,
    ships,
    canonicalText,
    localText,
    displayText,
    idsComplete,
    week,
    days,
    fullWeek: days.length === WEEKDAY_COUNT,
    identity
  };
};

exports.normalizeAssistant = normalizeAssistant;

const normalizeImprovement = (improvement = {}, resolveShipName) => _extends({}, improvement, {
  assistantList: (improvement.shipWeekList || []).map(shipWeek => normalizeAssistant(shipWeek, resolveShipName))
});

exports.normalizeImprovement = normalizeImprovement;

const isAssistantAvailableOnDay = (assistant, day) => day === -1 || Boolean((assistant.week || [])[day]);

exports.isAssistantAvailableOnDay = isAssistantAvailableOnDay;

const isImprovementAvailableOnDay = (improvement, day) => (improvement.assistantList || []).some(assistant => isAssistantAvailableOnDay(assistant, day));

exports.isImprovementAvailableOnDay = isImprovementAvailableOnDay;

const buildAssistantTextByDay = improvementList => (0, _lodash.default)(SUMMARY_DAYS).map(day => {
  const text = (0, _lodash.default)(improvementList || []).flatMap(improvement => improvement.assistantList || []).filter(assistant => isAssistantAvailableOnDay(assistant, day)).uniqBy('identity').map('displayText').filter(Boolean).join(DEFAULT_NAME_SEPARATOR);
  return [day, text];
}).fromPairs().value();

exports.buildAssistantTextByDay = buildAssistantTextByDay;

const buildImprovementItem = (item = {}, equip = {}, resolveShipName) => {
  const improvementList = (item.improvementList || []).map(improvement => normalizeImprovement(improvement, resolveShipName));
  return _extends({}, equip, item, {
    improvementList,
    priority: 0,
    assistantTextByDay: buildAssistantTextByDay(improvementList)
  });
};

exports.buildImprovementItem = buildImprovementItem;

const listViewIndexForDay = day => day === -1 ? 0 : day + 1;

exports.listViewIndexForDay = listViewIndexForDay;

const normalizeListProjection = (listData = {}) => {
  const views = Array.isArray(listData.data) ? listData.data : [];
  const itemIdsByDay = {};
  const assistantTextByItemId = {};
  SUMMARY_DAYS.forEach(day => {
    const viewIndex = listViewIndexForDay(day);
    const rows = Array.isArray(views[viewIndex]) ? views[viewIndex] : [];
    itemIdsByDay[day] = [];
    rows.forEach(row => {
      const itemId = normalizePositiveInteger(row && row[0]);
      const assistantTexts = row && Array.isArray(row[1]) ? row[1] : [];

      if (itemId === null) {
        return;
      }

      itemIdsByDay[day].push(itemId);

      if (!assistantTextByItemId[itemId]) {
        assistantTextByItemId[itemId] = {};
      }

      assistantTextByItemId[itemId][day] = assistantTexts.map(normalizeText).filter(Boolean).join(DEFAULT_NAME_SEPARATOR);
    });
  });
  return {
    metadata: listData.metadata || null,
    itemIdsByDay,
    assistantTextByItemId
  };
};

exports.normalizeListProjection = normalizeListProjection;