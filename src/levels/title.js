import * as THREE from 'three';
import { Builder, surfaceMat } from '../material.js';
import { makeSky, makeMist, makePuddles, FX } from '../fx.js';
import { Crowd } from '../people.js';
import { school, tree, grass, groundMesh, moonLight, fence, desk, slide } from '../props.js';
import { FrogModel } from './frogmodel.js';
import { rand, v3, damp } from '../util.js';
export class Title {
  constructor(ctx) {
    this.ctx = ctx; const s = (this.scene = new THREE.Scene()); this.grade = { exp: 1.15, sat: 0.95, lift: [0.004, 0.012, 0.022], gain: [1.04, 1, 0.95], bloom: 0.6 }; s.fog = new THREE.FogExp2(0x0c1826, 0.0135);
    ctx.eng.env(s, { sky: 0x0d1c30, panels: [[-8, 9, -12, 5, 5, 0xbcd4ff, 6], [9, 3, 6, 6, 3, 0xff8a3a, 1.2]] }); this.sky = makeSky({ moon: [-0.34, 0.34, -0.8], moonSize: 1.5 }); s.add(this.sky); s.add(new THREE.HemisphereLight(0x38506e, 0x120d0a, 0.7)); moonLight(s, { pos: [-26, 36, -44], k: 2.2, size: 34, target: [0, 0, -6] });
    const b = new Builder(0.5); school(b, 8, -58, { lit: 0.12 }); tree(b, -15, -14, 17, 11); tree(b, 21, -24, 20, 4); tree(b, -26, -34, 19, 9); fence(b, -46, -44, -16, -44); slide(b, -10.5, -5, 0.8); desk(b, 7, 0, 3.5, 0.4); desk(b, 8.6, 0.2, 2.6, 1.9, 1.4); s.add(b.mesh(surfaceMat())); s.add(groundMesh(260, 220)); this.pud = makePuddles(ctx.eng, 90, 90, { fog: 0.02 }); this.pud.position.z = -15; s.add(this.pud);
    this.gr = grass(1500, () => [rand(-34, 34), rand(-42, 9)]); s.add(this.gr); this.mist = makeMist(40, [40, -46, 6], 0x7f9cc0, 0.1); s.add(this.mist); this.fx = new FX(s);
    this.frog = new FrogModel(s); this.frog.root.position.set(6, 0, -30); this.frog.turn.rotation.y = -0.28; this.crowd = new Crowd(s, 34, { fx: this.fx, light: 1 });
    this.crowd.people.forEach((p, i) => { if (!i) { p.pos.set(1.7, 0, 4.4); p.yaw = Math.PI - 0.35; } else { const r = Math.floor((i - 1) / 3), c = (i - 1) % 3; p.pos.set(2.4 + c * 1.5 + rand(-0.3, 0.3) - r * 0.12, 0, 1 - r * 1.75 + rand(-0.4, 0.4)); p.yaw = Math.PI + rand(-0.25, 0.25); } p.fear = 0.15; });
    const g = this.frog.eyes; g[0].r = g[1].r = 2.4;
  }
  start() {}
  update(dt, t) {
    const F = this.frog, c = t % 13, on = c > 7 && c < 11.5; F.powerT = on ? 0.75 : 0.06; F.openT = on ? 0.12 : 0; F.eyes.forEach((e, i) => e.tgt.set(3 + Math.sin(t * 0.5 + i * 2.4) * 7, 0, -9 + Math.cos(t * 0.4 + i) * 6)); F.key.rotation.z += dt * (on ? 0 : 0.7);
    if (Math.random() < dt * 9) this.fx.ember(v3(rand(-6, 9), 0.6, rand(-12, 4)), 1); F.update(dt, t); this.crowd.update(dt, t); this.fx.update(dt); this.sky.update(t); this.mist.update(t); this.gr.update(t); this.pud.update(t);
    this.ctx.camTo(v3(-0.4 + Math.sin(t * 0.13) * 0.9, 1.75 + Math.sin(t * 0.17) * 0.2, 9.4 + Math.cos(t * 0.11) * 0.6), v3(-0.6, 4.1, -14), 1.5, dt);
  }
}
