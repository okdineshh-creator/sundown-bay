import * as T from 'three';
import { dist, type Point } from './physics';
interface Fixture extends Point {
  y: number;
  color: string;
  watts: number;
  radius: number;
}
const fixtures: Fixture[] = [];
export function light(x: number, y: number, z: number, color: string, watts: number, radius: number) {
  fixtures.push({ x, y, z, color, watts, radius });
}
// Reuse a fixed number of lights, keeping the shader set stable as the camera moves.
export function localLights(scene: T.Scene) {
  const pool = Array.from({ length: 7 }, () => new T.PointLight());
  scene.add(...pool);
  const last = { x: Infinity, z: Infinity };
  return (p: Point) => {
    if (dist(p, last) < 1.5) return;
    last.x = p.x;
    last.z = p.z;
    const cost = (f: Fixture) => dist(f, p) - f.radius * 0.3;
    const near = fixtures.slice().sort((a, b) => cost(a) - cost(b));
    pool.forEach((lamp, i) => {
      const f = near[i];
      lamp.position.set(f.x, f.y, f.z);
      lamp.color.set(f.color);
      lamp.intensity = f.watts;
      lamp.distance = f.radius;
    });
  };
}
