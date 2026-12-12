"use strict";

exports.__esModule = true;
exports.isEquipMasterEqual = exports.starText = exports.initFirstPlan = exports.modifyPlans = exports.keyPlans = exports.PLUGIN_KEY = exports.addNewEquipPlan = exports.removeEquipPlans = exports.removeEquipPlan = exports.setEquipPlan = exports.migrateStarcraftPlans = exports.getStarcraftPlans = exports.getRawStarcraftPlans = exports.normalizeStoredPlans = exports.normalizePlans = exports.isValidPlanCount = exports.infinityNum = void 0;

var _lodash = _interopRequireDefault(require("lodash"));

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _extends() { _extends = Object.assign || function (target) { for (var i = 1; i < arguments.length; i++) { var source = arguments[i]; for (var key in source) { if (Object.prototype.hasOwnProperty.call(source, key)) { target[key] = source[key]; } } } return target; }; return _extends.apply(this, arguments); }

const PLUGIN_KEY = 'plugin.poi-plugin-starcraft3';
exports.PLUGIN_KEY = PLUGIN_KEY;
const keyPlans = `${PLUGIN_KEY}.plans`;
exports.keyPlans = keyPlans;
const {
  config
} = window;
const {
  __
} = window.i18n['poi-plugin-item-improvement3'];
const infinityNum = 10000;
exports.infinityNum = infinityNum;

const normalizeNumberKey = value => {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? value : null;
  }

  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return null;
  }

  return parseInt(value, 10);
};

const normalizePlanId = id => {
  const parsed = normalizeNumberKey(id);
  return parsed > 0 ? `${parsed}` : null;
};

const normalizePlanStar = star => {
  const parsed = normalizeNumberKey(star);
  return parsed !== null && parsed >= 0 && parsed <= 10 ? `${parsed}` : null;
};

const normalizePlanCount = count => {
  return Number.isInteger(count) && count > 0 ? count : null;
};

const isValidPlanCount = count => normalizePlanCount(count) !== null;

exports.isValidPlanCount = isValidPlanCount;

const normalizeSinglePlan = (plan, {
  emptyAsDefault = false
} = {}) => {
  if (!_lodash.default.isPlainObject(plan)) {
    return null;
  }

  const normalized = {};
  const stars = Object.keys(plan);

  if (stars.length === 0 && emptyAsDefault) {
    normalized[0] = infinityNum;
    return normalized;
  }

  stars.forEach(star => {
    const starKey = normalizePlanStar(star);
    const count = normalizePlanCount(plan[star]);

    if (starKey && count) {
      normalized[starKey] = count;
    }
  });
  return normalized;
};

const normalizePlans = (plans, options = {}) => {
  const normalized = {};

  if (!_lodash.default.isPlainObject(plans)) {
    return normalized;
  }

  Object.keys(plans || {}).forEach(id => {
    const idKey = normalizePlanId(id);

    if (!idKey) {
      return;
    }

    const plan = normalizeSinglePlan(plans[id], options);

    if (plan && Object.keys(plan).length > 0) {
      normalized[idKey] = plan;
    }
  });
  return normalized;
};

exports.normalizePlans = normalizePlans;

const normalizeStoredPlans = plans => normalizePlans(plans, {
  emptyAsDefault: true
});

exports.normalizeStoredPlans = normalizeStoredPlans;

const getRawStarcraftPlans = () => config.get(keyPlans, {});

exports.getRawStarcraftPlans = getRawStarcraftPlans;

const getStarcraftPlans = () => normalizeStoredPlans(getRawStarcraftPlans());

exports.getStarcraftPlans = getStarcraftPlans;

