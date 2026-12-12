"use strict";

exports.__esModule = true;
exports.buildHoldingInfo = exports.buildLevelSummary = void 0;

// 改修星文案：0 也显示为 ★0（与「装备信息」插件一致），10 记 ★max。
const starTextOf = lv => (lv >= 10 ? '★max' : `★${lv}`);
const alvTextOf = alv => (alv === 0 ? 'O' : `alv${alv}`);

// 把改修星分组（api_level 数组，或带 api_alv 的实例）汇总成结构化 slots。
// 每个 slot = { key, alv, alvText, level, starText, count }，供蓝色★+白色×渲染。
const summarize = (items) => {
  const list = Array.isArray(items) ? items : [];
  const total = list.length;
  const hasAlv = list.some(item => item && typeof item.api_alv !== 'undefined');
  const buckets = {};

  for (const item of list) {
    if (item == null) continue;
    const rawLv = typeof item === 'number' ? item : item.api_level;
    const level = Math.max(0, Math.min(10, Number(rawLv) || 0));
    const alv = hasAlv && typeof item.api_alv !== 'undefined'
      ? Math.max(0, Math.min(7, Number(item.api_alv) || 0))
      : null;
    const key = alv === null ? `lv:${level}` : `alv:${alv}:lv:${level}`;
    if (!buckets[key]) {
      buckets[key] = {
        key,
        alv,
        alvText: alv === null ? '' : alvTextOf(alv),
        level,
        starText: starTextOf(level),
        count: 0,
      };
    }
    buckets[key].count += 1;
  }

  const slots = Object.keys(buckets)
    .sort((a, b) => {
      const x = buckets[a];
      const y = buckets[b];
      if (x.alv !== y.alv) {
        if (x.alv === null) return -1;
        if (y.alv === null) return 1;
        return x.alv - y.alv;
      }
      return x.level - y.level;
    })
    .map(k => buckets[k]);

  // text 仅用于 title / 兼容：形如「★0 ×22 ★2 ×1」，全无则「无」，不写「持有」。
  const text = total
    ? slots.map(s => `${s.alvText ? s.alvText + ' ' : ''}${s.starText} ×${s.count}`).join(' ')
    : '无';
  return { total, hasAlv, slots, text };
};

// 兼容旧接口：入参是 api_level 数字数组。
const buildLevelSummary = (levels) => summarize(levels);
exports.buildLevelSummary = buildLevelSummary;

/*
 * 与 poi 插件「装备信息」(poi-plugin-item-info) 同口径的持有汇总：
 * - total/equipped/spare 按实例统计（舰船 api_slot / api_slot_ex 与基地航空队算装备中）；
 * - 改修星用 api_level（0 记 ★0，10 记 ★max），熟练度用 api_alv（0 记 O，1~7 记 alvN）；
 * - slots 按 (熟练度, 改修星) 分组，供列表行渲染「蓝色★N + 白色×N」。
 */
const buildHoldingInfo = (instances, equippedIds) => {
  const list = Array.isArray(instances) ? instances : [];
  const equippedSet = equippedIds instanceof Set ? equippedIds : new Set(equippedIds || []);
  const total = list.length;
  const equipped = list.filter(item => equippedSet.has(item && item.api_id)).length;
  const spare = total - equipped;

  const summary = summarize(list);
  return {
    total,
    equipped,
    spare,
    hasLevel: summary.slots.some(s => s.level > 0),
    hasAlv: summary.hasAlv,
    slots: summary.slots,
    text: summary.text,
    title: summary.text,
  };
};
exports.buildHoldingInfo = buildHoldingInfo;
