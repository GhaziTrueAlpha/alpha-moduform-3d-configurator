(function () {
  'use strict';
  var api = window.DeskConfig;
  if (!api) return;
  function $(id) { return document.getElementById(id); }
  var els = {
    width: $('width'), depth: $('depth'), tower: $('tower'), shelves: $('shelves'), finish: $('finish'), tray: $('tray'),
    roomW: $('roomW'), roomD: $('roomD'), total: $('total'), breakdown: $('breakdown'), fit: $('fit'), fitIssues: $('fitIssues'),
    shareCode: $('shareCode'), copyBtn: $('copyBtn'), resetBtn: $('resetBtn'), notice: $('viewerNotice'), canvas: $('stage'), live: $('live')
  };
  var viewer = null;
  var config = api.sanitize(api.parseHash(window.location.hash) || {});
  var announceTimer = null;

  function money(n) { return '$' + Number(n).toFixed(2); }
  function roomValue(el) {
    if (!el || el.value === null || String(el.value).trim() === '') return null;
    var n = Number(el.value);
    return Number.isFinite(n) && n > 0 ? Math.min(600, n) : null;
  }
  function room() { return { widthCm: roomValue(els.roomW), depthCm: roomValue(els.roomD) }; }
  function announce(text) {
    if (!els.live) return;
    els.live.textContent = '';
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(function () { els.live.textContent = text; }, 120);
  }
  function readControls() {
    return api.sanitize({
      widthCm: Number(els.width.value), depthCm: Number(els.depth.value), tower: els.tower.value,
      shelves: Number(els.shelves.value), finish: els.finish.value, cableTray: els.tray.checked
    });
  }
  function writeControls(cfg) {
    els.width.value = String(cfg.widthCm);
    els.depth.value = String(cfg.depthCm);
    els.tower.value = cfg.tower;
    els.shelves.value = String(cfg.shelves);
    els.shelves.disabled = cfg.tower === 'none';
    els.finish.value = cfg.finish;
    els.tray.checked = cfg.cableTray;
  }
  function render(raw, syncHash, announceChange) {
    config = api.sanitize(raw);
    writeControls(config);
    var priced = api.priceConfig(config);
    var fit = api.checkFit(config, room());
    els.total.textContent = money(priced.total);
    els.breakdown.textContent = 'Frame and top ' + money(priced.base + priced.tower + priced.shelves) + ' + finish ' + money(priced.finish) + ' + cable tray ' + money(priced.cableTray);
    els.fit.textContent = fit.status === 'fits' ? (fit.checked ? 'Fits with room to spare' : 'Enter room size to check fit') : fit.status === 'tight' ? 'Fits, but clearance is tight' : 'Too large for this space';
    els.fit.className = 'fit ' + fit.status;
    els.fitIssues.innerHTML = '';
    fit.issues.forEach(function (issue) {
      var li = document.createElement('li');
      li.textContent = issue;
      els.fitIssues.appendChild(li);
    });
    var code = api.encodeConfig(config);
    els.shareCode.textContent = code;
    if (syncHash) {
      try { window.history.replaceState(null, '', '#' + code); } catch (e) { window.location.hash = code; }
    }
    if (viewer) {
      viewer.render(config);
      viewer.setRoom(room(), fit);
    }
    if (announceChange) announce(config.widthCm + ' by ' + config.depthCm + ' centimeter desk, total ' + money(priced.total) + '. ' + els.fit.textContent + '.');
  }
  function initViewer() {
    if (!els.canvas) return;
    if (!window.pc || !window.DeskScene) {
      if (els.notice) { els.notice.hidden = false; els.notice.textContent = '3D preview unavailable (PlayCanvas did not load). Pricing and fit checks still work.'; }
      return;
    }
    try {
      viewer = window.DeskScene.create(els.canvas);
      if (!viewer) throw new Error('no viewer');
      if (els.notice) els.notice.hidden = true;
    } catch (e) {
      viewer = null;
      if (els.notice) { els.notice.hidden = false; els.notice.textContent = '3D preview could not start in this browser. Pricing and fit checks still work.'; }
    }
  }
  function copyCode(code) {
    function done() {
      els.copyBtn.textContent = 'Copied!';
      announce('Configuration code copied.');
      window.setTimeout(function () { els.copyBtn.textContent = 'Copy code'; }, 1500);
    }
    function fallback() {
      try { window.prompt('Copy configuration code', code); } catch (e) { /* ignore */ }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done, fallback);
        return;
      }
    } catch (e) { /* fall through */ }
    fallback();
  }
  [els.width, els.depth, els.tower, els.shelves, els.finish, els.tray].forEach(function (el) {
    el.addEventListener('change', function () { render(readControls(), true, true); });
  });
  [els.roomW, els.roomD].forEach(function (el) {
    el.addEventListener('input', function () { render(config, false, true); });
  });
  els.copyBtn.addEventListener('click', function () { copyCode(api.encodeConfig(config)); });
  els.resetBtn.addEventListener('click', function () {
    els.roomW.value = '';
    els.roomD.value = '';
    render({}, true, true);
  });
  window.addEventListener('hashchange', function () {
    var parsed = api.parseHash(window.location.hash);
    if (parsed) render(parsed, false, true);
  });
  initViewer();
  render(config, false, false);
})();
