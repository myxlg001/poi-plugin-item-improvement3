"use strict";

/*
 * akashi-parser.js
 * 从 https://akashi-list.me/ 的 HTML 解析改修表数据。
 * 纯逻辑模块：接收 HTML 字符串，不发起网络请求、不读写文件。
 * DOM 解析优先用宿主（Electron 渲染进程）自带的 DOMParser；
 * Node 测试可注入一个兼容 { parseFromString(html, 'text/html') } 的解析器（jsdom）。
 */

exports.__esModule = true;
exports.parseMainPage = parseMainPage;
exports.parseDetailPage = parseDetailPage;
exports.buildDataPackage = buildDataPackage;
exports.makeMasterResolver = makeMasterResolver;
exports.setDomParser = setDomParser;

let injectedParser = null;

function setDomParser(parser) {
  injectedParser = parser || null;
}

function docFromHtml(html) {
  if (injectedParser && typeof injectedParser.parseFromString === 'function') {
    return injectedParser.parseFromString(html, 'text/html');
  }
  const Parser = (typeof DOMParser !== 'undefined' ? DOMParser : null) ||
    (typeof window !== 'undefined' && window.DOMParser ? window.DOMParser : null);
  if (!Parser) {
    throw new Error('DOMParser unavailable: 需要在 Electron 渲染进程运行或注入解析器');
  }
  return new Parser().parseFromString(html, 'text/html');
}

