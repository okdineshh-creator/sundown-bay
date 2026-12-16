import * as T from 'three';
import { paint, random, range, V } from './art';

const field = `
float hash(vec2 p){
 vec3 a=fract(p.xyx*.1031);
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p){
 return noise(p)*.5+noise(p*2.15)*.25+noise(p*4.8)*.14+noise(p*10.)*.07+noise(p*23.)*.04;
}
`;
export function atmosphere(scene: T.Scene) {
  const sun = new T.DirectionalLight(0xff975c, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 160 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.025;
  sun.shadow.bias = -0.00012;
  scene.add(sun.target);
  const ambient = new T.HemisphereLight(0xffe2fa, 0xad88bc, 1.7);
  const rim = new T.DirectionalLight(0x9fcfff, 1.2);
  rim.position.set(-5, 6, 8);
  const fog = (scene.fog = new T.FogExp2(0xf0929c, 0.0049));
  scene.add(ambient, sun, rim);
  const uniforms = { night: { value: 1 }, clockT: { value: 0 } };
  const sky = new T.Mesh(
    new T.SphereGeometry(480, 48, 24),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 dir;uniform float clockT,night;
  ${field}
  void main(){
   vec3 d=normalize(dir);
   float h=max(d.y,0.);
   vec3 light=normalize(vec3(.189,.116,-1.));
   float dist=distance(d,light);
   vec3 c=mix(vec3(1.,.27,.115),vec3(.96,.09,.23),smoothstep(0.,.17,h));
   c=mix(c,vec3(.23,.093,.34),smoothstep(.11,.39,h));
   c=mix(c,vec3(.025,.043,.165),smoothstep(.27,.75,h));
   c=mix(c,vec3(.013,.021,.052)*exp(-h*5.)+vec3(.002,.004,.011),night);
   c+=(1.-night)*vec3(.75,.37,.055)*exp(-dist*4.);
   vec2 p=d.xz/(h+.04)*vec2(.84,2.3)+clockT*.002;
   float cloud=smoothstep(.47,.77,fbm(p))*smoothstep(.012,.17,h);
   c=mix(c,mix(vec3(.88,.28,.26),vec3(.10,.049,.16),smoothstep(.18,.44,h))*(1.-.9*night),cloud*.75);
   c+=(1.-night)*(vec3(1.,.68,.26)*exp(-dist*16.)+vec3(3.,2.5,1.55)*(1.-smoothstep(.047,.048,dist)));
   c+=night*.25*pow(hash(floor(d.xy*610.+d.z*204.)),420.)*smoothstep(.12,.44,h);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`,
    }),
  );
  sky.renderOrder = -100;
  scene.add(sky);
  const env = paint(1024, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    for (const [t, col] of [
      [0, '#779be4'],
      [0.39, '#f88eb1'],
      [0.47, '#ffd791'],
      [0.51, '#302539'],
      [1, '#554259'],
    ] as const)
      g.addColorStop(t, col);
    c.fillStyle = g;
    c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 80; i++) {
      const h = range(10, 94),
        x = random() * 1024;
      c.fillStyle = '#291e35';
      c.fillRect(x, 270 - h, 28, h);
      c.fillStyle = i % 2 ? '#ff459a' : '#8afcff';
      c.fillRect(x, 270 - h, 2, h * 0.78);
      c.fillStyle = '#ffedcd';
      for (let y = 276 - h; y < 252; y += 7) c.fillRect(x + 3, y, 16, 2);
    }
  });
  env.mapping = T.EquirectangularReflectionMapping;
  scene.environment = env;
  scene.environmentIntensity = 0.82;
  const ocean = new T.Mesh(
    new T.PlaneGeometry(550, 900),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
      fragmentShader: `varying vec3 wp;uniform float clockT,night;
  ${field}
  void main(){
   vec3 v=normalize(wp-cameraPosition);
   float t=clockT*.85;
   float wave=fbm(wp.xz*vec2(2.8,.52)+vec2(t,.2*t));
   float foam=wp.x-49.+wave*1.3+.55*sin(t*1.9+wp.z*.23);
   if(foam<0.)discard;
   vec3 c=mix(vec3(.015,.31,.31),vec3(.014,.045,.135),smoothstep(0.,28.,foam));
   c=mix(c,vec3(.84,.32,.41),pow(1.-abs(v.y),8.)*wave);
   c+=vec3(1.,.48,.24)*pow(max(0.,dot(normalize(v.xz),normalize(vec2(.18,-1.)))),90.)*smoothstep(.42,.67,wave);
   c+=vec3(.65,.69,.72)*(1.-smoothstep(.12,1.4,foam))*smoothstep(.25,.61,wave);
   gl_FragColor=vec4(c*(1.-.84*night),1.);
   #include <colorspace_fragment>
  }`,
    }),
  );
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(302, 0.018, 0);
  scene.add(ocean);
  const dusk = new T.Color(0xf79c98),
    dark = new T.Color(0x142037);
  return (dt: number, night: boolean, pos: T.Vector3) => {
    const n = (uniforms.night.value = T.MathUtils.damp(uniforms.night.value, night ? 1 : 0, 2, dt));
    uniforms.clockT.value += dt;
    sun.target.position.set(Math.round(pos.x), 0, Math.round(pos.z));
    sun.position.copy(sun.target.position).add(new V(21, 36, -49));
    sky.position.copy(pos);
    sun.intensity = 2.4 - 2.34 * n;
    ambient.intensity = 1.66 - 1.37 * n;
    rim.intensity = 1.05 - 0.81 * n;
    scene.environmentIntensity = 0.86 - 0.66 * n;
    fog.color.lerpColors(dusk, dark, n);
  };
}
