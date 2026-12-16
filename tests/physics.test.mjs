import test from 'node:test';
import assert from 'node:assert/strict';
import { cameraFraction, carHull, deltaAngle, motor, resolve, safeExit } from '../src/physics.ts';
const wall = { x: 0, z: 3, w: 4, d: 2, h: 4 };
test('walk along a wall without passing through it', () => {
  const p = { x: 1, z: 1.83 };
  resolve(p, 0.32, [wall]);
  assert.equal(p.x, 1);
  assert.ok(Math.abs(p.z - 1.68) < 1e-6);
});
test('camera shortens only for obstacles between the eye and the character', () => {
  const focus = { x: 0, y: 1, z: 0 },
    eye = { x: 0, y: 2, z: 6 };
  assert.ok(Math.abs(cameraFraction(focus, eye, [wall]) - 1.82 / 6) < 1e-6);
  assert.equal(cameraFraction(focus, eye, [{ ...wall, h: 0.5 }]), 1);
  assert.equal(cameraFraction(focus, eye, [{ ...wall, z: 8 }]), 1);
});
test('car checks the other side before exiting beside a wall', () => {
  const car = { x: 0, z: 0 };
  assert.ok(safeExit(car, 0, [{ ...wall, x: -2, z: 0, w: 1 }]).x > 0);
  assert.equal(safeExit(car, 0, [{ ...wall, x: 0, z: 0, w: 9, d: 9 }]), undefined);
  assert.ok(carHull(car, Math.PI / 2)[2].x > 1);
});
test('braking stops without reversing and reverse speed is capped', () => {
  assert.equal(motor(2, 1, true, 0.2), 0);
  assert.equal(motor(-7.98, -1, false, 0.1), -8);
  assert.equal(motor(21.99, 1, false, 0.1), 22);
});
test('turning takes the shorter arc across north', () => {
  assert.ok(Math.abs(deltaAngle(Math.PI - 0.1, -Math.PI + 0.1) - 0.2) < 1e-6);
});
