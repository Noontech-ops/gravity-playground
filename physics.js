'use strict';

const Physics = (() => {
  const G = 800;
  const SOFTENING = 4;
  const SOFTENING_SQ = SOFTENING * SOFTENING;
  const BLACK_HOLE_MASS = 300;
  const MERGE_OVERLAP = 0.6;
  const MIN_DT = 0.0001;
  const MAX_DT = 0.02;
  const BASE_DT = 0.008;

  class Body {
    constructor(x, y, vx, vy, mass, color) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.mass = mass;
      this.color = color || Body.randomColor(mass);
      this.radius = Body.radiusFromMass(mass);
      this.ax = 0;
      this.ay = 0;
      this.trail = [];
      this.alive = true;
      this.isBlackHole = mass >= BLACK_HOLE_MASS;
    }

    static radiusFromMass(m) {
      return Math.max(2, Math.cbrt(m) * 1.8);
    }

    static randomColor(mass) {
      if (mass >= BLACK_HOLE_MASS) return '#1a1a2e';
      const hue = Math.random() * 360;
      const sat = 60 + Math.random() * 30;
      const lit = 55 + Math.random() * 20;
      return `hsl(${hue}, ${sat}%, ${lit}%)`;
    }

    static starColor(temp) {
      if (temp > 7000) return '#aaccff';
      if (temp > 5500) return '#fff4e0';
      if (temp > 4000) return '#ffcc66';
      if (temp > 3000) return '#ff8844';
      return '#ff6644';
    }
  }

  function computeAccelerations(bodies) {
    const n = bodies.length;
    for (let i = 0; i < n; i++) {
      bodies[i].ax = 0;
      bodies[i].ay = 0;
    }
    for (let i = 0; i < n; i++) {
      const bi = bodies[i];
      if (!bi.alive) continue;
      for (let j = i + 1; j < n; j++) {
        const bj = bodies[j];
        if (!bj.alive) continue;
        const dx = bj.x - bi.x;
        const dy = bj.y - bi.y;
        const distSq = dx * dx + dy * dy + SOFTENING_SQ;
        const dist = Math.sqrt(distSq);
        const F = G / (distSq * dist);
        const fx = F * dx;
        const fy = F * dy;
        bi.ax += fx * bj.mass;
        bi.ay += fy * bj.mass;
        bj.ax -= fx * bi.mass;
        bj.ay -= fy * bi.mass;
      }
    }
  }

  function adaptiveDt(bodies, timeScale) {
    let minDistSq = Infinity;
    const n = bodies.length;
    for (let i = 0; i < n; i++) {
      if (!bodies[i].alive) continue;
      for (let j = i + 1; j < n; j++) {
        if (!bodies[j].alive) continue;
        const dx = bodies[j].x - bodies[i].x;
        const dy = bodies[j].y - bodies[i].y;
        const dSq = dx * dx + dy * dy;
        if (dSq < minDistSq) minDistSq = dSq;
      }
    }
    const minDist = Math.sqrt(minDistSq);
    let dt = BASE_DT;
    if (minDist < 30) {
      dt = BASE_DT * (minDist / 30);
    }
    dt = Math.max(MIN_DT, Math.min(MAX_DT, dt));
    return dt * Math.abs(timeScale);
  }

  function stepVerlet(bodies, dt) {
    const n = bodies.length;
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (!b.alive) continue;
      b.x += b.vx * dt + 0.5 * b.ax * dt * dt;
      b.y += b.vy * dt + 0.5 * b.ay * dt * dt;
      b.vx += 0.5 * b.ax * dt;
      b.vy += 0.5 * b.ay * dt;
    }
    computeAccelerations(bodies);
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (!b.alive) continue;
      b.vx += 0.5 * b.ax * dt;
      b.vy += 0.5 * b.ay * dt;
    }
  }

  function handleCollisions(bodies) {
    const merged = [];
    const n = bodies.length;
    for (let i = 0; i < n; i++) {
      const bi = bodies[i];
      if (!bi.alive) continue;
      for (let j = i + 1; j < n; j++) {
        const bj = bodies[j];
        if (!bj.alive) continue;
        const dx = bj.x - bi.x;
        const dy = bj.y - bi.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const threshold = (bi.radius + bj.radius) * MERGE_OVERLAP;
        if (dist < threshold) {
          const totalMass = bi.mass + bj.mass;
          const nx = (bi.x * bi.mass + bj.x * bj.mass) / totalMass;
          const ny = (bi.y * bi.mass + bj.y * bj.mass) / totalMass;
          const nvx = (bi.vx * bi.mass + bj.vx * bj.mass) / totalMass;
          const nvy = (bi.vy * bi.mass + bj.vy * bj.mass) / totalMass;
          bi.x = nx;
          bi.y = ny;
          bi.vx = nvx;
          bi.vy = nvy;
          bi.mass = totalMass;
          bi.radius = Body.radiusFromMass(totalMass);
          bi.isBlackHole = totalMass >= BLACK_HOLE_MASS;
          if (bi.isBlackHole) bi.color = '#1a1a2e';
          bj.alive = false;
          merged.push(j);
        }
      }
    }
    if (merged.length > 0) {
      return bodies.filter(b => b.alive);
    }
    return bodies;
  }

  function totalEnergy(bodies) {
    let kinetic = 0;
    let potential = 0;
    const n = bodies.length;
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (!b.alive) continue;
      kinetic += 0.5 * b.mass * (b.vx * b.vx + b.vy * b.vy);
      for (let j = i + 1; j < n; j++) {
        const bj = bodies[j];
        if (!bj.alive) continue;
        const dx = bj.x - b.x;
        const dy = bj.y - b.y;
        const dist = Math.sqrt(dx * dx + dy * dy + SOFTENING_SQ);
        potential -= G * b.mass * bj.mass / dist;
      }
    }
    return kinetic + potential;
  }

  function totalMomentum(bodies) {
    let px = 0, py = 0;
    for (const b of bodies) {
      if (!b.alive) continue;
      px += b.mass * b.vx;
      py += b.mass * b.vy;
    }
    return { px, py };
  }

  function totalMass(bodies) {
    let m = 0;
    for (const b of bodies) {
      if (b.alive) m += b.mass;
    }
    return m;
  }

  function updateTrails(bodies, maxLen) {
    for (const b of bodies) {
      if (!b.alive) continue;
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > maxLen) {
        b.trail.splice(0, b.trail.length - maxLen);
      }
    }
  }

  return {
    Body,
    computeAccelerations,
    adaptiveDt,
    stepVerlet,
    handleCollisions,
    totalEnergy,
    totalMomentum,
    totalMass,
    updateTrails,
    G,
    SOFTENING,
    BLACK_HOLE_MASS,
    BASE_DT,
  };
})();

if (typeof module !== 'undefined') module.exports = Physics;
