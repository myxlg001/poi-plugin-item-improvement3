"use strict";

/*
 * 装备名中文搜索（改修列表 + 开发配方列表共用）。
 *
 * 舰娘装备名在 poi 里是日文写法（12cm単装砲 / 零式艦戦52型），用户习惯用
 * 中文（12cm单装炮 / 零式舰战52型）搜。两路命中：
 *   1) poi 官方简体名表 data/equip-zh-names.json（ID → 简体名，699 条）。
 *   2) 日文汉字 → 简体/常用汉字 的逐字归一化，覆盖表外装备与截断输入
 *      （如「高角砲」→「高角炮」）。映射来自舰娘百科 zh.kcwiki.cn
 *      装备一览的日/中对照提取。
 *
 * 所有匹配都是「归一化后 includes」，所以「高角炮」「連装砲」「连装」都能中。
 */

const ZH_NAMES = (() => {
  try {
    return require('../data/equip-zh-names.json');
  } catch (e) {
    return {};
  }
})();

// 日文汉字（含旧字/繁体）→ 简体常用字；只列装备名里实际出现的差异字。
const CHAR_MAP = {
  '単': '单', '砲': '炮', '連': '连', '艦': '舰', '機': '机', '裝': '装',
  '電': '电', '測': '测', '弾': '弹', '銃': '枪', '戦': '战', '偵': '侦',
  '応': '应', '應': '应', '発': '发', '変': '变', '実': '实', '対': '对',
  '缶': '罐', '聴': '听', '観': '观', '製': '制', '複': '复', '見': '见',
  '計': '计', '設': '设', '試': '试', '調': '调', '車': '车', '軍': '军',
  '載': '载', '遠': '远', '銀': '银', '鏡': '镜', '闘': '斗', '陸': '陆',
  '隊': '队', '雲': '云', '風': '风', '飛': '飞', '魚': '鱼', '龍': '龙',
  '験': '验', '強': '强', '張': '张', '増': '增', '後': '后', '徹': '彻',
  '噴': '喷', '圧': '压', '毘': '毗', '線': '线', '濃': '浓', '鍵': '键',
  '備': '备', '優': '优', '嵐': '岚', '颯': '飒', '淵': '渊', '漣': '涟',
  '響': '响', '豊': '丰', '瀬': '濑', '戸': '户', '撃': '击', '標': '标',
  '側': '侧', '離': '离', '護': '护', '億': '亿', '両': '两', '轉': '转',
  '（': '(', '）': ')', '、': ',', '・': '-', '　': ' ', '％': '%',
};

const normalize = (s) => {
  let out = String(s == null ? '' : s).toLowerCase();
  let norm = '';
  for (let i = 0; i < out.length; i += 1) {
    const c = out[i];
    norm += Object.prototype.hasOwnProperty.call(CHAR_MAP, c) ? CHAR_MAP[c] : c;
  }
  return norm;
};

// 装备的简体名（表外返回空串）
const chineseName = (id) => ZH_NAMES[String(id)] || '';

/*
 * 判断一件装备是否命中查询。
 * @param {number} id   装备 id
 * @param {string} name 日文装备名（poi api_name / master name）
 * @param {string} query 用户输入（中文或日文均可）
 */
const matchesEquipQuery = (id, name, query) => {
  const q = String(query == null ? '' : query).trim();
  if (!q) return true;
  const nq = normalize(q);
  if (String(id) === q || String(id).includes(q)) return true;
  // 日文名（原样 + 归一化）与简体名（原样 + 归一化）任一命中即可。
  const raw = String(name || '');
  const zh = chineseName(id);
  if (raw.toLowerCase().includes(q)) return true;
  if (normalize(raw).includes(nq)) return true;
  if (zh && (zh.toLowerCase().includes(q) || normalize(zh).includes(nq))) return true;
  return false;
};

module.exports = { matchesEquipQuery, normalize, chineseName, ZH_NAMES, CHAR_MAP };
