import { finishing } from './finish';
import { readyForStreet } from './materials';
import { localLights } from './lighting';
import './style.css';
import * as T from 'three';
import { PI, V, clamp } from './art';
import { streets } from './streets';
import { city } from './city';
import { atmosphere } from './sky';
import {
  cameraFraction,
  deltaAngle,
  dist,
  motor,
  resolve,
  safeExit,
  type Block,
  type Point,
} from './physics.ts';
import { model, Person, pedestrians, movePeople, type Crowd } from './people';
import { Auto, traffic } from './vehicles';
import { audioStart, audioPause, musicLevel, soundToggle, ambience, fx } from './sound';
import { el, canvas, label, map, marker, notice, show } from './ui';

async function start() {
  const view = canvas('view'),
    renderer = new T.WebGLRenderer({
      canvas: view,
      antialias: true,
      powerPreference: 'high-performance',
    });
  renderer.info.autoReset = false;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.045, 640);
  const blocks: Block[] = [];
  const [asset, coupe, block] = await Promise.all([
    model('sol'),
    model('coupe'),
    model('block'),
    readyForStreet(),
    document.fonts.load('148px Yellowtail'),
    document.fonts.load('700 100px Barlow Condensed'),
  ]);
  const sky = atmosphere(scene),
    road = streets(scene);
  city(scene, blocks);
  const finish = finishing(renderer);
  const districts: T.Group[] = [];
  block.scene.traverse((o) => {
    if (o instanceof T.Mesh && /Bromeliad|Bird of paradise/.test(o.material.name))
      o.material.side = T.DoubleSide;
  });
  for (let k = -2; k <= 2; k++) {
    const part = block.scene.clone();
    part.name = 'Blender streetscape';
    part.position.z = k * 64;
    scene.add(part);
    districts.push(part);
    const barrier = (x: number, z: number, w: number, d: number, h: number) =>
      blocks.push({ x, z: z + 64 * k, w, d, h });
    for (const z of [-21.2, -10.8, -0.8, 10.8, 21]) barrier(12.71, z, 1.1, 3.72, 0.65);
    for (let j = -3; j <= 3; j++) barrier(18.4, j * 9.75, 0.18, 0.18, 3.9);
  }
  const illuminate = localLights(scene);
  const hero = new Person(scene, asset, 7.52, 14.63, true);
  hero.angle = 0.48;
  let crowd: Crowd = [];
  pedestrians(scene)
    .then((c) => (crowd = c))
    .catch(() => notice('Pedestrians could not load'));
  const car = new Auto(scene, 5.08, 8.3, '#118be2', 0, coupe.scene);
  for (const [i, z] of [-88, 56, -17, 46, 72, 91].entries()) {
    const parked = new Auto(
      scene,
      i % 2 ? 5.08 : -5.08,
      z,
      ['#e25a43', '#ecdbbb', '#492a56'][i % 3],
      i % 2 ? 0 : PI,
    );
    blocks.push(...parked.hull);
  }
  const flow = traffic(scene);
  const cast = (obj: T.Object3D) => {
    if (
      obj instanceof T.Mesh &&
      !obj.material.transparent &&
      !(obj.material instanceof T.ShaderMaterial) &&
      !(obj.material instanceof T.MeshBasicMaterial)
    )
      obj.castShadow = true;
  };
  scene.traverse(cast);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(136, 252),
    new T.ShadowMaterial({ opacity: 0.47, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -PI / 2;
  shadow.position.set(-12, 0.053, 0);
  shadow.receiveShadow = true;
  scene.add(shadow);
  const accent = new T.PointLight(0xff5199, 2.3, 4),
    fill = new T.PointLight(0x64ceff, 1.9, 4);
  scene.add(accent, fill);
  let trafficBlocks: Block[] = [];
  const club = { x: -10.38, z: -76.2 },
    beach = { x: 35.3, z: -64 };
  const keys = new Set<string>();
  let yaw = 0.135,
    pitch = 0.084,
    footZoom = 2.88,
    carZoom = 5.85,
    footPitch = pitch,
    footView = 1,
    carView = 1,
    shoulder = 0.38,
    gait = 0,
    pace = 0,
    orbit = yaw,
    elevation = pitch,
    distance = footZoom,
    hand = 0;
  let paused = false,
    night = true,
    driving = false,
    active = false,
    drag = false,
    sensitivity = 1,
    mouseIdle = 0;
  let running = false,
    runTime = 0;
  let stage = 0,
    money = 250,
    stamina = 1,
    exhausted = false,
    step = 0,
    vertical = 0,
    landing = 0;
  let actionLeft = 0,
    impact = 0,
    shaking = 0,
    time = 0;
  let preset = 0,
    ratio = Math.min(devicePixelRatio, 1.35),
    frames = 0,
    elapsed = 0,
    fps = 0,
    slow = 0;
  const settings = ['Auto', 'Performance', 'Balanced', 'High', 'Cinematic'];
  const eye = new V(),
    focus = new V().copy(hero.p).add(new V(0, 1.29, 0));
  const subject = () => (driving ? car.p : hero.p);
  const goal = () => (stage === 0 ? car.p : stage === 1 ? club : stage === 2 ? beach : null);
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    const w = Math.min(1280, Math.max(320, Math.round(innerWidth * ratio * 0.54)));
    road.getRenderTarget().setSize(w, Math.round(w / camera.aspect));
  }
  resize();
  addEventListener('resize', resize);
  function activate() {
    if (!active) {
      active = true;
      audioStart();
      setTimeout(() => show('hints', false), 2400);
    }
  }
  function requestLook() {
    activate();
    if (!document.pointerLockElement && view.requestPointerLock) {
      try {
        view.requestPointerLock()?.catch(() => {});
      } catch {}
    }
  }
  function pause(on: boolean, atlas = false) {
    paused = on;
    keys.clear();
    drag = false;
    show('menu', on);
    show('hud', !on);
    el('menu').classList.toggle('full', atlas);
    if (on) {
      document.exitPointerLock?.();
      map(true, subject(), orbit, car.p, goal());
      audioPause();
    } else {
      view.focus();
      audioStart();
    }
  }
  el('resume').onclick = () => {
    pause(false);
    requestLook();
  };
  el('light').onclick = () => {
    night = !night;
    label('light', 'Time · ' + (night ? 'Night' : 'Sunset'));
  };
  el('audio').onclick = () => label('audio', 'Sound · ' + (soundToggle() ? 'On' : 'Off'));
  const music = el('music') as HTMLInputElement;
  let lastVolume = music.value;
  music.oninput = () => {
    if (music.valueAsNumber > 0) lastVolume = music.value;
    musicLevel(music.valueAsNumber / 100);
  };
  el('sens').oninput = (e) => (sensitivity = Number((e.target as HTMLInputElement).value));
  el('quality').onclick = () => {
    preset = (preset + 1) % settings.length;
    ratio = [Math.min(devicePixelRatio, 1.35), 0.65, 1, 1.35, 1.75][preset];
    label('quality', 'Quality · ' + settings[preset]);
    resize();
  };
  el('restart').onclick = () => location.reload();
  function animate(name: string, duration: number) {
    actionLeft = duration;
    hero.play(name, hero.actions.get(name)!.getClip().duration / duration, 0.064);
  }
  function punch() {
    if (driving || actionLeft > 0 || hero.p.y > 0.01) return;
    const nearby = crowd
      .map((o) => o.person)
      .filter(
        (n) =>
          dist(n.p, hero.p) < 1.72 &&
          Math.abs(deltaAngle(hero.angle, Math.atan2(hero.p.x - n.p.x, hero.p.z - n.p.z))) < 1.42,
      )
      .sort((a, b) => dist(hero.p, a.p) - dist(hero.p, b.p))[0];
    if (nearby) hero.angle = Math.atan2(hero.p.x - nearby.p.x, hero.p.z - nearby.p.z);
    animate(hand++ % 2 ? 'Low punch' : 'Punch', 0.54);
    impact = 0.224;
    fx('swing');
  }
  function strike() {
    const front = new V(-Math.sin(hero.angle), 0, -Math.cos(hero.angle));
    for (const a of crowd) {
      const n = a.person,
        d = n.p.clone().sub(hero.p);
      if (d.length() < 1.65 && d.normalize().dot(front) > 0.42) {
        n.velocity.copy(front).multiplyScalar(5);
        n.hurt = 0.63;
        n.flee = 5;
        n.hello = 0;
        n.angle = hero.angle + PI;
        a.sign = Math.sign(front.z) || 1;
        fx('hit');
        shaking = 0.11;
        show('hit', true);
        setTimeout(() => show('hit', false), 131);
        break;
      }
    }
  }
  function interaction() {
    if (driving) return Math.abs(car.speed) < 2 ? 'Exit coupe' : '';
    if (stage === 1 && dist(hero.p, club) < 2.7) return 'Collect the record';
    if (stage === 2 && dist(hero.p, beach) < 2.7) return 'Deliver the record';
    if (dist(hero.p, car.p) < 3.35) return 'Enter coupe';
    if (crowd.some((a) => dist(a.person.p, hero.p) < 2.45 && a.person.flee <= 0)) return 'Greet';
    return '';
  }
  function interact() {
    const hint = interaction();
    if (driving) {
      if (!hint) return notice('Slow down to exit');
      const p = safeExit(car.p, car.angle, blocks.concat(trafficBlocks));
      if (!p) return notice('Find space to open the door');
      driving = false;
      pitch = footPitch;
      car.speed = 0;
      car.openDoor();
      hero.p.set(p.x, 0, p.z);
      hero.angle = car.angle;
      hero.root.visible = true;
      fx('step');
    } else if (hero.p.y < 0.01 && actionLeft <= 0) {
      if (hint === 'Enter coupe') {
        driving = true;
        car.openDoor();
        hero.root.visible = false;
        hero.velocity.set(0, 0, 0);
        yaw = car.angle;
        footPitch = pitch;
        pitch = 0.16;
        mouseIdle = 2;
        if (stage === 0) stage = 1;
        notice('WASD  Drive     •     Space  Brake     •     E  Exit');
        fx('ok');
      } else if (hint === 'Greet') {
        const n = crowd
          .map((a) => a.person)
          .filter((n) => n.flee <= 0)
          .sort((a, b) => dist(a.p, hero.p) - dist(b.p, hero.p))[0];
        n.hello = 1.48;
        hero.angle = Math.atan2(hero.p.x - n.p.x, hero.p.z - n.p.z);
        animate('Wave', 1.23);
      } else if (hint) {
        stage++;
        animate('Use / press', 0.92);
        fx('ok');
        if (stage === 3) {
          money += 500;
          notice('Delivered in ' + runTime.toFixed(1) + 's    •    +$500    •    R  Replay');
        } else notice('Record collected    •    Head to Beach Patrol');
      }
    }
  }
  addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (['KeyP', 'KeyM', 'Escape'].includes(e.code)) {
      pause(!paused, e.code === 'KeyM');
      return;
    }
    if (paused) return;
    activate();
    if (e.code === 'KeyR' && (stage === 3 || runTime >= 60)) {
      location.reload();
      return;
    }
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) running = true;
    keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      if (!driving && hero.p.y === 0 && !actionLeft) {
        vertical = 5.55;
        landing = 0;
        fx('step');
      }
    }
    if (e.code === 'KeyB') {
      music.value = music.valueAsNumber ? '0' : lastVolume;
      music.dispatchEvent(new Event('input'));
      notice(music.valueAsNumber ? 'Music · Night Shift' : 'Music · Off');
    }
    if (e.code === 'KeyV') {
      const index = ((driving ? carView : footView) + 1) % 3;
      if (driving) {
        carView = index;
        carZoom = [4.95, 5.85, 7.6][index];
      } else {
        footView = index;
        footZoom = [2.03, 2.88, 4.1][index];
      }
      notice('Camera · ' + ['Close', 'Standard', 'Wide'][index]);
    }
    if (e.code === 'KeyF') punch();
    if (e.code === 'KeyE') interact();
    if (e.code === 'Backquote') show('stats', el('stats').hidden);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => {
    keys.clear();
    if (active && !paused) pause(true);
  });
  view.addEventListener('mousedown', (e) => {
    if (paused) return;
    drag = true;
    if (document.pointerLockElement === view && e.button === 0) punch();
    else requestLook();
  });
  view.oncontextmenu = (e) => e.preventDefault();
  addEventListener('mouseup', () => (drag = false));
  addEventListener('mousemove', (e) => {
    if (paused || (!drag && document.pointerLockElement !== view)) return;
    mouseIdle = 0;
    yaw -= clamp(e.movementX, -180, 180) * 0.0027 * sensitivity;
    pitch = clamp(pitch + clamp(e.movementY, -140, 140) * 0.00235 * sensitivity, -0.23, 1.08);
  });
  view.onwheel = (e) => {
    if (paused) return;
    if (driving) carZoom = clamp(carZoom + e.deltaY * 0.005, 4.65, 9);
    else footZoom = clamp(footZoom + e.deltaY * 0.004, 1.85, 6.5);
  };
  const key = (s: string) => Number(keys.has('Key' + s));
  function walk(dt: number, obstacles: Block[]) {
    const f = key('W') - key('S'),
      r = key('D') - key('A');
    const fast = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !exhausted;
    const moving = !!(f || r);
    stamina = clamp(stamina + dt * (fast && moving ? -0.096 : 0.145), 0, 1);
    if (!stamina) exhausted = true;
    if (stamina > 0.27) exhausted = false;
    const speed = actionLeft > 0 ? 0 : fast ? 5.85 : keys.has('AltLeft') ? 1.43 : 2.24;
    const desired = new V(
      r * Math.cos(orbit) - f * Math.sin(orbit),
      0,
      -f * Math.cos(orbit) - r * Math.sin(orbit),
    )
      .normalize()
      .multiplyScalar(speed);
    hero.velocity.lerp(desired, 1 - Math.exp(-dt * (hero.p.y > 0 ? 4 : 13)));
    if (moving && speed > 0)
      hero.angle +=
        deltaAngle(hero.angle, Math.atan2(-desired.x, -desired.z)) * (1 - Math.exp(-dt * 15));
    const prev = hero.p.clone();
    hero.p.addScaledVector(hero.velocity, dt);
    vertical -= dt * 16;
    hero.p.y += dt * vertical;
    if (hero.p.y <= 0) {
      if (vertical < -2) {
        landing = 0.17;
        fx('step');
      }
      hero.p.y = vertical = 0;
    }
    resolve(hero.p, 0.32, obstacles, hero.p.y);
    for (const { person: n } of crowd)
      if (dist(hero.p, n.p) < 0.57)
        resolve(hero.p, 0.46, [{ x: n.p.x, z: n.p.z, w: 0.22, d: 0.22, h: 1.78 }]);
    const v = dist(hero.p, prev) / dt;
    pace = T.MathUtils.damp(pace, hero.p.y > 0 ? 0 : Math.min(v, 5.85), 10, dt);
    gait += dt * Math.min(11.2, pace * 3.7);
    actionLeft = Math.max(0, actionLeft - dt);
    landing -= dt;
    if (impact > 0 && (impact -= dt) <= 0) strike();
    if (!actionLeft) {
      if (hero.p.y > 0) hero.play('Jump (in air)', 1, 0.09);
      else if (landing > 0) hero.play('Jump land', 2.45, 0.065);
      else if (v > 0.2) {
        if (v < 2.8) hero.play('Walk', clamp(v / 1.46, 0.7, 1.48));
        else hero.play('Run', clamp(v / 4.65, 0.71, 1.4));
        step -= dt;
        if (step <= 0) {
          step = v < 2.8 ? 0.38 : 0.28;
          fx('step');
        }
      } else hero.play('Idle');
    }
    hero.tick(dt);
  }
  function drive(dt: number, obstacles: Block[]) {
    const steer = key('A') - key('D'),
      throttle = key('W') - key('S');
    car.speed = motor(car.speed, throttle, keys.has('Space'), dt);
    const last = car.p.clone(),
      lastAngle = car.angle;
    car.angle += (steer * dt * clamp(car.speed * 0.31, -1.68, 1.68)) / (1 + Math.abs(car.speed) * 0.024);
    car.p.x -= Math.sin(car.angle) * dt * car.speed;
    car.p.z -= Math.cos(car.angle) * dt * car.speed;
    const collision = car.hull.some((o) => {
      const q = { x: o.x, z: o.z };
      resolve(q, 0.96, obstacles);
      return (
        dist(q, o) > 0.0001 ||
        q.x > 13.1 ||
        crowd.some((n) => dist(q, n.person.p) < 1.16 && dist(q, n.person.p) < dist(last, n.person.p))
      );
    });
    if (collision) {
      if (Math.abs(car.speed) > 4) {
        fx('hit');
        shaking = 0.15;
      }
      car.p.copy(last);
      car.angle = lastAngle;
      car.speed *= -0.12;
    }
    car.update(dt, steer);
    // Give manual orbit priority, then ease back into the turn.
    if (mouseIdle > 1.2 && Math.abs(car.speed) > 0.35) {
      const rate = clamp((mouseIdle - 1.2) * 3, 0, 1) * (3.7 + Math.abs(car.speed) * 0.1);
      const turn = deltaAngle(lastAngle, car.angle) / dt;
      yaw += deltaAngle(yaw, car.angle + turn * 0.075) * (1 - Math.exp(-dt * rate));
      pitch = T.MathUtils.damp(pitch, 0.16, rate * 0.45, dt);
    }
  }
  function follow(dt: number, obstacles: Block[]) {
    mouseIdle += dt;
    const damp = (a: number, b: number, rate: number) => T.MathUtils.damp(a, b, rate, dt);
    orbit += deltaAngle(orbit, yaw) * (1 - Math.exp(-dt * (driving ? 15 : 28)));
    elevation = damp(elevation, pitch, 22);
    const speed = Math.abs(car.speed) / 22;
    const sprint = clamp((pace - 2.3) / 3.55, 0, 1);
    const bob = driving ? 0 : Math.min(1, pace / 2) * (0.007 + 0.005 * sprint);
    const pivot = subject().clone();
    pivot.y = driving ? 1.46 : 1.28 + pivot.y * 0.68;
    const target = pivot.clone();
    target.y += Math.sin(2 * gait) * bob - Math.max(0, landing) * 0.33;
    // Compensate for anchor lag at highway speeds so the car stays large in frame.
    if (driving) {
      const lead = (car.speed * dt) / Math.expm1(dt * 13);
      target.x -= Math.sin(car.angle) * lead;
      target.z -= Math.cos(car.angle) * lead;
    }
    focus.lerp(target, 1 - Math.exp(-dt * (driving ? 13 : 19)));
    shoulder = damp(shoulder, driving ? 0 : 0.38 - 0.08 * sprint, 9);
    const d = driving ? carZoom + speed * 0.55 : footZoom + sprint * 0.24;
    const angle = orbit + (keys.has('KeyC') ? PI : 0);
    const side = shoulder + Math.cos(gait) * bob;
    const sin = Math.sin(angle),
      cos = Math.cos(angle);
    const aim = focus.clone().add(new V(cos * side, 0, -sin * side));
    eye
      .copy(aim)
      .add(new V(sin * Math.cos(elevation) * d, Math.sin(elevation) * d, cos * Math.cos(elevation) * d));
    eye.y = Math.max(0.29, eye.y);
    // Sweep from the player's actual location, including the shoulder offset.
    const max = cameraFraction(pivot, eye, obstacles) * d;
    distance = Math.min(max, damp(distance, max, 8));
    const fraction = distance / d;
    camera.position.lerpVectors(pivot, eye, fraction);
    aim.lerp(pivot, 1 - fraction);
    if (driving && distance < 3) camera.position.y = Math.max(camera.position.y, 1.78);
    if (shaking > 0) {
      shaking = Math.max(0, shaking - dt);
      camera.position.y += Math.sin(time * 123) * shaking * 0.42;
    }
    camera.lookAt(aim);
    camera.fov = damp(camera.fov, driving ? 54 + speed * 6 : 53 + sprint * 3.5, 5);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    hero.root.visible = !driving && distance > 0.67;
  }
  function drawUI() {
    const p = subject(),
      hint = interaction();
    show('prompt', !!hint);
    if (hint && el('prompt').dataset.action !== hint) {
      el('prompt').dataset.action = hint;
      el('prompt').innerHTML = '<kbd>E</kbd> ' + hint;
    }
    label(
      'objective',
      [
        'Get in the blue coupe',
        driving ? 'Drive to Coral Club' : 'Pick up the record at Coral Club',
        'Deliver the record to Beach Patrol',
        'Explore Sundown Bay',
      ][stage],
    );
    label(
      'job',
      stage === 3
        ? 'Free roam'
        : runTime >= 60
          ? 'Overtime   ·   R  Retry'
          : 'Night Shift   /   ' + Math.ceil(60 - runTime) + 's',
    );
    if (stage === 3) label('objective', 'R  Replay the run');
    label('time', night ? '22:15' : '19:42');
    label('cash', '$' + money);
    show('place', driving);
    show('status', stage === 3);
    label('speed', driving ? Math.round(Math.abs(car.speed) * 3.6) + ' km/h' : '');
    label('area', p.x > 17 ? 'The Strand' : p.x < -24 ? 'West End' : 'Palm Coast');
    label(
      'street',
      p.x > 17
        ? 'Sundown Beach'
        : p.x < -24
          ? 'Biscayne Street'
          : p.x > 10
            ? 'The Boardwalk'
            : 'Ocean Avenue',
    );
    el('stamina').style.transform = 'scaleX(' + stamina + ')';
    marker(camera, goal(), p, stage === 0 ? 1.9 : 2.25);
    map(false, p, orbit, car.p, goal());
  }
  let previous = performance.now();
  function frame(now: number) {
    const real = (now - previous) / 1000;
    previous = now;
    if (paused) return;
    const dt = clamp(real, 0.001, 0.05);
    time += dt;
    if (running && stage < 3) runTime += Math.max(0, real);
    if (!driving) car.update(dt);
    (road.material as T.ShaderMaterial).uniforms.headlamp.value.set(car.p.x, car.p.z, car.angle);
    trafficBlocks = flow(dt, subject(), car, hero.velocity.x);
    const obstacles = blocks.concat(trafficBlocks);
    if (driving) drive(dt, obstacles);
    else {
      obstacles.push(...car.hull);
      walk(dt, obstacles);
    }
    movePeople(dt, crowd, subject(), car.p, obstacles);
    ambience(driving ? Math.abs(car.speed) : -1, subject().x, time);
    follow(dt, obstacles);
    sky(dt, night, camera.position);
    illuminate(subject());
    accent.position.copy(subject()).add(new V(-2.2, 2.8, -0.4));
    fill.position.copy(subject()).add(new V(1.75, 2.08, -0.5));
    shadow.material.opacity = night ? 0.54 : 0.43;
    shadow.visible = preset !== 1;
    renderer.shadowMap.autoUpdate = preset !== 1;
    (road.material as T.ShaderMaterial).uniforms.night.value = night ? 1 : 0;
    renderer.info.reset();
    for (const block of districts) block.visible = Math.abs(block.position.z - subject().z) < 78;
    finish(scene, camera, preset !== 1 && ratio > 0.82);
    drawUI();
    elapsed += real;
    frames++;
    if (elapsed > 1) {
      fps = Math.round(frames / elapsed);
      const info = renderer.info;
      label(
        'stats',
        fps +
          ' fps · ' +
          ((1000 * elapsed) / frames).toFixed(1) +
          ' ms · ' +
          info.render.calls +
          ' draws · ' +
          Math.round(info.render.triangles / 1000) +
          'k tris · ' +
          info.memory.textures +
          ' textures',
      );
      if (!preset && time > 4) {
        slow = fps < 39 ? slow + 1 : 0;
        if (slow >= 3 && ratio > 0.78) {
          ratio = Math.max(0.78, ratio - 0.16);
          resize();
          slow = 0;
        }
      }
      elapsed = frames = 0;
    }
  }
  if (import.meta.env.DEV && location.search.includes('test'))
    Object.assign(window, {
      game: {
        hero,
        car,
        camera,
        scene,
        renderer,
        actors: () => crowd,
        read: () => ({ stage, driving, time, orbit, fps, paused, crowd: crowd.length }),
      },
    });
  frame(previous + 16);
  show('boot', false);
  show('hud', true);
  renderer.setAnimationLoop(frame);
}
start().catch((e) => {
  console.error(e);
  label('progress', 'Unable to load the district. Check WebGL 2 and refresh.');
});
