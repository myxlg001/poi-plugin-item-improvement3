"use strict";

/*
 * 装备图标悬停属性提示：移植自 poi「装备信息」插件
 * (poi-plugin-item-info/views/table/row.tsx + poi 主程序
 *  views/components/ship/slotitems-data.js 的 getItemData)。
 * 数据字段与显示口径保持一致：只列非零属性，射程用四档文案，
 * 陆地用攻击机(api_type[2]===48)的命中/回避改用对爆/迎击。
 */

exports.__esModule = true;
exports.getItemData = void 0;

var _i18next = _interopRequireDefault(require("views/env-parts/i18next"));

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

const types = {
  api_taik: 'HP',
  api_souk: 'Armor',
  api_houg: 'Firepower',
  api_raig: 'Torpedo',
  api_soku: 'Speed',
  api_baku: 'Bombing',
  api_tyku: 'AA',
  api_tais: 'ASW',
  api_houm: 'Accuracy',
  api_houk: 'Evasion',
  api_saku: 'LOS',
  api_luck: 'Luck',
  api_leng: 'Range',
};

const landbaseFighterTypes = {
  api_houm: 'Anti-Bomber',
  api_houk: 'Interception',
};

const RANGE_LABELS = ['Short', 'Medium', 'Long', 'Very Long'];

const isSlotItemKey = key => key in types;

const getItemData = (slotitem) => {
  if (!slotitem || typeof slotitem !== 'object') return [];
  const data = [];
  for (const type of Object.keys(types)) {
    if (!isSlotItemKey(type)) continue;
    const val = slotitem[type];
    if (val == null || val === 0) continue;
    const label = _i18next.default.t(`data:${types[type]}`);
    if (type === 'api_leng') {
      const rangeLabel = RANGE_LABELS[val - 1];
      const rangeText = rangeLabel ? _i18next.default.t(`data:${rangeLabel}`) : String(val);
      data.push(`${label} ${rangeText}`);
    } else if (slotitem.api_type && slotitem.api_type[2] === 48 && (type === 'api_houk' || type === 'api_houm') && val > 0) {
      data.push(`${_i18next.default.t('data:' + landbaseFighterTypes[type])} +${val}`);
    } else if (val > 0) {
      data.push(`${label} +${val}`);
    } else {
      data.push(`${label} ${val}`);
    }
  }
  return data;
};

exports.getItemData = getItemData;
