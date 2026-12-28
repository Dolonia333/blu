// Her pieces in 3D: the shape travels as text (m/<name>.js) and the fabric as pictures (m/<name>-0.webp …).
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
T.DefaultLoadingManager.setURLModifier(asset); // asset() is in source/page.html
const gl = new GLTFLoader().register(p => {
    p.textureLoader = new T.TextureLoader(p.options.manager);
    return { name: 'plain-images' };
  }),
  raw = {};
export const load3d = async k => {
  const { default: s } = await (raw[k] ??= import(`./m/${k}.js`).catch(e => {
    delete raw[k];
    throw e;
  }));
  return gl.parseAsync(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, 'm/');
};
export const free = g =>
  g.traverse(m => {
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const x of [m.material].flat()) {
      for (const v of Object.values(x)) if (v?.isTexture) v.dispose();
      x.dispose();
    }
  });
