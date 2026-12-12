"use strict";

exports.__esModule = true;
exports.Divider = void 0;

var _react = _interopRequireDefault(require("react"));

function _interopRequireDefault(obj) { return obj && obj.__esModule ? obj : { default: obj }; }

const Divider = () => _react.default.createElement("hr", {
  className: "divider",
  style: {
    width: '100%'
  }
});

exports.Divider = Divider;