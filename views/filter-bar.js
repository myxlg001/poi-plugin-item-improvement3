"use strict";

/*
 * 装备类别过滤栏，移植自 poi-plugin-item-info 的 Filter Setting 过滤栏，
 * 按需求去掉「锁定/未锁定」与「可装备舰种(Equippable by)」两组按钮。
 * 保留：折叠开关、全选/全不选、14 大类按钮、各大类下具体类型图标按钮、右键单独选中。
 *
 * 选择状态存 window.config: plugin.poi-plugin-item-improvement3.detailCategories
 * （detailCategory id -> bool），缺省全 true，口径与装备信息插件一致。
 */

exports.__esModule = true;
exports.FILTER_CONFIG_KEY = void 0;
exports.FilterBar = void 0;

var _react = _interopRequireWildcard(require("react"));
var _propTypes = _interopRequireDefault(require("prop-types"));
var _classnames = _interopRequireDefault(require("classnames"));
var _icon = require("views/components/etc/icon");

var _equipCategory = require("./equip-category");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }
function _interopRequireWildcard(obj) { if (obj && obj.__esModule) return obj; if (obj === null || typeof obj !== 'object' && typeof obj !== 'function') return { default: obj }; var cache = _interopRequireWildcard._cache || (_interopRequireWildcard._cache = new WeakMap()); if (cache.has(obj)) return cache.get(obj); var newObj = {}; cache.set(obj, newObj); if (obj != null) { for (var key in obj) if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) Object.defineProperty(newObj, key, desc); else newObj[key] = obj[key]; } } newObj.default = obj; return newObj; }

const FILTER_CONFIG_KEY = 'plugin.poi-plugin-item-improvement3.detailCategories';
const COLLAPSE_CONFIG_KEY = 'plugin.poi-plugin-item-improvement3.filterCollapsed';
exports.FILTER_CONFIG_KEY = FILTER_CONFIG_KEY;

const getConfig = () => window.config;

const readSelections = () => {
  const cfg = getConfig();
  const stored = cfg && typeof cfg.get === 'function' ? cfg.get(FILTER_CONFIG_KEY, null) : null;
  return _equipCategory.normalizeDetailSelections(stored);
};

const writeSelections = (sel) => {
  const cfg = getConfig();
  if (cfg && typeof cfg.set === 'function') cfg.set(FILTER_CONFIG_KEY, sel);
};

const readCollapsed = () => {
  const cfg = getConfig();
  return !!(cfg && typeof cfg.get === 'function' && cfg.get(COLLAPSE_CONFIG_KEY, false));
};

const writeCollapsed = (v) => {
  const cfg = getConfig();
  if (cfg && typeof cfg.set === 'function') cfg.set(COLLAPSE_CONFIG_KEY, v);
};

const __ = (key) => {
  const t = window.i18n && window.i18n['poi-plugin-item-improvement3'];
  return t && typeof t.__ === 'function' ? t.__(key) : key;
};
const __r = (key) => {
  const t = window.i18n && window.i18n.resources;
  return t && typeof t.__ === 'function' ? t.__(key) : key;
};

/*
 * 每个 detail 的展示图标：统计 data 中归入该 detail 的装备的 api_type[3]（iconType），
 * 取出现最多者。与装备信息插件 De selector 的口径一致。
 */
const buildDetailIconType = (data) => {
  const counts = {};
  (data || []).forEach((row) => {
    // 与上游 De selector 一致：装备按 detailIdsOfRow 归入各 detail，再统计其 api_type[3] 众数。
    const ids = _equipCategory.detailIdsOfRow(row);
    const iconType = row && Array.isArray(row.api_type) ? Number(row.api_type[3]) : 0;
    if (!Number.isFinite(iconType)) return;
    ids.forEach((id) => {
      counts[id] = counts[id] || {};
      counts[id][iconType] = (counts[id][iconType] || 0) + 1;
    });
  });
  const out = {};
  Object.keys(counts).forEach((id) => {
    const entries = Object.keys(counts[id]).map(k => [Number(k), counts[id][k]]);
    entries.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    out[id] = entries[0][0];
  });
  return out;
};

