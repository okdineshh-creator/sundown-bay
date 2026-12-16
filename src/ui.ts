import * as T from 'three';
import { clamp, PI, tau, V } from './art';
import { avenues, cross } from './streets';
import { dist, type Point } from './physics.ts';
export const el = (id: string) => document.getElementById(id)!;
export const canvas = (id: string) => el(id) as HTMLCanvasElement;
export const show = (id: string, on: boolean) => {
  el(id).hidden = !on;
};
export function label(id: string, s: string) {
  if (el(id).textContent !== s) el(id).textContent = s;
}
let timer = 0;
export function notice(s: string) {
  label('notice', s);
  clearTimeout(timer);
  timer = window.setTimeout(() => label('notice', ''), 2400);
}
export function marker(camera: T.Camera, dest: Point | null, p: Point, height: number) {
  const mark = el('target');
  if (!dest || dist(dest, p) < 2.8) {
    mark.hidden = true;
    return;
  }
  const v = new V(dest.x, height, dest.z).project(camera);
  mark.hidden = v.z > 1 || v.z < -1 || Math.abs(v.x) > 0.96 || Math.abs(v.y) > 0.92;
  mark.style.left = (v.x + 1) * 50 + '%';
  mark.style.top = (1 - v.y) * 50 + '%';
  mark.lastElementChild!.textContent = Math.round(dist(dest, p)) + ' m';
}
export function map(full: boolean, p: Point, yaw: number, car: Point, goal: Point | null) {
  const cv = canvas(full ? 'atlas' : 'radar'),
    ctx = cv.getContext('2d')!,
    cx = cv.width / 2,
    cy = cv.height / 2;
  const scale = full ? 3.18 : 4;
  function rect(x: number, z: number, w: number, h: number, c: string) {
    ctx.fillStyle = c;
    ctx.fillRect(x, z, w, h);
  }
  function dot(x: number, z: number, r: number, c: string) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.arc(x, z, r, 0, tau);
    ctx.fill();
  }
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.save();
  ctx.translate(cx, cy);
  if (!full) {
    dot(0, 0, 188, '#121422');
    dot(0, 0, 182, '#d9cacc');
    dot(0, 0, 180, '#161927');
    dot(0, 0, 173, '#181727');
    ctx.clip();
  }
  ctx.save();
  ctx.scale(scale, scale);
  if (full) ctx.translate(7, 0);
  else {
    ctx.rotate(yaw);
    ctx.translate(-p.x, -p.z);
  }
  rect(-200, -200, 400, 400, '#414456');
  rect(8, -200, 91, 400, '#40665c');
  rect(18, -200, 40, 400, '#baa986');
  rect(48, -200, 140, 400, '#2b7d8d');
  rect(48, -200, 4, 400, '#53b4b4');
  for (const x of avenues) {
    rect(x - 6, -160, 12, 320, '#a6a8b2');
    for (let z = -128; z <= 128; z += 64) {
      for (const k of [-1, 1]) {
        rect(x - 25, z + 12.4 * k - 11, 15.5, 22, '#242639');
        rect(x - 24, z + 12.4 * k - 10, 13, 19, '#33344a');
      }
    }
  }
  for (const z of cross) rect(-98, z - 6, 113, 12, '#a6a8b2');
  for (const x of avenues) rect(x - 0.21, -160, 0.42, 320, '#dde0db');
  rect(14, -160, 2, 320, '#d4c4a0');
  rect(36, -66.5, 4, 5, '#3d3c58');
  if (goal) {
    ctx.lineWidth = 1.24;
    ctx.strokeStyle = '#ffcc76';
    ctx.beginPath();
    ctx.moveTo(p.x, p.z);
    if (Math.abs(goal.z - p.z) > 17 && p.x > -12 && p.x < 7) {
      const lane = goal.z < p.z ? 2.4 : -2.4;
      ctx.lineTo(lane, p.z);
      ctx.lineTo(lane, goal.z);
    }
    ctx.lineTo(goal.x, goal.z);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(car.x, car.z);
  rect(-1.45, -2.6, 2.9, 5.2, '#121727');
  rect(-1.13, -2.3, 2.26, 4.6, '#69e7ff');
  ctx.restore();
  if (full) {
    ctx.font = '700 5px Barlow Condensed';
    ctx.fillStyle = 'white';
    ctx.textAlign = 'center';
    for (const [s, x, z] of [
      ['CORAL CLUB', -21, -74],
      ['THE STRAND', 34, 23],
      ['WEST END', -80, -7],
      ['OCEAN AVE', -1, 81],
      ['BEACH PATROL', 36, -70],
    ] as const)
      ctx.fillText(s, x, z);
    ctx.font = '12px Yellowtail';
    ctx.fillText('Sundown Bay', 0, -119);
    ctx.fillStyle = '#ffe2ad';
    ctx.font = '700 5px Barlow Condensed';
    ctx.fillText('M   /   RETURN TO STREET', 0, 122);
  }
  ctx.restore();
  if (goal) {
    const r = Math.atan2(goal.z - p.z, goal.x - p.x) + yaw,
      l = Math.min(154, dist(goal, p) * scale);
    ctx.save();
    ctx.translate(
      full ? (goal.x + 7) * scale : Math.cos(r) * l,
      full ? goal.z * scale : Math.sin(r) * l,
    );
    ctx.rotate(PI / 4);
    rect(-11, -11, 22, 22, '#37253a');
    rect(-8, -8, 16, 16, '#ffd37b');
    ctx.restore();
  }
  if (full) {
    ctx.translate((p.x + 7) * scale, p.z * scale);
    ctx.rotate(-yaw);
  } else {
    const x = 170 * Math.sin(yaw),
      y = -170 * Math.cos(yaw);
    dot(x, y, 20, '#161422');
    ctx.font = '700 27px Barlow Condensed';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText('N', x, y + 9);
  }
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(13, 14);
  ctx.lineTo(0, 9);
  ctx.lineTo(-13, 14);
  ctx.closePath();
  ctx.strokeStyle = '#12121e';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = 'white';
  ctx.fill();
  ctx.restore();
}
