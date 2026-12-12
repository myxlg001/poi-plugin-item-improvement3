# 装备改修3

poi 插件：查看舰娘装备的改修日程、改修路线、消耗与所需素材，改修数据可手动更新。

## 功能

- 按星期查看当日可改修的装备（日～六）、全部装备、改修计划与开发公式
- 显示每件装备的改修路线、二番舰、消耗资材，并支持并列改修表与冻结路线对账
- 装备类别过滤、按装备名或 ID 搜索（支持中文名）
- 装备图标悬停显示属性；改修素材可查看其开发配方提示
- 在改修链上跳转/回溯到上一级装备
- 「更新数据」按钮从 akashi-list.me 手动刷新改修数据；内置数据包快照可离线启动

## 数据

插件自带通过校验的改修数据快照，可离线使用。点击界面上的「更新数据」按钮会从 akashi-list.me 抓取并重建数据包；不会在后台定时抓取。更新失败时保留当前可用的数据。

## 开发

```bash
npm install --include=dev
node tests/*.test.js
```

注意：本目录安装的是编译后的 `.js`，不含 `.es` 源码。请勿运行 `npm test` 或 `npm run prepack`——它们会执行 `clean:js` 删除 `views/` 下的源码。回归测试直接逐套运行 `node tests/*.test.js`。

## 致谢

特此致谢以下项目与网站：前两项的部分逻辑与界面移植自对应插件，开发公式功能参考了第三项的网站。

- **装备信息**（`poi-plugin-item-info`）—— 装备类别过滤栏与装备图标悬停属性提示移植自该插件。
  https://github.com/poooi/plugin-item-info
- **装备改修2**（`poi-plugin-item-improvement2`）—— 本插件的前身，改修路线与素材展示的基础。
  https://github.com/sakura2333/plugin-item-improvement
- **装备开发计算器网站** —— 开发公式功能参考该网站实现。
  https://xn--uesr8qr0rdwk.cn/kc-development-tools/#/gen
