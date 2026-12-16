import * as T from 'three';

export const V = T.Vector3,
  PI = Math.PI,
  tau = PI * 2,
  clamp = T.MathUtils.clamp;
let seed = 678;
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
export const range = (a: number, b: number) => a + (b - a) * random();
export const choose = <T>(list: T[]) => list[Math.floor(random() * list.length)];
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
export function noise(size: number, base: number, contrast: number) {
  return paint(size, size, (c) => {
    const pixels = c.createImageData(size, size);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const n = base + range(-contrast, contrast);
      pixels.data.set([n, n, n, 255], i);
    }
    c.putImageData(pixels, 0, 0);
  });
}
const box = new T.BoxGeometry(),
  rod = new T.CylinderGeometry(1, 1, 1, 10),
  panel = new T.PlaneGeometry();
export const matte = new T.MeshLambertMaterial();
export const lit = new T.MeshBasicMaterial();
export const chrome = new T.MeshStandardMaterial({ metalness: 0.68, roughness: 0.22 });
export const glass = new T.MeshStandardMaterial({ metalness: 0.48, roughness: 0.14 });
export const halo = paint(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [s, a] of [
    [0, 1],
    [0.12, 0.54],
    [0.3, 0.21],
    [0.65, 0.055],
    [1, 0],
  ])
    g.addColorStop(s, 'rgba(255,255,255,' + a + ')');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
});
export const glow = new T.MeshBasicMaterial({
  map: halo,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
  side: T.DoubleSide,
});
export const shade = new T.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false });
export type Tint = T.ColorRepresentation;
type Entry = { g: T.BufferGeometry; m: T.Material; matrices: T.Matrix4[]; colors: T.Color[] };
const dummy = new T.Object3D();
export class Batch {
  entries = new Map<string, Entry>();
  add(
    g: T.BufferGeometry,
    m: T.Material,
    color: Tint,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    const key = g.id + '-' + m.uuid;
    let e = this.entries.get(key);
    if (!e) {
      e = { g, m, matrices: [], colors: [] };
      this.entries.set(key, e);
    }
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.set(rx, ry, rz, 'YXZ');
    dummy.updateMatrix();
    e.matrices.push(dummy.matrix.clone());
    e.colors.push(new T.Color(color));
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: Tint,
    m: T.Material = matte,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    this.add(box, m, color, x, y, z, w, h, d, ry, rx, rz);
  }
  pole(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: Tint,
    m: T.Material = matte,
    ry = 0,
    rx = 0,
    rz = 0,
  ) {
    this.add(rod, m, color, x, y, z, r, h, r, ry, rx, rz);
  }
  face(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: Tint,
    m: T.Material,
    ry = 0,
    rx = 0,
  ) {
    this.add(panel, m, color, x, y, z, w, h, 1, ry, rx);
  }
  ground(x: number, z: number, w: number, d: number, color: Tint, m: T.Material = matte, y = 0.012) {
    this.face(x, y, z, w, d, color, m, 0, -PI / 2);
  }
  finish(parent: T.Object3D) {
    for (const { g, m, matrices, colors } of this.entries.values()) {
      const mesh = new T.InstancedMesh(g, m, matrices.length);
      matrices.forEach((mat, i) => {
        mesh.setMatrixAt(i, mat);
        mesh.setColorAt(i, colors[i]);
      });
      parent.add(mesh);
    }
    this.entries.clear();
  }
}
export function blob(parent: T.Object3D, w: number, d: number) {
  const mesh = new T.Mesh(
    panel,
    new T.MeshBasicMaterial({
      color: 0x050212,
      map: halo,
      transparent: true,
      depthWrite: false,
      opacity: 0.94,
    }),
  );
  mesh.rotation.x = -PI / 2;
  mesh.scale.set(w, d, 1);
  mesh.position.y = 0.038;
  parent.add(mesh);
  return mesh;
}
