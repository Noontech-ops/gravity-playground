'use strict';

const Scenarios = (() => {
  function solarSystem(cx, cy) {
    const bodies = [];
    bodies.push(new Physics.Body(cx, cy, 0, 0, 200, '#fff4b0'));

    const planets = [
      { dist: 60,  mass: 1.5,  color: '#b0b0b0' },
      { dist: 100, mass: 3,    color: '#e8c070' },
      { dist: 150, mass: 4,    color: '#5588dd' },
      { dist: 200, mass: 3,    color: '#cc6644' },
      { dist: 280, mass: 30,   color: '#ddaa66' },
      { dist: 360, mass: 25,   color: '#ccbb88' },
      { dist: 440, mass: 12,   color: '#88ccdd' },
      { dist: 510, mass: 10,   color: '#5566cc' },
    ];

    for (const p of planets) {
      const angle = Math.random() * Math.PI * 2;
      const orbitalV = Math.sqrt(Physics.G * 200 / p.dist);
      const x = cx + Math.cos(angle) * p.dist;
      const y = cy + Math.sin(angle) * p.dist;
      const vx = -Math.sin(angle) * orbitalV;
      const vy = Math.cos(angle) * orbitalV;
      bodies.push(new Physics.Body(x, y, vx, vy, p.mass, p.color));
    }
    return bodies;
  }

  function binaryStar(cx, cy) {
    const bodies = [];
    const sep = 120;
    const m = 150;
    const orbitalV = Math.sqrt(Physics.G * m / (sep * 2)) * 0.7;

    bodies.push(new Physics.Body(cx - sep, cy, 0, -orbitalV, m, '#ffcc66'));
    bodies.push(new Physics.Body(cx + sep, cy, 0, orbitalV, m, '#aaccff'));

    for (let i = 0; i < 40; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 200 + Math.random() * 300;
      const x = cx + Math.cos(angle) * dist;
      const y = cy + Math.sin(angle) * dist;
      const totalM = m * 2;
      const ov = Math.sqrt(Physics.G * totalM / dist) * (0.8 + Math.random() * 0.4);
      const vx = -Math.sin(angle) * ov;
      const vy = Math.cos(angle) * ov;
      const dm = 0.5 + Math.random() * 2;
      bodies.push(new Physics.Body(x, y, vx, vy, dm, null));
    }
    return bodies;
  }

  function asteroidField(cx, cy) {
    const bodies = [];
    for (let i = 0; i < 120; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 50 + Math.random() * 400;
      const x = cx + Math.cos(angle) * dist;
      const y = cy + Math.sin(angle) * dist;
      const speed = 5 + Math.random() * 15;
      const va = Math.random() * Math.PI * 2;
      const vx = Math.cos(va) * speed;
      const vy = Math.sin(va) * speed;
      const mass = 1 + Math.random() * 5;
      bodies.push(new Physics.Body(x, y, vx, vy, mass, null));
    }
    return bodies;
  }

  function galaxy(cx, cy) {
    const bodies = [];
    const coreMass = 500;
    bodies.push(new Physics.Body(cx, cy, 0, 0, coreMass, '#fff8e0'));

    const arms = 3;
    const bodiesPerArm = 60;

    for (let a = 0; a < arms; a++) {
      const baseAngle = (a / arms) * Math.PI * 2;
      for (let i = 0; i < bodiesPerArm; i++) {
        const t = (i / bodiesPerArm);
        const dist = 40 + t * 450;
        const spiralAngle = baseAngle + t * 3.5;
        const scatter = (Math.random() - 0.5) * 40 * (0.5 + t);
        const x = cx + Math.cos(spiralAngle) * dist + scatter;
        const y = cy + Math.sin(spiralAngle) * dist + scatter;
        const ov = Math.sqrt(Physics.G * coreMass / Math.max(dist, 30));
        const vx = -Math.sin(spiralAngle) * ov * (0.9 + Math.random() * 0.2);
        const vy = Math.cos(spiralAngle) * ov * (0.9 + Math.random() * 0.2);
        const mass = 0.5 + Math.random() * 2;
        bodies.push(new Physics.Body(x, y, vx, vy, mass, null));
      }
    }
    return bodies;
  }

  function figureEight(cx, cy) {
    const scale = 100;
    const m = 50;
    const v0x = 0.93240737 * 40;
    const v0y = 0.86473146 * 40;

    return [
      new Physics.Body(cx - scale, cy, v0x, v0y, m, '#ff6688'),
      new Physics.Body(cx + scale, cy, v0x, v0y, m, '#66bbff'),
      new Physics.Body(cx, cy, -2 * v0x, -2 * v0y, m, '#88ff88'),
    ];
  }

  function randomChaos(cx, cy) {
    const bodies = [];
    for (let i = 0; i < 50; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.random() * 350;
      const x = cx + Math.cos(angle) * dist;
      const y = cy + Math.sin(angle) * dist;
      const speed = Math.random() * 20;
      const va = Math.random() * Math.PI * 2;
      const mass = 2 + Math.random() * 40;
      bodies.push(new Physics.Body(x, y, Math.cos(va) * speed, Math.sin(va) * speed, mass, null));
    }
    return bodies;
  }

  const catalog = {
    'solar-system': solarSystem,
    'binary-star': binaryStar,
    'asteroid-field': asteroidField,
    'galaxy': galaxy,
    'figure-eight': figureEight,
    'random-chaos': randomChaos,
  };

  function load(name, cx, cy) {
    const fn = catalog[name];
    if (!fn) return [];
    return fn(cx, cy);
  }

  return { load, catalog };
})();

if (typeof module !== 'undefined') module.exports = Scenarios;
