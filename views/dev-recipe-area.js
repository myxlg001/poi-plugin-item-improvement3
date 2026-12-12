"use strict";

exports.__esModule = true;
exports.DevRecipeArea = void 0;

var _react = _interopRequireWildcard(require("react"));
var _propTypes = _interopRequireDefault(require("prop-types"));
var _reactRedux = require("react-redux");
var _selectors = require("views/utils/selectors");
var _classnames = _interopRequireDefault(require("classnames"));
var _icon = require("views/components/etc/icon");
var _devRecipe = require("./dev-recipe");
var _equipNameSearch = require("./equip-name-search");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }
function _interopRequireWildcard(obj) {
  if (obj && obj.__esModule) return obj;
  if (obj == null) return { default: obj };
  var newObj = {};
  for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) newObj[key] = obj[key]; }
  newObj.default = obj;
  return newObj;
}

const e = _react.default.createElement;

const __ = (key) => {
  const t = window.i18n && window.i18n['poi-plugin-item-improvement3'];
  return t && typeof t.__ === 'function' ? t.__(key) : key;
};

// 装备定义表 → 可开发装备候选。type 取 api_type[2]（装备大类，分组用），
// iconType 取 api_type[3]（SlotitemIcon 用的图标 id），口径与「装备信息」一致。
function buildEquipNameList($equips) {
  const list = [];
  for (const [id, eq] of Object.entries($equips || {})) {
    const name = eq && eq.api_name;
    if (!name) continue;
    const apiType = eq.api_type || [];
    list.push({
      id: Number(id),
      name,
      type: Number(apiType[2]) || 0,
      iconType: Number(apiType[3]) || 0,
    });
  }
  return list;
}

