'use strict';

const Renderer = (() => {
  let canvas, ctx;
  let camera = { x: 0, y: 0, zoom: 1 };

  function init(c) {
    canvas = c;
    ctx = canvas.getContext('2d');
    resize();
  }

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setCamera(cam) {
    camera = cam;
  }

  function worldToScreen(wx, wy) {
    const sw = canvas.clientWidth;
    const sh = canvas.clientHeight;
    return {
      x: (wx - camera.x) * camera.zoom + sw / 2,
      y: (wy - camera.y) * camera.zoom + sh / 2,
    };
  }

  function screenToWorld(sx, sy) {
    const sw = canvas.clientWidth;
    const sh = canvas.clientHeight;
    return {
      x: (sx - sw / 2) / camera.zoom + camera.x,
      y: (sy - sh / 2) / camera.zoom + camera.y,
    };
  }

  function clear(isDark) {
    const sw = canvas.clientWidth;
    const sh = canvas.clientHeight;
    if (isDark) {
      ctx.fillStyle = '#0a0a12';
    } else {
      ctx.fillStyle = '#f0f0f5';
    }
    ctx.fillRect(0, 0, sw, sh);
  }

  function drawGrid(isDark) {
    const sw = canvas.clientWidth;
    const sh = canvas.clientHeight;
    const gridSize = 80;
    const scaledGrid = gridSize * camera.zoom;

    if (scaledGrid < 10) return;

    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    ctx.lineWidth = 1;

    const tl = screenToWorld(0, 0);
    const br = screenToWorld(sw, sh);
    const startX = Math.floor(tl.x / gridSize) * gridSize;
    const startY = Math.floor(tl.y / gridSize) * gridSize;

    ctx.beginPath();
    for (let wx = startX; wx <= br.x; wx += gridSize) {
      const s = worldToScreen(wx, 0);
      ctx.moveTo(s.x, 0);
      ctx.lineTo(s.x, sh);
    }
    for (let wy = startY; wy <= br.y; wy += gridSize) {
      const s = worldToScreen(0, wy);
      ctx.moveTo(0, s.y);
      ctx.lineTo(sw, s.y);
    }
    ctx.stroke();
  }

  function drawTrails(bodies, isDark) {
    const degraded = bodies.length > 150;
    ctx.lineCap = 'round';

    for (const b of bodies) {
      if (!b.alive || b.trail.length < 2) continue;
      if (degraded && b.trail.length > 20) continue;

      const trail = b.trail;
      const len = trail.length;

      for (let i = 1; i < len; i++) {
        const alpha = (i / len) * 0.5;
        const p0 = worldToScreen(trail[i - 1].x, trail[i - 1].y);
        const p1 = worldToScreen(trail[i].x, trail[i].y);

        ctx.strokeStyle = b.isBlackHole
          ? `rgba(160, 60, 220, ${alpha})`
          : colorWithAlpha(b.color, alpha);
        ctx.lineWidth = Math.max(0.5, b.radius * camera.zoom * 0.3 * (i / len));
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
    }
  }

  function drawBodies(bodies, isDark) {
    for (const b of bodies) {
      if (!b.alive) continue;
      const s = worldToScreen(b.x, b.y);
      const r = b.radius * camera.zoom;

      if (r < 0.3) continue;

      if (b.isBlackHole) {
        drawBlackHole(s.x, s.y, r, b);
      } else {
        drawStar(s.x, s.y, r, b, isDark);
      }
    }
  }

  function drawStar(sx, sy, r, body, isDark) {
    const glowR = r * 3;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, glowR);
    const c = parseColor(body.color);

    grad.addColorStop(0, `rgba(${c.r}, ${c.g}, ${c.b}, 0.9)`);
    grad.addColorStop(0.3, `rgba(${c.r}, ${c.g}, ${c.b}, 0.4)`);
    grad.addColorStop(1, `rgba(${c.r}, ${c.g}, ${c.b}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = body.color;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1, r), 0, Math.PI * 2);
    ctx.fill();

    if (r > 3) {
      const shineGrad = ctx.createRadialGradient(sx - r * 0.3, sy - r * 0.3, 0, sx, sy, r);
      shineGrad.addColorStop(0, 'rgba(255,255,255,0.4)');
      shineGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shineGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBlackHole(sx, sy, r, body) {
    const eventR = r * 1.5;
    const accretionR = r * 5;

    const accGrad = ctx.createRadialGradient(sx, sy, eventR, sx, sy, accretionR);
    accGrad.addColorStop(0, 'rgba(160, 60, 220, 0.6)');
    accGrad.addColorStop(0.4, 'rgba(100, 40, 180, 0.3)');
    accGrad.addColorStop(0.7, 'rgba(60, 20, 120, 0.1)');
    accGrad.addColorStop(1, 'rgba(30, 10, 60, 0)');

    ctx.fillStyle = accGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, accretionR, 0, Math.PI * 2);
    ctx.fill();

    const ringGrad = ctx.createRadialGradient(sx, sy, eventR * 0.8, sx, sy, eventR * 2.5);
    ringGrad.addColorStop(0, 'rgba(200, 100, 255, 0.5)');
    ringGrad.addColorStop(0.5, 'rgba(255, 150, 100, 0.3)');
    ringGrad.addColorStop(1, 'rgba(255, 100, 50, 0)');
    ctx.fillStyle = ringGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, eventR * 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#050510';
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1, eventR), 0, Math.PI * 2);
    ctx.fill();

    const edgeGrad = ctx.createRadialGradient(sx, sy, eventR * 0.8, sx, sy, eventR * 1.1);
    edgeGrad.addColorStop(0, 'rgba(100, 50, 180, 0)');
    edgeGrad.addColorStop(0.8, 'rgba(140, 60, 220, 0.5)');
    edgeGrad.addColorStop(1, 'rgba(100, 40, 180, 0)');
    ctx.fillStyle = edgeGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, eventR * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLaunchLine(startWorld, endWorld) {
    const s0 = worldToScreen(startWorld.x, startWorld.y);
    const s1 = worldToScreen(endWorld.x, endWorld.y);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(s0.x, s0.y);
    ctx.lineTo(s1.x, s1.y);
    ctx.stroke();
    ctx.setLineDash([]);

    const dx = s1.x - s0.x;
    const dy = s1.y - s0.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len > 10) {
      const arrowSize = 10;
      const ax = s1.x - (dx / len) * arrowSize;
      const ay = s1.y - (dy / len) * arrowSize;
      const px = -dy / len;
      const py = dx / len;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.moveTo(s1.x, s1.y);
      ctx.lineTo(ax + px * arrowSize * 0.4, ay + py * arrowSize * 0.4);
      ctx.lineTo(ax - px * arrowSize * 0.4, ay - py * arrowSize * 0.4);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawPreviewBody(worldPos, mass) {
    const s = worldToScreen(worldPos.x, worldPos.y);
    const r = Physics.Body.radiusFromMass(mass) * camera.zoom;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, Math.max(2, r), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function parseColor(color) {
    if (!color) return { r: 200, g: 200, b: 200 };

    if (color.startsWith('#')) {
      const hex = color.slice(1);
      return {
        r: parseInt(hex.substr(0, 2), 16),
        g: parseInt(hex.substr(2, 2), 16),
        b: parseInt(hex.substr(4, 2), 16),
      };
    }

    if (color.startsWith('hsl')) {
      const tmp = document.createElement('canvas');
      const tmpCtx = tmp.getContext('2d');
      tmpCtx.fillStyle = color;
      tmpCtx.fillRect(0, 0, 1, 1);
      const d = tmpCtx.getImageData(0, 0, 1, 1).data;
      return { r: d[0], g: d[1], b: d[2] };
    }

    return { r: 200, g: 200, b: 200 };
  }

  function colorWithAlpha(color, alpha) {
    const c = parseColor(color);
    return `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;
  }

  return {
    init,
    resize,
    setCamera,
    clear,
    drawGrid,
    drawTrails,
    drawBodies,
    drawLaunchLine,
    drawPreviewBody,
    worldToScreen,
    screenToWorld,
    parseColor,
    colorWithAlpha,
    get camera() { return camera; },
  };
})();

if (typeof module !== 'undefined') module.exports = Renderer;