class FilterBar extends _react.Component {
  constructor(...args) {
    var _temp;
    return _temp = super(...args), Object.defineProperty(this, "state", {
      configurable: true, enumerable: true, writable: true,
      value: { collapsed: readCollapsed(), selections: readSelections(), query: '' }
    }), Object.defineProperty(this, "handleQuery", {
      configurable: true, enumerable: true, writable: true,
      value: (ev) => {
        const query = ev.target.value;
        this.setState({ query });
        if (typeof this.props.onQueryChange === 'function') this.props.onQueryChange(query);
      }
    }), Object.defineProperty(this, "handleToggleCollapse", {
      configurable: true, enumerable: true, writable: true,
      value: () => {
        const collapsed = !this.state.collapsed;
        writeCollapsed(collapsed);
        this.setState({ collapsed });
      }
    }), Object.defineProperty(this, "commit", {
      configurable: true, enumerable: true, writable: true,
      value: (next) => {
        writeSelections(next);
        this.setState({ selections: next });
        if (typeof this.props.onChange === 'function') this.props.onChange(next);
      }
    }), Object.defineProperty(this, "handleSelectAll", {
      configurable: true, enumerable: true, writable: true,
      value: (value) => {
        const next = {};
        _equipCategory.ALL_DETAIL_IDS.forEach((id) => { next[id] = value; });
        this.commit(next);
      }
    }), Object.defineProperty(this, "handleToggleDetail", {
      configurable: true, enumerable: true, writable: true,
      value: (ids, value, only) => {
        // 原版 o(e,n,r)：r=true（右键仅选中）时先把所有 detail 置 false，再打开目标；
        // 不能用空对象 {}——normalizeDetailSelections 会把未定义项补成 true，导致变成全选。
        const next = only
          ? Object.fromEntries(_equipCategory.ALL_DETAIL_IDS.map((id) => [id, false]))
          : Object.assign({}, this.state.selections);
        ids.forEach((id) => { next[id] = value; });
        this.commit(_equipCategory.normalizeDetailSelections(next));
      }
    }), _temp;
  }

  // 从进化装备跳转过来时：清掉搜索词，必要时恢复类别全选，保证目标行可见。
  componentDidUpdate(prevProps) {
    if (this.props.resetToken === prevProps.resetToken) return;
    const next = { query: '' };
    if (this.props.resetCategories) {
      const all = {};
      _equipCategory.ALL_DETAIL_IDS.forEach(id => { all[id] = true; });
      writeSelections(all);
      next.selections = all;
    }
    this.setState(next);
    // 父级 query 是筛选词的单一数据源；跳转清词时必须同步通知父级，
    // 否则切页回来 FilterBar 重新挂载后输入框与列表筛选不一致。
    if (next.query === '' && typeof this.props.onQueryChange === 'function') {
      this.props.onQueryChange('');
    }
    if (typeof this.props.onChange === 'function') this.props.onChange();
  }

