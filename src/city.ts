import { bark, facade, stucco, trim, retail, rooms, hotelTower, pane } from './materials';
import { light } from './lighting';
import * as T from 'three';
import { Batch, PI, choose, range, random, matte, lit, glow, shade, paint, glass, tau } from './art';
import { cross } from './streets';
import type { Block } from './physics.ts';

const inks = ['#ff448e', '#40eeff', '#ffae5f', '#ff5d96', '#82f5db', '#d188ff'];
const white = 0xffe4c1;
const walls = [0xd79fa7, 0xe6d6ca, 0xa8c4ca, 0xdebba8, 0xbfb6c7, 0xc2ceb8];
const signs = new Map<string, T.Material>();
function neon(word: string, color: string, vertical = false) {
  const id = word + color + vertical;
  if (!signs.has(id)) {
    const map = paint(vertical ? 156 : 1024, vertical ? 1024 : 224, (c) => {
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.shadowColor = color;
      c.font = vertical ? '700 100px Barlow Condensed' : '148px Yellowtail';
      const draw = () => {
        if (vertical)
          [...word].forEach((l, i) => c.fillText(l, 78, 70 + (880 * (i + 0.5)) / word.length));
        else c.fillText(word, 512, 111, 915);
      };
      for (const r of [46, 24, 12, 4, 0]) {
        c.shadowBlur = r;
        c.fillStyle = r > 4 ? color : '#fff5ee';
        draw();
      }
    });
    signs.set(
      id,
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: T.DoubleSide }),
    );
  }
  return signs.get(id)!;
}
const sandwich = new T.MeshBasicMaterial({
  map: paint(256, 384, (c) => {
    c.fillStyle = '#242130';
    c.fillRect(0, 0, 256, 384);
    c.textAlign = 'center';
    c.strokeStyle = '#f3bf8d';
    c.lineWidth = 4;
    c.strokeRect(8, 8, 240, 368);
    c.font = '52px Yellowtail';
    c.fillStyle = '#f8d5c2';
    c.fillText('Coffee', 128, 77);
    c.font = 'bold 28px sans-serif';
    c.fillStyle = '#9cdfcc';
    c.fillText('ALL DAY', 128, 126);
    c.beginPath();
    c.arc(117, 206, 49, 0, Math.PI);
    c.fillStyle = '#fbe6ce';
    c.fill();
    c.beginPath();
    c.arc(172, 220, 14, 0, Math.PI * 2);
    c.stroke();
    c.fillRect(57, 262, 135, 5);
    c.font = 'bold 31px sans-serif';
    c.fillText('OPEN  24H', 128, 331);
  }),
});
function streetDetail(b: Batch, x: number, z: number) {
  for (const sign of [-1, 1]) {
    b.box(x, 0.53, z + sign * 0.16, 0.72, 1.08, 0.07, 0x956345, matte, 0, sign * 0.245);
    b.face(x, 0.56, z + sign * 0.207, 0.65, 0.89, white, sandwich, sign < 0 ? PI : 0, 0.245);
  }
  b.ground(x, z, 1.92, 1.7, 0x170e12, shade, 0.04);
}
function edge(b: Batch, x: number, z: number, angle: number) {
  const stripe = 0xff7629;
  for (let j = -2; j <= 2; j++) {
    const dx = x + Math.cos(angle) * j * 2.36,
      dz = z - Math.sin(angle) * j * 2.36;
    b.box(dx, 0.33, dz, 2.32, 0.65, 0.56, 0xc9bcbc, trim, angle);
    b.box(dx, 0.82, dz, 2.26, 0.39, 0.39, 0xffefe1, matte, angle);
    for (let i = -2; i <= 2; i++)
      b.box(
        dx + Math.cos(angle) * i * 0.46,
        0.82,
        dz - Math.sin(angle) * i * 0.46,
        0.215,
        0.385,
        0.409,
        stripe,
        matte,
        angle,
        0,
        0.27,
      );
    b.pole(dx, 1.11, dz, 0.075, 0.153, 0xff8a42, lit);
    b.face(dx, 1.16, dz, 0.85, 0.85, 0xff6116, glow, angle);
  }
}
const towerTexture = paint(512, 1024, (c) => {
  c.fillStyle = '#272136';
  c.fillRect(0, 0, 512, 1024);
  for (let y = 0; y < 1024; y += 26)
    for (let x = 0; x < 512; x += 26) {
      c.fillStyle =
        random() < 0.35
          ? choose(['#ffe8aa', '#cd8a78', '#fcaf76', '#9ec1d5'])
          : choose(['#402b49', '#1c2035', '#463450']);
      c.fillRect(x + 2, y + 4, 21, 15);
    }
});
const towerMat = new T.MeshBasicMaterial({ map: towerTexture, color:0x9e92a7 });
function hotel(b: Batch, z: number, index: number, name: string, x = -12) {
  const ink = inks[index % 6],
    base = walls[index % 6],
    floors = [5, 4, 7, 3, 6, 4][index % 6],
    h = floors * 3.25 + 4;
  const depth = 23.6;
  b.box(x - 7, h / 2, z, 13, h, depth, base, stucco);
  b.box(x - 6, h + 0.64, z + 3, 5, 1.28, 9, 0x887887);
  b.box(x - 8, h + 1.1, z - 4, 2, 2.2, 3, 0x62717e);
  for (let f = 0; f < floors; f++) {
    const y = 5.65 + 3.25 * f;
    b.box(x - 0.17, y, z, 0.72, 3.23, depth - 0.48, base, facade);
    for (let i = -3; i <= 3; i++) {
      const wz = z + i * 3.18;
      const m = choose(rooms);
      b.face(x + 0.213, y, wz, 2.33, 2.12, 0xffffff, m, PI / 2);
      b.box(x + 0.27, y - 1.12, wz, 0.24, 0.1, 2.53, white);
      if (index % 3 === 0 || i === -3 || i === 3) {
        b.box(x + 0.62, y - 1.29, wz, 1.03, 0.14, 3.17, base);
        b.box(x + 1.09, y - 0.61, wz, 0.06, 0.064, 3.19, 0x332740);
        for (let j = -4; j <= 4; j++)
          b.box(x + 1.09, y - 0.91, wz + j * 0.35, 0.036, 0.64, 0.036, 0x362437);
      }
    }
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++)
        b.face(
          x - 2 - j * 3,
          y,
          z + side * (depth / 2 + 0.02),
          2,
          2,
          white,
          choose(rooms),
          side < 0 ? PI : 0,
        );
    }
    if (index % 2 === 0 || f === floors - 1) {
      b.box(x - 5.22, y + 1.42, z, 12.9, 0.19, depth + 0.17, white);
      b.box(x + 1.26, y + 1.43, z, 0.045, 0.115, depth + 0.19, ink, lit);
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      b.box(x + 0.27, h / 2 + 0.2, z + s * (11.33 - j * 0.19), 0.82, 0.98 * h, 0.105, white);
    }
    b.box(x - 5.5, h - 0.13, z + s * 11.95, 13.4, 0.13, 0.08, ink, lit);
  }
  b.box(x - 0.28, 1.9, z, 0.45, 3.8, 23.27, 0x3d2840, glass);
  for (let j = -2; j <= 2; j++) {
    const center = z + j * 4.53;
    const shop = retail[j === 0 ? 0 : (index + j + 4) % 4];
    b.face(x + 0.013, 1.72, center, 4.38, 3.32, 0xffefd9, shop, PI / 2);
    b.face(x + 0.102, 1.72, center, 4.38, 3.32, white, pane, PI / 2);
    for (const t of [-1, 1]) {
      b.box(x + 0.13, 1.74, center + t * 1.32, 0.071, 3.44, 0.046, 0x261a22);
      b.box(x + 0.18, 1.83 + t * 1.48, center, 0.12, 0.079, 4.38, 0x2e2329);
    }
    b.box(x + 0.73, 3.39, center, 0.46, 0.045, 0.19, white, lit);
    b.face(x + 0.73, 3.36, center, 2.8, 1.6, 0xffb45e, glow, PI / 2);
    light(x + 1.46, 3.08, center, '#ffbf7a', 17, 6.9);
    b.box(x + 0.15, 1.8, z + j * 4.53 - 2.22, 0.52, 3.6, 0.23, base, trim);
    b.ground(x + 1, z + j * 4.53, 5, 7, 0x7b4931, glow, 0.031);
    if (j === 0) {
      b.box(x + 0.07, 1.45, z, 0.12, 2.9, 3.26, 0x201830, pane);
      for (const s of [-1, 1]) {
        b.box(x + 0.16, 1.43, z + s * 0.768, 0.12, 2.74, 1.47, 0x78556a, pane);
        b.box(x + 0.24, 1.35, z + s * 0.135, 0.08, 0.7, 0.046, 0xffd195);
        b.box(x + 0.13, 1.53, z + s * 1.69, 0.28, 3.12, 0.13, 0xffcfb8);
        b.pole(x + 0.68, 0.43, z + s * 2.06, 0.38, 0.86, 0x543749);
        for (let k = 0; k < 13; k++)
          b.add(
            leaf,
            leafMat,
            0x34523b,
            x + 0.68,
            0.81,
            z + s * 2.06,
            0.45,
            0.96,
            0.87,
            k * 2.399,
            -0.85 + 0.44 * Math.sin(k),
            0.53,
          );
      }
      b.box(x + 0.14, 3.12, z, 0.29, 0.18, 3.51, ink, lit);
      b.ground(x + 0.68, z, 1.47, 3.31, 0x372237, matte, 0.036);
    }
  }
  streetDetail(b, x + 1.45, z + 3.4);
  b.box(x + 0.34, 3.7, z, 2.55, 0.54, 23.8, 0x423047);
  for (const y of [3.51, 3.86]) {
    b.box(x + 1.64, y, z, 0.07, 0.056, 23.76, ink, lit);
    b.face(x + 1.69, y, z, 33, 3, ink, glow, PI / 2);
  }
  b.box(x + 1.5, 4.31, z, 1.1, 1.69, 9.64, 0x21192d);
  b.face(x + 2.07, 4.34, z, 9.4, 2.05, 0xffffff, neon(name, ink), PI / 2);
  b.face(x + 2.1, 4.37, z, 13, 4, ink, glow, PI / 2);
  const sx = x + 1.53,
    sz = z - 6.1;
  b.box(sx, 9.16, sz, 1.56, 8.66, 0.42, 0x341332);
  b.face(x + 0.41, 8.7, sz, 15, 17, new T.Color(ink).multiplyScalar(0.94), glow, PI / 2);
  for (const s of [-1, 1]) {
    b.box(sx + s * 0.74, 9.16, sz, 0.064, 8.72, 0.48, ink, lit);
    b.box(sx, 9.16 + s * 4.32, sz, 1.55, 0.075, 0.5, ink, lit);
    b.face(
      sx,
      9.16,
      sz + s * 0.23,
      1.48,
      8.4,
      white,
      neon(name.toUpperCase().split(' ')[0], ink, true),
      s < 0 ? PI : 0,
    );
    b.face(sx, 9.16, sz + s * 0.26, 6.2, 16, new T.Color(ink).multiplyScalar(0.84), glow);
  }
  b.ground(x + 2, sz, 9, 14, new T.Color(ink).multiplyScalar(0.53), glow, 0.037);
}
const frond = paint(256, 1024, (c) => {
  c.lineCap = 'round';
  for (let side of [-1, 1])
    for (let i = 0; i < 98; i++) {
      const t = i / 99,
        y = t * 970,
        w = side * (24 + 93 * Math.pow(Math.sin(t * PI), 0.65)) * range(0.68, 1.05);
      c.strokeStyle = choose(['#ffffff', '#ababab', '#e5e5e5', '#bbbbbb']);
      c.lineWidth = range(5, 13);
      c.beginPath();
      c.moveTo(128, y);
      c.quadraticCurveTo(128 + w * 0.7, y + 14, 128 + w, y + range(34, 105));
      c.stroke();
    }
  c.beginPath();
  c.moveTo(128, 0);
  c.lineTo(128, 1012);
  c.stroke();
});
const leafMat = new T.MeshLambertMaterial({ map: frond, alphaTest: 0.44, side: T.DoubleSide });
const leaf = new T.PlaneGeometry(1, 1, 2, 9);
const pos = leaf.attributes.position;
for (let i = 0; i < pos.count; i++) {
  const t = 0.5 - pos.getY(i);
  pos.setXYZ(i, pos.getX(i), 0.28 * Math.sin(t * PI) - Math.abs(pos.getX(i)) * 0.12, t);
}
leaf.computeVertexNormals();
function palm(b: Batch, x: number, z: number, h: number) {
  const lean = range(-0.082, 0.082);
  b.pole(x + (lean * h) / 2, h / 2, z, 0.19, h, white, bark, 0, 0, -lean);
  if ((x > 10 && x < 15) || (x < 0 && x > -10)) {
    const tint = inks[Math.abs(Math.floor(z / 10)) % inks.length];
    light(x - 0.66, 0.48, z + 0.3, tint, 14, 6.9);
    b.pole(x - 0.43, 0.12, z, 0.117, 0.22, 0x222032);
    b.pole(x - 0.43, 0.245, z, 0.107, 0.035, tint, lit);
    b.ground(x, z, 3.3, 4.3, new T.Color(tint).multiplyScalar(0.5), glow, 0.031);
    b.face(x - 0.37, 0.39, z, 1.5, 1.4, tint, glow);
    for (let k = 0; k < 10; k++) {
      b.add(
        leaf,
        leafMat,
        0x427044,
        x,
        0.09,
        z,
        0.36,
        0.84,
        0.89,
        k * 2.38,
        -0.51 - 0.69 * Math.sin(k * 1.4),
        0.41,
      );
    }
  }
  b.ground(x, z, 2.8, 2.8, 0x241126, shade, 0.04);
  for (let j = 0; j < 19; j++) {
    const l = range(2.7, 4.35);
    b.add(
      leaf,
      leafMat,
      choose([0x294735, 0x153937, 0x486039, 0x345444]),
      x + lean * h,
      h,
      z,
      l * 0.33,
      l,
      l,
      j * 2.4,
      range(-0.64, 0.77),
      range(-0.55, 0.55),
    );
  }
}
function lamp(b: Batch, x: number, z: number, s: number) {
  light(x + s * 1.61, 5.88, z, '#ffbd72', 100, 13);
  b.pole(x, 3.26, z, 0.07, 6.52, 0x261c34);
  b.pole(x, 0.52, z, 0.124, 1.04, 0x382d3d);
  b.box(x + s * 0.75, 6.49, z, 1.64, 0.095, 0.13, 0x291e35);
  b.box(x + s * 1.62, 6.47, z, 0.93, 0.14, 0.35, 0x392a45);
  b.box(x + s * 1.62, 6.38, z, 0.85, 0.056, 0.32, 0xffe3b5, lit);
  b.face(x + s * 1.62, 6.34, z, 3, 3, 0xffb377, glow);
  b.ground(x + s * 1.6, z, 7, 9, 0x764128, glow, 0.025);
}
export function city(scene: T.Scene, blocks: Block[]) {
  const b = new Batch();
  const obstacle = (x: number, z: number, w: number, d: number, h = 10) =>
    blocks.push({ x, z, w, d, h });
  const names = [
    'Las Palmas',
    'Calypso',
    'Coral Club',
    'Mirage',
    'Oasis',
    'Laguna',
    'Solana',
    'Bloom',
    'The Cove',
    'Mango',
  ];
  for (let k = -2; k <= 2; k++) {
    const z = k * 64;
    for (const s of [-1, 1])
      hotel(b, z + s * 12.23, k * 2 + 5 + (s < 0 ? -1 : 0), names[k * 2 + 5 + (s < 0 ? -1 : 0)]);
    obstacle(-28.5, z, 33.85, 48.4, 24);
    b.box(-35, 7, z, 20, 14, 48.3, 0xa8898b);
    for (let j = 0; j < 3; j++) {
      const ht = range(20, 49);
      b.box(-37, ht / 2, z - 16 + j * 16, 16, ht, 15.6, 0xc8b3c7, hotelTower);
      b.box(-37, ht - 0.18, z - 16 + j * 16, 16.3, 0.32, 15.9, choose(inks), lit);
    }
    b.box(-75, 14, z, 20, 28, 48, 0xb1bdd4, hotelTower);
    obstacle(-75, z, 20, 48, 28);
    for (const x of [-61.6, -46.5, -7.07, 7.3, 12.7, 19.4]) {
      for (let j = -2; j <= 2; j++) {
        const pz = z + j * 10.8 + (x === 12.7 ? 2.4 : x === 7.3 ? -4 : 0);
        if ((x === -7.07 && j % 2 === 0) || (x === 19.4 && j % 2)) continue;
        palm(b, x, pz, range(6.4, 11.7));
        obstacle(x, pz, 0.38, 0.38);
      }
    }
    for (const s of [-1, 1])
      for (const x of [-7, 7]) {
        lamp(b, x, z + 18 * s, -Math.sign(x));
        obstacle(x, z + 18 * s, 0.21, 0.21);
      }
    for (const side of [-1, 1]) {
      const pz = z + side * 22;
      for (let i = 0; i < 5; i++) b.box(10 + i * 0.094, 0.465, pz, 0.085, 0.078, 2.3, 0xa15c43);
      for (let i = 0; i < 3; i++) b.box(10.44, 0.62 + 0.13 * i, pz, 0.075, 0.107, 2.3, 0xa15c43);
      for (const i of [-1, 1]) b.box(10.18, 0.23, pz + i * 0.9, 0.43, 0.47, 0.075, 0x2a2434);
      obstacle(10.2, pz, 0.55, 2.3, 0.95);
      for (let j = 0; j < 4; j++) b.pole(8, 0.17 + j * 0.23, pz + 2, 0.344, 0.048, 0x1c3035);
      b.ground(8, pz + 2, 2, 2, 0x271833, shade, 0.04);
      b.pole(8, 0.52, pz + 2, 0.33, 1.04, 0x28534d);
      b.pole(8, 1.06, pz + 2, 0.37, 0.12, 0x272536);
      obstacle(8, pz + 2, 0.68, 0.68, 1.2);
    }
  }
  for (const z of cross)
    for (const s of [-1, 1]) {
      const x = s * 7.27,
        pz = z - s * 7.04;
      b.pole(x, 2.8, pz, 0.096, 5.6, 0x251f30);
      obstacle(x, pz, 0.2, 0.2);
      b.box(x - s * 2.6, 5.55, pz, 5.33, 0.104, 0.106, 0x271c2e);
      b.box(x - s * 5.14, 4.99, pz, 0.47, 1.17, 0.4, 0x24202d);
      for (let j = 0; j < 3; j++)
        b.box(x - s * 5.14, 5.34 - j * 0.35, pz, 0.23, 0.23, 0.43, j === 2 ? 0x46ffac : 0x482333, lit);
      b.box(x, 3.23, pz, 1.67, 0.43, 0.07, 0x175851);
      b.face(x, 3.23, pz + 0.04, 1.52, 0.34, white, neon('Ocean Ave', '#3caa84'));
    }
  const umbrella = new T.ConeGeometry(1, 0.46, 24);
  const stripes = paint(256, 8, (c) => {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 256, 8);
    c.fillStyle = '#b1a09e';
    for (let i = 0; i < 8; i++) c.fillRect(i * 32, 0, 16, 8);
  });
  const fabric = new T.MeshLambertMaterial({ map: stripes, side: T.DoubleSide });
  // Sailing boats beyond the swimming area.
  const sail = new T.BufferGeometry();
  sail.setAttribute('position', new T.Float32BufferAttribute([0, 0.6, 0, 0, 5.54, 0, 0, 0.6, 2.71], 3));
  sail.computeVertexNormals();
  const cloth = new T.MeshLambertMaterial({ side: T.DoubleSide });
  for (let i = -4; i <= 4; i++) {
    const x = 80 + 24 * Math.sin(i * 1.3),
      z = i * 48 + 16;
    b.box(x, 0.33, z, 1.7, 0.74, 6.7, white);
    b.box(x, 0.46, z, 1.74, 0.14, 6.72, 0x1b3656);
    b.box(x, 0.87, z, 1.35, 0.41, 2.5, 0xd8c3bb);
    b.pole(x, 3.3, z, 0.055, 6.5, white);
    b.add(sail, cloth, white, x, 0.4, z, 1, 1, 1);
    b.add(sail, cloth, i % 2 ? 0xf58663 : 0x5ba7cf, x, 0.4, z - 0.18, 1, 0.85, 0.84, PI);
  }
  for (let row = 0; row < 2; row++)
    for (let j = -16; j <= 16; j++) {
      const x = 31 + row * 9 + range(-2, 2),
        z = 7 * j + range(-1.5, 1.5);
      if (Math.abs(z + 64) < 6) continue;
      const tint = choose([0xff4f66, 0xffaa32, 0x37c9bb, 0xf2cc96]);
      b.pole(x, 1.18, z, 0.038, 2.36, white);
      b.add(umbrella, fabric, tint, x, 2.19, z, 1.68, 1, 1.68);
      obstacle(x, z, 0.1, 0.1, 2.4);
      b.ground(x, z, 4, 4, 0x342033, shade, 0.021);
      b.ground(x + 1.2, z + 0.65, 2.2, 1, white, matte, 0.014);
      b.ground(x + 1.2, z - 0.71, 2.2, 1, tint, matte, 0.014);
    }
  // Lifeguard cabin beside the shoreline
  b.box(38, 1.53, -64, 4, 2.92, 5, 0x35aaae);
  b.box(38, 3.08, -64, 5.5, 0.25, 6.1, 0xff5b49);
  b.box(38, 2.23, -64, 4.04, 0.94, 5.04, 0x213654, glass);
  b.face(35.94, 1.12, -64, 3.4, 0.81, white, neon('Beach Patrol', '#ff5544'), -PI / 2);
  // Board siding, shuttered windows, awning, rescue boards and roof beacon.
  for (let i = 0; i < 11; i++) b.box(38, 0.11 + i * 0.15, -64, 4.025, 0.016, 5.025, 0x146b7c);
  for (const y of [0.16, 1.66, 2.78]) b.box(38, y, -64, 4.19, 0.12, 5.17, white);
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) b.box(38 + 2 * s, 1.5, -64 + k * 2.5, 0.13, 3, 0.13, white);
    for (let j = -2; j <= 2; j++) b.box(38 + 2.05 * s, 2.22, -64 + j * 0.82, 0.12, 1.02, 0.057, white);
    for (let j = -1; j <= 1; j++) b.box(38 + j, 2.22, -64 + s * 2.56, 0.064, 1.02, 0.1, white);
    b.box(38 + 2.34 * s, 2.89, -64, 0.95, 0.06, 5.31, 0xff7f59, matte, 0, 0, -0.21 * s);
  }
  b.box(38, 3.24, -64, 5.36, 0.086, 6.08, white);
  b.pole(39, 4.26, -64, 0.048, 2.12, white);
  b.box(39.53, 4.89, -64, 1.05, 0.66, 0.03, 0xff4646);
  b.box(39.55, 4.89, -63.976, 0.34, 0.09, 0.034, white);
  b.box(39.55, 4.89, -63.974, 0.09, 0.34, 0.034, white);
  const board = new T.SphereGeometry(1, 16, 16);
  for (const s of [-1, 1]) {
    b.add(
      board,
      matte,
      s > 0 ? 0xfc6145 : 0xffd15d,
      35.64,
      1.23,
      -64 + s * 2,
      0.099,
      1.34,
      0.35,
      0,
      0.22 * s,
      -0.175,
    );
    b.box(35.54, 1.23, -64 + s * 2, 0.012, 2.56, 0.047, white, matte, 0, 0.22 * s, -0.175);
  }
  b.box(35.68, 0.53, -64, 0.73, 0.09, 3.08, white);
  for (let i = -1; i <= 1; i++) b.box(35.76, 0.25, -64 + i * 1.33, 0.17, 0.5, 0.12, 0x995451);
  obstacle(37.78, -64, 4.5, 5, 3.25);
  for (let i = 0; i < 132; i++) {
    const shore = i % 3 !== 0,
      x = shore ? range(-126, 115) : range(-185, -93),
      z = shore ? choose([-1, 1]) * range(147, 222) : range(-159, 182);
    const h = range(17, 76),
      w = range(10, 24);
    if (shore && x > -16 && x < 58) continue;
    if (shore) {
      b.box(x, -1, z, w + 9, 2.92, w + 10, 0x364050);
      b.box(x, 0.54, z, w + 8, 0.72, w + 9, 0x1d3c3c);
    }
    b.box(x, h / 2, z, w, h, w, choose([0x80839e, 0xbaa7ac, 0xd5bccc]), towerMat);
    b.box(x, h, z, w + 0.1, 0.54, w + 0.1, choose(inks), lit);
    if (i % 3 === 0) {
      b.pole(x, h + 4, z, 0.14, 8, 0x2a2137);
      b.box(x, h + 8, z, 0.44, 0.44, 0.44, 0xff3333, lit);
    }
  }
  for (const sign of [-1, 1]) {
    for (const x of [0, -54]) edge(b, x, sign * 113, 0);
    for (let j = -1; j <= 4; j++)
      for (let i = -1; i <= 1; i++) {
        const x = 9 + j * 7 + i * 2.35;
        if (x < 6 || x > 48) continue;
        b.pole(x, 0.71, sign * 113, 0.085, 1.42, 0x997049);
        b.box(x + 1.16, 0.91, sign * 113, 2.37, 0.056, 0.064, 0xa8927f);
      }
  }
  for (const z of cross) edge(b, -64, z, PI / 2);
  b.finish(scene);
}
