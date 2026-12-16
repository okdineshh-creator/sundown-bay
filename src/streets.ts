import { texture, roadColor, roadNormal, stoneColor, stoneNormal, beachSand, timber } from './materials';
import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { Batch, PI, noise, matte, range, lit } from './art';
export const cross = [-96, -32, 32, 96];
export const avenues = [-54, 0];
const nightMap = texture('irradiance.png');
export function streets(scene: T.Scene) {
  const grain = noise(512, 128, 125);
  grain.colorSpace = T.NoColorSpace;
  const road = new Reflector(new T.PlaneGeometry(115, 300), {
    textureWidth: 768,
    textureHeight: 432,
    multisample: 0,
    shader: {
      uniforms: {
        textureMatrix: { value: null },
        tDiffuse: { value: null },
        color: { value: null },
        grain: { value: grain },
        roadColor: { value: roadColor },
        roadNormal: { value: roadNormal },
        stoneColor: { value: stoneColor },
        stoneNormal: { value: stoneNormal },
        night: { value: 0 },
        nightMap: { value: nightMap },
        headlamp: { value: new T.Vector3() },
      },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 uvp;varying vec3 p;
   void main(){uvp=textureMatrix*vec4(position,1.);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec4 uvp; varying vec3 p;uniform sampler2D nightMap,tDiffuse,grain,roadColor,roadNormal,stoneColor,stoneNormal;uniform float night;uniform vec3 headlamp;
   void main(){
    vec2 q=p.xz;
    float a=min(abs(q.x),abs(q.x+54.));
    float b=abs(mod(q.y,64.)-32.);
    float edge=min(a,b)-6.25;
    float walk=step(0.,edge);
    vec2 uvA=q*.18;
    vec2 uvP=q*.243;
    float stone=texture2D(stoneColor,uvP).r;
    float asphalt=texture2D(roadColor,uvA).r;
    vec2 slope=mix(texture2D(roadNormal,uvA).xy,texture2D(stoneNormal,uvP).xy,walk)*2.-1.;
    float n=texture2D(grain,q*.23).r;
    float waterMask=texture2D(grain,q*.0023).r*.72+texture2D(grain,q*.009).r*.28;
    float wet=smoothstep(.24,.78,waterMask);
    float rough=.018+.049*(1.-wet);
    vec2 jitter=vec2(n-.5,texture2D(grain,q*.05).r-.5)*rough+slope*.075;
    vec2 coord=uvp.xy/uvp.w+jitter*vec2(.24,1.);
    vec3 reflection=texture2D(tDiffuse,coord).rgb;
    reflection=(reflection*2.+texture2D(tDiffuse,coord+vec2(.002,.012)).rgb+texture2D(tDiffuse,coord-vec2(.002,.012)).rgb)*.25;
    float fres=pow(1.-abs(normalize(p-cameraPosition).y),3.);
    float material=mix(asphalt*asphalt*.57,stone*stone*.86,walk);
    float blockZ=mod(q.y+32.,64.)-32.;
    vec2 lampDist=vec2(abs(q.x)-5.5,abs(blockZ)-18.);
    float light=exp(-dot(lampDist,lampDist)*.046);
    vec2 awningDist=vec2(q.x+10.9,mod(abs(blockZ)-.9+2.265,4.53)-2.265);
    float shop=exp(-dot(awningDist,awningDist)*.30)*step(abs(blockZ),24.);
    vec3 ambient=mix(vec3(1.1,.86,.96),vec3(.087,.107,.185),night);
    vec3 lighting=ambient+vec3(1.72,1.02,.46)*(light+shop*1.5);
    vec3 bounce=texture2D(nightMap,vec2((q.x+72.)/128.,.5-q.y/256.)).rgb;
    vec3 indirect=vec3(.048,.064,.102)+bounce*3.15;
    lighting=mix(lighting,indirect+.42*lighting,night);
    vec2 car=q-headlamp.xy;
    vec2 axis=vec2(-sin(headlamp.z),-cos(headlamp.z));
    float depth=dot(car,axis);
    float side=abs(dot(car,vec2(axis.y,-axis.x)));
    float beam=smoothstep(1.85,4.6,depth)*(1.-smoothstep(6.,22.,depth))*(1.-smoothstep(.22,.49,abs(side-.65)/max(1.,depth)));
    lighting+=vec3(2.4,2.48,2.7)*beam;
    vec3 base=material*lighting*(.91+.18*n)*(.84+waterMask*.22)*clamp(1.+dot(slope,vec2(.8,1.2)),.2,1.8);
    base*=1.-.28*smoothstep(3.6,5.8,a)*(1.-walk);
    vec3 col=base+reflection*(.028+.36*fres)*(.17+wet*1.19);
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
   }`,
    },
  });
  road.rotation.x = -PI / 2;
  road.position.x = -38.5;
  scene.add(road);
  const b = new Batch();
  for (const x of avenues) {
    for (let z = -126; z < 127; z += 2) {
      if (cross.some((k) => Math.abs(z - k) < 7)) continue;
      for (const side of [-1, 1]) {
        b.ground(x + side * 0.105, z, 0.067, 2, 0xe3ac50);
        b.ground(x + side * 3.94, z, 0.08, 1.98, 0xdacac2);
        b.box(x + side * 6.22, 0.013, z, 0.18, 0.05, 1.985, 0xb29590);
        if (z % 6 === 0) b.ground(x + side * 5.1, z, 1.92, 0.055, 0xc9bbbb);
        if (z % 8 === 0) b.ground(x + side * 0.16, z, 0.086, 0.1, 0xffc05e, lit, 0.016);
      }
    }
    for (const z of cross)
      for (const s of [-1, 1]) {
        for (let k = -5; k <= 5; k++) {
          b.ground(x + k, z + s * 7, 0.48, 2.1, 0xcebec2);
          b.ground(x + s * 7, z + k, 2.1, 0.48, 0xcebec2);
        }
        b.ground(x + s * 2.05, z + s * 8.55, 3.65, 0.26, 0xdad6d6);
      }
  }
  for (const z of cross)
    for (const x of [-76, -27, 12]) {
      const len = x === -27 ? 36 : x > 0 ? 6 : 25;
      for (const s of [-1, 1]) {
        b.ground(x, z + 0.105 * s, len, 0.06, 0xeeb74d);
        b.box(x, z === 32 ? 0.025 : 0.022, z + s * 6.22, len + 4, 0.05, 0.19, 0xb29590);
      }
    }
  b.ground(36, 0, 40, 300, 0xffeedb, beachSand, 0.004);
  b.ground(16, 0, 4, 300, 0xffd9ae, timber, 0.034);
  for (const s of [-1, 1]) b.box(16 + s * 1.97, 0.04, 0, 0.065, 0.08, 300, 0x524048);
  b.finish(scene);
  return road;
}
