"use strict";

/*
 * 装备开发反查。
 *
 * 算法口径与「kc-development-tools」（SkywalkerJi/kc-development-tools，
 * GPL-3.0）上游 core 完全一致：
 *   computeRecipes = 遍历 开发池名 × 池型(1..3) → 兼容池(舰ID 超集)
 *                    → 合并出货率 → deriveRecipes → evaluateRecipe → sortResults
 * 出货率是「该池实际权重百分比」（整数，合计 100），不是条件概率；
 * 失败率 = 100 - 目标出货率 - 当前资源下可出的其它装备权重。
 */
exports.__esModule = true;
exports.createEngine = exports.setShipNames = exports.recipesForEquip = exports.allEquipIds = exports.describePool = exports.computeFormulas = exports.describeCondition = void 0;

const POOLS = require('../data/DevelopmentPool.json');
const MASTER = require('../data/dev-master.json');
const CTYPE = require('../data/ctype.json');

const SHIPS = MASTER.ships || {};       // id -> {name, ctype, stype, afterid}
const EQUIPS = MASTER.equips || {};     // id -> {name, broken, types}

// 与上游 core/types.ts ShipType 枚举逐位对齐，不能按直觉重排。
const STYPE_CODE = {
  NULL: 0, DE: 1, DD: 2, CL: 3, CLT: 4, CA: 5, CAV: 6, CVL: 7, FBB: 8, BB: 9,
  BBV: 10, CV: 11, '超弩級戦艦': 12, SS: 13, SSV: 14, 敌AO: 15, AV: 16,
  LHA: 17, CVB: 18, AR: 19, AS: 20, CT: 21, AO: 22,
};

const SHIP_TYPE_LABEL = {
  BB: '战列舰', FBB: '高速战列舰', CV: '航母', CVB: '装甲航母', CVL: '轻航母',
  BBV: '航空战列舰', CA: '重巡', CAV: '航空巡洋舰', CL: '轻巡', CLT: '雷巡',
  DD: '驱逐舰', DE: '海防舰', SS: '潜艇', SSV: '潜水空母', AV: '水上机母舰',
  LHA: '扬陆舰', AR: '工作舰', AS: '潜水母舰', CT: '训练舰', AO: '补给舰',
};

const EQUIP_96_LAND_ATTACKER = 168;
const RECIPE_96 = { 0: 240, 1: 260, 3: 250 };
const PLAYER_SHIP_LIMIT = 1500;

const labelOfStype = code => SHIP_TYPE_LABEL[code] || code;

function translateResourceName(name) {
  try {
    if (window && window.i18n && window.i18n.resources && typeof window.i18n.resources.__ === 'function') {
      return window.i18n.resources.__(name);
    }
  } catch (e) { /* 无 i18n 时直接用原名 */ }
  return name;
}

