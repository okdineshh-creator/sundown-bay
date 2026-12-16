import * as T from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// Bloom only the bright parts of practical lights. Blur at quarter resolution.
export function finishing(renderer: T.WebGLRenderer) {
  const supported = renderer.extensions.has('EXT_color_buffer_float');
  const linear = { type: T.HalfFloatType };
  const sceneTarget = new T.WebGLRenderTarget(1, 1, { ...linear, samples: 2 });
  const first = new T.WebGLRenderTarget(1, 1, { ...linear, depthBuffer: false }),
    second = first.clone();
  const step = new T.Vector2();
  const pass = (source: T.Texture, body: string) =>
    new FullScreenQuad(
      new T.ShaderMaterial({
        uniforms: {
          source: { value: source },
          bloom: { value: first.texture },
          stepSize: { value: step },
        },
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:
          'varying vec2 v;uniform sampler2D source,bloom;uniform vec2 stepSize;void main(){' +
          body +
          '\n}',
      }),
    );
  const extract = pass(
    sceneTarget.texture,
    `
  vec3 rgb=texture2D(source,v).rgb;
  float key=max(rgb.r,max(rgb.g,rgb.b));gl_FragColor=vec4(min(rgb,vec3(2.))*smoothstep(.39,1.,key),1.);
 `,
  );
  const blur = `
 vec3 rgb=texture2D(source,v).rgb*.227;
 for(int i=1;i<=4;i++){
  vec2 offset=direction*float(i)*1.68;
  float w=i==1?.1946:(i==2?.1216:(i==3?.054:.0162));
  rgb+=w*(texture2D(source,v+offset).rgb+texture2D(source,v-offset).rgb);
 }
 gl_FragColor=vec4(rgb,1.);`;
  const horizontal = pass(first.texture, 'vec2 direction=vec2(stepSize.x,0.);' + blur);
  const vertical = pass(second.texture, 'vec2 direction=vec2(0.,stepSize.y);' + blur);
  const grade = pass(
    sceneTarget.texture,
    `
  vec3 rgb=texture2D(source,v).rgb;
  vec3 light=texture2D(bloom,v).rgb;
  rgb+=light*.47;
  rgb*=1.065-.18*dot(v-.5,v-.5);
  rgb=rgb*(1.+.23*rgb)/(1.+.34*rgb);
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
 `,
  );
  return (scene: T.Scene, camera: T.Camera, enabled: boolean) => {
    if (!supported || !enabled) {
      renderer.render(scene, camera);
      return;
    }
    const { width: w, height: h } = renderer.domElement;
    if (sceneTarget.width !== w || sceneTarget.height !== h) {
      sceneTarget.setSize(w, h);
      first.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2));
      second.setSize(first.width, first.height);
      step.set(1 / first.width, 1 / first.height);
    }
    renderer.setRenderTarget(sceneTarget);
    renderer.render(scene, camera);
    renderer.setRenderTarget(first);
    extract.render(renderer);
    renderer.setRenderTarget(second);
    horizontal.render(renderer);
    renderer.setRenderTarget(first);
    vertical.render(renderer);
    renderer.setRenderTarget(null);
    grade.render(renderer);
  };
}
