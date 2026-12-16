import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { PI, blob, range, V } from './art';
import { deltaAngle, dist, resolve, type Point, type Block } from './physics.ts';

const loader = new GLTFLoader();
export function model(id: string) {
  return loader.loadAsync('/models/' + id + '.glb');
}
export class Person {
  root = new T.Group();
  mixer: T.AnimationMixer;
  actions = new Map<string, T.AnimationAction>();
  current?: T.AnimationAction;
  shadow: T.Mesh;
  angle = 0;
  velocity = new V();
  cooldown = 0;
  hurt = 0;
  flee = 0;
  hello = 0;
  get p() {
    return this.root.position;
  }
  constructor(scene: T.Scene, data: GLTF, x: number, z: number, hero = false) {
    const mesh = clone(data.scene);
    mesh.rotation.y = PI;
    mesh.traverse((m) => {
      if (m instanceof T.Mesh) {
        m.frustumCulled = false;
        m.castShadow = true;
        if (m.material.transparent && m.material.name === 'Hair') {
          m.material.alphaTest = 0.34;
          m.material.transparent = false;
        }
      }
    });
    this.root.add(mesh);
    this.root.position.set(x, 0, z);
    scene.add(this.root);
    this.shadow = blob(this.root, 1.44, 1.04);
    this.mixer = new T.AnimationMixer(mesh);
    for (const clip of data.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
    this.play('Idle');
    this.mixer.update(hero ? 0 : range(0, 3));
  }
  play(name: string, speed = 1, fade = 0.145) {
    const next = this.actions.get(name)!;
    if (next !== this.current) {
      this.current?.fadeOut(fade);
      next.reset().setEffectiveWeight(1).fadeIn(fade).play();
      this.current = next;
    }
    next.timeScale = speed;
  }
  tick(dt: number) {
    this.shadow.position.y = 0.044 - this.p.y;
    this.root.rotation.y = this.angle;
    this.mixer.update(dt);
  }
}
export async function pedestrians(scene: T.Scene) {
  const assets = await Promise.all(['milo', 'ivy', 'dani', 'nico'].map(model));
  const positions = [
    [-9.95, 4],
    [-8.04, -9],
    [8.72, 5],
    [11, -14],
    [-9.12, -49],
    [-8, -69],
    [9, -73],
    [15, 39],
    [-9, 53],
    [8, 83],
    [-48, -31],
    [22, -53],
    [26, 6],
    [9, -32],
    [-9, -85],
    [-9, 25],
  ];
  const crowd = positions.map(([x, z], i) => ({
    person: new Person(scene, assets[i % 4], x, z),
    lane: x,
    sign: i % 3 === 0 ? 1 : -1,
    delay: range(2, 13),
    rest: i === 0 ? 9 : 0,
  }));
  return crowd;
}
export type Crowd = Awaited<ReturnType<typeof pedestrians>>;
export function movePeople(dt: number, people: Crowd, hero: Point, car: Point, blocks: Block[]) {
  for (const a of people) {
    const n = a.person;
    n.root.visible = dist(hero, n.p) < 48;
    if (!n.root.visible) continue;
    n.flee -= dt;
    n.hurt -= dt;
    n.hello -= dt;
    a.delay -= dt;
    a.rest -= dt;
    const old = n.p.clone();
    if (a.delay < 0) {
      a.rest = range(1, 4);
      a.delay = range(9, 21);
    }
    if (n.p.z > 105) a.sign = -1;
    if (n.p.z < -105) a.sign = 1;
    const run = n.flee > 0 || dist(car, n.p) < 4.3;
    if (n.hurt > 0) {
      n.play('Hit reaction', 1.5, 0.055);
      n.p.addScaledVector(n.velocity, dt);
      n.velocity.multiplyScalar(Math.exp(-6 * dt));
    } else if (n.hello > 0) {
      n.angle = Math.atan2(n.p.x - hero.x, n.p.z - hero.z);
      n.play('Wave');
    } else if (!run && (a.rest > 0 || dist(hero, n.p) < 1.3)) n.play('Idle');
    else {
      const vx = T.MathUtils.clamp(a.lane - n.p.x, -1, 1),
        vz = a.sign * (run ? 4.6 : 1.32);
      n.angle += deltaAngle(n.angle, Math.atan2(-vx, -vz)) * Math.min(dt * 9, 1);
      n.p.x += vx * dt;
      n.p.z += vz * dt;
      n.play(run ? 'Run' : 'Walk');
    }
    resolve(n.p, 0.31, blocks);
    if (dist(n.p, hero) < 0.63 || people.some((o) => o !== a && dist(o.person.p, n.p) < 0.57)) {
      n.p.copy(old);
      if (!run && n.hello <= 0) a.sign = n.p.z > hero.z ? 1 : -1;
    }
    if (
      Math.abs(n.p.z - old.z) < 0.001 &&
      a.rest <= 0 &&
      n.hello <= 0 &&
      n.hurt <= 0 &&
      dist(hero, n.p) > 1.32
    )
      a.sign *= -1;
    n.tick(dt);
  }
}