/** 同型舰链：照搬上游 core/sameShipList.ts 的两段式算法（链头优先、环取最大 id 起）。 */
function buildShipTables(master) {
  const ships = master.ships || {};
  const order = Array.isArray(master.order) && master.order.length
    ? master.order
    : Object.keys(ships).map(Number).sort((a, b) => a - b);

  const list = new Map();
  for (const id of order) {
    if (id < PLAYER_SHIP_LIMIT && ships[id]) list.set(id, ships[id]);
  }

  const processed = new Set();
  const chains = [];
  const successors = new Set();
  for (const ship of list.values()) {
    if (ship.afterid) successors.add(ship.afterid);
  }

  const walk = (id, chain, visited) => {
    if (visited.has(id) || processed.has(id)) return;
    chain.ids.push(id);
    visited.add(id);
    processed.add(id);
    const ship = list.get(id);
    if (ship && ship.afterid && list.has(ship.afterid)) walk(ship.afterid, chain, visited);
  };

  for (const id of list.keys()) {
    if (successors.has(id) || processed.has(id)) continue;
    const chain = { ids: [] };
    walk(id, chain, new Set());
    chains.push(chain);
  }

  const findCycle = (start) => {
    const seen = [];
    const seenSet = new Set();
    let current = start;
    while (current && list.has(current)) {
      if (seenSet.has(current)) return seen;
      seen.push(current);
      seenSet.add(current);
      current = Number(list.get(current).afterid) || 0;
    }
    return [];
  };

  let remaining = [...list.keys()].filter(id => !processed.has(id));
  while (remaining.length) {
    const cycle = findCycle(remaining[0]);
    if (!cycle.length) break; // 数据异常时保底退出，不让 UI 卡死
    const head = Math.max(...cycle);
    const chain = { ids: [] };
    const cycleSet = new Set(cycle);
    const walkCycle = (id, visited) => {
      if (visited.has(id) || !cycleSet.has(id)) return;
      chain.ids.push(id);
      visited.add(id);
      processed.add(id);
      const ship = list.get(id);
      const next = Number(ship && ship.afterid) || 0;
      if (next && cycleSet.has(next)) walkCycle(next, visited);
    };
    walkCycle(head, new Set());
    chains.push(chain);
    cycle.forEach(id => processed.add(id));
    remaining = [...list.keys()].filter(id => !processed.has(id));
  }

  const byShip = {};
  for (const chain of chains) for (const id of chain.ids) if (!(id in byShip)) byShip[id] = chain;

  const getIDs = (names, exact) => {
    const out = [];
    if (!Array.isArray(names) || !list.size) return out;
    if (exact) {
      for (const id of order) if (id < PLAYER_SHIP_LIMIT && ships[id] && names.includes(ships[id].name)) out.push(id);
      return out;
    }
    for (const name of names) {
      const hit = order.find(id => id < PLAYER_SHIP_LIMIT && ships[id] && ships[id].name === name);
      if (hit === undefined) return out; // 与上游一致：查不到立即返回已收集部分
      const chain = byShip[hit];
      if (!chain) continue;
      let started = false;
      for (const id of chain.ids) {
        if (id === hit) { out.push(id); started = true; }
        else if (started) out.push(id);
      }
    }
    return out;
  };

  return { ships, order, chains, byShip, getIDs };
}

/** 把原始开发池展开成可用于兼容判定的池（舰ID / 舰ID集 / descriptor）。 */
function initPools(pools, tables, ctype) {
  const ctypeByName = {};
  for (const [id, name] of Object.entries(ctype || {})) ctypeByName[name] = Number(id);

  return (pools || []).map(raw => {
    const pool = Object.assign({}, raw, { 舰ID: [...(raw.舰ID || [])] });
    const descriptor = {
      stypes: [...(raw.舰种 || [])],
      ctypes: (raw.舰型 || []).map(t => {
        const n = Number(t);
        return Number.isNaN(n) ? t : n;
      }),
      shipNames: [...(raw.舰名 || [])],
      excludeShipIds: [...(raw.不包含舰ID || [])],
      shipIds: [...(raw.舰ID || [])],
      minResources: raw.最低资源 ? [...raw.最低资源] : undefined,
    };

    if (raw.舰种) {
      const wanted = [];
      for (const name of raw.舰种) {
        const v = STYPE_CODE[name];
        if (typeof v === 'number') wanted.push(v);
      }
      for (const id of tables.order) {
        const ship = tables.ships[id];
        if (id < PLAYER_SHIP_LIMIT && ship && wanted.includes(ship.stype)) pool.舰ID.push(id);
      }
    }

    if (raw.舰型) {
      const wanted = [];
      for (const t of raw.舰型) {
        const n = Number(t);
        if (!Number.isNaN(n)) wanted.push(n);
        else if (ctypeByName[t] !== undefined) wanted.push(ctypeByName[t]);
      }
      for (const id of tables.order) {
        const ship = tables.ships[id];
        if (id < PLAYER_SHIP_LIMIT && ship && wanted.includes(ship.ctype)) pool.舰ID.push(id);
      }
    }

    if (raw.舰名) pool.舰ID.push(...tables.getIDs(raw.舰名, false));
    if (raw.不包含舰ID) {
      for (const id of raw.不包含舰ID) {
        const idx = pool.舰ID.indexOf(id);
        if (idx !== -1) pool.舰ID.splice(idx, 1);
      }
    }

    pool.descriptor = descriptor;
    pool.舰ID集 = new Set(pool.舰ID);
    return pool;
  });
}

