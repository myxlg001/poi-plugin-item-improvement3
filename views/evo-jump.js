"use strict";

/*
 * 进化装备跳转的星期门槛：
 *  - 「今天」(0~6) 目标不可改修 → 不跳转，只提示今日不可改修
 *  - 「全部装备」(-1) 不是具体某一天，目标一定在列表里，允许跳转
 * 不做「自动切到别的星期」/「没有星期可修就切全部」这类兜底。
 */

exports.__esModule = true;
exports.canJumpOnDay = exports.scrollNodeIntoViewNearest = void 0;

const canJumpOnDay = (currentDay, targetId, idByDay = {}) => {
  if (!(targetId > 0)) return false;
  if (currentDay === -1) return true;
  const ids = idByDay && idByDay[currentDay];
  return Array.isArray(ids) && ids.indexOf(targetId) >= 0;
};

exports.canJumpOnDay = canJumpOnDay;

/*
 * 把跳转目标滚进视野：逐层找真正可滚动的祖先（poi 独立窗口里不一定是 .list-container，
 * 可能是外层 modal/panel 在滚），按最小位移滚到刚好可见（nearest），不打乱列表顺序。
 */
const scrollNodeIntoViewNearest = (node, anchorTop = 0) => {
  if (!node || typeof node.getBoundingClientRect !== 'function') return false;

  const doc = node.ownerDocument;
  const win = typeof window !== 'undefined' ? window : null;
  const boxes = [];
  let cur = node.parentElement;

  while (cur) {
    let overflowY = '';
    if (win && typeof win.getComputedStyle === 'function') {
      try {
        const style = win.getComputedStyle(cur);
        overflowY = style ? style.overflowY : '';
      } catch (e) {
        overflowY = '';
      }
    }
    if ((overflowY === 'auto' || overflowY === 'scroll' || overflowY === 'overlay')
      && cur.scrollHeight > cur.clientHeight + 1) {
      boxes.push(cur);
    }
    cur = cur.parentElement;
  }

  if (doc && doc.scrollingElement
    && doc.scrollingElement.scrollHeight > doc.scrollingElement.clientHeight + 1) {
    boxes.push(doc.scrollingElement);
  }

  let moved = false;
  const margin = 8;
  boxes.forEach(box => {
    const nr = node.getBoundingClientRect();
    const br = typeof box.getBoundingClientRect === 'function'
      ? box.getBoundingClientRect()
      : { top: 0, bottom: 0 };
    let delta = 0;
    if (anchorTop > 0) {
      // 有点击锚点：把目标带到用户刚才点击的那一行附近，而不是拉到顶部/中间。
      delta = nr.top - anchorTop - margin;
    } else if (nr.top < br.top + margin) delta = nr.top - br.top - margin;
    else if (nr.bottom > br.bottom - margin) delta = nr.bottom - br.bottom + margin;
    if (delta) {
      const before = box.scrollTop;
      box.scrollTop = before + delta;
      if (box.scrollTop !== before) moved = true;
    }
  });

  if (typeof node.scrollIntoView === 'function') {
    try {
      node.scrollIntoView({ block: 'nearest' });
      moved = true;
    } catch (e) {
      // 某些宿主不支持 options 形式，退化为无参调用。
      try {
        node.scrollIntoView();
        moved = true;
      } catch (e2) {
        // 忽略：就地提示仍会告诉用户跳转结果。
      }
    }
  }
  return moved;
};

exports.scrollNodeIntoViewNearest = scrollNodeIntoViewNearest;
