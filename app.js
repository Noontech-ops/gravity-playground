'use strict';

(function() {
  const canvas = document.getElementById('canvas');
  const scenarioSelect = document.getElementById('scenario-select');
  const timeSlider = document.getElementById('time-slider');
  const timeValue = document.getElementById('time-value');
  const trailSlider = document.getElementById('trail-slider');
  const trailValue = document.getElementById('trail-value');
  const massSlider = document.getElementById('mass-slider');
  const massValue = document.getElementById('mass-value');
  const btnPause = document.getElementById('btn-pause');
  const btnClear = document.getElementById('btn-clear');
  const btnTheme = document.getElementById('btn-theme');
  const bodyCountEl = document.getElementById('body-count');
  const energyEl = document.getElementById('energy-display');
  const fpsEl = document.getElementById('fps-display');

  let bodies = [];
  let paused = true;
  let isDark = true;
  let trailLength = 80;
  let newMass = 10;
  let timeScale = 1;

  let camera = { x: 0, y: 0, zoom: 1 };

  let dragging = false;
  let dragStart = null;
  let dragCurrent = null;
  let panning = false;
  let panStart = null;
  let panCameraStart = null;
  let longPressTimer = null;

  let lastFrameTime = 0;
  let frameCount = 0;
  let fpsAccum = 0;
  let displayFps = 60;

  Renderer.init(canvas);

  function mapTimeSlider(val) {
    if (val === 0) return 1;
    if (val > 0) return 1 + val * 0.9;
    return 1 / (1 + Math.abs(val) * 0.9);
  }

  timeSlider.addEventListener('input', () => {
    const v = parseInt(timeSlider.value);
    timeScale = mapTimeSlider(v);
    timeValue.textContent = timeScale.toFixed(1) + 'x';
  });

  trailSlider.addEventListener('input', () => {
    trailLength = parseInt(trailSlider.value);
    trailValue.textContent = trailLength;
  });

  massSlider.addEventListener('input', () => {
    newMass = parseInt(massSlider.value);
    massValue.textContent = newMass;
  });

  btnPause.addEventListener('click', () => {
    paused = !paused;
    btnPause.textContent = paused ? '▶ Play' : '⏸ Pause';
  });

  btnClear.addEventListener('click', () => {
    bodies = [];
    updateStats();
  });

  btnTheme.addEventListener('click', () => {
    isDark = !isDark;
    document.documentElement.setAttribute('data-theme', isDark ? '' : 'light');
    if (!isDark) {
      document.documentElement.setAttribute('data-theme', 'light');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    btnTheme.textContent = isDark ? '☀' : '🌙';
  });

  scenarioSelect.addEventListener('change', () => {
    const name = scenarioSelect.value;
    if (!name) return;
    const cx = camera.x;
    const cy = camera.y;
    bodies = Scenarios.load(name, cx, cy);
    Physics.computeAccelerations(bodies);
    if (paused) {
      paused = false;
      btnPause.textContent = '⏸ Pause';
    }
    scenarioSelect.value = '';
    updateStats();
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 1 || e.button === 2 || e.ctrlKey || e.metaKey) {
      startPan(e.clientX, e.clientY);
      return;
    }
    startDrag(e.clientX, e.clientY);
  });

  canvas.addEventListener('mousemove', (e) => {
    if (panning) {
      doPan(e.clientX, e.clientY);
    } else if (dragging) {
      dragCurrent = Renderer.screenToWorld(e.clientX, e.clientY);
    }
  });

  canvas.addEventListener('mouseup', (e) => {
    if (panning) {
      panning = false;
      return;
    }
    if (dragging) {
      endDrag(e.clientX, e.clientY);
    }
  });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    const mouseWorld = Renderer.screenToWorld(e.clientX, e.clientY);

    camera.zoom *= factor;
    camera.zoom = Math.max(0.05, Math.min(20, camera.zoom));

    camera.x = mouseWorld.x - (e.clientX - canvas.clientWidth / 2) / camera.zoom;
    camera.y = mouseWorld.y - (e.clientY - canvas.clientHeight / 2) / camera.zoom;
  }, { passive: false });

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      cancelLongPress();
      return;
    }
    if (e.touches.length === 1) {
      const t = e.touches[0];
      longPressTimer = setTimeout(() => {
        startDrag(t.clientX, t.clientY);
        longPressTimer = null;
      }, 300);
      panStart = { x: t.clientX, y: t.clientY };
      panCameraStart = { x: camera.x, y: camera.y };
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    if (e.touches.length === 2) {
      cancelLongPress();
      return;
    }
    if (dragging && e.touches.length === 1) {
      dragCurrent = Renderer.screenToWorld(e.touches[0].clientX, e.touches[0].clientY);
    } else if (panStart && e.touches.length === 1 && !dragging) {
      cancelLongPress();
      const t = e.touches[0];
      camera.x = panCameraStart.x - (t.clientX - panStart.x) / camera.zoom;
      camera.y = panCameraStart.y - (t.clientY - panStart.y) / camera.zoom;
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    cancelLongPress();
    if (dragging) {
      const lastTouch = e.changedTouches[0];
      endDrag(lastTouch.clientX, lastTouch.clientY);
    }
    panStart = null;
    panCameraStart = null;
  });

  canvas.addEventListener('contextmenu', e => e.preventDefault());

  function cancelLongPress() {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  }

  function startPan(sx, sy) {
    panning = true;
    panStart = { x: sx, y: sy };
    panCameraStart = { x: camera.x, y: camera.y };
  }

  function doPan(sx, sy) {
    camera.x = panCameraStart.x - (sx - panStart.x) / camera.zoom;
    camera.y = panCameraStart.y - (sy - panStart.y) / camera.zoom;
  }

  function startDrag(sx, sy) {
    dragging = true;
    dragStart = Renderer.screenToWorld(sx, sy);
    dragCurrent = { ...dragStart };
  }

  function endDrag(sx, sy) {
    if (!dragging || !dragStart) {
      dragging = false;
      return;
    }
    dragging = false;
    const end = Renderer.screenToWorld(sx, sy);
    const dx = dragStart.x - end.x;
    const dy = dragStart.y - end.y;
    const launchScale = 2.5;
    const vx = dx * launchScale;
    const vy = dy * launchScale;

    const body = new Physics.Body(dragStart.x, dragStart.y, vx, vy, newMass);
    bodies.push(body);
    Physics.computeAccelerations(bodies);

    if (paused) {
      paused = false;
      btnPause.textContent = '⏸ Pause';
    }

    dragStart = null;
    dragCurrent = null;
    updateStats();
  }

  function updateStats() {
    bodyCountEl.textContent = bodies.length + (bodies.length === 1 ? ' body' : ' bodies');
    if (bodies.length > 0) {
      const e = Physics.totalEnergy(bodies);
      energyEl.textContent = 'E: ' + formatEnergy(e);
    } else {
      energyEl.textContent = 'E: 0';
    }
  }

  function formatEnergy(e) {
    const abs = Math.abs(e);
    if (abs > 1e6) return (e / 1e6).toFixed(1) + 'M';
    if (abs > 1e3) return (e / 1e3).toFixed(1) + 'K';
    return e.toFixed(0);
  }

  function loop(now) {
    requestAnimationFrame(loop);

    const dt = now - lastFrameTime;
    lastFrameTime = now;
    frameCount++;
    fpsAccum += dt;
    if (fpsAccum > 500) {
      displayFps = Math.round(frameCount / (fpsAccum / 1000));
      frameCount = 0;
      fpsAccum = 0;
      fpsEl.textContent = displayFps + ' fps';
    }

    if (!paused && bodies.length > 0) {
      const simDt = Physics.adaptiveDt(bodies, timeScale);
      const steps = bodies.length > 100 ? 1 : 2;
      for (let i = 0; i < steps; i++) {
        Physics.stepVerlet(bodies, simDt / steps);
        bodies = Physics.handleCollisions(bodies);
      }
      Physics.updateTrails(bodies, trailLength);
      updateStats();
    }

    Renderer.setCamera(camera);
    Renderer.clear(isDark);
    Renderer.drawGrid(isDark);
    Renderer.drawTrails(bodies, isDark);
    Renderer.drawBodies(bodies, isDark);

    if (dragging && dragStart && dragCurrent) {
      Renderer.drawPreviewBody(dragStart, newMass);
      Renderer.drawLaunchLine(dragStart, dragCurrent);
    }
  }

  window.addEventListener('resize', () => Renderer.resize());

  requestAnimationFrame((now) => {
    lastFrameTime = now;
    loop(now);
  });

  window._getState = () => ({ bodies, paused, camera, isDark, timeScale, trailLength });
})();