function findCompatiblePools(pools, basePool, poolType) {
  const baseIds = basePool.舰ID集;
  return pools.filter(p => {
    if (Math.abs(p.开发池ID) !== poolType) return false;
    for (const id of baseIds) if (!p.舰ID集.has(id)) return false;
    return true;
  });
}

function mergeDropRates(compatible, has168) {
  const out = new Map();
  for (const p of compatible) {
    if (!p.出货率) continue;
    if (has168 || p.开发池ID > 0) {
      for (const [k, v] of Object.entries(p.出货率)) {
        const id = Number(k);
        out.set(id, (out.get(id) || 0) + v);
      }
    } else {
      for (const k of Object.keys(p.出货率)) {
        const id = Number(k);
        if (!out.has(id)) out.set(id, 0);
      }
    }
  }
  return out;
}

function poolAdmits(rates, targets) {
  return targets.every(id => (rates.get(id) || 0) > 0);
}

/** 由目标装备反推最省资源的配方（与上游 deriveRecipes 逐步一致）。 */
function deriveRecipes(poolType, targets, equipList) {
  const base = [10, 10, 10, 10];
  if (targets.includes(EQUIP_96_LAND_ATTACKER)) {
    for (const [i, v] of Object.entries(RECIPE_96)) base[Number(i)] = v;
  }
  for (const id of targets) {
    const eq = equipList[id];
    if (!eq) continue;
    for (let i = 0; i < 4; i++) base[i] = Math.max(base[i], (eq.broken[i] || 0) * 10);
  }
  if (poolType === 1) {
    const r = [...base];
    if (r[3] <= r[0]) r[3] = r[0] + 1;
    if (r[3] <= r[1]) r[3] = r[1] + 1;
    if (r[3] <= r[2]) r[3] = r[2] + 1;
    return [r];
  }
  if (poolType === 2) {
    const r = [...base];
    if (r[1] <= r[0]) r[1] = r[0] + 1;
    if (r[1] <= r[2]) r[1] = r[2] + 1;
    if (r[1] < r[3]) r[1] = r[3];
    return [r];
  }
  const oilDominant = base[0] >= base[1] && base[0] >= base[3];
  const steelDominant = base[2] >= base[1] && base[2] >= base[3];
  if (oilDominant || steelDominant) return [[...base]];
  const byOil = [...base];
  if (byOil[0] < byOil[1]) byOil[0] = byOil[1];
  if (byOil[0] < byOil[3]) byOil[0] = byOil[3];
  const bySteel = [...base];
  if (bySteel[2] < bySteel[1]) bySteel[2] = bySteel[1];
  if (bySteel[2] < bySteel[3]) bySteel[2] = bySteel[3];
  return [byOil, bySteel];
}

function evaluateRecipe(poolName, poolType, recipe, rates, targets, equipList) {
  let targetRate = 0;
  let otherRate = 0;
  const targetSet = new Set(targets);
  for (const [id, rate] of rates) {
    if (targetSet.has(id)) { targetRate += rate; continue; }
    const eq = equipList[id];
    if (!eq) continue;
    let affordable = true;
    for (let i = 0; i < 4; i++) {
      if (recipe[i] < (eq.broken[i] || 0) * 10) { affordable = false; break; }
    }
    if (affordable) otherRate += rate;
  }
  return {
    name: poolName,
    poolId: poolType,
    poolType,
    formula: [...recipe],
    total: recipe.reduce((a, b) => a + b, 0),
    hitRate: targetRate,
    otherRate,
    failRate: 100 - targetRate - otherRate,
  };
}

