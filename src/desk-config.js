(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DeskConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var CATALOG = {
    widthsCm: [120, 140, 160, 180],
    depthsCm: [60, 70, 80],
    basePrice: { 120: 399, 140: 459, 160: 519, 180: 589 },
    depthSurcharge: { 60: 0, 70: 35, 80: 70 },
    finishes: {
      oak: { label: 'Natural oak', price: 0, color: '#b58b5a', edge: '#7c5b39' },
      white: { label: 'Warm white', price: 24, color: '#e7e5e4', edge: '#b8b5b2' },
      walnut: { label: 'Walnut', price: 58, color: '#6b4226', edge: '#3f2515' },
      graphite: { label: 'Graphite', price: 42, color: '#374151', edge: '#111827' }
    },
    towerPrice: 129,
    shelfPrice: 36,
    cableTrayPrice: 29,
    maxShelves: 3,
    deskHeightCm: 75
  };
  var DEFAULTS = { widthCm: 160, depthCm: 70, tower: 'right', shelves: 2, finish: 'oak', cableTray: true };

  function sanitize(raw) {
    var v = raw && typeof raw === 'object' ? raw : {};
    var width = CATALOG.widthsCm.indexOf(Number(v.widthCm)) !== -1 ? Number(v.widthCm) : DEFAULTS.widthCm;
    var depth = CATALOG.depthsCm.indexOf(Number(v.depthCm)) !== -1 ? Number(v.depthCm) : DEFAULTS.depthCm;
    var tower = ['left', 'right', 'none'].indexOf(v.tower) !== -1 ? v.tower : DEFAULTS.tower;
    var shelves = Math.round(Number(v.shelves));
    if (!Number.isFinite(shelves)) shelves = DEFAULTS.shelves;
    shelves = Math.min(CATALOG.maxShelves, Math.max(0, shelves));
    if (tower === 'none') shelves = 0;
    var finish = Object.prototype.hasOwnProperty.call(CATALOG.finishes, v.finish) ? v.finish : DEFAULTS.finish;
    return {
      widthCm: width,
      depthCm: depth,
      tower: tower,
      shelves: shelves,
      finish: finish,
      cableTray: typeof v.cableTray === 'boolean' ? v.cableTray : DEFAULTS.cableTray
    };
  }

  function priceConfig(raw) {
    var cfg = sanitize(raw);
    var base = CATALOG.basePrice[cfg.widthCm] + CATALOG.depthSurcharge[cfg.depthCm];
    var tower = cfg.tower === 'none' ? 0 : CATALOG.towerPrice;
    var shelves = cfg.shelves * CATALOG.shelfPrice;
    var finish = CATALOG.finishes[cfg.finish].price;
    var tray = cfg.cableTray ? CATALOG.cableTrayPrice : 0;
    return { config: cfg, base: base, tower: tower, shelves: shelves, finish: finish, cableTray: tray, total: base + tower + shelves + finish + tray };
  }

  function checkFit(raw, room) {
    var cfg = sanitize(raw);
    var r = room && typeof room === 'object' ? room : {};
    var roomW = Number(r.widthCm), roomD = Number(r.depthCm);
    var haveW = r.widthCm !== null && r.widthCm !== '' && Number.isFinite(roomW) && roomW > 0;
    var haveD = r.depthCm !== null && r.depthCm !== '' && Number.isFinite(roomD) && roomD > 0;
    var issues = [];
    var status = 'fits';
    if (haveW) {
      var wGap = Math.round((roomW - cfg.widthCm) * 10) / 10;
      if (wGap < 0) {
        issues.push('Desk is ' + Math.abs(wGap) + ' cm wider than the wall space');
        status = 'too_big';
      } else if (wGap < 5) {
        issues.push('Only ' + wGap + ' cm side clearance; allow 5 cm for arms and airflow');
        if (status !== 'too_big') status = 'tight';
      }
    }
    if (haveD) {
      var dGap = Math.round((roomD - cfg.depthCm) * 10) / 10;
      if (dGap < 0) {
        issues.push('Desk is ' + Math.abs(dGap) + ' cm deeper than the available depth');
        status = 'too_big';
      } else if (dGap < 70) {
        issues.push('Only ' + dGap + ' cm left for a chair behind the desk; 70 cm is recommended');
        if (status !== 'too_big') status = 'tight';
      }
    }
    return {
      status: status,
      fits: status !== 'too_big',
      checked: haveW || haveD,
      widthClearanceCm: haveW ? Math.round((roomW - cfg.widthCm) * 10) / 10 : null,
      depthClearanceCm: haveD ? Math.round((roomD - cfg.depthCm) * 10) / 10 : null,
      issues: issues
    };
  }

  function encodeConfig(raw) {
    var c = sanitize(raw);
    var towerCode = c.tower === 'left' ? 'L' : c.tower === 'right' ? 'R' : 'N';
    return ['MF', c.widthCm, c.depthCm, towerCode, c.shelves, c.finish, c.cableTray ? '1' : '0'].join('.');
  }

  function decodeConfig(code) {
    if (typeof code !== 'string') return null;
    var parts = code.trim().split('.');
    if (parts.length !== 7 || parts[0] !== 'MF') return null;
    var towers = { L: 'left', R: 'right', N: 'none' };
    var tower = towers[parts[3]];
    if (!tower) return null;
    var width = Number(parts[1]);
    var depth = Number(parts[2]);
    var shelves = Number(parts[4]);
    var tray = parts[6];
    if (CATALOG.widthsCm.indexOf(width) === -1 || CATALOG.depthsCm.indexOf(depth) === -1) return null;
    if (!Number.isInteger(shelves) || shelves < 0 || shelves > CATALOG.maxShelves) return null;
    if (!Object.prototype.hasOwnProperty.call(CATALOG.finishes, parts[5])) return null;
    if (tray !== '0' && tray !== '1') return null;
    if (tower === 'none' && shelves !== 0) return null;
    return { widthCm: width, depthCm: depth, tower: tower, shelves: shelves, finish: parts[5], cableTray: tray === '1' };
  }

  function parseHash(hash) {
    var text = String(hash || '').replace(/^#/, '');
    if (text.indexOf('cfg=') === 0) text = text.slice(4);
    var code;
    try {
      code = decodeURIComponent(text.split('&')[0]);
    } catch (e) {
      return null;
    }
    return decodeConfig(code);
  }

  return {
    CATALOG: CATALOG,
    DEFAULTS: DEFAULTS,
    sanitize: sanitize,
    priceConfig: priceConfig,
    checkFit: checkFit,
    encodeConfig: encodeConfig,
    decodeConfig: decodeConfig,
    parseHash: parseHash
  };
});
