export interface Point {
  x: number;
  z: number;
}
export interface Block extends Point {
  w: number;
  d: number;
  h: number;
}
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const limit = (v: number, l: number, h: number) => Math.min(h, Math.max(l, v));
export const deltaAngle = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const approach = (a: number, b: number, d: number) => a + limit(b - a, -d, d);
export const bounds = { left: -64, right: 49, north: -113, south: 113 };
export function resolve(p: Point, r: number, blocks: Block[], feet = 0) {
  p.x = limit(p.x, bounds.left + r, bounds.right - r);
  p.z = limit(p.z, bounds.north + r, bounds.south - r);
  for (const b of blocks) {
    if (feet > b.h || Math.abs(p.x - b.x) > b.w / 2 + r || Math.abs(p.z - b.z) > b.d / 2 + r) continue;
    const dx = p.x - limit(p.x, b.x - b.w / 2, b.x + b.w / 2);
    const dz = p.z - limit(p.z, b.z - b.d / 2, b.z + b.d / 2);
    const d = Math.hypot(dx, dz);
    if (d > 0 && d < r) {
      p.x += dx * (r / d - 1);
      p.z += dz * (r / d - 1);
    } else if (d === 0) {
      if (b.w / 2 - Math.abs(p.x - b.x) < b.d / 2 - Math.abs(p.z - b.z))
        p.x = b.x + (p.x < b.x ? -1 : 1) * (b.w / 2 + r);
      else p.z = b.z + (p.z < b.z ? -1 : 1) * (b.d / 2 + r);
    }
  }
}
export function carHull(p: Point, angle: number): Block[] {
  return [-1.28, 0, 1.28].map((f) => ({
    x: p.x + f * Math.sin(angle),
    z: p.z + f * Math.cos(angle),
    h: 1.4,
    w: 1.86,
    d: 1.78,
  }));
}
export function safeExit(p: Point, angle: number, blocks: Block[]) {
  for (const [side, ahead] of [
    [-1.65, 0],
    [1.65, 0],
    [0, 2.94],
    [0, -2.94],
  ]) {
    const pt = {
      x: p.x + side * Math.cos(angle) + ahead * Math.sin(angle),
      z: p.z - side * Math.sin(angle) + ahead * Math.cos(angle),
    };
    const q = { ...pt };
    resolve(q, 0.36, blocks);
    if (dist(pt, q) < 0.01) return pt;
  }
}
export function cameraFraction(a: Point & { y: number }, b: Point & { y: number }, blocks: Block[]) {
  let closest = 1;
  for (const o of blocks) {
    let near = 0,
      far = 1;
    for (const axis of ['x', 'y', 'z'] as const) {
      const center = axis === 'y' ? o.h / 2 : o[axis],
        half = (axis === 'x' ? o.w : axis === 'y' ? o.h : o.d) / 2 + 0.18;
      const dir = b[axis] - a[axis] || 1e-8;
      const t1 = (center - half - a[axis]) / dir,
        t2 = (center + half - a[axis]) / dir;
      near = Math.max(near, Math.min(t1, t2));
      far = Math.min(far, Math.max(t1, t2));
    }
    if (near <= far && near > 0) closest = Math.min(closest, near);
  }
  return closest;
}
export function motor(speed: number, throttle: number, brake: boolean, dt: number) {
  const decel = brake ? 19 : throttle === 0 ? 4.5 : throttle * speed < 0 ? 15 : 8.6;
  return approach(speed, brake ? 0 : throttle > 0 ? 22 : throttle < 0 ? -8 : 0, decel * dt);
}
