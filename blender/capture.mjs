// Capture the game's geometry, vertex colours, texture references and rigged poses for Cycles.
import { chromium } from 'playwright-core';
import fs from 'node:fs';
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu'] });
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 800 } });
  await page.goto('http://127.0.0.1:5173/?test');
  await page.waitForFunction(() => window.game?.read().crowd > 0 && game.read().time > 1);
  await page.keyboard.press('p');
  const data = await page.evaluate(async () => {
    const { Matrix4, Vector3, Color } = await import('/node_modules/three/build/three.module.js');
    const mats = {},
      meshes = [],
      maps = {},
      assets = {};
    const seq = (a) => Array.from(a, (v) => Math.round(v * 1e5) / 1e5);
    game.scene.updateMatrixWorld();
    game.scene.traverseVisible((m) => {
      if (!m.isMesh || !m.material || m.material.isShaderMaterial || m.material.isShadowMaterial) return;
      const t = m.material,
        g = m.geometry;
      if (t.transparent && (!t.map || t.map.image?.width === 128) && !m.isSkinnedMesh) return;
      let mat = mats[t.uuid];
      if (!mat) {
        let img = t.map?.image;
        let file = '';
        if (img) {
          if (img.src?.includes('/textures/')) file = img.src.split('/textures/')[1];
          else {
            file = t.map.source.uuid + '.png';
            if (!maps[file]) {
              let canvas = document.createElement('canvas');
              canvas.width = img.width;
              canvas.height = img.height;
              let c = canvas.getContext('2d');
              c.drawImage(img, 0, 0);
              maps[file] = canvas.toDataURL().split(',')[1];
            }
          }
        }
        mat = mats[t.uuid] = {
          name: t.name,
          file,
          col: t.color.toArray(),
          glow: t.isMeshBasicMaterial || !!t.emissive?.r,
          rough: t.roughness,
          metal: t.metalness,
          repeat: t.map?.repeat.toArray(),
          offset: t.map?.offset.toArray(),
          cut: t.alphaTest > 0 || t.transparent,
        };
      }
      const id = m.isSkinnedMesh ? m.uuid : g.uuid;
      if (!assets[id]) {
        let v = [];
        if (m.isSkinnedMesh) {
          const vec = new Vector3();
          for (let i = 0; i < g.attributes.position.count; i++) {
            m.getVertexPosition(i, vec);
            v.push(vec.x, vec.y, vec.z);
          }
        } else v = Array.from(g.attributes.position.array);
        assets[id] = {
          v: seq(v),
          f: g.index ? Array.from(g.index.array) : Array.from({ length: v.length / 3 }, (_, i) => i),
          uv: g.attributes.uv ? seq(g.attributes.uv.array) : [],
        };
      }
      const instances = [];
      for (let i = 0; i < (m.isInstancedMesh ? m.count : 1); i++) {
        const a = new Matrix4(),
          c = new Color();
        if (m.isInstancedMesh) {
          m.getMatrixAt(i, a);
          if (m.instanceColor) m.getColorAt(i, c);
        }
        a.premultiply(m.matrixWorld);
        instances.push([seq(a.elements), seq(c.toArray())]);
      }
      meshes.push({ id, mat: t.uuid, instances, dynamic: m.parent !== game.scene });
    });
    return JSON.stringify({ mats, meshes, assets, maps });
  });
  const d = JSON.parse(data);
  fs.mkdirSync('.tmp/bake', { recursive: true });
  for (const [f, b64] of Object.entries(d.maps))
    fs.writeFileSync('.tmp/bake/' + f, Buffer.from(b64, 'base64'));
  delete d.maps;
  fs.writeFileSync('.tmp/bake/street.json', JSON.stringify(d));
  console.log('Captured', d.meshes.length, 'batches and', Object.keys(d.mats).length, 'materials');
} finally {
  await browser.close();
}
