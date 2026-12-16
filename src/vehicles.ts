import * as T from 'three';
import { Batch, PI, tau, blob, glass, chrome, matte, glow, lit } from './art';
import { carHull, dist, type Point } from './physics.ts';

function profile(rows: number[][]) {
  const xyz: number[] = [],
    ix: number[] = [];
  for (const [z, w, b, h, t] of rows) {
    const j = xyz.length / 3;
    for (const s of [-1, 1]) xyz.push(s * w, b, z, s * w, h - 0.09, z, s * t, h, z);
    if (!j) continue;
    for (const [a, b] of [
      [0, 1],
      [1, 2],
      [2, 5],
      [5, 4],
      [4, 3],
      [3, 0],
    ])
      ix.push(j + a, j + b, j + b - 6, j + a, j + b - 6, j + a - 6);
  }
  for (const n of [0, xyz.length / 3 - 6])
    for (const [a, b] of [
      [1, 2],
      [2, 5],
      [5, 4],
      [4, 3],
    ])
      ix.push(n, n + a, n + b);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
const body = profile([
  [-2.24, 0.83, 0.26, 0.61, 0.73],
  [-2.07, 0.94, 0.23, 0.71, 0.81],
  [-1.45, 0.98, 0.24, 0.82, 0.86],
  [-0.81, 0.944, 0.24, 0.85, 0.8],
  [0.72, 0.946, 0.24, 0.87, 0.81],
  [1.5, 1, 0.25, 0.88, 0.88],
  [2.18, 0.92, 0.29, 0.82, 0.84],
]);
const cabin = profile([
  [-1.04, 0.852, 0.76, 0.87, 0.81],
  [-0.29, 0.752, 0.81, 1.34, 0.68],
  [0.55, 0.768, 0.8, 1.37, 0.7],
  [1.52, 0.854, 0.82, 0.89, 0.78],
]);
const paint = new T.MeshStandardMaterial({ metalness: 0.48, roughness: 0.225, side: T.DoubleSide });
const windshield = new T.MeshStandardMaterial({ metalness: 0.57, roughness: 0.095, side: T.DoubleSide });
const black = 0x131321;
function makeWheel() {
  const wheel = new T.Group(),
    b = new Batch();
  b.pole(0, 0, 0, 0.344, 0.238, 0x14131a, matte, 0, 0, PI / 2);
  for (const s of [-1, 1]) {
    b.pole(s * 0.122, 0, 0, 0.258, 0.022, 0xb1b0b6, chrome, 0, 0, PI / 2);
    b.pole(s * 0.14, 0, 0, 0.222, 0.021, black, chrome, 0, 0, PI / 2);
    b.pole(s * 0.165, 0, 0, 0.065, 0.02, 0xbdbec5, chrome, 0, 0, PI / 2);
    for (let j = 0; j < 5; j++)
      b.box(s * 0.156, 0, 0, 0.024, 0.45, 0.031, 0xe6dada, chrome, 0, (j * PI) / 5);
  }
  b.finish(wheel);
  return wheel;
}
const wheel = makeWheel();
export class Auto {
  root = new T.Group();
  shell = new T.Group();
  wheels: T.Group[] = [];
  speed = 0;
  angle = 0;
  get p() {
    return this.root.position;
  }
  get hull() {
    return carHull(this.p, this.angle);
  }
  private tireBones: T.Bone[] = [];
  private door: T.Bone[] = [];
  private swing = 0;
  private roll = 0;
  openDoor() {
    this.swing = 0.74;
  }
  private detailed(coupe: T.Group) {
    coupe.rotation.y = PI;
    coupe.scale.setScalar(0.947);
    coupe.position.set(-0.336, 0.016, 0.123);
    this.shell.add(coupe);
    coupe.traverse((o) => {
      if (o instanceof T.Bone) {
        if (/Wheel_(front|rear)/.test(o.name)) this.tireBones.push(o);
        if (/Door_left|Window_left/.test(o.name)) this.door.push(o);
      }
      if (o instanceof T.Mesh) {
        const m = o.material as T.MeshStandardMaterial;
        if (m.name === 'Vehicle paint') {
          m.color.set('#1474cf');
          m.roughness = 0.185;
          m.metalness = 0.56;
          m.envMapIntensity = 2;
        }
        if (m.name === 'Vehicle glass') {
          m.roughness = 0.08;
          m.metalness = 0.75;
          m.envMapIntensity = 1.36;
        }
        if (m.name === 'Vehicle tail lamps') m.emissive.set('#ff0923');
        if (m.name === 'Vehicle headlight') m.emissive.set('#fff8d9');
        if (m.name === 'Vehicle plate') m.emissive.set('#918578');
      }
    });
    const b = new Batch();
    for (const s of [-1, 1]) {
      b.face(s * 0.64, 0.68, 2.17, 1.36, 0.59, 0xff1829, glow);
      b.ground(s * 0.68, 2.65, 1.66, 3.2, 0xd50915, glow, 0.049);
    }
    b.finish(this.shell);
    blob(this.root, 4.9, 8.8);
    const beam = new T.SpotLight(0xffeedb, 200, 27, 0.51, 0.66, 1.5);
    beam.position.set(0, 0.78, -2.38);
    beam.target.position.set(0, 0, -10);
    this.root.add(beam, beam.target);
  }
  constructor(scene: T.Scene, x: number, z: number, color: string, angle = 0, coupe?: T.Group) {
    this.root.position.set(x, 0, z);
    this.angle = angle;
    this.root.rotation.y = angle;
    scene.add(this.root);
    this.root.add(this.shell);
    if (coupe) {
      this.detailed(coupe);
      return;
    }
    const b = new Batch();
    b.add(body, paint, color, 0, 0, 0, 1, 1, 1);
    b.add(cabin, windshield, 0x182137, 0, 0, 0, 1, 1, 1);
    b.box(0, 1.354, 0.13, 1.393, 0.062, 0.94, color, paint, 0, -0.03);
    b.box(0, 0.327, -2.235, 1.78, 0.122, 0.111, black, chrome);
    b.box(0, 0.485, -2.25, 0.85, 0.168, 0.055, black);
    b.box(0, 0.55, 2.186, 1.787, 0.241, 0.028, black);
    b.box(0, 0.32, 2.192, 1.87, 0.08, 0.12, black, chrome);
    b.box(0, 0.55, 2.21, 0.39, 0.18, 0.038, 0xfce5b0);
    b.box(0, 0.85, 2.11, 1.85, 0.05, 0.17, color, paint);
    for (const s of [-1, 1]) {
      b.box(s * 0.784, 1.087, -0.66, 0.064, 0.064, 0.93, color, paint, -s * 0.13, -0.56);
      b.box(s * 0.79, 1.103, 1.022, 0.135, 0.087, 1.097, color, paint, s * 0.123, 0.468);
      b.box(s * 0.781, 1.08, 0.35, 0.059, 0.51, 0.105, black, chrome, 0, 0, s * 0.151);
      b.box(s * 0.936, 0.775, 0.06, 0.031, 0.032, 2.49, 0xb5a9ad, chrome);
      b.box(s * 0.937, 0.254, 0, 0.066, 0.088, 2.15, black, chrome);
      b.box(s * 0.955, 0.688, 0.47, 0.026, 0.046, 0.207, 0xddccac, chrome);
      b.box(s * 0.977, 0.891, -0.694, 0.28, 0.108, 0.168, color, paint);
      b.box(s * 0.98, 0.897, -0.602, 0.218, 0.075, 0.014, 0x8c9ca6, glass);
      b.box(s * 0.647, 0.54, -2.25, 0.393, 0.101, 0.027, 0xfff4cb, lit);
      b.box(s * 0.622, 0.571, 2.21, 0.546, 0.083, 0.027, 0xff1831, lit);
      b.box(s * 0.622, 0.668, 2.205, 0.546, 0.028, 0.027, 0xff3d47, lit);
      b.face(s * 0.647, 0.54, -2.274, 1.8, 1.1, 0xffce98, glow);
      b.face(s * 0.62, 0.591, 2.231, 1.37, 0.635, 0xff1726, glow);
      b.ground(s * 0.643, 2.585, 1.23, 2.34, 0xc51b26, glow, 0.047);
      b.ground(s * 0.626, -3.93, 2.62, 6.14, 0x997454, glow, 0.046);
      for (const z of [-1.416, 1.413]) {
        const tire = wheel.clone();
        tire.position.set(s * 0.906, 0.347, z);
        this.root.add(tire);
        this.wheels.push(tire);
      }
    }
    for (let i = -1; i <= 1; i++) b.box(i * 0.099, 0.55, 2.235, 0.067, 0.063, 0.01, black);
    b.finish(this.shell);
    blob(this.root, 4.6, 8.5);
  }
  update(dt: number, turn = 0) {
    this.root.rotation.y = this.angle;
    this.swing = Math.max(0, this.swing - dt);
    this.roll += (this.speed * dt) / 0.345;
    for (const d of this.door) d.rotation.y = -Math.sin((this.swing / 0.74) * PI) * 1.05;
    for (const tire of this.tireBones) {
      tire.rotation.order = 'YXZ';
      tire.rotation.x = this.roll;
      if (tire.name.includes('front')) tire.rotation.y = turn * 0.39;
    }
    for (let i = 0; i < this.wheels.length; i++) {
      const tire = this.wheels[i];
      tire.rotation.order = 'YXZ';
      tire.rotation.x -= (this.speed * dt) / 0.345;
      tire.rotation.y = i % 2 === 0 ? turn * 0.38 : 0;
    }
    this.shell.rotation.z = T.MathUtils.damp(this.shell.rotation.z, -turn * this.speed * 0.003, 8, dt);
    this.shell.position.y = Math.sin(this.p.z * 2.8) * Math.min(Math.abs(this.speed) * 0.0008, 0.01);
  }
}
export function traffic(scene: T.Scene) {
  const cars: Auto[] = [];
  for (const [i, z] of [-83, -44, -14, 27, 74, 99, -71, -23, 18, 62].entries()) {
    const dir = i < 6 ? 1 : -1;
    cars.push(
      new Auto(
        scene,
        dir * 2.12,
        z,
        ['#902d4b', '#d9b697', '#352c4e', '#344c75', '#4b2434'][i % 5],
        dir === 1 ? 0 : PI,
      ),
    );
  }
  return (dt: number, player: Point, vehicle: Auto, walkX: number) => {
    for (const c of cars) {
      const sign = c.p.x > 0 ? -1 : 1;
      // Yield before a pedestrian crosses the lane. If already alongside, clear the crossing.
      const ahead = (player.z - c.p.z) * sign;
      const crossing = (player.x - c.p.x) * walkX < 0 && Math.abs(player.x - c.p.x) < 6.8;
      const yieldToPlayer =
        player !== vehicle.p &&
        ahead > 0 &&
        ahead < 10 &&
        (Math.abs(player.x - c.p.x) < 1.1 || (crossing && ahead > 3.9));
      const blocked =
        yieldToPlayer ||
        [vehicle.p, ...cars.map((a) => a.p)].some(
          (o) =>
            o !== c.p && Math.abs(o.x - c.p.x) < 2.35 && (o.z - c.p.z) * sign > 0 && dist(o, c.p) < 8.6,
        );
      c.speed = T.MathUtils.damp(c.speed, blocked ? 0 : 6.7, blocked ? 5 : 1, dt);
      c.p.z += sign * c.speed * dt;
      if (c.p.z * sign > 131) c.p.z = -130 * sign;
      c.update(dt);
    }
    return cars.flatMap((c) => c.hull);
  };
}
