"use strict";

exports.__esModule = true;
exports.getDataCacheRoot = getDataCacheRoot;
exports.getBundledDataRoot = getBundledDataRoot;
exports.getActivePointerPath = getActivePointerPath;
exports.getCachedVersionRoot = getCachedVersionRoot;
exports.resetDataPackageResolution = resetDataPackageResolution;
exports.DATA_PACKAGE_TAG = exports.DATA_PACKAGE_NAME = exports.getUseitemIconPath = exports.getImprovementDataPaths = exports.getDataPackageVersion = exports.getDataPackageManifest = void 0;

var _fs = _interopRequireDefault(require("fs"));

var _os = _interopRequireDefault(require("os"));

var _path = _interopRequireDefault(require("path"));

var _dataPackageValidator = require("./data-package-validator");

exports.SUPPORTED_IMPROVEMENT_LIST_SCHEMA_VERSION = _dataPackageValidator.SUPPORTED_IMPROVEMENT_LIST_SCHEMA_VERSION;
exports.SUPPORTED_IMPROVEMENT_SCHEMA_VERSION = _dataPackageValidator.SUPPORTED_IMPROVEMENT_SCHEMA_VERSION;
exports.validateSchemaVersion = _dataPackageValidator.validateSchemaVersion;

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

const PACKAGE_NAME = '@sakura2333/kancolle-data';
const PACKAGE_TAG = 'improvement3';

const BUNDLED_ROOT = _path.default.resolve(__dirname, '../data/kancolle-data');

let resolvedPackage = null;

function ensureDir(directory) {
  if (_fs.default.existsSync(directory)) return;

  const parent = _path.default.dirname(directory);

  if (parent !== directory) ensureDir(parent);

  try {
    _fs.default.mkdirSync(directory);
  } catch (error) {
    if (!_fs.default.existsSync(directory)) throw error;
  }
}

function getPoiUserDataPath() {
  if (process.env.POI_ITEM_IMPROVEMENT3_DATA_HOME) {
    return process.env.POI_ITEM_IMPROVEMENT3_DATA_HOME;
  }

  try {
    // eslint-disable-next-line global-require
    const electron = require('electron');

    const app = electron.remote && electron.remote.app ? electron.remote.app : electron.app;

    if (app && typeof app.getPath === 'function') {
      return app.getPath('userData');
    }
  } catch (error) {// Node-based tests and non-Electron tooling use the fallback below.
  }

  return _path.default.join(_os.default.homedir(), '.poi');
}

function getDataCacheRoot() {
  const root = _path.default.join(getPoiUserDataPath(), 'plugin-data', 'poi-plugin-item-improvement3', 'kancolle-data');

  ensureDir(root);
  return root;
}

function getBundledDataRoot() {
  return BUNDLED_ROOT;
}

function getActivePointerPath() {
  return _path.default.join(getDataCacheRoot(), 'active.json');
}

function getCachedVersionRoot(version) {
  const normalizedVersion = String(version || '');

  if (!normalizedVersion || !/^[A-Za-z0-9._-]+$/.test(normalizedVersion)) {
    throw new Error(`Unsafe data package version: ${version}`);
  }

  return _path.default.join(getDataCacheRoot(), 'versions', normalizedVersion);
}

function readActiveVersion() {
  const pointerPath = getActivePointerPath();
  if (!_fs.default.existsSync(pointerPath)) return null;

  try {
    const pointer = JSON.parse(_fs.default.readFileSync(pointerPath, 'utf8'));
    return pointer && pointer.version ? String(pointer.version) : null;
  } catch (error) {
    return null;
  }
}

function resolveDataPackage() {
  if (resolvedPackage) return resolvedPackage;
  const activeVersion = readActiveVersion();

  if (activeVersion) {
    try {
      resolvedPackage = (0, _dataPackageValidator.validateDataRoot)(getCachedVersionRoot(activeVersion));
      return resolvedPackage;
    } catch (error) {// A partial/corrupt cache must never prevent the bundled snapshot from loading.
    }
  }

  resolvedPackage = (0, _dataPackageValidator.validateDataRoot)(BUNDLED_ROOT);
  return resolvedPackage;
}

function resetDataPackageResolution() {
  resolvedPackage = null;
}

const getDataPackageManifest = () => resolveDataPackage().manifest;

exports.getDataPackageManifest = getDataPackageManifest;

const getDataPackageVersion = () => resolveDataPackage().version;

exports.getDataPackageVersion = getDataPackageVersion;

const getImprovementDataPaths = () => {
  const pkg = resolveDataPackage();
  return {
    listPath: pkg.listPath,
    detailPath: pkg.detailPath
  };
};

exports.getImprovementDataPaths = getImprovementDataPaths;

const getUseitemIconPath = id => {
  const iconPath = resolveDataPackage().useitemPath(id);
  return _fs.default.existsSync(iconPath) ? iconPath : null;
};

exports.getUseitemIconPath = getUseitemIconPath;
const DATA_PACKAGE_NAME = PACKAGE_NAME;
exports.DATA_PACKAGE_NAME = DATA_PACKAGE_NAME;
const DATA_PACKAGE_TAG = PACKAGE_TAG;
exports.DATA_PACKAGE_TAG = DATA_PACKAGE_TAG;