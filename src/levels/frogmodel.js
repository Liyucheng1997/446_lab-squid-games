// 铁皮巨蛙：上发条的铁皮玩具放大到四层楼高。下颌可开合、眼睛是探照灯、舌头会抓人
import * as THREE from 'three';
import { Builder, surfaceMat } from '../material.js';
import { makeBeam } from '../fx.js';
import { TAU, clamp, damp, v3, seeded, easeOut } from '../util.js';

const GREEN = 0x3f7a35, DK = 0x21481f, CREAM = 0xc9b176, YEL = 0xc99a26, GOLD = { c: 0x9a7030, rough: 0.35, metal: 0.95, k: 'paint' }, IRON = { c: 0x34332f, rough: 0.5, metal: 0.85, k: 'paint' };
const dome = (up, a = 72, b = 28) => new THREE.SphereGeometry(1, a, b, 0, TAU, up ? 0 : Math.PI / 2, Math.PI / 2);
export class FrogModel {
  constructor(scene) {
    const mat = (this.mat = surfaceMat({ double: true })), root = (this.root = new THREE.Group()), turn = (this.turn = new THREE.Group()); scene.add(root);
    // 底座和齿轮
    let b = new Builder(0.4); b.cyl(9.6, 10.4, 1.1, { c: 0x6c675e, k: 'concrete', p: [0, 0.55, 0] }, 56); b.cyl(8.9, 8.9, 0.25, { ...IRON, p: [0, 1.2, 0] }, 56);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU; b.box(0.7, 0.5, 0.5, { ...GOLD, p: [Math.sin(a) * 9, 1.25, Math.cos(a) * 9], r: [0, a, 0] }); }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; b.cyl(0.14, 0.14, 0.2, { ...IRON, p: [Math.sin(a) * 9.9, 1.12, Math.cos(a) * 9.9] }, 6); } root.add(b.mesh(mat));
    root.add(turn); turn.position.y = 1.35;
    // 下半身
    const spot = seeded(8), spots = Array.from({ length: 20 }, () => { const a = spot() * TAU, e = 0.25 + spot() * 1.1; return [v3(Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)), 0.13 + spot() * 0.13, spot()]; });
    const paint = (p) => { const n = v3(p.x / 5.8, (p.y - 5) / 4.9, p.z / 6.7).normalize(); for (const [c, r, k] of spots) { const d = n.distanceTo(c); if (d < r * 0.62) return k > 0.6 ? YEL : DK; if (d < r) return k > 0.6 ? DK : 0x6d8f2c; } const st = Math.abs(Math.sin(Math.atan2(n.x, -n.z) * 5)); return n.y > 0.1 && n.z < 0 && st < 0.12 ? YEL : GREEN; };
    b = new Builder(); b.add(dome(false), { s: [5.6, 4.1, 6.5], p: [0, 4.9, 0], c: CREAM, k: 'paint', rough: 0.42, metal: 0.45, colorFn: (p) => (p.y > 3.9 ? GREEN : p.y > 3.65 ? YEL : CREAM) });
    b.torus(1, 0.032, { ...GOLD, s: [5.72, 6.62, 5.5], p: [0, 4.86, 0], r: [Math.PI / 2, 0, 0] }, 10, 90);
    for (let i = 0; i < 46; i++) { const a = (i / 46) * TAU; b.sph(0.13, { ...GOLD, p: [Math.sin(a) * 5.7, 4.62, Math.cos(a) * 6.6] }, 8, 6); }
    for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.225; b.box(0.05, 2.6, 0.06, { ...IRON, p: [Math.sin(a) * 5.05, 3, Math.cos(a) * 5.85], r: [0.62, a, 0] }); }
    b.add(new THREE.CircleGeometry(1, 60), { c: 0x3a0f08, k: 'paint', rough: 0.5, metal: 0.4, s: [5.5, 6.4, 1], p: [0, 4.75, 0], r: [-Math.PI / 2, 0, 0] });
    for (let i = 0; i < 25; i++) { const a = -1.25 + (i / 24) * 2.5; b.add(new THREE.ConeGeometry(0.27, 0.95, 4), { c: 0xb8ab8c, rough: 0.35, metal: 0.8, k: 'paint', p: [Math.sin(a) * 5.25, 5.2, Math.cos(a) * 6.1], r: [0, a + 0.78, 0], flat: true }); }
    for (const s of [1, -1]) { // 腿
      const L = { k: 'paint', rough: 0.42, metal: 0.45 };
      b.sph(1, { ...L, c: DK, s: [1.9, 2.5, 4], p: [s * 5.3, 3, -2.2], r: [-0.35, s * 0.12, 0] }, 36, 24); b.torus(1.35, 0.13, { ...GOLD, p: [s * 6.95, 3.6, -2], r: [0, Math.PI / 2, 0] }, 8, 30); b.cyl(0.6, 0.6, 0.5, { ...GOLD, p: [s * 7.1, 3.6, -2], r: [0, 0, Math.PI / 2] }, 8);
      b.sph(1, { ...L, c: GREEN, s: [1.1, 0.75, 3.4], p: [s * 6.3, 0.95, 0.8], r: [0.1, s * 0.15, 0] }, 28, 18);
      for (let i = -1; i < 2; i++) { b.sph(1, { ...L, c: YEL, s: [0.42, 0.3, 1.5], p: [s * 6.7 + i * 0.75, 0.42, 3.6 - Math.abs(i) * 0.35], r: [0, i * 0.3, 0] }, 18, 12); b.sph(0.4, { ...L, c: YEL, p: [s * 6.7 + i * 1.15, 0.4, 4.9 - Math.abs(i) * 0.5] }, 14, 10); }
      b.rod([s * 3.5, 3, 4.2], [s * 4.3, 1.4, 5.9], 0.72, { ...L, c: GREEN }, 18, 0.55); b.sph(0.8, { ...L, c: DK, p: [s * 3.45, 3.1, 4.1] }, 20, 14);
      for (let i = -1; i < 2; i++) b.sph(1, { ...L, c: YEL, s: [0.32, 0.25, 1.05], p: [s * 4.5 + i * 0.6, 0.32, 6.6 - Math.abs(i) * 0.25], r: [0, i * 0.4, 0] }, 16, 10);
    }
    turn.add((this.body = b.mesh(mat)));
    // 上颌：绕后方铰链打开
    const jaw = (this.jaw = new THREE.Group()); jaw.position.set(0, 5, -4.6); turn.add(jaw);
    b = new Builder(); b.at([0, -5, 4.6], null, 1, () => {
      b.add(dome(true), { s: [5.7, 4.8, 6.6], p: [0, 5.02, 0], k: 'paint', rough: 0.36, metal: 0.45, c: GREEN });
      b.torus(1, 0.026, { ...GOLD, s: [5.76, 6.66, 5], p: [0, 5.1, 0], r: [Math.PI / 2, 0, 0] }, 10, 90); b.add(new THREE.CircleGeometry(1, 60), { c: 0x4d140b, k: 'paint', rough: 0.5, metal: 0.4, s: [5.55, 6.45, 1], p: [0, 5.12, 0], r: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 24; i++) { const a = -1.2 + ((i + 0.5) / 24) * 2.4; b.add(new THREE.ConeGeometry(0.25, 0.85, 4), { c: 0xb8ab8c, rough: 0.35, metal: 0.8, k: 'paint', p: [Math.sin(a) * 5.35, 4.72, Math.cos(a) * 6.2], r: [Math.PI, a, 0], flat: true }); }
      for (const s of [1, -1]) { b.sph(0.2, { c: 0x0c0a08, p: [s * 0.65, 7.3, 5.75] }, 12, 8); b.torus(0.24, 0.06, { ...GOLD, p: [s * 0.65, 7.32, 5.78], r: [-0.6, 0, 0] }, 8, 18); }
      for (let i = 0; i < 11; i++) { const e = (i / 10) * 2.5 - 1.25; b.sph(0.12, { ...GOLD, p: [0, 5.02 + Math.cos(e) * 4.82, Math.sin(e) * 6.62] }, 8, 6); }
      for (const s of [1, -1]) { b.sph(2.02, { c: GREEN, k: 'paint', rough: 0.36, metal: 0.45, p: [s * 2.75, 8.5, 2.4] }, 40, 26); b.torus(1.68, 0.17, { ...GOLD, p: [s * 2.75, 8.62, 4.2] }, 12, 44); b.torus(1.95, 0.12, { ...GOLD, p: [s * 2.75, 8.3, 3.1], r: [Math.PI / 2.3, 0, 0] }, 8, 44); b.add(new THREE.CylinderGeometry(1.75, 1.75, 1.1, 40, 1, true), { ...IRON, p: [s * 2.75, 8.62, 4.1], r: [Math.PI / 2, 0, 0] }); b.cyl(1.66, 1.66, 0.1, { c: 0x0a0807, p: [s * 2.75, 8.62, 3.8], r: [Math.PI / 2, 0, 0] }, 40);
        for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.sph(0.09, { ...GOLD, p: [s * 2.75 + Math.sin(a) * 1.68, 8.62 + Math.cos(a) * 1.68, 4.38] }, 8, 6); } }
    });
    const jg = b.geo(), pos = jg.attributes.position, col = jg.attributes.color, sf = jg.attributes.aSurf, c = new THREE.Color(), pp = v3(); const g0 = new THREE.Color(GREEN);
    for (let i = 0; i < pos.count; i++) if (Math.abs(col.getX(i) - g0.r) < 1e-4 && sf.getY(i) < 0.5) { pp.fromBufferAttribute(pos, i); pp.y += 5; pp.z -= 4.6; c.set(paint(pp)); col.setXYZ(i, c.r, c.g, c.b); }
    const up = new THREE.Mesh(jg, mat); up.castShadow = up.receiveShadow = true; jaw.add(up);
    // 眼睛
    this.eyes = [1, -1].map((s) => {
      const g = new THREE.Group(); g.position.set(s * 2.75, 3.62, 8.6); jaw.add(g); const em = new THREE.MeshStandardMaterial({ color: 0x331008, roughness: 0.15, metalness: 0.2, emissive: 0xff3a12, emissiveIntensity: 0 }), lens = new THREE.Mesh(new THREE.SphereGeometry(1.62, 36, 20, 0, TAU, 0, Math.PI / 2), em); lens.rotation.x = Math.PI / 2; lens.scale.y = 0.45; g.add(lens);
      const ir = new Builder(); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; ir.box(0.09, 0.95, 0.05, { ...IRON, p: [Math.sin(a) * 1.05, Math.cos(a) * 1.05, 0.62], r: [0, 0, -a + 0.4] }); } ir.torus(0.55, 0.07, { ...GOLD, p: [0, 0, 0.72] }, 8, 26); ir.sph(0.44, { c: 0x050303, rough: 0.1, p: [0, 0, 0.55], s: [1, 1, 0.6] }, 18, 12); const iris = ir.mesh(mat, false); g.add(iris);
      const l = new THREE.SpotLight(0xff5a30, 0, 150, 0.06, 0.45, 0.6); l.castShadow = s > 0; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 6; l.shadow.bias = -0.0006; scene.add(l, l.target); const beam = makeBeam(1, 1.3, 1, 0xff5a2a, 0); scene.add(beam);
      return { g, em, l, beam, iris, tgt: v3(), wp: v3() };
    });
    this.furnace = new THREE.PointLight(0xff5a1a, 0, 30, 1.4); this.furnace.position.set(0, 6, 3); turn.add(this.furnace); this.throat = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0 })); this.throat.position.set(0, 5.1, -0.5); this.throat.scale.set(1.4, 0.35, 1.2); turn.add(this.throat);
    // 底座脚灯，从下往上把它照出来
    this.foot = [[-8, 9, 0xff7a34, 260], [8, 9, 0xff7a34, 260], [-9, -8, 0xff8a40, 200], [9, -8, 0xff8a40, 200]].map(([x, z, c, i]) => { const l = new THREE.PointLight(c, i, 26, 1.7); l.position.set(x, 1.6, z); root.add(l); return l; });
    // 发条
    const key = (this.key = new THREE.Group()); key.position.set(0, 7.3, -6); key.rotation.x = -0.5; turn.add(key); b = new Builder(); b.cyl(0.3, 0.3, 2.6, { ...GOLD, p: [0, 0, -1], r: [Math.PI / 2, 0, 0] }, 14); b.cyl(0.62, 0.72, 0.5, { ...IRON, p: [0, 0, 0.1], r: [Math.PI / 2, 0, 0] }, 20); for (const s of [1, -1]) b.torus(1.05, 0.25, { ...GOLD, p: [s * 1.15, 0, -2.35] }, 12, 34); b.box(0.8, 0.8, 0.45, { ...GOLD, p: [0, 0, -2.35] }); key.add(b.mesh(mat));
    // 舌头
    this.tn = 26; const tg = new THREE.CylinderGeometry(1, 1, 1, 10, this.tn, true), tm = new THREE.MeshStandardMaterial({ color: 0xa3182c, roughness: 0.22, metalness: 0, emissive: 0x3c0408 }); this.tongue = new THREE.Mesh(tg, tm); this.tongue.frustumCulled = false; this.tongue.castShadow = true; this.tongue.visible = false; scene.add(this.tongue); this.tip = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), tm); this.tip.visible = false; scene.add(this.tip);
    this.open = 0; this.openT = 0; this.power = 0; this.powerT = 0; this.st = null; this.queue = []; this.yawT = Math.PI;
  }
  mouth(o) { return this.turn.localToWorld(o.set(0, 5.6, 4.2)); }
  strike(target, onHit, onEat, fast) { this.queue.push({ target, onHit, onEat, t: 0, hit: false, d: fast ? 0.11 : 0.15 }); }
  setTongue(a, b, sag, k) { const p = this.tongue.geometry.attributes.position, d = b.clone().sub(a), up = v3(0, 1, 0), side = v3().crossVectors(d, up).normalize(), u2 = v3().crossVectors(side, d).normalize(), n = this.tn, q = v3(); for (let i = 0; i <= n; i++) { const t = 1 - i / n; q.copy(a).addScaledVector(d, t); q.y += Math.sin(t * Math.PI) * sag; q.addScaledVector(side, Math.sin(t * 14 + k * 30) * 0.35 * Math.sin(t * Math.PI)); const r = 0.5 - 0.27 * Math.sin(t * Math.PI * 0.8) + (t > 0.92 ? (t - 0.92) * 2.4 : 0); for (let j = 0; j <= 10; j++) { const w = (j / 10) * TAU; p.setXYZ(i * 11 + j, q.x + (side.x * Math.cos(w) + u2.x * Math.sin(w)) * r, q.y + (side.y * Math.cos(w) + u2.y * Math.sin(w)) * r, q.z + (side.z * Math.cos(w) + u2.z * Math.sin(w)) * r); } } p.needsUpdate = true; this.tongue.geometry.computeVertexNormals(); this.tip.position.copy(b); }
  update(dt, t) {
    if (!this.st && this.queue.length) this.st = this.queue.shift(); const S = this.st, m = v3();
    if (S) { S.t += dt; this.mouth(m); this.openT = 1; const a = S.t - 0.1; this.tongue.visible = this.tip.visible = a > 0; const T = S.target; S.p ||= T.pos.clone().add(v3(0, 1.1, 0));
      if (a > 0 && a < S.d) this.setTongue(m, m.clone().lerp(S.p, a / S.d), 1.2, a); else if (a >= S.d && a < S.d + 0.22) { if (!S.hit) { S.hit = true; S.onHit?.(); } this.setTongue(m, S.p, 0.6, a); } else if (a >= S.d + 0.22) { const k = easeOut((a - S.d - 0.22) / 0.34), tip = S.p.clone().lerp(m, k); tip.y += Math.sin(k * Math.PI) * 5; this.setTongue(m, tip, 1.5 * (1 - k), a); T.pos.set(tip.x, tip.y - 1.1, tip.z); T.rx = k * 5; if (k > 0.97) { T.visible = false; T.pos.y = -60; S.onEat?.(); this.st = null; this.tongue.visible = this.tip.visible = false; this.openT = 0; } } }
    this.open = damp(this.open, this.openT, this.openT > this.open ? 22 : 9, dt); this.jaw.rotation.x = -this.open * 0.3; this.power = damp(this.power, this.powerT, this.powerT > this.power ? 16 : 9, dt);
    const heat = 0.12 + this.open * 2.4; this.throat.material.color.setRGB(3.2 * heat, 0.9 * heat, 0.15 * heat); this.furnace.intensity = this.open * 420;
    for (const e of this.eyes) { e.em.emissiveIntensity = this.power * 4.2 + 0.03; e.iris.rotation.z = this.power * 0.9 + Math.sin(t * 3) * 0.05; e.g.getWorldPosition(e.wp); const d = e.tgt.clone().sub(e.wp), L = d.length(), r = e.r || 3.2; const n = d.clone().normalize(); e.l.position.copy(e.wp).addScaledVector(n, 1.2); e.l.target.position.copy(e.tgt); e.l.angle = Math.atan(r / L) * 1.15; e.l.intensity = this.power * 330; e.beam.position.copy(e.wp); e.beam.lookAt(e.tgt); e.beam.scale.set(r * 1.02, r * 1.02, L * 1.04); e.beam.u.k.value = this.power * 0.85; e.beam.visible = this.power > 0.02; }
  }
}
