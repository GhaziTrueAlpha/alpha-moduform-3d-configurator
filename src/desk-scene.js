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

    function color(hex) {
      var h = String(hex || '#888888').replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      var n = parseInt(h, 16);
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
    var state = { yaw: 28, pitch: 16, distance: 3.25, target: { x: 0, y: 0.62, z: 0 }, dragging: false, lastX: 0, lastY: 0 };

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
    window.addEventListener('resize', function () { app.resizeCanvas(); });

    return {
      render: function () {},
      setRoom: function () {},
      resetView: function () { state.yaw = 28; state.pitch = 16; state.distance = 3.25; updateCamera(); },
      app: app
    };
  }
})();