  render() {
    const { collapsed, selections } = this.state;
    const { data, equipTypes } = this.props;
    // 搜索框显示值优先取父级传入的 query：切到开发页再切回来，FilterBar 重新挂载，
    // 本地 state 重置为空，但父级保存的筛选词还在，输入框必须跟着父级，避免「框空、列表仍筛选」。
    const query = typeof this.props.query === 'string' ? this.props.query : this.state.query;
    const detailIconType = buildDetailIconType(data);
    // 原版 Oe selector：$equipTypes[id].api_name -> resources 命名空间翻译。
    // 缺映射时按上游 ?? String(id) 回退，绝不能把数字 id 直接当翻译键（会显示 6/7/8）。
    const equipTypeName = (typeId) => {
      const rec = equipTypes && equipTypes[String(typeId)];
      return rec && rec.api_name ? rec.api_name : null;
    };
    const { CATEGORIES } = _equipCategory;
    const categoryFullyOn = (cat) => cat.details.every((d) => selections[d.id] === true);
    const categoryPartlyOn = (cat) => cat.details.some((d) => selections[d.id] === true) && !categoryFullyOn(cat);

    // DOM 结构照搬 poi-plugin-item-info 的 Filter Setting（ct/rt/tt）：
    // 外层 Ke 为 flex-wrap，所有大类 group(qe=ButtonGroup) 平级横排、自动换行；
    // 每个 group 里大类按钮(Je) 与 detail 按钮(tt) 平级横排，不再是「一类一行+竖排 detail」。
    return _react.default.createElement("div", { id: "item-improvement-filter", className: "imp3-filter-bar" },
      _react.default.createElement("div", { className: "imp3-filter-head" },
        _react.default.createElement("button", {
          type: "button", className: "imp3-filter-toggle", onClick: this.handleToggleCollapse,
          title: __(collapsed ? 'Show Filters' : 'Hide Filters')
        }, collapsed ? '\u25B6' : '\u25BC', ' ', __('Filter Setting')),
        _react.default.createElement("span", { className: "imp3-filter-head-all" },
          _react.default.createElement("button", {
            type: "button", className: "imp3-filter-all", onClick: () => this.handleSelectAll(true)
          }, __('Select All')),
          _react.default.createElement("button", {
            type: "button", className: "imp3-filter-all", onClick: () => this.handleSelectAll(false)
          }, __('Deselect All'))
        ),
        _react.default.createElement("input", {
          type: "text",
          className: "form-control imp3-filter-search",
          placeholder: __('Search Equipments'),
          value: query,
          onChange: this.handleQuery
        })
      ),
      _react.default.createElement("div", {
        className: "imp3-filter-body", style: { display: collapsed ? 'none' : 'block' }
      }, _react.default.createElement("div", { className: "imp3-filter-groups" },
        CATEGORIES.map((cat, ci) => {
          const fullyOn = categoryFullyOn(cat);
          const partlyOn = categoryPartlyOn(cat);
          const ids = cat.details.map(d => d.id);
          const onlyThis = (e) => { e.preventDefault(); this.handleToggleDetail(ids, true, true); };
          return _react.default.createElement("div", { className: "imp3-filter-group", key: cat.name },
            _react.default.createElement("button", {
              type: "button",
              className: (0, _classnames.default)('imp3-filter-cat', { on: fullyOn, partly: partlyOn }),
              onClick: () => this.handleToggleDetail(ids, !fullyOn, false),
              onContextMenu: onlyThis,
              title: __(cat.name)
            }, __(cat.name)),
            cat.details.map((d) => {
              const iconType = detailIconType[d.id];
              // 原版 a(d)：有 name 用插件 i18n；否则 __r($equipTypes[equipTypes[0]].api_name) 取资源类型名，
              // 无映射按上游 ?? String(id) 回退。绝不把数字 id 直接交给 __r。
              const typeName = equipTypeName(d.equipTypes[0]);
              const label = d.name ? __(d.name) : __r(typeName || String(d.id));
              const on = selections[d.id] === true;
              return _react.default.createElement("button", {
                type: "button", key: d.id,
                className: (0, _classnames.default)('imp3-filter-detail', { on }),
                onClick: () => this.handleToggleDetail([d.id], !on, false),
                onContextMenu: (e) => { e.preventDefault(); this.handleToggleDetail([d.id], true, true); },
                title: label
              }, Number.isFinite(iconType) && iconType > 0
                ? _react.default.createElement(_icon.SlotitemIcon, { slotitemId: iconType, alt: '' })
                : null,
                _react.default.createElement("span", { className: "imp3-filter-detail-label" }, label));
            })
          );
        })
      ), _react.default.createElement("div", { className: "imp3-filter-hint" }, __('Right click a button to select it only'))
      )
    );
  }
}

Object.defineProperty(FilterBar, "propTypes", {
  configurable: true, enumerable: true, writable: true,
  value: { data: _propTypes.default.array, equipTypes: _propTypes.default.object, onChange: _propTypes.default.func, onQueryChange: _propTypes.default.func, resetToken: _propTypes.default.number, resetCategories: _propTypes.default.bool }
});

exports.FilterBar = FilterBar;
