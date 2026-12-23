// 废校场景道具：教学楼、枯树、滑梯、秋千、课桌、枯草……
import * as THREE from 'three';
import { Builder, surfaceMat } from './material.js';
import { seeded, TAU, rand } from './util.js';

export const RUST = { c: 0x5d5a55, k: 'paint', rough: 0.5, metal: 0.7 };
export const tree = (b, x, z, h, seed, col = 0x1d1916) => {
  const R = seeded(seed), o = { c: col, k: 'plank', rough: 0.95 };
  const br = (p, d, len, r, dep) => {
    let q = p.clone(), dir = d.clone(); const n = dep > 3 ? 4 : 3;
    for (let i = 0; i < n; i++) { const nx = q.clone().addScaledVector(dir, len / n), r2 = r * (1 - 0.13 * (i + 1)); b.rod(q.toArray(), nx.toArray(), r * (1 - 0.13 * i), o, dep > 3 ? 10 : dep > 1 ? 6 : 4, r2); q = nx; dir.add(new THREE.Vector3((R() - 0.5) * 0.5, 0.05, (R() - 0.5) * 0.5)).normalize(); if (dep > 0 && i > 0) { const c = dir.clone().add(new THREE.Vector3((R() - 0.5) * 2.2, R() * 0.8 - 0.1, (R() - 0.5) * 2.2)).normalize(); br(q, c, len * (0.55 + R() * 0.25), r * 0.5, dep - 1); } }
  };
  br(new THREE.Vector3(x, -0.2, z), new THREE.Vector3((R() - 0.5) * 0.2, 1, (R() - 0.5) * 0.2).normalize(), h * 0.55, h * 0.045, 4);
};
// 三层砖楼 + 钟楼
export function school(b, x, z, o = {}) {
  const R = seeded(o.seed || 3), W = o.w || 64, F = 3, FH = 4.6, D = 11, H = F * FH, br = { c: 0x7c4636, k: 'brick', rough: 0.92 }, st = { c: 0x7f7a70, k: 'concrete', rough: 0.9 }, fr = { c: 0x34483f, k: 'paint', rough: 0.7 };
  b.at([x, 0, z], [0, o.ry || 0, 0], 1, () => {
    b.box(W, H, D, { ...br, p: [0, H / 2, -D / 2 - 0.4] }); b.box(W + 1, 0.7, D + 1.4, { ...st, p: [0, H + 0.35, -D / 2 - 0.2] }); b.box(W + 0.4, 1.1, 0.5, { ...st, p: [0, 0.55, 0] });
    const n = Math.floor(W / 4);
    for (let f = 0; f < F; f++) { b.box(W + 0.3, 0.35, 0.6, { ...st, p: [0, (f + 1) * FH - 0.2, 0] });
      for (let i = 0; i < n; i++) { const wx = -W / 2 + 2 + i * 4, wy = f * FH + 2.5; if (Math.abs(wx) < 4.5) continue; const lit = R() < (o.lit ?? 0.1); b.box(2.3, 2.5, 0.2, lit ? { c: 0xffa04a, emit: 0.7 + R() * 0.7, p: [wx, wy, -0.38] } : { c: 0x070a0e, rough: 0.12, metal: 0.5, mask: 0.4, p: [wx, wy, -0.38] });
        b.box(0.1, 2.5, 0.12, { ...fr, p: [wx, wy, -0.24] }); b.box(0.08, 2.5, 0.1, { ...fr, p: [wx - 0.6, wy, -0.25] }); b.box(0.08, 2.5, 0.1, { ...fr, p: [wx + 0.6, wy, -0.25] }); b.box(2.3, 0.09, 0.12, { ...fr, p: [wx, wy + 0.5, -0.24] }); b.box(2.7, 0.2, 0.5, { ...st, p: [wx, wy - 1.35, -0.1] }); b.box(2.6, 0.24, 0.3, { ...st, p: [wx, wy + 1.36, -0.2] });
        if (R() < 0.18) b.box(2.5, 0.28, 0.07, { c: 0x5b4530, k: 'plank', p: [wx, wy + R() * 0.8 - 0.4, -0.12], r: [0, 0, R() * 0.9 - 0.45] }); } }
    for (let i = 0; i <= n; i += 2) b.box(0.7, H, 0.5, { ...br, c: 0x6d3d30, p: [-W / 2 + i * 4, H / 2, -0.15] });
    // 钟楼
    b.box(8.6, H + 11, 9, { ...br, p: [0, (H + 11) / 2, -4] }); for (const y of [H + 0.4, H + 11]) b.box(9.6, 0.8, 10, { ...st, p: [0, y, -4] }); for (const s of [1, -1]) b.box(0.9, H + 11, 0.9, { ...st, p: [s * 4.1, (H + 11) / 2, 0.5] });
    b.add(new THREE.ConeGeometry(7, 7, 4), { c: 0x23282c, k: 'tile', rough: 0.6, p: [0, H + 15, -4], r: [0, Math.PI / 4, 0], flat: true }); b.rod([0, H + 18, -4], [0, H + 22.5, -4], 0.09, RUST);
    b.cyl(3, 3, 0.35, { c: 0xffd9a0, emit: 0.55, p: [0, H + 6, 0.65], r: [Math.PI / 2, 0, 0] }, 48); b.torus(3.1, 0.24, { ...RUST, c: 0x3b332a, p: [0, H + 6, 0.8] }, 10, 60);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.box(0.16, 0.6, 0.1, { c: 0x120d08, p: [Math.sin(a) * 2.5, H + 6 + Math.cos(a) * 2.5, 0.87], r: [0, 0, -a] }); } b.box(0.2, 2.1, 0.1, { c: 0x120d08, p: [0, H + 7, 0.95] }); b.box(0.26, 1.5, 0.1, { c: 0x120d08, p: [-0.12, H + 6.7, 0.95], r: [0, 0, 0.16] });
    b.box(4.2, 4, 0.5, { c: 0x050505, rough: 1, p: [0, 2, 0.35] }); b.box(5.4, 0.5, 2.4, { ...st, p: [0, 4.3, 1.2] }); for (const s of [1, -1]) b.box(0.5, 4.2, 0.5, { ...st, p: [s * 2.3, 2.1, 2] }); for (let i = 0; i < 4; i++) b.box(6.5 - i * 0.3, 0.2, 2.6 - i * 0.5, { ...st, p: [0, 0.1 + i * 0.2, 1.8] });
  });
}
export function slide(b, x, z, ry) { b.at([x, 0, z], [0, ry, 0], 1, () => { const c = { c: 0x9c3b2c, k: 'paint', rough: 0.5, metal: 0.4 }; for (const s of [1, -1]) { b.rod([s * 0.55, 0, -1.6], [s * 0.45, 2.9, -0.4], 0.05, RUST); b.rod([s * 0.45, 2.1, -0.4], [s * 0.45, 3.1, 0.5], 0.04, RUST); b.rod([s * 0.45, 0, 0.6], [s * 0.45, 2.1, 0.6], 0.05, RUST); } for (let i = 1; i < 7; i++) b.rod([-0.52, i * 0.33, -1.6 + i * 0.137], [0.52, i * 0.33, -1.6 + i * 0.137], 0.03, RUST); b.box(1, 0.07, 1.1, { ...RUST, p: [0, 2.1, 0.05] }); const n = 12; for (let i = 0; i < n; i++) { const t = i / n, y = 2.05 * Math.pow(1 - t, 1.25) + 0.22, z0 = 0.6 + t * 3.8; b.box(0.85, 0.05, 0.42, { ...c, p: [0, y, z0], r: [0.52 * (1 - t * 0.8), 0, 0] }); for (const s of [1, -1]) b.box(0.05, 0.24, 0.42, { ...c, p: [s * 0.44, y + 0.1, z0], r: [0.52 * (1 - t * 0.8), 0, 0] }); } }); }
export function goal(b, x, z, ry) { b.at([x, 0, z], [0, ry, 0], 1, () => { for (const s of [1, -1]) { b.rod([s * 3, 0, 0], [s * 3, 2.4, 0], 0.06, RUST); b.rod([s * 3, 2.4, 0], [s * 3, 0, -1.7], 0.035, RUST); } b.rod([-3, 2.4, 0], [3, 2.4, 0], 0.06, RUST); }); }
export function desk(b, x, y, z, ry, tilt = 0) { b.at([x, y, z], [tilt, ry, tilt * 0.6], 1, () => { const w = { c: 0x7a5a38, k: 'plank', rough: 0.7 }; b.box(1.1, 0.05, 0.5, { ...w, p: [0, 0.74, 0] }); b.box(1, 0.16, 0.42, { ...w, c: 0x5e4429, p: [0, 0.62, 0] }); for (const s of [1, -1]) { b.box(0.04, 0.72, 0.04, { ...RUST, p: [s * 0.48, 0.36, 0.18] }); b.box(0.04, 0.72, 0.04, { ...RUST, p: [s * 0.48, 0.36, -0.18] }); b.box(0.04, 0.04, 0.44, { ...RUST, p: [s * 0.48, 0.06, 0] }); } }); }
export function tyre(b, x, y, z, s = 1, r = [Math.PI / 2, 0, 0]) { b.torus(0.42 * s, 0.17 * s, { c: 0x17181a, rough: 0.85, k: 'dirt', mask: 0.4, p: [x, y, z], r }, 12, 28); }
export function fence(b, x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.round(L / 0.55), a = -Math.atan2(dz, dx); b.at([x0, 0, z0], [0, a, 0], 1, () => { b.box(L, 0.8, 0.45, { c: 0x7c4636, k: 'brick', p: [L / 2, 0.4, 0] }); b.box(L, 0.1, 0.55, { c: 0x7f7a70, k: 'concrete', p: [L / 2, 0.85, 0] }); for (const y of [1.2, 2.5]) b.box(L, 0.05, 0.05, { ...RUST, p: [L / 2, y, 0] }); for (let i = 0; i <= n; i++) { b.box(0.035, 1.95, 0.035, { ...RUST, p: [(i / n) * L, 1.85, 0] }); b.add(new THREE.ConeGeometry(0.05, 0.2, 4), { ...RUST, p: [(i / n) * L, 2.9, 0] }); } for (let i = 0; i <= L; i += 7) b.box(0.6, 3.1, 0.6, { c: 0x6d3d30, k: 'brick', p: [i, 1.55, 0] }); }); }
export function grass(n, fn, col = 0x57543a) {
  const g = new THREE.BufferGeometry(), v = [], c = []; const C = new THREE.Color(col);
  for (let i = 0; i < n; i++) { const [x, z] = fn(); for (let k = 0; k < 4; k++) { const a = rand(TAU), h = rand(0.15, 0.55), w = 0.022, l = rand(0.02, 0.2), px = x + rand(-0.14, 0.14), pz = z + rand(-0.14, 0.14), dx = Math.cos(a) * w, dz = Math.sin(a) * w; v.push(px - dx, 0, pz - dz, px + dx, 0, pz + dz, px + Math.sin(a) * l, h, pz + Math.cos(a) * l); const s = rand(0.6, 1.3); c.push(C.r * 0.3, C.g * 0.3, C.b * 0.3, C.r * 0.3, C.g * 0.3, C.b * 0.3, C.r * s, C.g * s, C.b * s); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); const nn = new Float32Array(v.length); for (let i = 1; i < nn.length; i += 3) nn[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
  const u = { t: { value: 0 } }, m = new THREE.MeshStandardMaterial({ vertexColors: true, side: 2, roughness: 1 }); m.onBeforeCompile = (s) => { s.uniforms.t = u.t; s.vertexShader = 'uniform float t;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.xz+=vec2(sin(t*1.7+position.x*.6+position.z*.3),cos(t*1.3+position.z*.5))*.09*position.y*position.y*4.;'); };
  const me = new THREE.Mesh(g, m); me.receiveShadow = true; me.update = (t) => (u.t.value = t); return me;
}
export function groundMesh(w, h, { c = 0x5b5247, k = 'dirt', rough = 0.95, wet = 1, seg = 1 } = {}) { const b = new Builder(); b.add(new THREE.PlaneGeometry(w, h, seg, seg), { c, k, rough, r: [-Math.PI / 2, 0, 0], mask: 0.7 }); return b.mesh(surfaceMat({ wet }), false); }
export function moonLight(scene, { pos = [-30, 42, -40], col = 0x9dbcf0, k = 1.6, size = 40, map = 2048, target = [0, 0, 0] } = {}) { const l = new THREE.DirectionalLight(col, k); l.position.set(...pos); l.target.position.set(...target); l.castShadow = true; l.shadow.mapSize.set(map, map); Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 160 }); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.05; scene.add(l, l.target); l.off = new THREE.Vector3(...pos); l.follow = (x, z) => { x = Math.round(x * 2) / 2; z = Math.round(z * 2) / 2; l.target.position.set(x, 0, z); l.position.set(x, 0, z).add(l.off); }; return l; }
