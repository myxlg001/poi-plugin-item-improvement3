"use strict";

/*
 * 装备类别分类逻辑，移植自 poi-plugin-item-info v6.0.0 的 index.js（其过滤栏 Filter Setting）。
 * 分类口径与该插件完全一致，保证改修3的类别过滤与「装备信息」插件看到的分组相同。
 *
 * 上游变量对应：
 *   b  -> CATEGORIES（14 大类，每类 details:[{id, equipTypes, name?}]）
 *   ee -> ICON_TYPE_OVERRIDES（夜战机等按 iconType 特判的归类）
 *   S  -> EQUIP_ID_OVERRIDE（按 api_id 特判的归类）
 *   we -> categoryIdOf；Ce -> baseCategoryIdOf
 *
 * 每个可改修装备行 row 含 api_id、api_type=[, , type, iconType]、api_name。
 */

const CATEGORIES = [{
  name: 'Carrier Fighters',
  details: [{ id: 11, equipTypes: [6, 56] }, { id: 12, equipTypes: [82], name: 'Night Fighter' }]
}, {
  name: 'Carrier Bombers',
  details: [{ id: 21, equipTypes: [7, 57] }, { id: 23, equipTypes: [83], name: 'Night Dive Bomber' }, { id: 22, equipTypes: [8, 58] }, { id: 24, equipTypes: [84], name: 'Night Torpedo Bomber' }]
}, {
  name: 'Reconnaissance Aircraft',
  details: [{ id: 31, equipTypes: [10, 85] }, { id: 32, equipTypes: [9, 94] }, { id: 33, equipTypes: [11] }, { id: 35, equipTypes: [25] }, { id: 34, equipTypes: [26, 45, 59], name: 'Other Aircraft' }]
}, {
  name: 'Main Guns',
  details: [{ id: 41, equipTypes: [1] }, { id: 42, equipTypes: [2] }, { id: 43, equipTypes: [3, 38] }]
}, {
  name: 'Shells',
  details: [{ id: 51, equipTypes: [19] }, { id: 52, equipTypes: [18] }, { id: 53, equipTypes: [20, 33], name: 'Fuzes and Flares' }]
}, {
  name: 'Secondary and Anti-Air',
  details: [{ id: 61, equipTypes: [4, 95] }, { id: 62, equipTypes: [81], name: 'High-angle Gun' }, { id: 63, equipTypes: [21] }, { id: 64, equipTypes: [36] }]
}, {
  name: 'Torpedoes',
  details: [{ id: 71, equipTypes: [5] }, { id: 72, equipTypes: [22] }, { id: 73, equipTypes: [32] }]
}, {
  name: 'Anti-Submarine',
  details: [{ id: 81, equipTypes: [14, 40] }, { id: 82, equipTypes: [15] }]
}, {
  name: 'Radars',
  details: [{ id: 91, equipTypes: [12] }, { id: 92, equipTypes: [13, 93] }, { id: 93, equipTypes: [51] }]
}, {
  name: 'Landing and Transport',
  details: [{ id: 101, equipTypes: [24] }, { id: 102, equipTypes: [46] }, { id: 103, equipTypes: [30, 50, 52], name: 'Transport and Ground Units' }]
}, {
  name: 'Personnel and Supplies',
  details: [{ id: 111, equipTypes: [43] }, { id: 112, equipTypes: [23] }, { id: 113, equipTypes: [39] }, { id: 114, equipTypes: [35, 44], name: 'Aviation Personnel and Supply' }]
}, {
  name: 'Land-based Aircraft',
  details: [{ id: 121, equipTypes: [47, 91] }, { id: 122, equipTypes: [48] }, { id: 123, equipTypes: [49, 53, 41], name: 'Land Recon and Large Aircraft' }]
}, {
  name: 'Hull Reinforcement',
  details: [{ id: 131, equipTypes: [17] }, { id: 132, equipTypes: [16, 27, 28] }]
}, {
  name: 'Other',
  details: [{ id: 141, equipTypes: [29, 42] }, { id: 142, equipTypes: [37] }, { id: 143, equipTypes: [54] }, { id: 144, equipTypes: [31, 34], name: 'Facilities' }]
}];

// 夜战机等：按 (iconType, equipTypes 含 type) 特判归类，优先于 api_type[2]。
const ICON_TYPE_OVERRIDES = [
  { equipTypes: [1, 2, 3, 4], iconType: 16, result: 81 },
  { equipTypes: [6, 56], iconType: 45, result: 82 },
  { equipTypes: [7, 57], iconType: 58, result: 83 },
  { equipTypes: [8, 58], iconType: 46, result: 84 },
  { equipTypes: [10], iconType: 50, result: 85 }
];

