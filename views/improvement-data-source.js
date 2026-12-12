"use strict";

exports.__esModule = true;
exports.getLocalImprovementData = getLocalImprovementData;
exports.refreshAkashiData = void 0;

var _fs = _interopRequireDefault(require("fs"));

var _lodash = _interopRequireDefault(require("lodash"));

var _dataPackage = require("./data-package");

var _dataPackageValidator = require("./data-package-validator");

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

function loadNedbAsMap(nedbPath, key = 'id') {
  if (!_fs.default.existsSync(nedbPath)) {
    throw new Error(`Improvement detail file not found: ${nedbPath}`);
  }

  const content = _fs.default.readFileSync(nedbPath, 'utf8');

  return (0, _lodash.default)(content.split('\n')).filter(Boolean).map(line => JSON.parse(line)).keyBy(key).value();
}

function loadListData(jsonPath) {
  if (!_fs.default.existsSync(jsonPath)) {
    throw new Error(`Improvement list file not found: ${jsonPath}`);
  }

  return (0, _dataPackageValidator.validateImprovementListData)(JSON.parse(_fs.default.readFileSync(jsonPath, 'utf8')));
}

function loadImprovementData() {
  const {
    detailPath,
    listPath
  } = (0, _dataPackage.getImprovementDataPaths)();
  return {
    items: loadNedbAsMap(detailPath, 'id'),
    list: loadListData(listPath)
  };
}

let localImprovementData = loadImprovementData();

// 装备改修3：数据直接从 akashi-list.me 抓取，不再走停更的 npm 包调度。
// 不再自动定时刷新（游戏只在版本更新时才改改修表，定时抓取既无用又费请求）；
// 改为界面上的「刷新数据」按钮手动触发，见 refreshAkashiData。
const _akashiUpdater = require("./akashi-updater");

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener(_akashiUpdater.AKASHI_UPDATED_EVENT, () => {
    localImprovementData = loadImprovementData();
  });
}

// 手动刷新：重建数据包并让本模块重新加载；UI 侧需自行 dispatch 重渲染。
exports.refreshAkashiData = async () => {
  const result = await (0, _akashiUpdater.runAkashiUpdate)();
  if (result && result.status === 'updated') {
    localImprovementData = loadImprovementData();
  }
  return result;
};

function getLocalImprovementData() {
  return localImprovementData;
}