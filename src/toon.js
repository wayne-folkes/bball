// Shared look: three-step cel shading plus an inked outline.
import * as THREE from 'three';

const ramp = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

export const toon = (color, opts = {}) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...opts });

const ink = new THREE.MeshBasicMaterial({ color: '#120d16', side: THREE.BackSide });
const shells = new Map();

// Mesh with an inverted hull behind it for the outline.
export function inked(geo, mat, width = 0.018) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  if (!shells.has(geo)) {
    const shell = geo.clone(), pos = shell.attributes.position, n = shell.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, pos.getX(i) + n.getX(i) * width, pos.getY(i) + n.getY(i) * width, pos.getZ(i) + n.getZ(i) * width);
    }
    shells.set(geo, shell);
  }
  m.add(new THREE.Mesh(shells.get(geo), ink));
  return m;
}

export function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...opts.repeat); }
  return t;
}