// 按 api_id 特判的归类（上游 S 表）。
const EQUIP_ID_OVERRIDE = {
  128: 38, 281: 38, 465: 38, 142: 93, 460: 93, 151: 94, 561: 91
};

// 所有 detail id（配置位表用），与上游 E 一致。
const ALL_DETAIL_IDS = CATEGORIES.reduce((acc, c) => acc.concat(c.details.map(d => d.id)), []);

// detail id -> 所属大类 index
const DETAIL_TO_CATEGORY = {};
CATEGORIES.forEach((c, ci) => {
  c.details.forEach((d) => { DETAIL_TO_CATEGORY[d.id] = ci; });
});

// detail id -> equipTypes 映射（上游 Te）
const DETAIL_EQUIP_TYPES = {};
CATEGORIES.forEach((c) => {
  c.details.forEach((d) => { DETAIL_EQUIP_TYPES[d.id] = d.equipTypes; });
});

// equipType -> 属于它的 detail id 列表（上游 Ee 的逆向，用于判断装备归属哪些 detail）
const EQUIP_TYPE_TO_DETAILS = {};
Object.keys(DETAIL_EQUIP_TYPES).forEach((id) => {
  DETAIL_EQUIP_TYPES[id].forEach((et) => {
    if (!EQUIP_TYPE_TO_DETAILS[et]) EQUIP_TYPE_TO_DETAILS[et] = [];
    EQUIP_TYPE_TO_DETAILS[et].push(Number(id));
  });
});

const toInt = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const baseCategoryIdOf = (row) => {
  const id = toInt(row && row.api_id);
  if (EQUIP_ID_OVERRIDE[id] !== undefined) return EQUIP_ID_OVERRIDE[id];
  const apiType = row && Array.isArray(row.api_type) ? row.api_type : [];
  return toInt(apiType[2]);
};

/*
 * 返回装备的归类 equipType（与上游 we(e) 完全一致）。
 * 注意：we 返回的是 equipType 值（1/38/81...），不是 detail.id（41/93...）。
 * 要得到所属 detail，请用 detailIdsOfRow()。
 */
const categoryIdOf = (row) => {
  const apiType = row && Array.isArray(row.api_type) ? row.api_type : [];
  const type = toInt(apiType[2]);
  const iconType = toInt(apiType[3]);
  const override = ICON_TYPE_OVERRIDES.find((o) => o.iconType === iconType && o.equipTypes.indexOf(type) >= 0);
  if (override) return override.result;
  return baseCategoryIdOf(row);
};

// row 归属的 detail id 列表（一个 equipType 可能落在多个 detail 的 equipTypes 中）。
const detailIdsOfRow = (row) => {
  const et = categoryIdOf(row);
  return EQUIP_TYPE_TO_DETAILS[et] ? EQUIP_TYPE_TO_DETAILS[et].slice() : [];
};

// row 归属的大类 index 集合；无法归类返回空数组。
const categoryIndicesOfRow = (row) => {
  const ids = detailIdsOfRow(row);
  const out = [];
  ids.forEach((id) => {
    const ci = DETAIL_TO_CATEGORY[id];
    if (ci !== undefined && out.indexOf(ci) < 0) out.push(ci);
  });
  return out;
};

// 给定 detail id 的勾选状态，判断 row 是否通过过滤。
// 与装备信息插件一致：装备归入其 equipType 对应的 detail，只要这些 detail 中任一被勾选即显示。
// selectedDetailIds 为 null 视为全选；可为 Set/数组/对象(id->bool)。
const rowPassesFilter = (row, selectedDetailIds) => {
  if (!selectedDetailIds) return true;
  const ids = detailIdsOfRow(row);
  if (!ids.length) return true; // 未归类的装备始终显示，避免误隐藏
  const isOn = (id) => {
    if (selectedDetailIds instanceof Set) return selectedDetailIds.has(id);
    if (Array.isArray(selectedDetailIds)) return selectedDetailIds.indexOf(id) >= 0;
    return selectedDetailIds[id] === true;
  };
  return ids.some(isOn);
};

// 把 config 里的位表（detail id -> bool）归一化为完整 ALL_DETAIL_IDS 的布尔对象，缺省 true。
const normalizeDetailSelections = (stored) => {
  const out = {};
  ALL_DETAIL_IDS.forEach((id) => {
    out[id] = (!stored || stored[id] === undefined) ? true : !!stored[id];
  });
  return out;
};

module.exports = {
  CATEGORIES,
  ICON_TYPE_OVERRIDES,
  EQUIP_ID_OVERRIDE,
  ALL_DETAIL_IDS,
  DETAIL_TO_CATEGORY,
  DETAIL_EQUIP_TYPES,
  baseCategoryIdOf,
  categoryIdOf,
  detailIdsOfRow,
  categoryIndicesOfRow,
  rowPassesFilter,
  normalizeDetailSelections
};
