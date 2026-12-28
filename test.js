// Check of the traffic model in index.html. Run: node test.js
const assert = require('node:assert');
const { readFileSync } = require('node:fs');
const html = readFileSync(__dirname + '/index.html', 'utf8');
const source = html.match(/<script id="model">([\s\S]*?)<\/script>/)[1];
const { Model, CAR_LENGTH } = new Function(source + '; return { Model, CAR_LENGTH };')();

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
for (const length of [850, 2500]) for (const lanes of [1, 2, 3]) for (const perKm of [10, 25, 40, 70]) for (const followingTime of [0.5, 1.5, 4]) {
  const m = new Model(length, lanes, { followingTime }, (perKm / 1000) * lanes);
  const r = run(m, 400);
  console.log(length, lanes, perKm, followingTime, JSON.stringify(r));
  assert.equal(r.guards, 0, 'the overlap guard acted');
}

// No driver changes lanes at zero willingness; more willingness gives more changes.
for (const lanes of [2, 3]) {
  const changes = [0, 0.5, 1].map((willingness) => run(new Model(2500, lanes, { willingness }), 400).changes);
  console.log(lanes, 'lanes, changes/min at 0, 50, 100 %:', changes);
  assert(changes[0] === 0 && changes[1] > 0 && changes[2] > changes[1]);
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

// Live changes, in a random sequence.
const m = new Model(1500);
for (let i = 0; i < 300; i++) {
  const r = Math.random();
  [
    () => m.setCount(1 + Math.floor(r * m.maxCars)),
    () => m.setLanes(1 + Math.floor(r * 3)),
    () => m.setLength(400 + r * 3000),
    () => m.disturb(m.cars[Math.floor(r * m.cars.length)]),
    () => Object.assign(m.params, { followingTime: 0.5 + r * 3.5, desiredSpeed: 6 + Math.random() * 30, variation: Math.random() * 0.4, willingness: Math.random() }),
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
