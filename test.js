const tests = [];
let passed = 0;
let failed = 0;

function test(name, fn) { tests.push({ name, fn }); }
function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function approx(a, b, tol) {
  tol = tol || 0.01;
  if (Math.abs(a - b) > tol) throw new Error(`Expected ${a} ≈ ${b} (tol ${tol})`);
}

// --- Body creation ---
test('Body radius scales with cube root of mass', () => {
  const b1 = new Physics.Body(0, 0, 0, 0, 8);
  const b2 = new Physics.Body(0, 0, 0, 0, 27);
  assert(b2.radius > b1.radius, 'larger mass → larger radius');
  const ratio = b2.radius / b1.radius;
  approx(ratio, 3 / 2, 0.1);
});

test('Body defaults to alive', () => {
  const b = new Physics.Body(0, 0, 0, 0, 10);
  assert(b.alive === true);
});

test('Black hole threshold triggers', () => {
  const b = new Physics.Body(0, 0, 0, 0, Physics.BLACK_HOLE_MASS);
  assert(b.isBlackHole === true);
});

test('Sub-threshold body is not black hole', () => {
  const b = new Physics.Body(0, 0, 0, 0, Physics.BLACK_HOLE_MASS - 1);
  assert(b.isBlackHole === false);
});

test('Body gets color assigned', () => {
  const b = new Physics.Body(0, 0, 0, 0, 10);
  assert(typeof b.color === 'string' && b.color.length > 0);
});

// --- Gravitational force ---
test('Two bodies attract each other', () => {
  const bodies = [
    new Physics.Body(-50, 0, 0, 0, 100),
    new Physics.Body(50, 0, 0, 0, 100),
  ];
  Physics.computeAccelerations(bodies);
  assert(bodies[0].ax > 0, 'left body accelerates right');
  assert(bodies[1].ax < 0, 'right body accelerates left');
});

test('Force is symmetric (Newton 3rd law)', () => {
  const bodies = [
    new Physics.Body(0, 0, 0, 0, 50),
    new Physics.Body(100, 0, 0, 0, 200),
  ];
  Physics.computeAccelerations(bodies);
  const f1 = bodies[0].ax * bodies[0].mass;
  const f2 = bodies[1].ax * bodies[1].mass;
  approx(f1, -f2, 0.001);
});

test('Force decreases with distance', () => {
  const close = [
    new Physics.Body(0, 0, 0, 0, 100),
    new Physics.Body(30, 0, 0, 0, 100),
  ];
  const far = [
    new Physics.Body(0, 0, 0, 0, 100),
    new Physics.Body(100, 0, 0, 0, 100),
  ];
  Physics.computeAccelerations(close);
  Physics.computeAccelerations(far);
  assert(Math.abs(close[0].ax) > Math.abs(far[0].ax), 'closer = stronger force');
});

test('No singularity at zero distance (softening)', () => {
  const bodies = [
    new Physics.Body(0, 0, 0, 0, 100),
    new Physics.Body(0.001, 0, 0, 0, 100),
  ];
  Physics.computeAccelerations(bodies);
  assert(isFinite(bodies[0].ax), 'acceleration must be finite');
  assert(isFinite(bodies[1].ax), 'acceleration must be finite');
});

// --- Verlet integration ---
test('Verlet conserves energy for two-body orbit', () => {
  const bodies = [
    new Physics.Body(0, 0, 0, 0, 200),
    new Physics.Body(100, 0, 0, Math.sqrt(Physics.G * 200 / 100), 1),
  ];
  Physics.computeAccelerations(bodies);
  const e0 = Physics.totalEnergy(bodies);
  for (let i = 0; i < 500; i++) {
    Physics.stepVerlet(bodies, 0.005);
  }
  const e1 = Physics.totalEnergy(bodies);
  const drift = Math.abs((e1 - e0) / e0);
  assert(drift < 0.05, `Energy drift ${(drift * 100).toFixed(2)}% exceeds 5%`);
});

test('Free body moves in straight line', () => {
  const bodies = [new Physics.Body(0, 0, 10, 5, 1)];
  Physics.computeAccelerations(bodies);
  for (let i = 0; i < 100; i++) {
    Physics.stepVerlet(bodies, 0.01);
  }
  approx(bodies[0].x, 10, 1);
  approx(bodies[0].y, 5, 1);
});

test('Adaptive dt shrinks when bodies are close', () => {
  const far = [
    new Physics.Body(0, 0, 0, 0, 10),
    new Physics.Body(500, 0, 0, 0, 10),
  ];
  const close = [
    new Physics.Body(0, 0, 0, 0, 10),
    new Physics.Body(10, 0, 0, 0, 10),
  ];
  const dtFar = Physics.adaptiveDt(far, 1);
  const dtClose = Physics.adaptiveDt(close, 1);
  assert(dtClose < dtFar, 'closer bodies → smaller dt');
});

// --- Collision merging ---
test('Colliding bodies merge into one', () => {
  const bodies = [
    new Physics.Body(0, 0, 0, 0, 20),
    new Physics.Body(1, 0, 0, 0, 30),
  ];
  const result = Physics.handleCollisions(bodies);
  assert(result.length === 1, `expected 1 body, got ${result.length}`);
});

test('Mass is conserved in collision', () => {
  const m1 = 20, m2 = 30;
  const bodies = [
    new Physics.Body(0, 0, 0, 0, m1),
    new Physics.Body(1, 0, 0, 0, m2),
  ];
  const result = Physics.handleCollisions(bodies);
  approx(result[0].mass, m1 + m2, 0.001);
});

