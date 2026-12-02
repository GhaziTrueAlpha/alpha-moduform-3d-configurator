'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const api = require('../src/desk-config.js');
let passed = 0;

function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok - ' + name);
}

check('default desk price breaks down to 784 dollars', () => {
  const priced = api.priceConfig({});
  assert.deepStrictEqual(priced.config, api.DEFAULTS);
  assert.strictEqual(priced.base, 519 + 35);
  assert.strictEqual(priced.tower, 129);
  assert.strictEqual(priced.shelves, 72);
  assert.strictEqual(priced.finish, 0);
  assert.strictEqual(priced.cableTray, 29);
  assert.strictEqual(priced.total, 784);
});

check('tower none removes tower price and zeroes shelves', () => {
  const priced = api.priceConfig({ widthCm: 120, depthCm: 60, tower: 'none', shelves: 3, finish: 'walnut', cableTray: false });
  assert.strictEqual(priced.config.shelves, 0);
  assert.strictEqual(priced.tower, 0);
  assert.strictEqual(priced.shelves, 0);
  assert.strictEqual(priced.total, 399 + 0 + 0 + 58 + 0);
});

check('sanitizer rejects unknown options and clamps shelf counts', () => {
  const cfg = api.sanitize({ widthCm: 999, depthCm: 55, tower: 'center', shelves: 99, finish: 'glass', cableTray: 'yes' });
  assert.deepStrictEqual(cfg, { widthCm: 160, depthCm: 70, tower: 'right', shelves: 3, finish: 'oak', cableTray: true });
  assert.deepStrictEqual(api.sanitize({ cableTray: false, tower: 'none', shelves: 2 }).cableTray, false);
  assert.strictEqual(api.sanitize({ tower: 'none', shelves: 2 }).shelves, 0);
  assert.strictEqual(api.sanitize(null).widthCm, 160);
  assert.strictEqual(api.sanitize({ widthCm: '160', depthCm: '80', shelves: '2', cableTray: false }).depthCm, 80);
});

check('share codes round-trip and reject corrupt payloads', () => {
  const raw = { widthCm: 180, depthCm: 80, tower: 'left', shelves: 3, finish: 'walnut', cableTray: false };
  const code = api.encodeConfig(raw);
  assert.strictEqual(code, 'MF.180.80.L.3.walnut.0');
  assert.deepStrictEqual(api.decodeConfig(code), raw);
  assert.strictEqual(api.decodeConfig('MF.999.80.L.3.walnut.0'), null);
  assert.strictEqual(api.decodeConfig('MF.180.80.X.3.walnut.0'), null);
  assert.strictEqual(api.decodeConfig('MF.180.80.L.9.walnut.0'), null);
  assert.strictEqual(api.decodeConfig('MF.180.80.L.1.5.walnut.0'), null);
  assert.strictEqual(api.decodeConfig('MF.180.80.N.2.walnut.0'), null);
  assert.strictEqual(api.decodeConfig('MF.180.80.L.1.walnut.2'), null);
  assert.strictEqual(api.decodeConfig('MF.180.80.L.1.walnut.1.extra'), null);
  assert.strictEqual(api.decodeConfig(null), null);
  assert.strictEqual(api.decodeConfig('  MF.120.60.N.0.oak.0  ').tower, 'none');
});

check('URL hash parser accepts raw and cfg-prefixed codes and rejects malformed escapes', () => {
  assert.deepStrictEqual(api.parseHash('#MF.140.70.R.1.white.1'), { widthCm: 140, depthCm: 70, tower: 'right', shelves: 1, finish: 'white', cableTray: true });
  assert.deepStrictEqual(api.parseHash('#cfg=MF.140.70.R.1.white.1&utm=x'), { widthCm: 140, depthCm: 70, tower: 'right', shelves: 1, finish: 'white', cableTray: true });
  assert.strictEqual(api.parseHash('#cfg=%E0%A4%A'), null);
  assert.strictEqual(api.parseHash('#MF.140.70.R.1.nope.1'), null);
  assert.deepStrictEqual(api.parseHash('#MF.140.70.R.1.white.1&extra=1'), { widthCm: 140, depthCm: 70, tower: 'right', shelves: 1, finish: 'white', cableTray: true });
  assert.strictEqual(api.parseHash(''), null);
  assert.strictEqual(api.parseHash(undefined), null);
});

check('room fit distinguishes comfortable, tight, too-large, fractional, and empty cases', () => {
  const cfg = { widthCm: 160, depthCm: 70 };
  const spare = api.checkFit(cfg, { widthCm: 200, depthCm: 160 });
  assert.strictEqual(spare.status, 'fits');
  assert.strictEqual(spare.widthClearanceCm, 40);
  assert.strictEqual(spare.depthClearanceCm, 90);
  assert.deepStrictEqual(spare.issues, []);
  const tight = api.checkFit(cfg, { widthCm: 164, depthCm: 100 });
  assert.strictEqual(tight.status, 'tight');
  assert.strictEqual(tight.widthClearanceCm, 4);
  assert.ok(tight.issues.some((i) => i.includes('side clearance')));
  assert.ok(tight.issues.some((i) => i.includes('chair behind the desk')));
  const widthTight = api.checkFit(cfg, { widthCm: 163, depthCm: 300 });
  assert.strictEqual(widthTight.status, 'tight');
  assert.ok(widthTight.issues.some((i) => i.includes('side clearance')));
  const big = api.checkFit(cfg, { widthCm: 150, depthCm: 150 });
  assert.strictEqual(big.status, 'too_big');
  assert.strictEqual(big.fits, false);
  assert.strictEqual(big.widthClearanceCm, -10);
  const depthBig = api.checkFit(cfg, { widthCm: 300, depthCm: 60 });
  assert.strictEqual(depthBig.status, 'too_big');
  assert.strictEqual(depthBig.depthClearanceCm, -10);
  const unchecked = api.checkFit(cfg, {});
  assert.strictEqual(unchecked.checked, false);
  assert.strictEqual(unchecked.status, 'fits');
  assert.strictEqual(api.checkFit(cfg, { widthCm: 0, depthCm: 'abc' }).checked, false);
  assert.strictEqual(api.checkFit(cfg, null).widthClearanceCm, null);
});

check('release page and scripts expose PlayCanvas, room guides, and keyboard orbit hooks', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const scene = fs.readFileSync(path.join(root, 'src', 'desk-scene.js'), 'utf8');
  const main = fs.readFileSync(path.join(root, 'src', 'desk-main.js'), 'utf8');
  for (const id of ['stage', 'width', 'depth', 'tower', 'shelves', 'finish', 'tray', 'roomW', 'roomD', 'total', 'breakdown', 'fit', 'fitIssues', 'shareCode', 'copyBtn', 'resetBtn', 'viewerNotice', 'live']) {
    assert.ok(html.includes('id="' + id + '"'), 'missing #' + id);
  }
  assert.ok(html.includes('playcanvas@2.4.0/build/playcanvas.min.js'));
  assert.ok(html.includes('name="description"'));
  assert.ok(html.includes('lang="en"'));
  assert.ok(/<canvas[^>]+tabindex="0"/.test(html));
  assert.ok(scene.includes('pc.Application'));
  assert.ok(scene.includes('setRoom'));
  assert.ok(scene.includes("addEventListener('keydown'"));
  assert.ok(main.includes('viewer.setRoom'));
  assert.ok(main.includes('parseHash'));
  assert.ok(main.includes("hashchange"));
  assert.ok(!scene.includes('TODO'));
});

console.log('ModuForm checks: ' + passed + ' passed');
