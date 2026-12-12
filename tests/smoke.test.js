'use strict';

/* 启动链 smoke：静态解析所有本地 require 路径，确认目标文件/JSON 都存在；
   并校验 package.json 元信息与 i18n 命名空间一致。 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const dst = path.resolve(__dirname, '..');
const jsFiles = [];
function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    if (name === 'node_modules') continue;
    const f = path.join(dir, name);
    if (fs.statSync(f).isDirectory()) walk(f);
    else if (/\.js$/.test(name)) jsFiles.push(f);
  }
}
walk(dst);

let checked = 0;
for (const file of jsFiles) {
  const src = fs.readFileSync(file, 'utf8');
  const re = /require\(['"](\.[^'"]+)['"]\)/g;
  let m;
  while ((m = re.exec(src))) {
    const req = m[1];
    const target = path.resolve(path.dirname(file), req);
    const candidates = [target, target + '.js', target + '.json', path.join(target, 'index.js')];
    const ok = candidates.some((c) => fs.existsSync(c));
    assert.ok(ok, `${path.relative(dst, file)}: require('${req}') 目标不存在`);
    checked += 1;
  }
}
console.log(`  ok ${jsFiles.length} 个 JS 文件，${checked} 个本地 require 路径全部有效`);

const pkg = JSON.parse(fs.readFileSync(path.join(dst, 'package.json'), 'utf8'));
assert.strictEqual(pkg.name, 'poi-plugin-item-improvement3');
assert.strictEqual(pkg.poiPlugin.title, '装备改修3');
console.log(`  ok package.json: ${pkg.name} / ${pkg.poiPlugin.title} / v${pkg.version}`);

for (const lang of ['zh-CN', 'en-US', 'ja-JP', 'zh-TW']) {
  const j = JSON.parse(fs.readFileSync(path.join(dst, 'i18n', lang + '.json'), 'utf8'));
  assert.ok(j['Equipment Improvement'], `${lang} 缺少标题翻译`);
}
console.log('  ok i18n 四语言标题存在');

const map = JSON.parse(fs.readFileSync(path.join(dst, 'lib/master-map.json'), 'utf8'));
assert.ok(Object.keys(map.useitemByName).length > 50);
assert.ok(Object.keys(map.nameToIds).length > 1000);
console.log('  ok 内置映射表完整');

console.log('\n启动链 smoke 通过');
