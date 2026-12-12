'use strict';

/*
 * 命令行强制刷新改修3 数据（Node 环境）。
 * Electron 渲染进程里 DOMParser 原生可用，无需此脚本；
 * 这里为 Node 注入 jsdom 的 DOMParser 后跑完整抓取→生成→落盘流程。
 *
 * 用法：node scripts/refresh-from-akashi.cjs
 */
const path = require('path');

// Node 环境没有 electron.remote.app，data-package 会走 ~/.poi 兜底；
// 显式指向 poi 的真实 userData（%APPDATA%/poi），与 Electron 运行时保持一致。
if (!process.env.POI_ITEM_IMPROVEMENT3_DATA_HOME && process.env.APPDATA) {
  process.env.POI_ITEM_IMPROVEMENT3_DATA_HOME = path.join(process.env.APPDATA, 'poi');
}

// jsdom 由开发机提供；找不到时给出明确提示。
let JSDOM;
try {
  ({ JSDOM } = require('C:\\Users\\吴芳武\\WorkBuddy\\2026-10-18-03-24-40\\devpreview\\node_modules\\jsdom'));
} catch (e) {
  try {
    ({ JSDOM } = require('jsdom'));
  } catch (e2) {
    console.error('需要 jsdom（devpreview/node_modules/jsdom）。此脚本仅用于开发机维护。');
    process.exit(2);
  }
}

const parser = require('../views/akashi-parser');
parser.setDomParser({ parseFromString: (html) => new JSDOM(html).window.document });

const updater = require('../views/akashi-updater');
updater.runAkashiUpdate({ onProgress: (m) => console.log(m) }).then((r) => {
  console.log(JSON.stringify({ status: r.status, version: r.version, itemCount: r.itemCount, error: r.error }));
  process.exit(r.status === 'updated' ? 0 : 1);
});