function normalize(text) {
  return String(text || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

// 「二番艦指定」标题里的舰名经常和二番舰表里的名字写法不一致：
//   - 标题「榛名改二」 vs 表里「榛名改二(乙/丙不可)」——括号注释
//   - 标题「吹雪改二」 vs 表里「吹雪改二(改三/護不可)」
//   - 标题拆成「伊勢・伊勢改二」 vs 表里合并成一个条目「伊勢・伊勢改二」
//   - 标题「日本艦」是统称，表里没有同名条目，需要按非外国舰展开
// 用精确名匹配会把这些舰丢掉，甚至触发回退整张表（二号舰乱用）。
// 这里统一做「去括号注释 + 拆合并名 + 统称展开」的匹配。
const helperBaseName = (text) => normalize(text)
  .replace(/[（(][^）)]*[）)]/g, '')
  .replace(/[\s\u3000]/g, '');

const helperAliases = (text) => {
  const base = helperBaseName(text);
  return [base, ...base.split(/[・・、,，]/).filter(Boolean)];
};

const isJapaneseHelper = (text) => !/[A-Za-z]/.test(helperBaseName(text));

// 给定一组「二番艦指定」名字，返回 shipWeekList 里对应的条目（按表顺序、去重）。
function matchHelperWeeks(helperNames, shipWeekList) {
  const result = [];
  const seen = new Set();
  for (const name of helperNames || []) {
    let hits;
    if (normalize(name) === '日本艦') {
      // 源站用「日本艦」统称所有日本舰，外国舰（含罗马字名 / kind2）不算。
      hits = shipWeekList.filter(sw => isJapaneseHelper(sw.text) && sw.weekKind !== 'kind2');
    } else {
      const aliases = helperAliases(name);
      hits = shipWeekList.filter(sw => {
        const swAliases = helperAliases(sw.text);
        return aliases.some(a => a && swAliases.includes(a));
      });
    }
    for (const sw of hits) {
      if (seen.has(sw.text)) continue;
      seen.add(sw.text);
      result.push(sw);
    }
  }
  return result;
}
exports.matchHelperWeeks = matchHelperWeeks;

function parsePair(text) {
  const parts = normalize(text).split('/');
  if (parts.length !== 2) return [0, 0];
  return parts.map((part) => {
    const n = Number(normalize(part));
    return Number.isFinite(n) ? n : 0;
  });
}

function parseStageText(raw) {
  const s = normalize(raw);
  if (!s || s === 'MAX') return '';
  const m = s.match(/(\d+)\s*[～~-]\s*(\d+)/);
  if (m) return `★${m[1]}~★${m[2]}`;
  if (/^\d+$/.test(s)) return `★${s}`;
  return s;
}

function parseCount(text) {
  const all = String(text || '').match(/\d+/g) || [];
  return all.length ? Number(all[all.length - 1]) : 0;
}

function parseConsumables(cell, useitemByName) {
  const out = [];
  const figures = Array.from(cell.querySelectorAll('.icon-item'));
  if (figures.length) {
    for (const fig of figures) {
      const link = fig.closest('a[data-wid]');
      let id = 0;
      let type = 0;
      if (link) {
        id = Number(String(link.getAttribute('data-wid')).replace(/^w/, '') || 0);
      } else {
        const img = fig.querySelector('img[alt], img[title]');
        const itemName = normalize(img && (img.getAttribute('alt') || img.getAttribute('title')));
        if (itemName) {
          id = useitemByName[itemName] || 0;
          type = 1;
        } else {
          const titleMatch = normalize(fig.getAttribute('title')).match(/^(\d+):/);
          if (titleMatch) id = Number(titleMatch[1]);
        }
      }
      const count = parseCount(fig.textContent);
      if (id > 0 && count > 0) out.push({ id, count, type });
    }
    return out;
  }
  const link = cell.querySelector('a[data-wid]');
  let id = link ? Number(String(link.getAttribute('data-wid')).replace(/^w/, '')) : 0;
  if (!id) {
    const m = String(cell.className || '').match(/\bw(\d+)\b/);
    if (m) id = Number(m[1]);
  }
  const count = parseCount(cell.textContent);
  if (id > 0 && count > 0) out.push({ id, count, type: 0 });
  return out;
}

function parseMainPage(html) {
  const doc = docFromHtml(html);
  const section = doc.getElementById('weapon-remodel');
  if (!section) throw new Error('主页缺少 #weapon-remodel');
  const cards = Array.from(section.children).filter((el) => el.classList && el.classList.contains('weapon'));
  const items = [];
  for (const card of cards) {
    if (!card.querySelector('.remodelkit')) continue;
    const id = Number(String(card.id).replace(/^w/, ''));
    if (!Number.isFinite(id)) continue;
    const altEl = card.querySelector('img[alt]');
    const name = normalize(String(altEl ? altEl.getAttribute('alt') : '').replace(/^\d+:\s*/, ''));
    const supports = [];
    for (const support of card.querySelectorAll('.support-ship')) {
      const spanList = support.querySelector('.weeks');
      if (!spanList) continue;
      const week = Array.from(spanList.querySelectorAll('span')).map((span) => span.classList.contains('enable'));
      const img = support.querySelector('img[data-src]');
      const m = img ? String(img.getAttribute('data-src')).match(/s(\d+[a-z]?)\.png/i) : null;
      if (!m) continue;
      supports.push({ imgKey: m[1], week });
    }
    items.push({ id, name, supports });
  }
  return items;
}

// 解析「改修必要資材」表里独占一行的追加素材（.add-material），
// 例如甲標的丙型 ★7 新型兵装資材×1 / ★8 新型兵装資材×1 / ★9 緊急修理資材×3。
// 该行只有 1 个 colspan=3 的 td（上一行 th rowspan=2），所以主 stage 循环会因
// tds.length < 3 跳过它。这里单独解析并挂到紧邻的上一个 stage。
function parseAddMaterials(cell, useitemByName) {
  const wrap = cell.querySelector('.add-material') || cell;
  const out = [];
  let star = 0;
  for (const child of Array.from(wrap.children)) {
    const txt = normalize(child.textContent);
    const m = txt.match(/★\s*(\d+)/);
    if (m && !child.querySelector('a')) {
      star = Number(m[1]);
      continue;
    }
    const link = child.tagName === 'A' ? child : child.querySelector('a[title], a[data-wid]');
    if (!link || !star) continue;
    const count = parseCount(txt);
    const wid = link.getAttribute('data-wid');
    if (wid) {
      // 装备类追加素材（如 戦闘糧食 w145、秋刀魚の缶詰 w150）
      const id = Number(String(wid).replace(/^w/, '')) || 0;
      // title 形如「145: 戦闘糧食」，去掉编号前缀，显示时只留装备名。
      const equipName = normalize(link.getAttribute('title') || '').replace(/^\d+:\s*/, '');
      if (id > 0 && count > 0) out.push({ star, id, count, type: 0, name: equipName });
      continue;
    }
    const name = normalize(link.getAttribute('title') || '');
    const id = useitemByName[name] || 0;
    if (id > 0 && count > 0) out.push({ star, id, count, type: 1, name });
  }
  return out;
}

function parseDetailPage(html, item, useitemByName) {
  const doc = docFromHtml(html);
  const nameEl = doc.querySelector('.name .wname');
  const name = nameEl ? normalize(nameEl.textContent) : item.name;
  // 同一装备可能有并列的改修表（如 w121 94式高射装置：秋月组进化路线 + 摩耶改二路线）。
  // 每张表与所在 detail-row 的二番艦表配对，各成一条独立路线。
  const tableRows = Array.from(doc.querySelectorAll('.detail-row'))
    .map(row => ({
      table: row.querySelector('.resource-table:not(.consume-table) table'),
      shipTable: row.querySelector('.support-ship-table'),
    }))
    .filter(x => x.table);
  const primary = tableRows[0];
  const table = primary && primary.table;
  if (!table) throw new Error(`detail w${item.id}: 找不到改修资源表`);
  const resourceOf = (cls) => {
    const el = table.querySelector(`.ri-${cls}`);
    const n = el ? Number(normalize(el.textContent)) : 0;
    return Number.isFinite(n) ? n : 0;
  };
  const baseResource = ['fuel', 'ammo', 'steel', 'bauxite'].map(resourceOf);
  const rows = Array.from(table.querySelectorAll('tr'));
  const stageList = [];
  // 原网站用独占一行的「二番艦指定 …」给紧随其后的阶段指定二番艦。
  // 不能把详情页 support-ship-table 的全部二番艦平摊给每个阶段，否则就是「二号舰乱用」。
  let currentHelperNames = null;
  let currentHelperKind = null;
  const shipNames = [];
  // 详情页 .support-ship-table 才是二番艦的完整权威列表（主页 card 只挂一部分，
  // 其余藏在「他担当艦Click先で表示」折叠里）。这里连同星期一起保留。
  const detailSupports = [];
  let genericWeek = null;
  const shipTable = primary.shipTable || doc.querySelector('.support-ship-table');
  if (shipTable) {
    for (const support of shipTable.querySelectorAll('.support-ship')) {
      const img = support.querySelector('img[data-src]');
      const m = img ? String(img.getAttribute('data-src')).match(/s(\d+[a-z]?)\.png/i) : null;
      const weeksEl = support.querySelector('.weeks');
      const week = weeksEl
        ? Array.from(weeksEl.querySelectorAll('span')).map((span) => span.classList.contains('enable'))
        : null;
      const weekKind = weeksEl && weeksEl.classList.contains('kind3')
        ? 'kind3'
        : (weeksEl && weeksEl.classList.contains('kind2') ? 'kind2' : 'kind1');
      const clone = support.cloneNode(true);
      const weekEl = clone.querySelector('.weeks');
      if (weekEl) weekEl.remove();
      const shipName = normalize(clone.textContent);
      if (m && shipName) {
        shipNames.push({ imgKey: m[1], name: shipName });
        detailSupports.push({ imgKey: m[1], name: shipName, week, weekKind });
      } else if (!m && (!shipName || shipName === '-')) {
        genericWeek = week;
      }
    }
  }
  let special = false;
  let upgraded = false;
  for (let i = 0; i < rows.length; i += 1) {
    const tr = rows[i];
    if (tr.classList.contains('upgrade')) continue;
    // 独占一行的追加素材（★7/★8/★9 新型兵装資材等）：无 TH，挂在上一行 stage 之后。
    const addWrap = tr.querySelector('.add-material');
    if (addWrap) {
      if (stageList.length) {
        const add = parseAddMaterials(addWrap, useitemByName);
        if (add.length) {
          const prev = stageList[stageList.length - 1];
          prev.addMaterials = (prev.addMaterials || []).concat(add);
        }
      }
      continue;
    }
    const th = Array.from(tr.children).find((el) => el.tagName === 'TH');
    if (!th) continue;
    const thText = normalize(th.textContent);
    // 这类行带 class="title"，必须在通用 title 跳过之前拦下。
    if (/^二番艦指定/.test(thText)) {
      currentHelperNames = thText.replace(/^二番艦指定\s*/, '')
        .split(/[・、,，]/).map(normalize).filter(Boolean);
      currentHelperKind = /kind3/.test(th.className) ? 'kind3'
        : (/kind2/.test(th.className) ? 'kind2' : 'kind1');
      continue;
    }
    if (th.classList.contains('title') || thText === '★') continue;
    const tds = Array.from(tr.children).filter((el) => el.tagName === 'TD');
    if (tds.length < 3) continue;
    const devKit = parsePair(tds[0].textContent);
    const remodelKit = parsePair(tds[1].textContent);
    if (!devKit[0] && !devKit[1] && !remodelKit[0] && !remodelKit[1]) continue;
    const cell = tds[2];
    if (cell.querySelector('.sub')) special = true;
    const stageText = parseStageText(thText);
    const isUpgrade = /MAX/i.test(thText);
    let targetWeapon = { id: 0, level: 0 };
    if (isUpgrade) {
      upgraded = true;
      const next = rows[i + 1];
      const link = next && next.classList.contains('upgrade') ? next.querySelector('a[data-wid]') : null;
      if (link) {
        targetWeapon = {
          id: Number(String(link.getAttribute('data-wid')).replace(/^w/, '') || 0),
          level: Number((normalize(link.textContent).match(/★(\d+)/) || [0, 0])[1])
        };
      }
    }
    stageList.push({
      stageText,
      industryResource: [devKit[0], devKit[1], remodelKit[0], remodelKit[1]],
      targetWeapon,
      consumables: parseConsumables(cell, useitemByName),
      helperNames: currentHelperNames ? currentHelperNames.slice() : null,
      helperKind: currentHelperKind
    });
  }
  return {
    id: item.id, name, baseResource, stageList, shipNames, detailSupports,
    genericWeek, special, upgraded, tableCount: tableRows.length,
  };
}


/*
 * 解析一张详情页里的所有并列改修表，每张表返回一个独立 info。
 * 与 parseDetailPage 共用同一套行解析口径（二番艦指定/追加素材/进化段），
 * 但每张表只取所在 detail-row 的二番艦表，避免把别的表/路线的舰摊进来。
 * 单表装备返回长度 1 的数组，结构与 parseDetailPage 一致。
 */
function parseDetailTables(html, item, useitemByName) {
  const doc = docFromHtml(html);
  const nameEl = doc.querySelector('.name .wname');
  const pageName = nameEl ? normalize(nameEl.textContent) : item.name;
  const contexts = Array.from(doc.querySelectorAll('.detail-row'))
    .map(row => ({
      table: row.querySelector('.resource-table:not(.consume-table) table'),
      shipTable: row.querySelector('.support-ship-table'),
    }))
    .filter(x => x.table);
  if (!contexts.length) return [];
  return contexts.map((ctx) => {
    const table = ctx.table;
    const resourceOf = (cls) => {
      const el = table.querySelector(`.ri-${cls}`);
      const n = el ? Number(normalize(el.textContent)) : 0;
      return Number.isFinite(n) ? n : 0;
    };
    const baseResource = ['fuel', 'ammo', 'steel', 'bauxite'].map(resourceOf);
    const rows = Array.from(table.querySelectorAll('tr'));
    const stageList = [];
    let currentHelperNames = null;
    let currentHelperKind = null;
    const shipNames = [];
    const detailSupports = [];
    let genericWeek = null;
    const shipTable = ctx.shipTable;
    if (shipTable) {
      for (const support of shipTable.querySelectorAll('.support-ship')) {
        const img = support.querySelector('img[data-src]');
        const m = img ? String(img.getAttribute('data-src')).match(/s(\d+[a-z]?)\.png/i) : null;
        const weeksEl = support.querySelector('.weeks');
        const week = weeksEl
          ? Array.from(weeksEl.querySelectorAll('span')).map((span) => span.classList.contains('enable'))
          : null;
        const weekKind = weeksEl && weeksEl.classList.contains('kind3')
          ? 'kind3'
          : (weeksEl && weeksEl.classList.contains('kind2') ? 'kind2' : 'kind1');
        const clone = support.cloneNode(true);
        const weekEl = clone.querySelector('.weeks');
        if (weekEl) weekEl.remove();
        const shipName = normalize(clone.textContent);
        if (m && shipName) {
          shipNames.push({ imgKey: m[1], name: shipName });
          detailSupports.push({ imgKey: m[1], name: shipName, week, weekKind });
        } else if (!m && (!shipName || shipName === '-')) {
          genericWeek = week;
        }
      }
    }
    let special = false;
    let upgraded = false;
    for (let i = 0; i < rows.length; i += 1) {
      const tr = rows[i];
      if (tr.classList.contains('upgrade')) continue;
      const addWrap = tr.querySelector('.add-material');
      if (addWrap) {
        if (stageList.length) {
          const add = parseAddMaterials(addWrap, useitemByName);
          if (add.length) {
            const prev = stageList[stageList.length - 1];
            prev.addMaterials = (prev.addMaterials || []).concat(add);
          }
        }
        continue;
      }
      const th = Array.from(tr.children).find((el) => el.tagName === 'TH');
      if (!th) continue;
      const thText = normalize(th.textContent);
      if (/^二番艦指定/.test(thText)) {
        currentHelperNames = thText.replace(/^二番艦指定\s*/, '')
          .split(/[・、,，]/).map(normalize).filter(Boolean);
        currentHelperKind = /kind3/.test(th.className) ? 'kind3'
          : (/kind2/.test(th.className) ? 'kind2' : 'kind1');
        continue;
      }
      if (th.classList.contains('title') || thText === '★') continue;
      const tds = Array.from(tr.children).filter((el) => el.tagName === 'TD');
      if (tds.length < 3) continue;
      const devKit = parsePair(tds[0].textContent);
      const remodelKit = parsePair(tds[1].textContent);
      if (!devKit[0] && !devKit[1] && !remodelKit[0] && !remodelKit[1]) continue;
      const cell = tds[2];
      if (cell.querySelector('.sub')) special = true;
      const stageText = parseStageText(thText);
      const isUpgrade = /MAX/i.test(thText);
      let targetWeapon = { id: 0, level: 0 };
      if (isUpgrade) {
        upgraded = true;
        const next = rows[i + 1];
        const link = next && next.classList.contains('upgrade') ? next.querySelector('a[data-wid]') : null;
        if (link) {
          targetWeapon = {
            id: Number(String(link.getAttribute('data-wid')).replace(/^w/, '') || 0),
            level: Number((normalize(link.textContent).match(/★(\d+)/) || [0, 0])[1])
          };
        }
      }
      stageList.push({
        stageText,
        industryResource: [devKit[0], devKit[1], remodelKit[0], remodelKit[1]],
        targetWeapon,
        consumables: parseConsumables(cell, useitemByName),
        helperNames: currentHelperNames ? currentHelperNames.slice() : null,
        helperKind: currentHelperKind
      });
    }
    return {
      id: item.id, name: pageName, baseResource, stageList,
      shipNames, detailSupports, genericWeek, special, upgraded,
    };
  });
}
exports.parseDetailTables = parseDetailTables;

function makeMasterResolver(masterMap, cachedById) {
  const useitemByName = masterMap.useitemByName || {};
  const nameToIds = masterMap.nameToIds || {};
  const after = masterMap.after || {};
  const cachedNameToId = masterMap.cachedNameToId || {};
  const cached = cachedById || new Map();

  const cachedShipNames = {};
  for (const item of cached.values()) {
    for (const imp of item.improvementList || []) {
      for (const sw of imp.shipWeekList || []) {
        const key = normalize(sw.text);
        if (sw.id && sw.id[0] && !cachedShipNames[key]) cachedShipNames[key] = sw.id[0];
      }
    }
  }

  const resolveShipId = (name) => {
    const key = normalize(name);
    if (cachedShipNames[key]) return cachedShipNames[key];
    if (cachedNameToId[key]) return cachedNameToId[key];
    const ids = nameToIds[key] || [];
    return ids.length ? ids[0] : 0;
  };

  const chainOfShip = (id) => {
    const chain = [];
    let cur = Number(id);
    while (cur > 0 && after[cur] !== undefined && !chain.includes(cur) && chain.length < 20) {
      chain.push(cur);
      const next = Number(after[cur] || 0);
      if (next === cur || next <= 0) break;
      cur = next;
    }
    return chain;
  };

  return { useitemByName, resolveShipId, chainOfShip };
}

function buildShipWeekList(weeks, chainOfShip) {
  return weeks.map((w) => {
    const anchor = w.id || 0;
    return {
      id: anchor ? [anchor] : [],
      text: w.name,
      week: w.week,
      imgKey: w.imgKey || '',
      weekKind: w.weekKind || 'kind1',
      shipIdList: anchor ? chainOfShip(anchor) : [],
      anchorShipIds: anchor ? [anchor] : [],
      parseStatus: 'resolved'
    };
  });
}

function assistantByDay(shipWeekList, chainOfShip) {
  const result = [];
  for (const day of [-1, 0, 1, 2, 3, 4, 5, 6]) {
    const ids = [];
    for (const sw of shipWeekList) {
      if (day !== -1 && !sw.week[day]) continue;
      for (const id of chainOfShip(sw.id[0] || 0)) {
        if (!ids.includes(id)) ids.push(id);
      }
    }
    result.push(ids.length ? ids : null);
  }
  return result;
}

// 一个装备的资材表可能被多段「二番艦指定」切成多条独立进化路线
// （如 w063 B型改二：夕立改二/綾波改二/江風改二 → C型改二；狭霧 → B型改四）。
// 这些段的二番艦、进化目标都不同，必须拆成多条 improvement，不能合并成一条共用混表。
// 拆分依据：每个带 helperNames 的 MAX 进化阶段开一条路线；其前的普通阶段（★0~★5/★6~★9）
// 归到第一条路线。返回 null 表示不需要拆分（单段 / 无指定）。
function splitHelperRoutes(info, shipWeekList, chainOfShip) {
  const stages = info.stageList || [];
  const helperStages = stages.filter(stage => (stage.helperNames || []).length);
  if (helperStages.length < 2) return null;

  const generalStages = stages.filter(stage => !(stage.helperNames || []).length);
  const attachWeeks = (stage) => {
    const named = matchHelperWeeks(stage.helperNames, shipWeekList);
    return named.length ? Object.assign({}, stage, { shipWeekList: named }) : stage;
  };

  return helperStages.map((upgradeStage, index) => {
    const namedWeeks = matchHelperWeeks(upgradeStage.helperNames, shipWeekList);
    // 严格口径：指定了二番艦却一个都没匹配上时不回退整张表——那会把别人的
    // 二番艦摊进来（「二号舰乱用」）。宁可该段二番艦为空，也不平摊。
    const routeWeeks = namedWeeks.length ? namedWeeks : [];
    const routeStages = (index === 0 ? generalStages.map(attachWeeks) : [])
      .concat([attachWeeks(upgradeStage)]);
    const crypto = require('crypto');
    const basis = JSON.stringify([info.baseResource, routeStages, routeWeeks.map(sw => [sw.text, sw.week])]);
    return {
      baseResource: info.baseResource,
      stageList: routeStages,
      shipWeekList: routeWeeks,
      assistantShipIdsByDay: assistantByDay(routeWeeks, chainOfShip),
      routeId: `default:all:${crypto.createHash('sha1').update(basis).digest('hex').slice(0, 12)}`,
      routeType: 'default'
    };
  });
}

function routeIdOf(improvement) {
  const crypto = require('crypto');
  const basis = JSON.stringify([
    improvement.baseResource,
    improvement.stageList,
    improvement.shipWeekList.map((sw) => [sw.text, sw.week])
  ]);
  return `default:all:${crypto.createHash('sha1').update(basis).digest('hex').slice(0, 12)}`;
}

/*
 * 生成完整数据包内容（不落盘）。
 * 入参：
 *   items        parseMainPage 的结果
 *   details      parseDetailPage 的结果数组（与 items 等长）
 *   resolver     makeMasterResolver 的结果
 *   cachedById   旧 detail.nedb 按 id 的 Map（保留特殊路线）
 *   baseManifest 数据包 manifest 模板
 *   generatedAt  ISO 时间字符串
 * 返回 { detailLines, list, manifest }。
 */
function weeksForInfo(info, imageNameMap, resolveShipId) {
  const weeks = [];
  const detailSupports = (info && info.detailSupports && info.detailSupports.length)
    ? info.detailSupports
    : null;
  if (detailSupports) {
    for (const support of detailSupports) {
      const name = support.name || imageNameMap.get(support.imgKey);
      if (!name || !support.week) continue;
      weeks.push({ name, id: resolveShipId(name), week: support.week, imgKey: support.imgKey, weekKind: support.weekKind });
    }
  }
  return weeks;
}

function buildDataPackage({ items, details, resolver, cachedById, baseManifest, generatedAt }) {
  const crypto = require('crypto');
  const { resolveShipId, chainOfShip } = resolver;

  const imageNameMap = new Map();
  for (const info of details) {
    for (const entry of info.shipNames || []) {
      if (!imageNameMap.has(entry.imgKey)) imageNameMap.set(entry.imgKey, entry.name);
    }
  }

  // 多表装备（如 w121）的每张表都要单独解析，逐表产出一条路线。
  // 单表装备仍用传入的 details[i]，保证零退化。
  const enriched = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const info = details[i];
    const weeks = [];
    // 优先用详情页二番艦表（完整且带星期）；缺失时回退主页 card supports。
    const detailSupports = (info && info.detailSupports && info.detailSupports.length)
      ? info.detailSupports
      : null;
    if (detailSupports) {
      for (const support of detailSupports) {
        const name = support.name || imageNameMap.get(support.imgKey);
        if (!name || !support.week) continue;
        weeks.push({ name, id: resolveShipId(name), week: support.week, imgKey: support.imgKey, weekKind: support.weekKind });
      }
    } else {
      if (!item.supports.length && info && info.genericWeek) {
        weeks.push({ name: '', id: 0, week: info.genericWeek });
      }
      for (const support of item.supports) {
        const name = imageNameMap.get(support.imgKey);
        if (!name) continue;
        weeks.push({ name, id: resolveShipId(name), week: support.week });
      }
    }
    enriched.push({ item, info, weeks });
  }

  const detailLines = [];
  const listByView = Array.from({ length: 8 }, () => []);
  let specialCount = 0;
  let noShipCount = 0;
  // 刷新对账：记录走缓存兜底（多表/special/单段指定）且未由本次解析完全覆盖的装备。
  // 目的不是改数据，而是把「源站已变、但被旧缓存冻结」的装备显式列出来。
  const audit = [];
  for (const { item, info, weeks } of enriched) {
    const shipWeekList = buildShipWeekList(weeks, chainOfShip);
    if (!shipWeekList.length) noShipCount += 1;
    // 把「二番艦指定」解析出的名字映射回带星期/舰 ID 的 shipWeekList，
    // 只挂到对应阶段；没有指定的阶段留空，由全局 list 视图口径处理。
    const stageList = (info.stageList || []).map(stage => {
      const named = matchHelperWeeks(stage.helperNames, shipWeekList);
      return named.length ? Object.assign({}, stage, { shipWeekList: named }) : stage;
    });
    const freshImprovement = {
      baseResource: info.baseResource,
      stageList,
      shipWeekList,
      assistantShipIdsByDay: assistantByDay(shipWeekList, chainOfShip),
      routeId: routeIdOf({ baseResource: info.baseResource, stageList: info.stageList, shipWeekList }),
      routeType: 'default'
    };
    const splitRoutes = splitHelperRoutes(info, shipWeekList, chainOfShip);
    const cached = cachedById.get(item.id);
    let improvementList;
    if (info.tables && info.tables.length > 1) {
      // 并列多表装备（如 w121）：每张表各成一条路线，二番艦只取本表的表。
      // 表数变化即可自动增删路线，不再依赖缓存；缓存仅用于补 shipId/星期别名。
      specialCount += 1;
      improvementList = info.tables.map((tbl) => {
        const tblWeeks = buildShipWeekList(weeksForInfo(tbl, imageNameMap, resolveShipId), chainOfShip);
        const tblStages = (tbl.stageList || []).map(stage => {
          const named = matchHelperWeeks(stage.helperNames, tblWeeks);
          return named.length ? Object.assign({}, stage, { shipWeekList: named }) : stage;
        });
        return {
          baseResource: tbl.baseResource,
          stageList: tblStages,
          shipWeekList: tblWeeks,
          assistantShipIdsByDay: assistantByDay(tblWeeks, chainOfShip),
          routeId: `default:all:${crypto.createHash('sha1').update(JSON.stringify([tbl.baseResource, tbl.stageList, tblWeeks.map(sw => [sw.text, sw.week])])).digest('hex').slice(0, 12)}`,
          routeType: 'default',
        };
      });
    } else if (splitRoutes) {
      // 多段「二番艦指定」：按段拆成独立路线（如 B型改二），不能被缓存的单路线结构覆盖。
      improvementList = splitRoutes;
    } else if (info.special || (cached && (cached.improvementList || []).length > 1)) {
      specialCount += 1;
      const frozen = !!(cached && (cached.improvementList || []).length > 1);
      if (frozen) {
        const oldShips = JSON.stringify((cached.improvementList[0].shipWeekList || []).map(sw => [sw.text, sw.week]));
        const newShips = JSON.stringify(shipWeekList.map(sw => [sw.text, sw.week]));
        const oldStages = JSON.stringify((cached.improvementList[0].stageList || []).map(st => [st.stageText, st.industryResource]));
        const newStages = JSON.stringify(info.stageList.map(st => [st.stageText, st.industryResource]));
        audit.push({
          id: item.id,
          name: info.name,
          reason: info.special ? 'special' : 'multi-route',
          shipChanged: oldShips !== newShips,
          stageChanged: oldStages !== newStages,
          routeCount: (cached.improvementList || []).length,
        });
      }
      improvementList = cached && cached.improvementList && cached.improvementList.length
        ? JSON.parse(JSON.stringify(cached.improvementList))
        : [freshImprovement];
      const first = improvementList[0];
      const sameStageShape = JSON.stringify((first.stageList || []).map((s) => s.stageText))
        === JSON.stringify(info.stageList.map((s) => s.stageText));
      if (sameStageShape) {
        first.baseResource = freshImprovement.baseResource;
        first.stageList = freshImprovement.stageList;
      }
      first.shipWeekList = shipWeekList;
      first.assistantShipIdsByDay = freshImprovement.assistantShipIdsByDay;
    } else {
      improvementList = [freshImprovement];
    }
    detailLines.push(JSON.stringify({ id: item.id, name: info.name, improvementList }));
    for (let view = 0; view < 8; view += 1) {
      const day = view === 0 ? -1 : view - 1;
      const texts = [];
      for (const sw of shipWeekList) {
        if (day !== -1 && !sw.week[day]) continue;
        if (sw.text && !texts.includes(sw.text)) texts.push(sw.text);
      }
      if (view === 0 || texts.length) listByView[view].push([item.id, texts]);
    }
  }

  const manifest = JSON.parse(JSON.stringify(baseManifest || {}));
  manifest.packageVersion = manifest.packageVersion || '0.5.52-improvement3';
  manifest.generatedAt = generatedAt;
  const improvement = manifest.datasets = manifest.datasets || {};
  const imp = improvement.improvement = improvement.improvement || {};
  imp.generatedAt = generatedAt;
  imp.sourceGeneratedAt = generatedAt;
  imp.detailRecordCount = detailLines.length;
  imp.listAllCount = detailLines.length;
  imp.collectionCompletedInRun = true;
  imp.sourceIssueCount = 0;

  const detailContent = detailLines.join('\n') + '\n';
  const list = {
    metadata: {
      schemaVersion: 2,
      dataVersion: generatedAt,
      generatedAt,
      shipMasterVersion: imp.shipMasterVersion || 'live',
      dayOrder: ['all', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
      rowSchema: ['itemId', 'assistantTexts'],
      detailFile: 'improvement-detail.nedb',
      itemCount: detailLines.length,
      contentDigestSchemaVersion: 1,
      contentDigest: `sha256:${crypto.createHash('sha256').update(detailContent).digest('hex')}`
    },
    data: listByView
  };

  return {
    detailLines,
    detailContent,
    list,
    listContent: JSON.stringify(list, null, 2) + '\n',
    manifest,
    stats: { specialCount, noShipCount, itemCount: detailLines.length, audit }
  };
}
