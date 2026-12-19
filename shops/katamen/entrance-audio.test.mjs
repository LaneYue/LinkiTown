import test from 'node:test';
import assert from 'node:assert/strict';
import { doorRainIsolation as isolate } from './entrance-audio.js';

const gain = (x, z, outer, inner) => 1 - isolate({ x, z }, { outer, inner });

test('both shut doors mute rain at the frontage, in the airlock and deep inside', () => {
  for (const z of [2.189, 1.6, .79, .31, -2, -5.75])
    for (const x of [-3.59, -1, 0, 1, 3.59])
      assert.equal(isolate({ x, z }, { outer: 0, inner: 0 }), 1);
});

test('open doorway levels distinguish the airlock, inner baffle, and sidewalk', () => {
  const outerNear = gain(0, 2.04, 1, 0);
  const bothInAirlock = gain(0, 1.44, 1, 1);
  const innerNear = gain(0, .17, 0, 1);
  assert.ok(outerNear > .35 && outerNear < .55);
  assert.ok(bothInAirlock > outerNear && bothInAirlock < 1);
  assert.ok(innerNear > .08 && innerNear < .15);
  assert.ok(gain(0, -1, 1, 0) < .06, 'inner baffle shields the listening room');
  assert.ok(gain(0, -5.7, 1, 1) < .30 * bothInAirlock, 'deep shelving sounds quieter');
  assert.ok(gain(3.4, .79, 1, 1) < .50 * gain(0, .79, 1, 1), 'side glass and distance cut leakage');
  assert.equal(gain(1, .2, NaN, -1), 0);
  assert.equal(gain(1, .2, 2, -.1), gain(1, .2, 1, 0));
});

test('either door can slide without jumps or a decrease in rain as it opens', () => {
  for (const x of [-3.4, -1.2, -.4, 0, .95, 1.2, 2.7, 3.5])
    for (const z of [-5.7, -3, -.6, .20, .79, 1.20, 1.50, 2.189])
      for (const fixed of [0, .25, .50, .75, 1])
        for (const moving of [p => gain(x, z, p, fixed), p => gain(x, z, fixed, p)]) {
          let previous = moving(0);
          for (let i = 1; i <= 100; i++) {
            const next = moving(i / 100);
            assert.ok(next >= previous - 1e-10 && next < 1 && next >= 0);
            assert.ok(next - previous < .01);
            previous = next;
          }
        }
});

test('crossing the inner track and its glass jamb has no spatial sound switch', () => {
  for (const [outer, inner] of [[1, 0], [0, 1], [.32, .81], [1, 1]]) {
    for (const x of [0, .92, 1.68]) {
      assert.ok(Math.abs(gain(x, .7899, outer, inner) - gain(x, .7901, outer, inner)) < .001);
      assert.ok(Math.abs(gain(x - .0001, .79, outer, inner) - gain(x + .0001, .79, outer, inner)) < .001);
    }
  }
});