function sortResults(results) {
  return [...results].sort((a, b) => {
    if (a.hitRate !== b.hitRate) return b.hitRate - a.hitRate;
    if (Math.abs(a.total - b.total) > 1) return a.total - b.total;
    return b.failRate - a.failRate;
  });
}

/**
 * 秘书舰条件文本。raw 舰ID 用当前游戏母数据（或运行时注入的 $ships）解析成舰名。
 */
function describeCondition(pool, ctx, tables, resolveName) {
  if (!pool) return '任意秘书舰';
  const d = pool.descriptor || pool;
  const parts = [];

  const types = [];
  for (const code of d.stypes || []) types.push(labelOfStype(code));
  for (const ct of d.ctypes || []) types.push(CTYPE[String(ct)] || `舰型${ct}`);
  if (types.length) parts.push(types.join('、'));

  if (Array.isArray(d.shipNames) && d.shipNames.length) {
    const names = d.shipNames.map(name => {
      const ids = tables.getIDs([name], true);
      const resolved = ids.length ? resolveName(ids[0]) : null;
      return resolved || name;
    });
    parts.push(names.join(' / '));
  }

  if (Array.isArray(d.excludeShipIds) && d.excludeShipIds.length) {
    const names = d.excludeShipIds.map(id => {
      const name = resolveName(id);
      return name || `#${id}`;
    });
    parts.push(`排除 ${names.join('、')}`);
  }

  if (Array.isArray(d.shipIds) && d.shipIds.length) {
    const names = d.shipIds.map(id => {
      const name = resolveName(id);
      return name || `#${id}`;
    });
    parts.push(`限定 ${names.join('、')}`);
  }

  return parts.join('　') || '任意秘书舰';
}