test('Momentum is conserved in collision', () => {
  const bodies = [
    new Physics.Body(0, 0, 10, 5, 20),
    new Physics.Body(1, 0, -5, 3, 30),
  ];
  const p0 = Physics.totalMomentum(bodies);
  const result = Physics.handleCollisions(bodies);
  const p1 = Physics.totalMomentum(result);
  approx(p0.px, p1.px, 0.001);
  approx(p0.py, p1.py, 0.001);
});

test('Merged body radius correct', () => {
  const bodies = [
    new Physics.Body(0, 0, 0, 0, 20),
    new Physics.Body(1, 0, 0, 0, 30),
  ];
  const result = Physics.handleCollisions(bodies);
  const expected = Physics.Body.radiusFromMass(50);
  approx(result[0].radius, expected, 0.001);
});

test('Collision creates black hole when mass exceeds threshold', () => {
  const half = Physics.BLACK_HOLE_MASS / 2 + 1;
  const bodies = [
    new Physics.Body(0, 0, 0, 0, half),
    new Physics.Body(1, 0, 0, 0, half),
  ];
  const result = Physics.handleCollisions(bodies);
  assert(result[0].isBlackHole === true);
});

test('Distant bodies do not merge', () => {
  const bodies = [
    new Physics.Body(0, 0, 0, 0, 10),
    new Physics.Body(500, 0, 0, 0, 10),
  ];
  const result = Physics.handleCollisions(bodies);
  assert(result.length === 2);
});

// --- Energy calculation ---
test('Single stationary body has zero energy', () => {
  const bodies = [new Physics.Body(0, 0, 0, 0, 10)];
  const e = Physics.totalEnergy(bodies);
  approx(e, 0, 0.001);
});

test('Moving body has positive kinetic energy', () => {
  const bodies = [new Physics.Body(0, 0, 10, 0, 5)];
  const e = Physics.totalEnergy(bodies);
  const expected = 0.5 * 5 * 100;
  approx(e, expected, 0.001);
});

test('Two-body system has negative potential', () => {
  const bodies = [
    new Physics.Body(0, 0, 0, 0, 100),
    new Physics.Body(50, 0, 0, 0, 100),
  ];
  const e = Physics.totalEnergy(bodies);
  assert(e < 0, 'bound system should have negative total energy');
});

// --- Total mass ---
test('totalMass sums correctly', () => {
  const bodies = [
    new Physics.Body(0, 0, 0, 0, 10),
    new Physics.Body(0, 0, 0, 0, 20),
    new Physics.Body(0, 0, 0, 0, 30),
  ];
  approx(Physics.totalMass(bodies), 60, 0.001);
});

test('totalMass ignores dead bodies', () => {
  const bodies = [
    new Physics.Body(0, 0, 0, 0, 10),
    new Physics.Body(0, 0, 0, 0, 20),
  ];
  bodies[1].alive = false;
  approx(Physics.totalMass(bodies), 10, 0.001);
});

// --- Trail updates ---
test('updateTrails adds positions', () => {
  const b = new Physics.Body(5, 10, 0, 0, 1);
  const bodies = [b];
  Physics.updateTrails(bodies, 100);
  assert(b.trail.length === 1);
  assert(b.trail[0].x === 5 && b.trail[0].y === 10);
});

test('updateTrails respects max length', () => {
  const b = new Physics.Body(0, 0, 0, 0, 1);
  const bodies = [b];
  for (let i = 0; i < 20; i++) {
    b.x = i;
    Physics.updateTrails(bodies, 10);
  }
  assert(b.trail.length === 10, `expected 10, got ${b.trail.length}`);
});

// --- Scenarios ---
test('Solar system scenario loads multiple bodies', () => {
  const bodies = Scenarios.load('solar-system', 0, 0);
  assert(bodies.length >= 5, 'solar system should have star + planets');
});

test('Figure eight loads exactly 3 bodies', () => {
  const bodies = Scenarios.load('figure-eight', 0, 0);
  assert(bodies.length === 3);
});

test('Galaxy loads 100+ bodies', () => {
  const bodies = Scenarios.load('galaxy', 0, 0);
  assert(bodies.length > 100, `galaxy has ${bodies.length} bodies`);
});

test('Random chaos loads 50 bodies', () => {
  const bodies = Scenarios.load('random-chaos', 0, 0);
  assert(bodies.length === 50);
});

test('Unknown scenario returns empty', () => {
  const bodies = Scenarios.load('nonexistent', 0, 0);
  assert(bodies.length === 0);
});

test('All scenarios are callable', () => {
  for (const key of Object.keys(Scenarios.catalog)) {
    const bodies = Scenarios.load(key, 400, 300);
    assert(Array.isArray(bodies), `${key} should return array`);
    assert(bodies.length > 0, `${key} should have bodies`);
  }
});

// --- Run ---
async function runTests() {
  const results = [];
  for (const t of tests) {
    try {
      t.fn();
      passed++;
      results.push(`✓ ${t.name}`);
    } catch (e) {
      failed++;
      results.push(`✗ ${t.name}: ${e.message}`);
    }
  }
  return { passed, failed, total: tests.length, results };
}

if (typeof window !== 'undefined') {
  window._runTests = runTests;
}
