"use strict";

exports.__esModule = true;
exports.ItemWrapper = void 0;

var _react = _interopRequireWildcard(require("react"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _reactBootstrap = require("react-bootstrap");

var _reactRedux = require("react-redux");

var _itemInfoRow = require("./item-info-row");

var _detailRow = require("./detail-row");

var _equipView = require("./starcraft/equip-view");

var _selectors = require("./selectors");

var _evoJump = require("./evo-jump");

// 表头实例的注册表：poi 的 ListGroupItem 是类组件，ref 拿不到 DOM；
// 仅靠 getElementById 在某些宿主/时机下会落空，这里用 ref 兜底解析成真实 DOM。
const headerNodes = new Map();
const getHeaderNode = (id) => {
  const inst = headerNodes.get(id);
  if (!inst) return null;
  if (inst.nodeType === 1) return inst;
  try {
    const domNode = require('react-dom').findDOMNode(inst);
    if (domNode && domNode.nodeType === 1) return domNode;
  } catch (e) {
    // 宿主未提供 react-dom 时退回 document.getElementById。
  }
  return null;
};
exports.getHeaderNode = getHeaderNode;

var _class, _temp2;

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

const ItemWrapper = (0, _reactRedux.connect)((state, {
  row
}) => ({
  levels: (0, _selectors.itemLevelStatFactory)(row.id)(state),
  holding: (0, _selectors.itemHoldingFactory)(row.id)(state)
}))((_temp2 = _class = class ItemWrapper extends _react.Component {
  constructor(...args) {
    var _temp;

    return _temp = super(...args), Object.defineProperty(this, "state", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: {
        expanded: false,
        flash: false
      }
    }), Object.defineProperty(this, "handleClick", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        this.setState({
          expanded: !this.state.expanded
        });
      }
    }), Object.defineProperty(this, "applyFocus", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: () => {
        const {
          focusId,
          focusToken,
          focusAnchorTop,
          row
        } = this.props;
        if (!focusToken || focusId !== row.id || this.seenFocusToken === focusToken) return;
        this.seenFocusToken = focusToken;
        this.setState({
          expanded: true,
          flash: true
        }, () => {
          // react-bootstrap 的 ListGroupItem 是类组件，ref 拿到的是组件实例而非 DOM，
          // 必须按表头 id 从文档取真实节点。Collapse 展开后 DOM 需要下一帧才稳定，
          // 用 rAF 延后定位，避免 scrollIntoView 作用在旧布局上而"跳了却看不到"。
          const locateAndScroll = () => {
            let node = getHeaderNode(row.id);
            if (!node && typeof document !== 'undefined') {
              node = document.getElementById(`imp3-item-${row.id}`);
            }
            if (!node && this.headerNode && this.headerNode.nodeType === 1) node = this.headerNode;
            // 逐层滚所有可滚动祖先，把目标带到用户点击处附近，不打乱列表顺序。
            (0, _evoJump.scrollNodeIntoViewNearest)(node, focusAnchorTop);
          };
          const scheduleScroll = () => {
            if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
              window.requestAnimationFrame(() => window.requestAnimationFrame(locateAndScroll));
            } else {
              setTimeout(locateAndScroll, 0);
            }
          };
          scheduleScroll();
          // Collapse 展开是过渡动画，目标 DOM 的高度/位置在后续帧才稳定；
          // 延迟再定位两次，避免“提示已跳转但目标没滚进视野”。
          setTimeout(locateAndScroll, 120);
          setTimeout(locateAndScroll, 360);
        });
        if (this.flashTimer) clearTimeout(this.flashTimer);
        this.flashTimer = setTimeout(() => this.setState({ flash: false }), 2600);
      }
    }), _temp;
  }

  componentDidMount() {
    this.applyFocus();
  }

  componentDidUpdate() {
    this.applyFocus();
  }

  componentWillUnmount() {
    if (this.flashTimer) clearTimeout(this.flashTimer);
  }

  render() {
    const {
      row,
      day,
      plans,
      levels,
      holding,
      onJump,
      onBacktrack,
      jumpTargetIds,
      jumpFeedback
    } = this.props;
    // 注入源装备 id：进化名点击时把「从哪个装备跳的」一起回传，供就地提示定位到这一行。
    const handleJump = typeof onJump === 'function'
      ? targetId => onJump(targetId, row.id)
      : onJump;
    // 右键装备名回溯上一级改修：把当前装备 id 与鼠标位置一起交给父层。
    const handleBacktrack = typeof onBacktrack === 'function'
      ? ev => onBacktrack(row.id, ev.clientX, ev.clientY)
      : undefined;
    const plan = plans[row.id] || {};
    const planArr = Object.keys(plan).map(k => {
      const star = parseInt(k, 10);
      const planCount = plan[k];
      const actualCount = levels.filter(lvl => lvl >= star).length;
      return {
        star,
        planCount,
        actualCount
      };
    }).sort((x, y) => x.star - y.star);
    let currentPlan = {};

    for (let i = 0; i < planArr.length; i++) {
      currentPlan = planArr[i];
      if (currentPlan.planCount > currentPlan.actualCount) break;
    }

    return _react.default.createElement(_reactBootstrap.ListGroup, {
      className: "expandable"
      // 折叠只由顶部装备行（表头）触发；展开区内的表格/计划控件点击不应收起。
    }, _react.default.createElement(_reactBootstrap.ListGroupItem, {
      id: `imp3-item-${row.id}`,
      ref: node => {
        if (node) {
          this.headerNode = node;
          headerNodes.set(row.id, node);
        } else {
          this.headerNode = null;
          headerNodes.delete(row.id);
        }
      },
      className: this.state.flash ? "imp3-item-header imp3-jump-target" : "imp3-item-header",
      onClick: this.handleClick
    }, _react.default.createElement("div", null, _react.default.createElement(_itemInfoRow.ItemInfoRow, {
      key: row.id,
      id: row.id,
      icon: row.api_type[3],
      name: row.api_name,
      equip: row,
      assistantText: row.assistantTextByDay[day] || '',
      day: day,
      currentPlan: currentPlan,
      levels: levels,
      holding: holding,
      onBacktrack: handleBacktrack
    }), jumpFeedback ? _react.default.createElement("div", {
      className: `imp3-jump-feedback imp3-jump-feedback-${jumpFeedback.kind}`,
      role: "alert"
    }, jumpFeedback.text) : null)), _react.default.createElement(_reactBootstrap.Collapse, {
      "in": this.state.expanded,
      unmountOnExit: true
    }, _react.default.createElement("div", null, _react.default.createElement(_reactBootstrap.ListGroupItem, {
      style: {
        borderTopLeftRadius: 0,
        borderTopRightRadius: 0
      }
    }, _react.default.createElement(_detailRow.DetailRow, {
      row: row,
      id: row.id,
      day: day,
      onJump: handleJump,
      jumpTargetIds: jumpTargetIds
    })), _react.default.createElement(_reactBootstrap.ListGroupItem, null, _react.default.createElement(_equipView.EquipView, {
      viewMode: false,
      hideTitle: true,
      name: row.api_name,
      mstId: row.id,
      plans: plan,
      levels: levels
    })))));
  }

}, Object.defineProperty(_class, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    row: _propTypes.default.object.isRequired,
    day: _propTypes.default.number.isRequired,
    plans: _propTypes.default.object.isRequired,
    levels: _propTypes.default.array.isRequired,
    holding: _propTypes.default.object,
    focusId: _propTypes.default.number,
    focusToken: _propTypes.default.number,
    focusAnchorTop: _propTypes.default.number,
    onJump: _propTypes.default.func,
    onBacktrack: _propTypes.default.func,
    jumpTargetIds: _propTypes.default.object,
    jumpFeedback: _propTypes.default.object
  }
}), _temp2)); // mstId, name, iconId, plans, levels

exports.ItemWrapper = ItemWrapper;