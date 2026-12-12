"use strict";

exports.__esModule = true;
exports.ItemInfoArea = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactRedux = require("react-redux");

var _reactBootstrap = require("react-bootstrap");

var _fp = _interopRequireDefault(require("lodash/fp"));

var _pathExtra = require("path-extra");

var _itemWrapper = require("./item-wrapper");

var _starcraftArea = require("./starcraft/starcraft-area");

var _devRecipeArea = require("./dev-recipe-area");

var _filterBar = require("./filter-bar");

var _equipCategory = require("./equip-category");

var _utils = require("./starcraft/utils");

var _selectors = require("./selectors");

var _evoJump = require("./evo-jump");

var _equipNameSearch = require("./equip-name-search");

var _poiSelectors = require("views/utils/selectors");

var _class, _temp2;

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

const {
  __
} = window.i18n['poi-plugin-item-improvement3'];

const getJSTDayofWeek = () => {
  const date = new Date();
  let day = date.getUTCDay();

  if (date.getUTCHours() >= 15) {
    day = (day + 1) % 7;
  }

  return day;
};

const allCategorySelectionsOn = () => {
  const out = {};
  _equipCategory.ALL_DETAIL_IDS.forEach(id => { out[id] = true; });
  return out;
};

// 反查「当前装备由哪些装备进化而来」。同一目标可能有多个来源分支（如 122 ← 3 / 121）。
let parentsCacheKey = null;
let parentsCache = null;
const buildParentsByEquipId = (data) => {
  if (parentsCacheKey === data && parentsCache) return parentsCache;
  const byId = new Map();
  for (const row of data || []) {
    if (!row || !(row.id > 0)) continue;
    for (const imp of row.improvementList || []) {
      for (const st of (imp && imp.stageList) || []) {
        const tw = st && st.targetWeapon;
        if (!tw || !(tw.id > 0) || tw.id === row.id) continue;
        let list = byId.get(tw.id);
        if (!list) byId.set(tw.id, list = []);
        if (!list.some(x => x.id === row.id)) {
          list.push({ id: row.id, name: row.api_name || `#${row.id}`, level: tw.level || 0 });
        }
      }
    }
  }
  parentsCacheKey = data;
  parentsCache = byId;
  return byId;
};
exports.buildParentsByEquipId = buildParentsByEquipId;

