'use strict';

/*
 * akashi-updater 落盘集成测试：
 * 注入真实 HTML 快照，跑完整抓取→生成→校验→激活流程，用临时 DATA_HOME 隔离。
 * 同时验证改修2 的缓存路径未被触碰。
 * 运行：node tests/akashi-updater.test.js
 */
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const WS = 'C:\\Users\\吴芳武\\WorkBuddy\\2026-10-18-03-24-40';
const { JSDOM } = require(path.join(WS, 'devpreview/node_modules/jsdom'));
const parser = require('../views/akashi-parser');
parser.setDomParser({ parseFromString: (html) => new JSDOM(html).window.document });

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'imp3-updater-'));
process.env.POI_ITEM_IMPROVEMENT3_DATA_HOME = tmpHome;

const dataPackage = require('../views/data-package');
const updater = require('../views/akashi-updater');

const MAIN_HTML = fs.readFileSync(path.join(WS, '.tmp/akashi-list-now.html'), 'utf8');
const DETAIL_CACHE = path.join(WS, '.tmp/refresh-improvement2/detail-cache');
const items = parser.parseMainPage(MAIN_HTML);
const detailHtmlById = {};
for (const item of items) {
  const file = path.join(DETAIL_CACHE, `detail-w${String(item.id).padStart(3, '0')}.html`);
  if (fs.existsSync(file)) detailHtmlById[item.id] = fs.readFileSync(file, 'utf8');
}

async function main() {
  console.log('akashi-updater 落盘测试');
  const before = fs.existsSync(path.join(tmpHome, 'plugin-data', 'poi-plugin-item-improvement3', 'kancolle-data'));
  assert.strictEqual(before, false, '临时 DATA_HOME 初始应无缓存');

  const result = await updater.runAkashiUpdate({ mainHtml: MAIN_HTML, detailHtmlById });
  console.log('  result', JSON.stringify({ status: result.status, version: result.version, itemCount: result.itemCount, error: result.error }));
  assert.strictEqual(result.status, 'updated', `更新失败: ${result.error}`);
  assert.ok(result.itemCount >= 370);
  assert.ok(/^akashi-\d{8}-\d{6}$/.test(result.version));

  const active = JSON.parse(fs.readFileSync(dataPackage.getActivePointerPath(), 'utf8'));
  assert.strictEqual(active.version, result.version);
  const paths = dataPackage.getImprovementDataPaths();
  const detailCount = fs.readFileSync(paths.detailPath, 'utf8').trim().split('\n').length;
  assert.strictEqual(detailCount, result.itemCount);
  console.log(`  ok 激活版本 ${active.version}，详情 ${detailCount} 条`);

  const state = JSON.parse(fs.readFileSync(path.join(dataPackage.getDataCacheRoot(), 'update-state.json'), 'utf8'));
  assert.strictEqual(state.lastSource, 'akashi-list');
  assert.strictEqual(state.lastError, null);
  console.log('  ok update-state 正确');

  // 校验改修2 缓存路径未被触碰（真实路径）
  const imp2Data = path.join(process.env.APPDATA, 'poi/plugin-data/poi-plugin-item-improvement2/kancolle-data');
  assert.ok(fs.existsSync(imp2Data), '改修2 缓存应仍存在');
  const imp2Active = JSON.parse(fs.readFileSync(path.join(imp2Data, 'active.json'), 'utf8'));
  assert.ok(imp2Active.version, '改修2 缓存应完好');
  console.log('  ok 改修2 缓存未被触碰', imp2Active.version);

  console.log('\n落盘集成测试通过');
}

main().catch((e) => {
  console.error('FAIL', e.stack || e);
  process.exitCode = 1;
});