// 持有实例 → api_slotitem_id -> 持有数（含备用的全部实例），用于胶囊角标。
function buildHoldingCount(instances) {
  const counts = {};
  for (const item of Object.values(instances || {})) {
    const id = item && item.api_slotitem_id;
    if (typeof id !== 'number') continue;
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

// 按装备大类分组，组内按 id 升序，模仿装备开发计算器内置网页的分组胶囊布局。
function groupEquips(candidates) {
  const groups = [];
  const index = {};
  for (const item of candidates) {
    const key = item.type || 0;
    if (index[key] === undefined) {
      index[key] = groups.length;
      groups.push({ type: key, items: [] });
    }
    groups[index[key]].items.push(item);
  }
  for (const group of groups) group.items.sort((a, b) => a.id - b.id);
  groups.sort((a, b) => a.type - b.type);
  return groups;
}

class DevRecipeAreaInner extends _react.Component {
  constructor(...args) {
    super(...args);
    (0, _devRecipe.setShipNames)(this.props.ships || null);
    this.state = { query: '', selectedId: 0, sortKey: 'hitRate', sortDir: -1 };
    this.onQuery = (ev) => this.setState({ query: ev.target.value });
    this.onSelect = (id) => this.setState({ selectedId: id });
    this.sortBy = (key) => this.setState((s) => ({
      sortKey: key,
      sortDir: s.sortKey === key ? -s.sortDir : -1,
    }));
  }

  componentWillReceiveProps(nextProps) {
    if (nextProps.ships !== this.props.ships) {
      (0, _devRecipe.setShipNames)(nextProps.ships || null);
    }
  }

  renderCandidates(candidates, selectedId, query, holdingCount) {
    const groups = groupEquips(candidates);
    return e('div', { className: 'imp3-dev-list' },
      e('div', { className: 'imp3-dev-hint' }, query ? `${__('Matched')} ${candidates.length} ${__('items')}` : __('Dev equipments (click to view details)')),
      groups.map((group) => e('div', {
        className: 'imp3-dev-group',
        key: group.type,
      }, group.items.map((item) => {
        const count = holdingCount[item.id] || 0;
        return e('button', {
          type: 'button',
          key: item.id,
          title: item.name,
          className: (0, _classnames.default)('imp3-dev-item', { active: item.id === selectedId }),
          onClick: () => this.onSelect(item.id),
        },
          item.iconType > 0 ? e(_icon.SlotitemIcon, { slotitemId: item.iconType, className: 'imp3-dev-icon' }) : null,
          e('span', { className: 'imp3-dev-item-name' }, item.name),
          e('span', {
            className: 'imp3-dev-inv',
            'data-zero': count === 0,
          }, count));
      }))));
  }

  renderTable(recipes, sortKey, sortDir) {
    // 列结构照搬「装备开发计算器」内置网页 DevelopmentView：
    // 秘书舰(池名) / 油 / 弹 / 钢 / 铝 / 总资源 / 池类型 / 出货率 / 失败率
    const th = (key, label) => e('th', {
      key,
      onClick: () => this.sortBy(key),
      'aria-sort': sortKey === key ? (sortDir < 0 ? 'descending' : 'ascending') : undefined,
    }, label, sortKey === key ? (sortDir < 0 ? ' ▼' : ' ▲') : '');
    return e('table', { className: 'table table-condensed imp3-dev-table' },
      e('thead', null, e('tr', null,
        th('name', __('Secretary ship')), th('fuel', __('Fuel')), th('ammo', __('Ammo')), th('steel', __('Steel')), th('bauxite', __('Bauxite')),
        th('total', __('Total resources')), th('poolType', __('Pool type')), th('hitRate', __('Hit rate')), th('failRate', __('Fail rate')))),
      e('tbody', null, recipes.map((r, i) => {
        const f = r.formula || [];
        const poolTypeLabel = r.poolType === 1 ? __('Bauxite') : r.poolType === 2 ? __('Ammo') : __('Fuel+Steel');
        const total = typeof r.total === 'number' ? r.total : f.reduce((a, b) => a + (Number(b) || 0), 0);
        return e('tr', { key: i },
          e('td', { title: `${__('Pool')}: ${r.name}; ${__('Secretary ship')}: ${r.condition || __('Any')}` }, r.name),
          e('td', { className: 'imp3-dev-res' }, String(f[0])),
          e('td', { className: 'imp3-dev-res' }, String(f[1])),
          e('td', { className: 'imp3-dev-res' }, String(f[2])),
          e('td', { className: 'imp3-dev-res' }, String(f[3])),
          e('td', { className: 'imp3-dev-res imp3-dev-total' }, String(total)),
          e('td', null, poolTypeLabel),
          e('td', null, typeof r.hitRate === 'number' ? r.hitRate + '%' : '—'),
          e('td', null, typeof r.failRate === 'number' ? r.failRate + '%' : '—'));
      })));
  }

  renderDetail(recipes, selectedId, selectedName, sortKey, sortDir) {
    if (!selectedId) {
      return e('p', { className: 'imp3-dev-empty' }, __('Select an equipment on the left to view its development recipe'));
    }
    const title = `${selectedName ? selectedName.name : __('Equipment') + '#' + selectedId} ${__('Dev formula')} (${recipes.length} ${__('entries')})`;
    const body = recipes.length
      ? this.renderTable(recipes, sortKey, sortDir)
      : e('p', { className: 'imp3-dev-empty' }, __('No development recipe available (may be obtainable only by improvement or drop)'));
    return e('div', null, e('h5', null, title), body);
  }

  render() {
    const { equips, instances } = this.props;
    const { query, selectedId, sortKey, sortDir } = this.state;
    const all = buildEquipNameList(equips);
    const holdingCount = buildHoldingCount(instances);
    const q = query.trim().toLowerCase();
    const candidates = all.filter((item) => {
      // 只列可开发装备：无论是否搜索，都必须有配方；搜索只在可开发范围内按名字/ID 匹配。
      if (_devRecipe.recipesForEquip(item.id).length === 0) return false;
      if (!q) return true;
      return (0, _equipNameSearch.matchesEquipQuery)(item.id, item.name, query);
    });

    let recipes = selectedId ? _devRecipe.recipesForEquip(selectedId) : [];
    // 资源四列的排序键映射到 formula 下标，与表头 key（fuel/ammo/steel/bauxite）对应。
    const resIndex = { fuel: 0, ammo: 1, steel: 2, bauxite: 3 };
    const sortValue = (r) => resIndex[sortKey] !== undefined
      ? Number((r.formula || [])[resIndex[sortKey]]) || 0
      : r[sortKey];
    const sorted = recipes.slice().sort((a, b) => {
      const av = sortValue(a);
      const bv = sortValue(b);
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * sortDir;
      return String(av).localeCompare(String(bv), 'zh-CN') * sortDir;
    });
    const selectedName = all.find((item) => item.id === selectedId);

    return e('div', { className: 'imp3-dev-area' },
      e('div', { className: 'imp3-dev-toolbar' },
        e('input', {
          type: 'text',
          className: 'form-control imp3-dev-search',
          placeholder: __('Search equipment name or ID to view development recipe (secretary ship + resource formula + hit rate)'),
          value: query,
          onChange: this.onQuery,
        })),
      e('div', { className: 'imp3-dev-cols' },
        this.renderCandidates(candidates, selectedId, query, holdingCount),
        e('div', { className: 'imp3-dev-detail' },
          this.renderDetail(sorted, selectedId, selectedName, sortKey, sortDir))));
  }
}

DevRecipeAreaInner.propTypes = {
  equips: _propTypes.default.object.isRequired,
  ships: _propTypes.default.object,
  instances: _propTypes.default.object,
};

const DevRecipeArea = (0, _reactRedux.connect)((state) => {
  const $const = (0, _selectors.constSelector)(state) || {};
  return {
    equips: $const.$equips || {},
    ships: $const.$ships || {},
    instances: (0, _selectors.equipsSelector)(state) || {},
  };
})(DevRecipeAreaInner);
exports.DevRecipeArea = DevRecipeArea;