const ItemInfoArea = (0, _reactRedux.connect)(state => ({
  plans: (0, _selectors.starCraftPlanSelector)(state),
  data: (0, _selectors.improvementDataSelector)(state),
  idByDay: (0, _selectors.improveItemIdsByDaySelector)(state),
  equipTypes: (0, _poiSelectors.constSelector)(state || {}).$equipTypes || {}
}))((_temp2 = _class = class itemInfoArea extends _react.Component {
  constructor(...args) {
    var _temp;

    return _temp = super(...args), Object.defineProperty(this, "state", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: {
        day: getJSTDayofWeek(),
        query: '',
        focus: null,
        jumpFeedback: null,
        parentMenu: null,
        refreshing: false,
        refreshNote: '',
        refreshAudit: null
      }
    }), Object.defineProperty(this, "handleRefreshData", {
      configurable: true, enumerable: true, writable: true,
      value: async () => {
        if (this.state.refreshing) return;
        this.setState({ refreshing: true, refreshNote: __('Refreshing...') });
        try {
          // 延迟加载，避免改变模块加载图（测试 stub 隔离 / 启动顺序）。
          const ds = require("./improvement-data-source");
          const result = await ds.refreshAkashiData();
          if (!result || result.status !== 'updated') {
            const msg = result && result.error ? result.error : __('Refresh failed');
            this.setState({ refreshing: false, refreshNote: `${__('Refresh failed')}: ${msg}` });
          } else {
            // 数据模块已重新加载；这里 dispatch 让 selectors 重算、界面刷新。
            this.props.dispatch({ type: 'poi-plugin-item-improvement3/DATA_UPDATED' });
            const audit = result.audit || null;
            const auditNote = audit && audit.total
              ? ` · ${__('Frozen routes')}: ${audit.total}${audit.shipChanged || audit.stageChanged ? ` (${__('Changed')}: ${audit.items.length})` : ''}`
              : '';
            this.setState({
              refreshing: false,
              refreshNote: __('Data updated') + auditNote,
              refreshAudit: audit,
            });
          }
        } catch (e) {
          this.setState({ refreshing: false, refreshNote: `${__('Refresh failed')}: ${e && e.message ? e.message : e}` });
        }
        if (this.refreshNoteTimer) clearTimeout(this.refreshNoteTimer);
        this.refreshNoteTimer = setTimeout(() => {
          if (this._mounted !== false) this.setState({ refreshNote: '' });
        }, 4000);
      }
    }), Object.defineProperty(this, "handleQueryChange", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: query => {
        this.setState({ query });
      }
    }), Object.defineProperty(this, "handleKeyChange", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: key => {
        this.setState({
          day: key
        });
      }
    }), Object.defineProperty(this, "handleFilterChange", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        // 过滤选择变化后强制刷新列表（选择本身已由 FilterBar 写入 config）。
        this.forceUpdate();
      }
    }), Object.defineProperty(this, "setJumpFeedback", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: (sourceId, kind, text) => {
        if (this.feedbackTimer) clearTimeout(this.feedbackTimer);
        this.setState({
          jumpFeedback: { sourceId, kind, text, token: Date.now() + Math.random() }
        });
        this.feedbackTimer = setTimeout(() => this.setState({ jumpFeedback: null }), 3200);
      }
    }), Object.defineProperty(this, "scheduleTargetScroll", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: (targetId, sourceId, anchorTop = 0) => {
        let tries = 0;
        const locate = () => {
          if (!this._mounted) return;
          let node = typeof _itemWrapper.getHeaderNode === 'function'
            ? _itemWrapper.getHeaderNode(targetId)
            : null;
          if (!node && typeof document !== 'undefined' && typeof document.getElementById === 'function') {
            node = document.getElementById(`imp3-item-${targetId}`);
          }
          if (node) {
            // 逐层滚所有可滚动祖先，把目标带到用户点击处附近。
            (0, _evoJump.scrollNodeIntoViewNearest)(node, anchorTop);
            return;
          }
          // 列表渲染较慢时多给点时间；目标确实在列表里，绝不能因为超时报“目标不在列表”。
          tries += 1;
          if (tries < 25) setTimeout(locate, 80);
        };
        setTimeout(locate, 0);
      }
    }), Object.defineProperty(this, "handleJumpToEquip", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: (targetId, sourceId) => {
        const {
          data,
          idByDay
        } = this.props;
        if (!(targetId > 0) || !data.some(row => row.id === targetId)) return;

        const {
          day,
          focus
        } = this.state;
        // 今天不能改修：不跳转，提示直接出现在被点击的源装备行里（就地），不用 poi toast。
        if (!(0, _evoJump.canJumpOnDay)(day, targetId, idByDay)) {
          this.setJumpFeedback(sourceId, 'warning', __('Not available today'));
          return;
        }

        const targetRow = data.find(row => row.id === targetId);
        // 记下用户点击的那一行在屏幕上的位置，跳转后把目标滚到这个位置附近展开。
        let anchorTop = 0;
        const sourceNode = (typeof _itemWrapper.getHeaderNode === 'function'
          ? _itemWrapper.getHeaderNode(sourceId)
          : null)
          || (typeof document !== 'undefined' && typeof document.getElementById === 'function'
            ? document.getElementById(`imp3-item-${sourceId}`)
            : null);
        if (sourceNode && typeof sourceNode.getBoundingClientRect === 'function') {
          anchorTop = sourceNode.getBoundingClientRect().top;
        }
        // 类别过滤若会把目标藏掉，就临时恢复全选；否则不碰用户原有筛选。
        const cfg = window.config;
        const stored = cfg && typeof cfg.get === 'function'
          ? cfg.get(_filterBar.FILTER_CONFIG_KEY, null)
          : null;
        const selections = _equipCategory.normalizeDetailSelections(stored);
        const resetCategories = !_equipCategory.rowPassesFilter(targetRow, selections);
        if (resetCategories && cfg && typeof cfg.set === 'function') {
          cfg.set(_filterBar.FILTER_CONFIG_KEY, allCategorySelectionsOn());
        }

        this.setState({
          query: '',
          focus: {
            id: targetId,
            token: (focus ? focus.token : 0) + 1,
            resetCategories,
            anchorTop
          }
        });
        this.setJumpFeedback(sourceId, 'success', __('Jumped to') + ' ' + (targetRow && targetRow.api_name || `#${targetId}`));
        // 父层再兜底滚一次：目标渲染出来后立即对齐到点击位置附近。
        this.scheduleTargetScroll(targetId, sourceId, anchorTop);
      }
    }), Object.defineProperty(this, "closeParentMenu", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        if (this.state && this.state.parentMenu) this.setState({ parentMenu: null });
      }
    }), Object.defineProperty(this, "handleBacktrack", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: (sourceId, x, y) => {
        const parents = buildParentsByEquipId(this.props.data).get(sourceId) || [];
        if (!parents.length) {
          this.setJumpFeedback(sourceId, 'warning', __('No previous improvement'));
          return;
        }
        if (parents.length === 1) {
          this.handleJumpToEquip(parents[0].id, sourceId);
          return;
        }
        // 多来源分支：在鼠标位置弹出选择框，让用户选回溯到哪一件上级装备。
        const win = typeof window !== 'undefined' ? window : {};
        const px = Math.max(4, Math.min(x || 0, (win.innerWidth || 4096) - 240));
        const py = Math.max(4, Math.min(y || 0, (win.innerHeight || 2160) - (44 + parents.length * 30)));
        this.setState({ parentMenu: { sourceId, x: px, y: py, options: parents } });
      }
    }), Object.defineProperty(this, "handleParentPick", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: parentId => {
        const menu = this.state.parentMenu;
        if (!menu) return;
        this.setState({ parentMenu: null });
        this.handleJumpToEquip(parentId, menu.sourceId);
      }
    }), Object.defineProperty(this, "handleEscape", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: ev => {
        if (ev && ev.key === 'Escape') this.closeParentMenu();
      }
    }), Object.defineProperty(this, "getRows", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: day => {
        const {
          data,
          idByDay
        } = this.props;
        const q = this.state.query.trim().toLowerCase();
        const cfg = window.config;
        const stored = cfg && typeof cfg.get === 'function'
          ? cfg.get(_filterBar.FILTER_CONFIG_KEY, null)
          : null;
        const selections = _equipCategory.normalizeDetailSelections(stored);
        return _fp.default.flow(
          _fp.default.filter(row => day === -1 || (idByDay[day] || []).includes(row.id)),
          _fp.default.filter(row => _equipCategory.rowPassesFilter(row, selections)),
          _fp.default.filter(row => !q || (0, _equipNameSearch.matchesEquipQuery)(row.id, row.api_name || '', this.state.query)),
          _fp.default.sortBy([row => -row.priority, row => row.api_type[2], row => row.api_type[3], row => row.api_name])
        )(data);
      }
    }), _temp;
  }

  componentDidMount() {
    this._mounted = true;
    (0, _utils.migrateStarcraftPlans)();
    if (typeof window.addEventListener === 'function') window.addEventListener('keydown', this.handleEscape);
  }

  componentWillUnmount() {
    this._mounted = false;
    if (typeof window.removeEventListener === 'function') window.removeEventListener('keydown', this.handleEscape);
    if (this.noticeTimer) clearTimeout(this.noticeTimer);
  }

  render() {
    const {
      day
    } = this.state;
    const {
      plans
    } = this.props;
    const jumpTargetIds = new Set(this.props.data.map(row => row.id));
    const focus = this.state.focus;
    const jumpFeedback = this.state.jumpFeedback;
    const parentMenu = this.state.parentMenu;
    // 更新数据按钮：absolute 相对根节点 #item-improvement（全宽、内联 relative），
    // right:30 → 窗口-30 = 搜索框右缘（filter-bar margin15+padding15）。
    // 中间 Grid/Col/toolbar 全部显式 static：它们在 .vertical-center 的 flex 下会被压缩到半窗宽
    // （v3.1.48 实测按钮右缘 x1328 vs 窗口 2065，就是被 toolbar 半宽截住），绝不能当定位基准。
    // top:8 落在顶栏内（顶栏约45px），不会压到窗口标题栏。
    const refreshControl = _react.default.createElement("div", {
      className: "imp3-refresh-wrap",
      style: {
        position: 'absolute',
        right: 30,
        top: 8,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        whiteSpace: 'nowrap',
        zIndex: 2
      }
    }, _react.default.createElement("button", {
      type: "button",
      className: "imp3-refresh-btn",
      onClick: this.handleRefreshData,
      disabled: !!this.state.refreshing,
      title: __('Refresh improvement data from akashi-list.me')
    }, this.state.refreshing ? __('Refreshing...') : __('Refresh Data')), this.state.refreshNote
      ? _react.default.createElement("span", {
        className: "imp3-refresh-note"
      }, this.state.refreshNote)
      : null);
    return _react.default.createElement("div", {
      id: "item-improvement",
      // 更新数据按钮 absolute 的唯一基准：根节点无 display:flex，必然铺满插件全宽；
      // 内联确保不赌动态 link 的 main.css 是否刷新。top 不压标题栏（根节点在内容区内）。
      style: { position: 'relative' }
    }, _react.default.createElement("div", {
      className: "flex-column"
    }, _react.default.createElement("link", {
      rel: "stylesheet",
      href: (0, _pathExtra.join)(__dirname, '..', 'assets', 'main.css')
    }), _react.default.createElement(_reactBootstrap.Grid, {
      className: "vertical-center",
      fluid: true,
      style: { minHeight: 45, position: 'static' }
    }, _react.default.createElement(_reactBootstrap.Col, {
      xs: 12,
      style: { padding: 0, position: 'static', width: '100%' }
    }, _react.default.createElement("div", {
      className: "improvement-toolbar",
      style: { position: 'static' }
    }, _react.default.createElement(_reactBootstrap.Nav, {
      className: "main-nav",
      bsStyle: "pills",
      activeKey: this.state.day,
      onSelect: this.handleKeyChange
    }, _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: 0
    }, __('Sunday')), _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: 1
    }, __('Monday')), _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: 2
    }, __('Tuesday')), _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: 3
    }, __('Wednesday')), _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: 4
    }, __('Thursday')), _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: 5
    }, __('Friday')), _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: 6
    }, __('Saturday')), _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: -1
    }, __('All')), _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: 10
    }, __('Starcraft')), _react.default.createElement(_reactBootstrap.NavItem, {
      eventKey: 11
    }, __('Development Formula'))), refreshControl))), (this.state.day < 7 ? _react.default.createElement(_filterBar.FilterBar, {
      data: this.props.data,
      equipTypes: this.props.equipTypes,
      query: this.state.query,
      onChange: this.handleFilterChange,
      onQueryChange: this.handleQueryChange,
      resetToken: focus ? focus.token : 0,
      resetCategories: !!(focus && focus.resetCategories)
    }) : null), _react.default.createElement(_reactBootstrap.Grid, {
      className: "list-container"
    }, this.state.day === 11 ? _react.default.createElement(_devRecipeArea.DevRecipeArea, null) : (this.state.day < 7 ? this.getRows(this.state.day).map((row, index) => _react.default.createElement(_itemWrapper.ItemWrapper, {
      index: index,
      row: row,
      key: row.id,
      day: day,
      plans: plans,
      focusId: focus ? focus.id : 0,
      focusToken: focus ? focus.token : 0,
      focusAnchorTop: focus ? focus.anchorTop || 0 : 0,
      onJump: this.handleJumpToEquip,
      onBacktrack: this.handleBacktrack,
      jumpTargetIds: jumpTargetIds,
      jumpFeedback: jumpFeedback && jumpFeedback.sourceId === row.id ? jumpFeedback : null
    })) : _react.default.createElement(_starcraftArea.StarcraftArea, null)), parentMenu
      ? [_react.default.createElement("div", {
        key: "backdrop",
        className: "imp3-parent-menu-backdrop",
        onClick: this.closeParentMenu,
        onContextMenu: ev => { ev.preventDefault(); this.closeParentMenu(); }
      }), _react.default.createElement("div", {
        key: "menu",
        className: "imp3-parent-menu",
        style: { left: parentMenu.x, top: parentMenu.y },
        onContextMenu: ev => ev.preventDefault()
      }, _react.default.createElement("div", {
        className: "imp3-parent-menu-title"
      }, __('Choose previous improvement')), parentMenu.options.map(opt => _react.default.createElement("button", {
        type: "button",
        key: opt.id,
        className: "imp3-parent-menu-item",
        onClick: ev => {
          ev.preventDefault();
          ev.stopPropagation();
          this.handleParentPick(opt.id);
        }
      }, opt.name + (opt.level ? ` ★${opt.level}` : ''))))]
      : null)));
  }

}, Object.defineProperty(_class, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    plans: _propTypes.default.object.isRequired,
    idByDay: _propTypes.default.objectOf(_propTypes.default.array).isRequired,
    data: _propTypes.default.arrayOf(_propTypes.default.object).isRequired,
    equipTypes: _propTypes.default.object,
    dispatch: _propTypes.default.func.isRequired
  }
}), _temp2));
exports.ItemInfoArea = ItemInfoArea;