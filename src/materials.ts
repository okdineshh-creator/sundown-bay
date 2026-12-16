import * as T from 'three';

const loader = new T.TextureLoader();
const ready: Promise<void>[] = [];
export function texture(file: string, tx = 1, ty = 1, raw = false) {
  let resolve!: () => void, reject!: (e: unknown) => void;
  ready.push(
    new Promise<void>((ok, fail) => {
      resolve = ok;
      reject = fail;
    }),
  );
  const t = loader.load('/textures/' + file, () => resolve(), undefined, reject);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(tx, ty);
  t.anisotropy = 8;
  if (!raw) t.colorSpace = T.SRGBColorSpace;
  return t;
}
export function surface(asset: string, tx: number, ty: number, strength: number) {
  const map = texture(asset + '_diff.jpg', tx, ty);
  const normalMap = texture(asset + '_nor_gl.jpg', tx, ty, true);
  return new T.MeshStandardMaterial({
    map,
    normalMap,
    roughness: 0.84,
    normalScale: new T.Vector2(strength, strength),
  });
}
export const bark = surface('palm_bark', 1, 6, 1.25);
export const stucco = surface('rough_plaster_broken', 4, 5, 0.85);
export const trim = surface('rough_plaster_broken', 0.7, 1.2, 0.6);
export const facade = surface('rough_plaster_broken', 5, 0.7, 0.94);
export const timber = surface('wood_planks_grey', 1, 64, 1);
export const beachSand = surface('coast_sand_01', 9, 68, 1.15);
export const roadColor = texture('asphalt_02_diff.jpg', 1, 1, true);
export const roadNormal = texture('asphalt_02_nor_gl.jpg', 1, 1, true);
export const stoneColor = texture('concrete_pavement_diff.jpg', 1, 1, true);
export const stoneNormal = texture('concrete_pavement_nor_gl.jpg', 1, 1, true);
export const readyForStreet = () => Promise.all(ready);
const interiors = texture('interiors.png');
export const retail = [0, 1, 2, 3].map((i) => {
  const map = interiors.clone();
  map.repeat.set(0.495, 0.495);
  map.offset.set(0.0025 + (i % 2) * 0.5, 0.0025 + (i < 2 ? 0.5 : 0));
  map.needsUpdate = true;
  return new T.MeshBasicMaterial({ map });
});
export const pane = new T.MeshStandardMaterial({
  color: 0x3c303b,
  metalness: 0.87,
  roughness: 0.13,
  transparent: true,
  opacity: 0.22,
  depthWrite: false,
});
const hotel = texture('hotel.png', 1, 2);
export const hotelTower = new T.MeshBasicMaterial({ map: hotel, color: 0x9993b8 });
export const rooms = [
  [0.03, 0.858],
  [0.36, 0.858],
  [0.524, 0.858],
  [0.197, 0.688],
  [0.863, 0.334],
  [0.197, 0.01],
].map(([x, y]) => {
  const map = hotel.clone();
  map.repeat.set(0.112, 0.103);
  map.offset.set(x, y);
  map.needsUpdate = true;
  return new T.MeshBasicMaterial({ map });
});
