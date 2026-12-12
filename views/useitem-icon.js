"use strict";

exports.__esModule = true;
exports.UseitemIcon = void 0;

var _classnames = _interopRequireDefault(require("classnames"));

var _fs = _interopRequireDefault(require("fs"));

var _propTypes = _interopRequireDefault(require("prop-types"));

var _react = _interopRequireWildcard(require("react"));

var _path = require("path");

var _reactRedux = require("react-redux");

var _selectors = require("views/utils/selectors");

var _lodash = _interopRequireDefault(require("lodash"));

var _dataPackage = require("./data-package");

function _interopRequireWildcard(obj) { if (obj && obj.__esModule) { return obj; } else { var newObj = {}; if (obj != null) { for (var key in obj) { if (Object.prototype.hasOwnProperty.call(obj, key)) { var desc = Object.defineProperty && Object.getOwnPropertyDescriptor ? Object.getOwnPropertyDescriptor(obj, key) : {}; if (desc.get || desc.set) { Object.defineProperty(newObj, key, desc); } else { newObj[key] = obj[key]; } } } } newObj.default = obj; return newObj; } }

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

const fallback = (0, _path.resolve)(__dirname, '../data/fallback/useitem.svg');

class StaticUseitemIcon extends _react.Component {
  constructor(...args) {
    var _temp;

    return _temp = super(...args), Object.defineProperty(this, "shouldComponentUpdate", {
      configurable: true,
      enumerable: true,
      writable: true,
      value: nextProps => !_lodash.default.isEqual(nextProps, this.props)
    }), _temp;
  }

  render() {
    const {
      useitemId,
      className,
      useSVGIcon
    } = this.props;
    const classNames = (0, _classnames.default)(useSVGIcon ? 'svg' : 'png', className);
    const packageIcon = (0, _dataPackage.getUseitemIconPath)(useitemId);
    const src = packageIcon && _fs.default.existsSync(packageIcon) ? packageIcon : fallback;
    return _react.default.createElement("img", {
      src: src,
      alt: `useitem #${useitemId}`,
      className: classNames
    });
  }

}

Object.defineProperty(StaticUseitemIcon, "propTypes", {
  configurable: true,
  enumerable: true,
  writable: true,
  value: {
    useitemId: _propTypes.default.number.isRequired,
    className: _propTypes.default.string.isRequired,
    useSVGIcon: _propTypes.default.bool.isRequired
  }
});
const UseitemIcon = (0, _reactRedux.connect)(state => ({
  useSVGIcon: _lodash.default.get((0, _selectors.configSelector)(state), 'poi.useSVGIcon')
}))(StaticUseitemIcon);
exports.UseitemIcon = UseitemIcon;