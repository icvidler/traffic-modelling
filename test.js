// Check of the traffic model in index.html. Run: node test.js
const assert = require('node:assert');
const { readFileSync } = require('node:fs');
const html = readFileSync(__dirname + '/index.html', 'utf8');
const source = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const { Model, CAR_LENGTH, trial, findBest } = new Function(source + '; return { Model, CAR_LENGTH, trial, findBest };')();

function check(m) {
  for (const row of m.rows()) row.forEach((c, i) => {
    assert(Number.isFinite(c.s) && Number.isFinite(c.v) && c.v >= 0 && c.s >= 0 && c.s < m.length, 'bad car state');
    if (row.length > 1) assert(m.gap(c, row[(i + 1) % row.length]) > 0, 'cars overlap');
  });
}
function run(m, seconds, dt = 0.05) {
  let speed = 0, slow = 0, n = 0;
  for (let t = 0; t < seconds; t += dt) {
    m.step(dt);
    check(m);
    if (t > seconds / 2) { speed += m.meanSpeed; slow += m.cars.filter((c) => c.v < 3).length / m.cars.length; n++; }
  }
  return { flow: Math.round((speed / n) * (m.cars.length / m.length) * 3600), kmh: Math.round((speed / n) * 3.6), slow: +(slow / n).toFixed(2), changes: Math.round(m.changesPerMinute), guards: m.guards };
}

// Steady traffic: no overlap, and the guard is not necessary.
for (const length of [850, 2500]) for (const lanes of [1, 2, 3]) for (const perKm of [10, 25, 40, 70]) for (const followingTime of [0.5, 1.5, 4]) for (const manual of [0, 1]) {
  const m = new Model(length, lanes, { followingTime, manual }, (perKm / 1000) * lanes);
  const r = run(m, 400);
  console.log(length, lanes, perKm, followingTime, manual, JSON.stringify(r));
  assert.equal(r.guards, 0, 'the overlap guard acted');
}

// No driver changes lanes at zero willingness; more willingness gives more changes.
for (const lanes of [2, 3]) {
  const changes = [0, 0.5, 1].map((willingness) => run(new Model(2500, lanes, { willingness }), 400).changes);
  console.log(lanes, 'lanes, changes/min at 0, 50, 100 %:', changes);
  assert(changes[0] === 0 && changes[1] > 0 && changes[2] > changes[1]);
}

// A close group on an empty road: manual drivers slow down more toward the back. Other drivers do not.
function group(manual, followingTime, runs = 100) {
  const lowest = Array(8).fill(0);
  for (let k = 0; k < runs; k++) {
    const m = new Model(10000, 1, { followingTime, manual }, 8 / 10000);
    const cars = [...m.cars], low = cars.map(() => Infinity);
    cars.forEach((c, i) => Object.assign(c, { s: 5000 - i * (4.6 + 1.43 * (2 + 27 * followingTime)), v: 27, z: i ? 1 : 0 }));
    for (let t = 0; t < 110; t += 0.05) { m.step(0.05); cars.forEach((c, i) => { low[i] = Math.min(low[i], c.v); }); }
    low.forEach((v, i) => { lowest[i] += (v * 3.6) / runs; });
  }
  return lowest.map(Math.round);
}
const cruise = group(0, 0.5), close = group(1, 0.5), calm = group(1, 2);
console.log('lowest km/h in a close group, first car to last car:', JSON.stringify({ cruise, close, calm }));
assert(cruise[0] - cruise[7] < 6 && close[0] - close[7] > 15 && calm[7] - close[7] > 10);

// A disturbance takes 30 to 50 % of the speed, and then the car accelerates again.
for (const desiredSpeed of [6, 28, 36]) for (const manual of [0, 1]) for (let k = 0; k < 20; k++) {
  const m = new Model(5000, 1, { desiredSpeed, manual }, 1 / 5000), c = m.cars[0];
  for (let t = 0; t < 60; t += 0.05) m.step(0.05);
  c.ease = 1000;
  const before = c.v;
  let low = before, after = 0;
  m.disturb(c);
  for (let t = 0; t < 60; t += 0.05) { m.step(0.05); low = Math.min(low, c.v); if (c.brake <= 0) after = Math.max(after, c.v); }
  assert(low / before > 0.49 && low / before < 0.71 && after > low * 1.2, `disturbance: ${before} to ${low}, then ${after}`);
}

// Opened lanes get an equal share, and no car is lost.
for (const [from, to] of [[1, 2], [1, 3], [2, 3]]) {
  const m = new Model(2500, from), n = m.cars.length;
  m.setLanes(to);
  check(m);
  const sizes = m.rows().map((row) => row.length);
  console.log('open', from, 'to', to, sizes);
  assert(m.cars.length === n && Math.min(...sizes) > (0.6 * n) / to);
}

// Optimiser: the best point, the range of almost equal results, and one test run.
const point = (mean, error = 1) => ({ mean, error });
assert.deepEqual(findBest([point(50), point(99.5), point(100), point(70)]), { best: 2, from: 1, to: 2 });
assert.deepEqual(findBest([point(100), point(80), point(100.5)]), { best: 2, from: 2, to: 2 });
assert.deepEqual(findBest([point(90, 10), point(100, 10)]), { best: 1, from: 0, to: 1 });
const { DEFAULTS } = new Function(source + '; return { DEFAULTS };')();
const sample = trial({ length: 1000, lanes: 2, density: 0.05, params: { ...DEFAULTS } });
assert(Math.abs(sample.flow - 50 * sample.speed) < 1, 'flow must be density multiplied by speed');

// Live changes, in a random sequence.
const m = new Model(1500);
for (let i = 0; i < 300; i++) {
  const r = Math.random();
  [
    () => m.setCount(1 + Math.floor(r * m.maxCars)),
    () => m.setLanes(1 + Math.floor(r * 3)),
    () => m.setLength(400 + r * 3000),
    () => m.disturb(m.cars[Math.floor(r * m.cars.length)]),
    () => Object.assign(m.params, { followingTime: 0.5 + r * 3.5, desiredSpeed: 6 + Math.random() * 30, variation: Math.random() * 0.4, willingness: Math.random(), manual: Math.random() }),
  ][i % 5]();
  check(m);
  run(m, 10, 0.05);
}
assert.equal(m.cars.length, m.target, 'the number of cars is not correct');
console.log('guard actions during live changes:', m.guards);

// The largest number of cars fits.
m.setLanes(3); m.setCount(m.maxCars); run(m, 120);
assert.equal(m.cars.length, m.maxCars);
console.log('OK');