function createEngine(options) {
  const poolsOption = (options && options.pools) || POOLS;
  const master = (options && options.master) || MASTER;
  const ctype = (options && options.ctype) || CTYPE;
  const tables = buildShipTables(master);
  const pools = initPools(poolsOption, tables, ctype);
  const equipList = master.equips || {};
  const shipNameMap = options && options.shipNames;
  const resolveName = (id) => {
    const fromGame = shipNameMap && shipNameMap[id] && shipNameMap[id].api_name;
    if (fromGame) return translateResourceName(fromGame);
    const alias = master.nameAliases && master.nameAliases[id];
    if (alias) return translateResourceName(alias);
    const ship = tables.ships[id];
    return ship && ship.name ? ship.name : null;
  };

  let recipesCache = {};
  let allIds = null;

  const describePool = (pool) => ({
    name: (pool && (pool['开发池名称'] || pool.name)) || '',
    poolId: pool && (pool['开发池ID'] !== undefined ? pool['开发池ID'] : pool.poolId),
    condition: describeCondition(pool, null, tables, resolveName),
    minResource: pool && (pool['最低资源'] || pool.minResource || null),
  });

  const computeRecipes = (targets) => {
    if (!targets.length) return [];
    const has168 = targets.includes(EQUIP_96_LAND_ATTACKER);
    const existPool = [];
    const seen = new Set();
    for (const p of pools) {
      if (p.开发池ID < 0 || p.最低资源) continue;
      if (seen.has(p.开发池名称)) continue;
      seen.add(p.开发池名称);
      existPool.push(p.开发池名称);
    }
    const out = [];
    for (const name of existPool) {
      for (let t = 1; t <= 3; t++) {
        const base = pools.find(p => p.开发池名称 === name && p.开发池ID === t);
        if (!base) continue;
        const compatible = findCompatiblePools(pools, base, t);
        const rates = mergeDropRates(compatible, has168);
        if (!poolAdmits(rates, targets)) continue;
        for (const recipe of deriveRecipes(t, targets, equipList)) {
          out.push(Object.assign({ condition: describeCondition(base, null, tables, resolveName) },
            evaluateRecipe(name, t, recipe, rates, targets, equipList)));
        }
      }
    }
    return sortResults(out);
  };

  const computeFormulas = (ids) => {
    const targets = (ids || []).map(Number).filter(id => equipList[id]);
    if (!targets.length) return [];
    const flat = computeRecipes(targets);
    const grouped = [];
    const index = new Map();
    for (const r of flat) {
      const key = `${r.name}#${r.poolType}`;
      let group = index.get(key);
      if (!group) {
        const base = pools.find(p => p.开发池名称 === r.name && p.开发池ID === r.poolType);
        group = Object.assign({}, describePool(base), {
          poolType: r.poolType,
          formulas: [],
          best: null,
        });
        index.set(key, group);
        grouped.push(group);
      }
      const formula = {
        formula: r.formula,
        total: r.total,
        hitRate: r.hitRate,
        otherRate: r.otherRate,
        failRate: r.failRate,
      };
      group.formulas.push(formula);
      if (!group.best) group.best = formula;
    }
    return grouped;
  };

  const recipesForEquip = (id) => {
    const key = String(id);
    if (recipesCache[key]) return recipesCache[key];
    const eq = equipList[Number(id)];
    if (!eq) return [];
    const flat = computeRecipes([Number(id)]).map(r => ({
      name: r.name,
      poolId: r.poolId,
      poolType: r.poolType,
      condition: r.condition,
      minResource: (() => {
        const base = pools.find(p => p.开发池名称 === r.name && p.开发池ID === r.poolType);
        return base && base.最低资源 ? [...base.最低资源] : null;
      })(),
      formula: r.formula,
      total: r.total,
      hitRate: r.hitRate,
      failRate: r.failRate,
      rate: r.hitRate,
      totalRate: r.hitRate + r.otherRate,
    }));
    recipesCache[key] = flat;
    return flat;
  };

  const allEquipIds = () => {
    if (allIds) return allIds;
    const set = new Set();
    for (const p of pools) {
      for (const [id] of Object.entries(p.出货率 || {})) set.add(Number(id));
    }
    allIds = [...set].sort((a, b) => a - b);
    return allIds;
  };

  return {
    describeCondition: (pool) => describeCondition(pool, null, tables, resolveName),
    describePool,
    computeFormulas,
    computeRecipes,
    recipesForEquip,
    allEquipIds,
    tables,
    pools,
    invalidateCache: () => { recipesCache = {}; allIds = null; },
  };
}
exports.createEngine = createEngine;

// 默认引擎：poi 运行时把 $ships 注入后，秘书舰条件里的裸舰 ID 会变成舰名。
// mat-row 的 tooltip 不经过开发查询页，所以这里也直接兜底读一次 poi store。
const gameShips = () => {
  try {
    const mod = require('views/create-store');
    const state = mod && mod.store && typeof mod.store.getState === 'function' ? mod.store.getState() : null;
    return state && state.const && state.const.$ships ? state.const.$ships : null;
  } catch (e) {
    return null; // Node 测试环境没有 poi 运行时
  }
};

let defaultEngine = createEngine({ shipNames: gameShips() });
let currentShipNames = null;

const ensureEngine = () => {
  const ships = currentShipNames || gameShips();
  if (ships !== defaultEngine.shipNamesRef) {
    defaultEngine = createEngine({ shipNames: ships });
    defaultEngine.shipNamesRef = ships;
  }
  return defaultEngine;
};
defaultEngine.shipNamesRef = currentShipNames || gameShips();

const setShipNames = ($ships) => {
  if ($ships === currentShipNames) return false;
  currentShipNames = $ships || null;
  ensureEngine();
  return true;
};
exports.setShipNames = setShipNames;

exports.describeCondition = pool => ensureEngine().describeCondition(pool);
exports.describePool = pool => ensureEngine().describePool(pool);
exports.computeFormulas = ids => ensureEngine().computeFormulas(ids);
exports.recipesForEquip = id => ensureEngine().recipesForEquip(id);
exports.allEquipIds = () => ensureEngine().allEquipIds();
