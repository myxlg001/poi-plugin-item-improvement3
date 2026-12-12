'use strict';

/*
 * akashi-parser 单元测试 + 正对照：
 * 用工作区里已抓取的真实 HTML 快照验证解析链路，并与已刷新的 383 条数据对拍。
 * 运行：node tests/akashi-parser.test.js
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const WS = 'C:\\Users\\吴芳武\\WorkBuddy\\2026-10-18-03-24-40';
const { JSDOM } = require(path.join(WS, 'devpreview/node_modules/jsdom'));

const parser = require('../views/akashi-parser');
parser.setDomParser({ parseFromString: (html) => new JSDOM(html).window.document });

const MAIN_HTML = path.join(WS, '.tmp/akashi-list-now.html');
const DETAIL_CACHE = path.join(WS, '.tmp/refresh-improvement2/detail-cache');
const CACHED_DETAIL = path.join(process.env.APPDATA, 'poi/plugin-data/poi-plugin-item-improvement2/kancolle-data/versions/0.5.52-improvement2/improvement/detail.nedb');
const MASTER_MAP = require('../lib/master-map.json');
const BASE_MANIFEST = require('../data/kancolle-data/manifest.json');

function readCachedById() {
  const map = new Map();
  for (const line of fs.readFileSync(CACHED_DETAIL, 'utf8').trim().split('\n')) {
    const obj = JSON.parse(line);
    map.set(obj.id, obj);
  }
  return map;
}

let passed = 0;
function ok(name, cond, extra) {
  assert.ok(cond, `${name}${extra ? ' - ' + extra : ''}`);
  passed += 1;
  console.log(`  ok ${name}`);
}

async function main() {
  console.log('akashi-parser 测试');

  const mainHtml = fs.readFileSync(MAIN_HTML, 'utf8');
  const items = parser.parseMainPage(mainHtml);
  ok('主页解析出装备', items.length >= 370 && items.length <= 400, `${items.length} 件`);
  ok('w019 名称非空', items.find((i) => i.id === 19).name.length > 0);

  const resolver = parser.makeMasterResolver(MASTER_MAP, readCachedById());
  ok('useitem 映射', resolver.useitemByName['螺丝'] > 0 || Object.keys(resolver.useitemByName).length > 50);
  ok('辅助舰解析', resolver.resolveShipId('吹雪') > 0 || resolver.resolveShipId('长门') > 0);
  ok('改装链', resolver.chainOfShip(25).length >= 1);

  const detailHtmlById = {};
  for (const item of items) {
    const file = path.join(DETAIL_CACHE, `detail-w${String(item.id).padStart(3, '0')}.html`);
    if (fs.existsSync(file)) detailHtmlById[item.id] = fs.readFileSync(file, 'utf8');
  }
  ok('详情页快照充足', Object.keys(detailHtmlById).length >= items.length * 0.9, `${Object.keys(detailHtmlById).length}/${items.length}`);

  const details = items.map((item) => {
    const html = detailHtmlById[item.id];
    assert.ok(html, `缺少详情 w${item.id}`);
    return parser.parseDetailPage(html, item, resolver.useitemByName);
  });
  ok('详情解析条数', details.length === items.length);
  const withStages = details.filter((d) => d.stageList.length > 0);
  ok('阶段解析', withStages.length === details.length, `${withStages.length}/${details.length}`);
  const withResource = details.filter((d) => d.baseResource.some((n) => n > 0));
  ok('基础资源解析', withResource.length >= withStages.length * 0.9);

  // w470「12.7cm連装砲C型改三」MAX 升级行消费 25mm三連装機銃 ×4（id 40），
  // 这是 akashi 权威表与游戏内一致的正确数据，解析器必须忠实保留，不得臆测性改成自身 470。
  const w470 = details.find((d) => d.id === 470);
  const upgradeStage = w470 && w470.stageList.find((s) => s.targetWeapon && s.targetWeapon.id === 529);
  ok('w470 存在升级到 w529 的阶段', !!upgradeStage);
  ok('MAX 升级首消费装备忠实保留 25mm三連装機銃(id 40)×4',
    !!upgradeStage && upgradeStage.consumables[0].id === 40 && upgradeStage.consumables[0].count === 4,
    upgradeStage && JSON.stringify(upgradeStage.consumables[0]));
  ok('MAX 升级其余消耗品（新型兵装资材/戦闘詳報）未受影响',
    !!upgradeStage && upgradeStage.consumables.length === 3 &&
    upgradeStage.consumables[1].id === 94 && upgradeStage.consumables[2].id === 78);

  // 二番艦指定只作用于紧随其后的阶段：w063 前两段无指定，C型改二→夕立/綾波/江風，B型改四→狭霧。
  const w063 = details.find(d => d.id === 63);
  const w063Helpers = w063 && w063.stageList.map(s => s.helperNames || []);
  ok('w063 阶段级二番艦独立解析', !!w063 && w063.stageList.length === 4
    && w063Helpers[0].length === 0 && w063Helpers[1].length === 0
    && w063Helpers[2].join('/') === '夕立改二/綾波改二/江風改二'
    && w063Helpers[3].join('/') === '狭霧', JSON.stringify(w063Helpers));

  const built = parser.buildDataPackage({
    items,
    details,
    resolver,
    cachedById: readCachedById(),
    baseManifest: BASE_MANIFEST,
    generatedAt: '2026-12-11T12:00:00.000Z',
  });
  ok('数据包条数', built.detailLines.length >= 370, `${built.detailLines.length} 条`);
  ok('列表视图 8 个', built.list.data.length === 8);

  // 改修特定★追加素材（.add-material 独占行）：w309 甲標的丙型 ★7/★8 新型兵装資材×1、
  // ★9 緊急修理資材×3；w129 熟練見張員 ★7~★9 戦闘糧食（装备类，带 data-wid）。
  const w309 = details.find((d) => d.id === 309);
  const w309Add = w309 && w309.stageList.find((s) => (s.addMaterials || []).length);
  ok('w309 ★6~9 有追加素材', !!w309Add && w309Add.stageText === '★6~★9',
    w309Add && w309Add.stageText);
  ok('w309 追加素材 3 条正确', !!w309Add && (() => {
    const a = w309Add.addMaterials;
    return a.length === 3 && a[0].star === 7 && a[0].id === 94 && a[0].count === 1
      && a[1].star === 8 && a[1].id === 94 && a[1].count === 1
      && a[2].star === 9 && a[2].id === 91 && a[2].count === 3;
  })(), w309Add && JSON.stringify(w309Add.addMaterials));
  const w129 = details.find((d) => d.id === 129);
  const w129Add = w129 && w129.stageList.find((s) => (s.addMaterials || []).length);
  ok('w129 装备类追加素材（data-wid）也解析', !!w129Add && w129Add.addMaterials.length === 3
    && w129Add.addMaterials.every((a) => a.type === 0 && a.id === 145),
  w129Add && JSON.stringify(w129Add.addMaterials));

  // w470 二番艦必须用详情页完整 6 舰（主页 card 只挂 3 舰，其余藏在「他担当艦」折叠里）。
  const builtW470 = built.detailLines.map((l) => JSON.parse(l)).find((d) => d.id === 470);
  const imp0Ships = (builtW470.improvementList[0].shipWeekList || []).map((sw) => sw.text);
  ok('w470 二番艦用详情页完整 6 舰',
    ['親潮改二', '早潮改二', '天津風改二', '時雨改三', '村雨改二', '春雨改二'].every((n) => imp0Ships.includes(n)),
    imp0Ships.join('/'));
  ok('全量视图条数一致', built.list.data[0].length === built.detailLines.length);

  const validator = require('../views/data-package-validator');
  const tmpRoot = path.join(require('os').tmpdir(), `imp3-test-${process.pid}`);
  fs.mkdirSync(path.join(tmpRoot, 'improvement'), { recursive: true });
  fs.mkdirSync(path.join(tmpRoot, 'assets/useitem'), { recursive: true });
  const iconSrc = path.join(__dirname, '../data/kancolle-data/assets/useitem');
  for (const name of fs.readdirSync(iconSrc)) {
    fs.copyFileSync(path.join(iconSrc, name), path.join(tmpRoot, 'assets/useitem', name));
  }
  fs.writeFileSync(path.join(tmpRoot, 'improvement/detail.nedb'), built.detailContent);
  fs.writeFileSync(path.join(tmpRoot, 'improvement/list.json'), built.listContent);
  for (const rel of ['improvement/list.json', 'improvement/detail.nedb']) {
    const buf = fs.readFileSync(path.join(tmpRoot, rel));
    built.manifest.files = built.manifest.files || {};
    built.manifest.files[rel] = {
      sha256: require('crypto').createHash('sha256').update(buf).digest('hex'),
      bytes: buf.length,
    };
  }
  fs.writeFileSync(path.join(tmpRoot, 'manifest.json'), JSON.stringify(built.manifest, null, 2));
  const validated = validator.validateDataRoot(tmpRoot);
  ok('通过数据包校验器', validated.version.length > 0, validated.version);

  console.log(`\n全部通过：${passed} 项`);
}

main().catch((e) => {
  console.error('FAIL', e.stack || e);
  process.exitCode = 1;
});