// 装备改修3：首次启动时把改修2 已设置的改修计划同步过来（只同步一次，之后各自独立）。
const LEGACY_PLANS_KEY = 'plugin.poi-plugin-starcraft.plans';
const MIGRATED_FLAG = 'plugin.poi-plugin-starcraft3.plansSyncedFromV2';
const syncPlansFromV2 = () => {
  if (!config.get(MIGRATED_FLAG, false)) {
    try {
      const legacy = config.get(LEGACY_PLANS_KEY, {});
      const own = config.get(keyPlans, {});
      const hasLegacy = _lodash.default.isPlainObject(legacy) && Object.keys(legacy).length > 0;
      const hasOwn = _lodash.default.isPlainObject(own) && Object.keys(own).length > 0;
      if (hasLegacy && !hasOwn) {
        config.set(keyPlans, normalizeStoredPlans(legacy));
        console.log('[装备改修3] 已从改修2 同步改修计划:', Object.keys(legacy).length, '条');
      }
    } catch (e) {
      console.error('[装备改修3] 同步改修计划失败', e);
    }
    config.set(MIGRATED_FLAG, true);
  }
};
exports.syncPlansFromV2 = syncPlansFromV2;

const migrateStarcraftPlans = () => {
  syncPlansFromV2();
  const rawPlans = getRawStarcraftPlans();
  const normalizedPlans = normalizeStoredPlans(rawPlans);

  if (!_lodash.default.isEqual(rawPlans, normalizedPlans)) {
    config.set(keyPlans, normalizedPlans);
  }

  return normalizedPlans;
};

exports.migrateStarcraftPlans = migrateStarcraftPlans;

const modifyPlans = modify => {
  const oldPlans = getStarcraftPlans();
  const newPlans = normalizePlans(modify(oldPlans));
  config.set(keyPlans, newPlans);
};

exports.modifyPlans = modifyPlans;

const setEquipPlan = (id, star, count) => {
  const planId = normalizePlanId(id);
  const planStar = normalizePlanStar(star);
  const planCount = normalizePlanCount(count);

  if (!planId || !planStar || !planCount) {
    console.error('Invalid equipment plan:', id, star, count);
    return;
  }

  modifyPlans(plans => {
    const newPlans = _extends({}, plans);

    newPlans[planId] = _extends({}, plans[planId] || {});
    newPlans[planId][planStar] = planCount;
    return newPlans;
  });
};

exports.setEquipPlan = setEquipPlan;

const removeEquipPlan = (id, star) => {
  const planId = normalizePlanId(id);
  const planStar = normalizePlanStar(star);

  if (!planId || !planStar) {
    console.error('Invalid equipment plan:', id, star);
    return;
  }

  modifyPlans(plans => {
    if (!plans[planId]) {
      return plans;
    }

    const newPlans = _extends({}, plans);

    newPlans[planId] = _extends({}, plans[planId]);
    delete newPlans[planId][planStar];
    return newPlans;
  });
};

exports.removeEquipPlan = removeEquipPlan;

const removeEquipPlans = id => {
  const planId = normalizePlanId(id);

  if (!planId) {
    console.error('Invalid equipment id:', id);
    return;
  }

  modifyPlans(plans => {
    const newPlans = _extends({}, plans);

    delete newPlans[planId];
    return newPlans;
  });
}; // 新增单个装备计划


exports.removeEquipPlans = removeEquipPlans;

const addNewEquipPlan = id => {
  setEquipPlan(id, 0, infinityNum);
}; // 通用的初始化 plan 第一条记录


exports.addNewEquipPlan = addNewEquipPlan;

const initFirstPlan = (plans, id) => {
  const planId = normalizePlanId(id);

  if (!planId) {
    return plans;
  }

  plans[planId] = normalizeSinglePlan(plans[planId]);

  if (!plans[planId]) {
    plans[planId] = {};
  }

  if (Object.keys(plans[planId]).length === 0) {
    plans[planId][0] = infinityNum;
  }

  return plans;
};

exports.initFirstPlan = initFirstPlan;

const starText = star => star === 0 ? __('Owned') : star === 10 ? '★+max' : `★+${star}`;

exports.starText = starText;

const simplifyEquips = $equips => {
  const ret = {};
  Object.keys($equips).map(k => {
    const {
      api_type,
      api_name,
      api_id
    } = $equips[k];
    ret[k] = {
      api_type,
      api_name,
      api_id
    };
  });
  return ret;
};

const isEquipMasterEqual = (a, b) => _lodash.default.isEqual(simplifyEquips(a), simplifyEquips(b));

exports.isEquipMasterEqual = isEquipMasterEqual;