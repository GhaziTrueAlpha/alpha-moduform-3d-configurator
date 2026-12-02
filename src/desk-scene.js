(function () {
  'use strict';
  window.DeskScene = { create: create };

  function create(canvas) {
    if (!canvas || !window.pc) return null;
    var app = new pc.Application(canvas, {});
    app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
    app.setCanvasResolution(pc.RESOLUTION_AUTO);
    if (app.graphicsDevice) app.graphicsDevice.maxPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    app.start();
    if (!app.root) return null;

    function color(hex) {
      var h = String(hex || '#888888').replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
      if (!Number.isFinite(n)) n = 0x888888;
      return new pc.Color(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    }

    var materials = {};
    function material(hex, gloss) {
      var key = hex + '|' + (gloss === undefined ? 0.4 : gloss);
      if (materials[key]) return materials[key];
      var mat = new pc.StandardMaterial();
      mat.diffuse = color(hex);
      mat.useMetalness = true;
      mat.metalness = 0.05;
      mat.gloss = gloss === undefined ? 0.4 : gloss;
      mat.update();
      materials[key] = mat;
      return mat;
    }

    function box(parent, w, h, d, x, y, z, hex, gloss) {
      var entity = new pc.Entity('box');
      entity.addComponent('render', { type: 'box', material: material(hex, gloss) });
      entity.setLocalScale(w, h, d);
      entity.setPosition(x, y, z);
      parent.addChild(entity);
      return entity;
    }

    var camera = new pc.Entity('camera');
    camera.addComponent('camera', { clearColor: color('#111827'), fov: 38, nearClip: 0.05, farClip: 40 });
    app.root.addChild(camera);
    var key = new pc.Entity('keyLight');
    key.addComponent('light', { type: 'directional', color: color('#fff4e0'), intensity: 1.15, castShadows: true });
    key.setEulerAngles(48, 32, 0);
    app.root.addChild(key);
    var fill = new pc.Entity('fillLight');
    fill.addComponent('light', { type: 'directional', color: color('#9fc5ff'), intensity: 0.45 });
    fill.setEulerAngles(25, -140, 0);
    app.root.addChild(fill);
    var stage = new pc.Entity('stage');
    stage.addComponent('render', { type: 'plane', material: material('#1f2937', 0.95) });
    stage.setLocalScale(7, 1, 7);
    app.root.addChild(stage);
    var gridMat = material('#334155', 0.9);
    for (var i = -3; i <= 3; i += 1) {
      var gx = new pc.Entity('gx' + i);
      gx.addComponent('render', { type: 'box', material: gridMat });
      gx.setLocalScale(0.008, 0.004, 6);
      gx.setPosition(i * 0.5, 0.003, 0);
      app.root.addChild(gx);
      var gz = new pc.Entity('gz' + i);
      gz.addComponent('render', { type: 'box', material: gridMat });
      gz.setLocalScale(6, 0.004, 0.008);
      gz.setPosition(0, 0.003, i * 0.5);
      app.root.addChild(gz);
    }
    var deskRoot = new pc.Entity('deskRoot');
    app.root.addChild(deskRoot);
    var roomRoot = new pc.Entity('roomRoot');
    app.root.addChild(roomRoot);
    var state = { yaw: 28, pitch: 16, distance: 3.25, target: { x: 0, y: 0.62, z: 0 }, dragging: false, lastX: 0, lastY: 0, widthM: 1.6 };
    var currentRoom = null;
    var currentFit = null;

    function fitCamera() {
      var roomW = currentRoom && currentRoom.widthCm > 0 ? Math.min(4, currentRoom.widthCm / 100) : 0;
      var roomD = currentRoom && currentRoom.depthCm > 0 ? Math.min(4, currentRoom.depthCm / 100) : 0;
      state.distance = Math.max(2.7, Math.min(6.6, Math.max(state.widthM * 1.9 + 0.3, roomW * 1.45, roomD * 1.05 + 0.9)));
      updateCamera();
    }

    function updateCamera() {
      var target = new pc.Vec3(state.target.x, state.target.y, state.target.z);
      var yaw = state.yaw * Math.PI / 180;
      var pitch = state.pitch * Math.PI / 180;
      camera.setPosition(
        target.x + state.distance * Math.cos(pitch) * Math.sin(yaw),
        target.y + state.distance * Math.sin(pitch),
        target.z + state.distance * Math.cos(pitch) * Math.cos(yaw)
      );
      camera.lookAt(target);
    }
    updateCamera();

    function applyRoom() {
      roomRoot.destroy();
      roomRoot = new pc.Entity('roomRoot');
      app.root.addChild(roomRoot);
      if (!currentRoom || currentRoom.widthCm <= 0 || currentRoom.depthCm <= 0) return;
      var halfW = Math.min(4, currentRoom.widthCm / 100) / 2;
      var halfD = Math.min(4, currentRoom.depthCm / 100) / 2;
      var status = currentFit ? currentFit.status : 'fits';
      var hex = status === 'too_big' ? '#f87171' : status === 'tight' ? '#fbbf24' : '#34d399';
      var y = 0.015;
      var t = 0.024;
      box(roomRoot, halfW * 2, 0.009, t, 0, y, -halfD, hex, 0.35);
      box(roomRoot, halfW * 2, 0.009, t, 0, y, halfD, hex, 0.35);
      box(roomRoot, t, 0.009, halfD * 2, -halfW, y, 0, hex, 0.35);
      box(roomRoot, t, 0.009, halfD * 2, halfW, y, 0, hex, 0.35);
    }

    function render(rawConfig) {
      var api = window.DeskConfig;
      var cfg = api ? api.sanitize(rawConfig) : Object.assign({ widthCm: 160, depthCm: 70, tower: 'right', shelves: 0, finish: 'oak', cableTray: false }, rawConfig || {});
      var finish = api && api.CATALOG ? api.CATALOG.finishes[cfg.finish] : { color: '#b58b5a', edge: '#7c5b39' };
      deskRoot.destroy();
      deskRoot = new pc.Entity('deskRoot');
      app.root.addChild(deskRoot);
      var W = cfg.widthCm / 100;
      var D = cfg.depthCm / 100;
      var body = finish.color;
      var edge = finish.edge;
      var metal = '#2f3744';
      var topY = 0.74;
      var topT = 0.035;
      box(deskRoot, W, topT, D, 0, topY, 0, body, 0.45);
      box(deskRoot, 0.045, 0.72, D - 0.04, -W / 2 + 0.03, 0.36, 0, edge, 0.35);
      box(deskRoot, 0.045, 0.72, D - 0.04, W / 2 - 0.03, 0.36, 0, edge, 0.35);
      box(deskRoot, W - 0.1, 0.045, 0.025, 0, 0.64, -D / 2 + 0.045, edge, 0.3);
      box(deskRoot, 0.06, 0.025, D, -W / 2 + 0.03, 0.0125, 0, metal, 0.5);
      box(deskRoot, 0.06, 0.025, D, W / 2 - 0.03, 0.0125, 0, metal, 0.5);
      if (cfg.tower !== 'none') {
        var side = cfg.tower === 'left' ? -1 : 1;
        var tw = 0.36;
        var tx = side * (W / 2 - 0.24);
        var th = 0.58;
        box(deskRoot, tw, th, D - 0.12, tx, 0.025 + th / 2, 0, edge, 0.4);
        for (var di = 0; di < 3; di += 1) {
          var dy = 0.13 + di * (th / 3);
          box(deskRoot, tw - 0.035, th / 3 - 0.035, 0.02, tx, dy, (D - 0.12) / 2 + 0.012, body, 0.5);
          box(deskRoot, 0.12, 0.016, 0.025, tx, dy + 0.02, (D - 0.12) / 2 + 0.028, metal, 0.6);
        }
        var shelfBase = topY + topT / 2;
        for (var s = 0; s < cfg.shelves; s += 1) {
          var sy = shelfBase + 0.045 + s * 0.25;
          box(deskRoot, tw, 0.028, D - 0.16, tx, sy, 0, body, 0.45);
          box(deskRoot, 0.028, 0.25, 0.028, tx - tw / 2 + 0.03, sy - 0.11, -(D - 0.16) / 2 + 0.03, edge, 0.3);
          box(deskRoot, 0.028, 0.25, 0.028, tx + tw / 2 - 0.03, sy - 0.11, -(D - 0.16) / 2 + 0.03, edge, 0.3);
        }
      }
      if (cfg.cableTray) box(deskRoot, W - 0.16, 0.06, 0.1, 0, topY - 0.05, -D / 2 + 0.1, metal, 0.55);
      box(deskRoot, W, 0.012, 0.018, 0, 0.008, D / 2 + 0.22, '#fbbf24', 0.3);
      box(deskRoot, 0.018, 0.012, D, W / 2 + 0.22, 0.008, 0, '#34d399', 0.3);
      state.widthM = W;
      fitCamera();
      return cfg;
    }

    canvas.addEventListener('pointerdown', function (ev) {
      state.dragging = true;
      state.lastX = ev.clientX;
      state.lastY = ev.clientY;
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
      }
    });
    canvas.addEventListener('pointermove', function (ev) {
      if (!state.dragging) return;
      var dx = ev.clientX - state.lastX;
      var dy = ev.clientY - state.lastY;
      state.lastX = ev.clientX;
      state.lastY = ev.clientY;
      state.yaw = Math.max(-65, Math.min(65, state.yaw - dx * 0.35));
      state.pitch = Math.max(4, Math.min(52, state.pitch + dy * 0.25));
      updateCamera();
    });
    function endDrag() { state.dragging = false; }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);
    canvas.addEventListener('wheel', function (ev) {
      ev.preventDefault();
      state.distance = Math.max(2.0, Math.min(7.5, state.distance + ev.deltaY * 0.0015));
      updateCamera();
    }, { passive: false });
    canvas.addEventListener('keydown', function (ev) {
      var key = ev.key;
      var handled = true;
      if (key === 'ArrowLeft') state.yaw = Math.max(-65, state.yaw - 6);
      else if (key === 'ArrowRight') state.yaw = Math.min(65, state.yaw + 6);
      else if (key === 'ArrowUp') state.pitch = Math.min(52, state.pitch + 4);
      else if (key === 'ArrowDown') state.pitch = Math.max(4, state.pitch - 4);
      else if (key === '+' || key === '=') state.distance = Math.max(2.0, state.distance - 0.25);
      else if (key === '-') state.distance = Math.min(7.5, state.distance + 0.25);
      else if (key === '0') { state.yaw = 28; state.pitch = 16; fitCamera(); handled = true; }
      else handled = false;
      if (handled) {
        ev.preventDefault();
        updateCamera();
      }
    });
    window.addEventListener('resize', function () { app.resizeCanvas(); });

    return {
      render: render,
      setRoom: function (room, fit) {
        var w = room && room.widthCm !== null && room.widthCm !== '' ? Number(room.widthCm) : NaN;
        var d = room && room.depthCm !== null && room.depthCm !== '' ? Number(room.depthCm) : NaN;
        var validW = Number.isFinite(w) && w > 0;
        var validD = Number.isFinite(d) && d > 0;
        currentRoom = validW || validD ? { widthCm: validW ? w : 0, depthCm: validD ? d : 0 } : null;
        currentFit = fit || null;
        applyRoom();
        fitCamera();
      },
      resetView: function () { state.yaw = 28; state.pitch = 16; fitCamera(); },
      app: app
    };
  }
})();
