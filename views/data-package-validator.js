"use strict";

exports.__esModule = true;
exports.validateSchemaVersion = validateSchemaVersion;
exports.validateImprovementListData = validateImprovementListData;
exports.validateDataRoot = validateDataRoot;
exports.SUPPORTED_IMPROVEMENT_LIST_SCHEMA_VERSION = exports.SUPPORTED_IMPROVEMENT_SCHEMA_VERSION = void 0;

var _crypto = _interopRequireDefault(require("crypto"));

var _fs = _interopRequireDefault(require("fs"));

var _path = _interopRequireDefault(require("path"));

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

const SUPPORTED_IMPROVEMENT_SCHEMA_VERSION = 3;
exports.SUPPORTED_IMPROVEMENT_SCHEMA_VERSION = SUPPORTED_IMPROVEMENT_SCHEMA_VERSION;
const SUPPORTED_IMPROVEMENT_LIST_SCHEMA_VERSION = 2;
exports.SUPPORTED_IMPROVEMENT_LIST_SCHEMA_VERSION = SUPPORTED_IMPROVEMENT_LIST_SCHEMA_VERSION;

function validateSchemaVersion(value, expected, label) {
  const schemaVersion = Number(value);

  if (!Number.isInteger(schemaVersion) || schemaVersion !== expected) {
    throw new Error(`Unsupported ${label} schema ${value}; supported version is ${expected}`);
  }
}

function readJson(filePath, label) {
  try {
    return JSON.parse(_fs.default.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(`Invalid ${label}: ${error.message}`);
  }
}

function sha256(filePath) {
  return _crypto.default.createHash('sha256').update(_fs.default.readFileSync(filePath)).digest('hex');
}

function validateManifestFile(rootPath, manifest, relativePath) {
  const normalizedRelativePath = String(relativePath).replace(/\\/g, '/');

  if (_path.default.isAbsolute(normalizedRelativePath) || normalizedRelativePath.split('/').some(part => part === '..')) {
    throw new Error(`Unsafe data file path: ${relativePath}`);
  }

  const filePath = _path.default.join(rootPath, normalizedRelativePath);

  if (!_fs.default.existsSync(filePath)) {
    throw new Error(`Data file is missing: ${relativePath}`);
  }

  const expected = manifest.files && manifest.files[normalizedRelativePath];

  if (expected) {
    const stat = _fs.default.statSync(filePath);

    if (Number.isFinite(Number(expected.bytes)) && stat.size !== Number(expected.bytes)) {
      throw new Error(`Data file size mismatch: ${relativePath}`);
    }

    if (expected.sha256 && sha256(filePath) !== expected.sha256) {
      throw new Error(`Data file checksum mismatch: ${relativePath}`);
    }
  }

  return filePath;
}

function validateImprovementListData(data) {
  if (!data || !data.metadata || !Array.isArray(data.data) || data.data.length !== 8) {
    throw new Error('Invalid improvement list data');
  }

  if (Number(data.metadata.schemaVersion) !== SUPPORTED_IMPROVEMENT_LIST_SCHEMA_VERSION || !Array.isArray(data.metadata.rowSchema) || data.metadata.rowSchema.length !== 2 || data.metadata.rowSchema[0] !== 'itemId' || data.metadata.rowSchema[1] !== 'assistantTexts') {
    throw new Error('Unsupported improvement list schema');
  }

  data.data.forEach((rows, viewIndex) => {
    if (!Array.isArray(rows)) {
      throw new Error(`Invalid improvement list view: ${viewIndex}`);
    }

    rows.forEach(row => {
      if (!Array.isArray(row) || row.length !== 2 || !Number.isInteger(Number(row[0])) || !Array.isArray(row[1])) {
        throw new Error(`Invalid improvement list row: ${JSON.stringify(row)}`);
      }
    });
  });
  return data;
}

function readDetailIds(detailPath) {
  const ids = new Set();

  _fs.default.readFileSync(detailPath, 'utf8').split('\n').filter(Boolean).forEach(line => {
    const row = JSON.parse(line);

    if (!Number.isInteger(Number(row.id))) {
      throw new Error('Invalid improvement detail row');
    }

    ids.add(Number(row.id));
  });

  return ids;
}

function validateDataRoot(rootPath) {
  const manifestPath = _path.default.join(rootPath, 'manifest.json');

  if (!_fs.default.existsSync(manifestPath)) {
    throw new Error('Data manifest not found');
  }

  const manifest = readJson(manifestPath, 'data manifest');

  if (!manifest.packageVersion || !/^[A-Za-z0-9._-]+$/.test(String(manifest.packageVersion))) {
    throw new Error('Data manifest has an invalid package version');
  }

  const improvement = manifest.datasets && manifest.datasets.improvement;

  if (!improvement) {
    throw new Error('Data package does not contain the improvement dataset');
  }

  validateSchemaVersion(improvement.schemaVersion, SUPPORTED_IMPROVEMENT_SCHEMA_VERSION, 'improvement detail');
  validateSchemaVersion(improvement.listSchemaVersion, SUPPORTED_IMPROVEMENT_LIST_SCHEMA_VERSION, 'improvement list');
  const listRelativePath = improvement.list || 'improvement/list.json';
  const detailRelativePath = improvement.detail || 'improvement/detail.nedb';
  const listPath = validateManifestFile(rootPath, manifest, listRelativePath);
  const detailPath = validateManifestFile(rootPath, manifest, detailRelativePath);
  const list = validateImprovementListData(readJson(listPath, 'improvement list'));
  const detailIds = readDetailIds(detailPath);
  list.data.forEach(rows => rows.forEach(row => {
    if (!detailIds.has(Number(row[0]))) {
      throw new Error(`Improvement list references missing item: ${row[0]}`);
    }
  }));
  const iconDataset = manifest.datasets && manifest.datasets.useitemIcons;
  const iconDirectory = iconDataset && iconDataset.directory || 'assets/useitems';

  const resolveUseitemRelativePath = id => `${iconDirectory}/${id}.png`;

  const requiredIconIds = iconDataset && iconDataset.requiredIds || [];
  requiredIconIds.forEach(id => {
    validateManifestFile(rootPath, manifest, resolveUseitemRelativePath(id));
  });
  return {
    rootPath,
    manifestPath,
    manifest,
    version: String(manifest.packageVersion || ''),
    listPath,
    detailPath,
    useitemPath: id => _path.default.join(rootPath, resolveUseitemRelativePath(id))
  };
}