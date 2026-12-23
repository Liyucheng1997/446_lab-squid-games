// 灯笼人：以马灯为头、穿旧大衣的人。全场只用十来个 InstancedMesh，每个人的灯会真实照亮自己
import * as THREE from 'three';
import { Builder, surfaceMat } from './material.js';
import { rand, clamp, damp, seeded, lerp, TAU, v3, shuffle } from './util.js';

export const NAMES = '林晚秋 陈小满 周砚 许知南 沈阿福 顾青禾 何雨眠 方大器 宋折柳 梁九 唐果 赵铁生 白露 秦关 孟小鱼 苏木 韩冬 罗平安 叶知微 江渡 冯二喜 蒋南风 魏长庚 阮棠 谭松 石头 金穗 杜若 钱满仓 程雪 邵行舟 尹红豆 贺兰山 柳三变 袁禾 薛定 汪洋 季夏 章鱼 高远 田七 崔莺 段飞 米粒 乔木'.split(' ').map((n) => ({ 柳三变: '柳三月', 章鱼: '章渔', 崔莺: '崔迎' }[n] || n));

const COATS = [0x3b4654, 0x5a4a3a, 0x3d4a3c, 0x54343a, 0x46424e, 0x6a5b45, 0x2f3e46, 0x4d3b2f];
const FLAMES = [0xff8a2a, 0xffa040, 0xff7a20, 0xffb050, 0xff9436];

let GEO = null;
function geos() {
  if (GEO) return GEO;
  const T = { tint: 1, k: 'cloth', rough: 0.95 }, brass = { c: 0xa87b3a, rough: 0.32, metal: 0.95, mask: 0.8 }, iron = { c: 0x2a2b2e, rough: 0.45, metal: 0.8 }, leather = { c: 0x2a1c14, rough: 0.5, k: 'cloth' };
  // 躯干：双排扣大衣
  let b = new Builder();
  b.lathe([[0, 0.58], [0.09, 0.575], [0.17, 0.545], [0.215, 0.48], [0.225, 0.38], [0.205, 0.22], [0.185, 0.06], [0.19, 0], [0.19, -0.04]], { ...T, c: 0xe8e4de, s: [1, 1, 0.74] }, 30);
  b.add(new THREE.CylinderGeometry(0.205, 0.205, 0.062, 28, 1, true), { ...leather, p: [0, 0.03, 0], s: [1, 1, 0.76] });
  b.box(0.075, 0.075, 0.02, { ...brass, p: [0, 0.03, 0.156] });
  b.box(0.035, 0.035, 0.024, { ...leather, p: [0, 0.03, 0.158] });
  b.box(0.012, 0.44, 0.014, { ...T, c: 0x9a958e, p: [0.055, 0.27, 0.163], r: [0.04, 0, 0] });
  for (const y of [0.12, 0.23, 0.34, 0.44]) for (const x of [-0.045, 0.1]) b.cyl(0.014, 0.014, 0.014, { ...brass, p: [x, y, 0.166 - Math.abs(x) * 0.1], r: [Math.PI / 2, 0, 0] }, 10);
  for (const s of [1, -1]) { // 翻领、肩章、口袋
    b.box(0.09, 0.2, 0.022, { ...T, c: 0xb8b2aa, p: [s * 0.075, 0.46, 0.147], r: [-0.25, s * 0.25, s * 0.42] });
    b.box(0.12, 0.018, 0.075, { ...T, c: 0xa8a29a, p: [s * 0.175, 0.535, 0], r: [0, 0, -s * 0.42] });
    b.box(0.095, 0.03, 0.02, { ...T, c: 0xb0aaa2, p: [s * 0.125, 0.33, 0.142], r: [0, s * 0.35, 0] });
  }
  b.torus(0.1, 0.045, { ...T, c: 0xcac4bc, p: [0, 0.585, -0.005], r: [Math.PI / 2, 0, 0], s: [1.12, 0.95, 1.1] }, 10, 22);
  b.cyl(0.05, 0.06, 0.1, { ...iron, p: [0, 0.64, 0] }, 12);
  const strap = new THREE.TorusGeometry(0.29, 0.016, 5, 40); b.add(strap, { ...leather, p: [0, 0.27, 0], r: [0, 0, 0.75], s: [0.62, 1, 1] });
  const torso = b.geo();
  // 下摆
  b = new Builder();
  const sk = new THREE.CylinderGeometry(0.19, 0.3, 0.46, 30, 6, true), sp = sk.attributes.position;
  for (let i = 0; i < sp.count; i++) { const a = Math.atan2(sp.getX(i), sp.getZ(i)), f = 0.5 - sp.getY(i) / 0.46, w = 1 + Math.sin(a * 7) * 0.05 * f; sp.setX(i, sp.getX(i) * w); sp.setZ(i, sp.getZ(i) * w * 0.8); }
  sk.computeVertexNormals();
  b.add(sk, { ...T, c: 0xd8d4cc, p: [0, -0.21, 0] });
  b.torus(0.3, 0.012, { ...T, c: 0x8f8a82, p: [0, -0.435, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.8, 1] }, 6, 30);
  for (const s of [1, -1]) b.box(0.12, 0.05, 0.02, { ...T, c: 0xa8a29a, p: [s * 0.13, -0.12, 0.165], r: [-0.2, s * 0.45, 0] });
  const skirt = b.geo();
  // 手臂
  b = new Builder();
  b.add(new THREE.CapsuleGeometry(0.068, 0.2, 5, 14), { ...T, c: 0xe0dcd4, p: [0, -0.12, 0] });
  const uarm = b.geo();
  b = new Builder();
  b.lathe([[0.001, 0.06], [0.05, 0.045], [0.062, 0], [0.058, -0.12], [0.068, -0.21], [0.06, -0.215], [0.001, -0.21]], { ...T, c: 0xd8d4cc }, 16);
  b.cyl(0.071, 0.073, 0.05, { ...T, c: 0x9a958e, p: [0, -0.185, 0] }, 16);
  b.sph(0.046, { ...leather, p: [0, -0.255, 0.004], s: [0.8, 1.15, 1.05] }, 12, 10);
  for (let i = 0; i < 4; i++) b.add(new THREE.CapsuleGeometry(0.0125, 0.055, 3, 7), { ...leather, p: [0, -0.325 + Math.abs(i - 1.4) * 0.006, -0.032 + i * 0.022], r: [0.12 * (1.5 - i) * -1, 0, 0.1] });
  b.add(new THREE.CapsuleGeometry(0.014, 0.04, 3, 7), { ...leather, p: [0, -0.27, 0.055], r: [-0.7, 0, 0] });
  const farm = b.geo();
  // 腿和靴子
  b = new Builder(); b.add(new THREE.CapsuleGeometry(0.083, 0.27, 5, 14), { c: 0x2c2a2b, k: 'cloth', rough: 0.95, p: [0, -0.18, 0] });
  const thigh = b.geo();
  b = new Builder();
  b.lathe([[0.001, 0.06], [0.06, 0.045], [0.074, 0], [0.07, -0.14], [0.085, -0.19], [0.001, -0.19]], { c: 0x2c2a2b, k: 'cloth', rough: 0.95 }, 16);
  b.cyl(0.078, 0.07, 0.2, { ...leather, p: [0, -0.26, 0] }, 14); b.torus(0.077, 0.014, { ...leather, c: 0x1a110c, p: [0, -0.165, 0], r: [Math.PI / 2, 0, 0] }, 6, 16);
  b.sph(0.08, { ...leather, p: [0, -0.375, 0.05], s: [0.88, 0.62, 1.75] }, 16, 10);
  b.box(0.13, 0.03, 0.27, { c: 0x0f0b09, rough: 0.8, p: [0, -0.42, 0.045] }); b.box(0.12, 0.03, 0.08, { c: 0x0f0b09, rough: 0.8, p: [0, -0.435, -0.05] });
  for (let i = 0; i < 4; i++) b.box(0.075, 0.008, 0.01, { c: 0x6b5a46, p: [0, -0.23 - i * 0.034, 0.073 + (i > 2 ? 0.03 : 0)] });
  const shin = b.geo();
  // 马灯头
  b = new Builder();
  b.lathe([[0, 0], [0.12, 0], [0.135, 0.015], [0.135, 0.05], [0.12, 0.065], [0.085, 0.075], [0.075, 0.1], [0.05, 0.105], [0, 0.105]], brass, 30);
  b.cyl(0.028, 0.034, 0.05, { ...brass, p: [0, 0.12, 0] }, 12); b.box(0.02, 0.03, 0.006, { c: 0xffe0b0, emit: 0.6, p: [0, 0.145, 0] });
  b.lathe([[0.075, 0.355], [0.1, 0.35], [0.142, 0.372], [0.138, 0.388], [0.085, 0.41], [0.08, 0.45], [0.098, 0.455], [0.09, 0.475], [0.03, 0.5], [0, 0.502]], brass, 30);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box(0.02, 0.022, 0.012, { c: 0x120c06, rough: 0.9, p: [Math.sin(a) * 0.081, 0.43, Math.cos(a) * 0.081], r: [0, a, 0] }); }
  for (const s of [1, -1]) b.tube([[s * 0.11, 0.03, 0], [s * 0.172, 0.08, 0], [s * 0.178, 0.23, 0], [s * 0.168, 0.35, 0], [s * 0.09, 0.4, 0]], 0.0095, brass, 26, 8);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; b.tube([[Math.sin(a) * 0.085, 0.09, Math.cos(a) * 0.085], [Math.sin(a) * 0.137, 0.22, Math.cos(a) * 0.137], [Math.sin(a) * 0.09, 0.36, Math.cos(a) * 0.09]], 0.0045, iron, 16, 6); }
  b.torus(0.131, 0.0045, { ...iron, p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0] }, 6, 36); b.torus(0.126, 0.0045, { ...iron, p: [0, 0.275, 0], r: [Math.PI / 2, 0, 0] }, 6, 36);
  b.torus(0.125, 0.006, { ...iron, p: [0, 0.47, 0], r: [0, 0, 0] }, 6, 30, Math.PI);
  const headA = b.geo();
  // 方形站灯头
  b = new Builder();
  b.box(0.27, 0.05, 0.27, { ...iron, p: [0, 0.03, 0] }); b.box(0.22, 0.03, 0.22, { ...iron, p: [0, 0.07, 0] }); b.cyl(0.04, 0.05, 0.05, { ...brass, p: [0, 0.11, 0] }, 12);
  for (const x of [1, -1]) for (const z of [1, -1]) b.box(0.018, 0.28, 0.018, { ...iron, p: [x * 0.112, 0.22, z * 0.112] });
  for (const s of [1, -1]) { b.box(0.006, 0.28, 0.006, { ...iron, p: [s * 0.112, 0.22, 0] }); b.box(0.006, 0.28, 0.006, { ...iron, p: [0, 0.22, s * 0.112] }); b.box(0.006, 0.006, 0.22, { ...iron, p: [s * 0.112, 0.24, 0] }); b.box(0.22, 0.006, 0.006, { ...iron, p: [0, 0.24, s * 0.112] }); }
  b.add(new THREE.CylinderGeometry(0.06, 0.215, 0.1, 4), { ...iron, p: [0, 0.41, 0], r: [0, Math.PI / 4, 0], flat: true }); b.cyl(0.05, 0.055, 0.05, { ...iron, p: [0, 0.48, 0] }, 12); b.cyl(0.085, 0.085, 0.012, { ...iron, p: [0, 0.51, 0] }, 16);
  b.torus(0.06, 0.006, { ...brass, p: [0, 0.53, 0] }, 6, 20, Math.PI);
  const headB = b.geo();
  const glass = new THREE.LatheGeometry([[0.078, 0.1], [0.11, 0.14], [0.13, 0.21], [0.12, 0.29], [0.085, 0.35]].map((q) => new THREE.Vector2(...q)), 28);
  GEO = { torso, skirt, uarm, farm, thigh, shin, headA, headB, glass };
  for (const k in GEO) GEO[k].userData.keep = true;
  return GEO;
}

const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
const quad = () => { const g = new THREE.InstancedBufferGeometry(); const p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); return g; };
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const flameMat = () => new THREE.ShaderMaterial({ ...add, uniforms: { t: { value: 0 } },
  vertexShader: `attribute vec4 iPos; attribute vec4 iCol; attribute vec3 iVel; uniform float t; varying vec2 vUv; varying vec4 vC;
    void main(){ vUv=uv; vC=iCol; vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]); float s=iPos.w; float up=uv.y;
      vec3 p=iPos.xyz+r*position.x*.17*s+vec3(0.,(up*.27-.05)*s,0.); p+=vec3(-iVel.x,0.,-iVel.z)*up*up*.026; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader: `varying vec2 vUv; varying vec4 vC; uniform float t; ${NOISE}
    void main(){ float ph=vC.a*40.; vec2 u=vUv; u.x+=(ns(vec2(u.y*3.-t*4.,ph))-.5)*.35*u.y; float w=mix(.27,.02,pow(u.y,.8))*smoothstep(0.,.16,u.y); float d=abs(u.x-.5)/max(w,.001);
      float f=smoothstep(1.2,.1,d)*smoothstep(1.,.72,u.y); float core=smoothstep(.85,.0,d)*smoothstep(.75,.1,u.y);
      vec3 c=vC.rgb*f*2.6+vec3(1.,.82,.5)*core*2.6; c+=vec3(.1,.25,1.)*smoothstep(.2,.02,u.y)*f*.8; gl_FragColor=vec4(c*step(.001,vC.a+1.),1.);}` });
const glowMat = () => new THREE.ShaderMaterial({ ...add, uniforms: { t: { value: 0 } },
  vertexShader: `attribute vec4 iPos; attribute vec4 iCol; varying vec2 vUv; varying vec3 vC; uniform float t;
    void main(){ vUv=uv; float fl=.9+.1*sin(t*11.+iCol.a*50.)*sin(t*7.3+iCol.a*20.); vC=iCol.rgb*step(.01,iPos.w)*min(iPos.w,1.6)*fl; vec4 c=viewMatrix*vec4(iPos.xyz,1.); c.xy+=position.xy*1.5; c.z+=.12; gl_Position=projectionMatrix*c;}`,
  fragmentShader: 'varying vec2 vUv; varying vec3 vC; void main(){ float d=length(vUv-.5)*2.; float a=pow(max(0.,1.-d),3.); gl_FragColor=vec4(vC*a*.34,1.);}' });
const poolMat = () => new THREE.ShaderMaterial({ ...add, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { t: { value: 0 } },
  vertexShader: `attribute vec4 iPos; attribute vec4 iCol; attribute vec3 iVel; varying vec2 vUv; varying vec3 vC; uniform float t;
    void main(){ vUv=uv; float hgt=max(iPos.y-iVel.y,0.); float fl=.92+.08*sin(t*9.+iCol.a*50.); vC=iCol.rgb*min(iPos.w,1.8)*fl/(1.+max(hgt-1.6,0.)*.8); vec3 p=vec3(iPos.x+position.x*5.4,iVel.y+.02,iPos.z+position.y*5.4); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  fragmentShader: 'varying vec2 vUv; varying vec3 vC; void main(){ float d=length(vUv-.5)*2.; float a=max(0.,1.-d); a*=a; gl_FragColor=vec4(vC*vec3(1.,.95,.7)*a*.15*smoothstep(0.02,.2,d),1.);}' });
const shadeMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  vertexShader: 'attribute vec4 iPos; attribute vec3 iVel; varying vec2 vUv; varying float vA; void main(){ vUv=uv; float h=max(iPos.y-iVel.y-1.,0.); vA=1./(1.+h*h*.35); vec3 p=vec3(iPos.x+position.x*(1.1+h*.1),iVel.y+.012,iPos.z+position.y*(1.1+h*.1)); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader: 'varying vec2 vUv; varying float vA; void main(){ float d=length(vUv-.5)*2.; gl_FragColor=vec4(0.,0.,0.,.62*vA*smoothstep(1.,.1,d));}' });

const REST = { y: 0, lean: 0, roll: 0, tw: 0, tx: 0, hx: 0, hy: 0, hz: 0, la: 0.05, lz: 0.12, le: -0.2, ra: 0.05, rz: -0.12, re: -0.2, lh: 0, lk: 0, rh: 0, rk: 0, lhz: 0.03, rhz: -0.03, sk: 0 };
const KEYS = Object.keys(REST);
const M = () => new THREE.Matrix4();
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = v3(), _one = v3(1, 1, 1), _s = v3(), _w = v3();
const mk = (m, x, y, z, rx, ry, rz) => m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _one);

export class Crowd {
  constructor(scene, n, opt = {}) {
    const G = geos(); this.scene = scene; this.n = n; this.fx = opt.fx; this.people = [];
    const grp = (this.group = new THREE.Group()); scene.add(grp);
    this.mat = surfaceMat({ people: true, double: true });
    this.iLamp = new Float32Array(n * 2 * 4); this.iLampCol = new Float32Array(n * 2 * 3);
    const inst = (g, cnt) => {
      const geo = new THREE.BufferGeometry(); for (const k in g.attributes) geo.setAttribute(k, g.attributes[k]);
      const mul = cnt / n;
      const la = new THREE.InstancedBufferAttribute(new Float32Array(cnt * 4), 4), lc = new THREE.InstancedBufferAttribute(new Float32Array(cnt * 3), 3);
      la.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iLamp', la); geo.setAttribute('iLampCol', lc);
      const m = new THREE.InstancedMesh(geo, this.mat, cnt); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
      m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grp.add(m); m.mul = mul; m.la = la; m.lc = lc; return m;
    };
    this.I = { torso: inst(G.torso, n), skirt: inst(G.skirt, n), headA: inst(G.headA, n), headB: inst(G.headB, n), uarm: inst(G.uarm, n * 2), farm: inst(G.farm, n * 2), thigh: inst(G.thigh, n * 2), shin: inst(G.shin, n * 2) };
    this.glass = new THREE.InstancedMesh(G.glass, new THREE.MeshStandardMaterial({ color: 0xfff2dd, transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0.1, side: 2, depthWrite: false }), n);
    this.glass.frustumCulled = false; grp.add(this.glass);
    const at = (k, s) => (this[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage)); at('iPos', 4); at('iCol', 4); at('iVel', 3);
    this.sprites = [[shadeMat(), 1], [poolMat(), 2], [glowMat(), 6], [flameMat(), 7]].map(([mat, ro]) => {
      const g = quad(); g.setAttribute('iPos', this.iPos); g.setAttribute('iCol', this.iCol); g.setAttribute('iVel', this.iVel); g.instanceCount = n;
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = ro; grp.add(m); return m;
    });
    const names = shuffle(NAMES);
    for (let i = 0; i < n; i++) this.people.push(this.make(i, i === 0 && !opt.noPlayer, names[i - 1] || names[i % names.length]));
    this.tmp = { root: M(), hip: M(), tor: M(), a: M(), b: M(), s: M() };
    if (!opt.noPlayer) this.initScarf();
    if (opt.light) { this.pl = new THREE.PointLight(0xffa050, 0, 10, 1.7); scene.add(this.pl); }
  }
  make(i, player, name) {
    const r = seeded(i * 7919 + Math.floor(Math.random() * 1e6));
    const p = {
      i, player, name: player ? '你' : name, pos: v3(), yaw: 0, vel: v3(), mode: 'idle', alive: true, lit: 1, light: 1, groundY: 0, visible: true,
      scale: player ? 1 : 0.93 + r() * 0.14, ph: r() * TAU, stride: r() * 9, speed: 0, fear: 0, headB: !player && r() < 0.42, t: 0,
      coat: new THREE.Color(player ? 0x9c2a1e : COATS[Math.floor(r() * COATS.length)]), flame: new THREE.Color(player ? 0xffb347 : FLAMES[Math.floor(r() * FLAMES.length)]), pose: { ...REST }, lamp: v3(), spin: v3(), rx: 0, rz: 0,
    };
    if (!player) p.coat.offsetHSL((r() - 0.5) * 0.04, (r() - 0.5) * 0.1, (r() - 0.5) * 0.06);
    const I = this.I; for (const k of ['torso', 'skirt', 'headA', 'headB']) I[k].setColorAt(i, p.coat);
    for (const k of ['uarm', 'farm', 'thigh', 'shin']) { I[k].setColorAt(i * 2, p.coat); I[k].setColorAt(i * 2 + 1, p.coat); }
    return p;
  }
  // 熄灯
  kill(p, mode = 'dead') {
    if (!p.alive) return; p.alive = false; p.mode = mode; p.t = 0;
    this.fx?.smoke(p.lamp, 14, 0.5); this.fx?.sparks(p.lamp, 26, 0xffa040, 4);
  }
  initScarf() {
    const N = 11, g = new THREE.BufferGeometry(); this.sc = { N, p: [], o: [] };
    for (let i = 0; i < N; i++) { this.sc.p.push(v3()); this.sc.o.push(v3()); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    const ix = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    this.scarf = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc81e14, emissive: 0x7a0e06, emissiveIntensity: 0.5, roughness: 0.9, side: 2 })); this.scarf.frustumCulled = false; this.scarf.castShadow = true; this.group.add(this.scarf); this.scReset = true;
  }
  simScarf(P, dt, t) {
    const { N, p, o } = this.sc, m = this.tmp.sc; if (!m) return;
    const root = _w.set(0.06, 0.57, -0.1).applyMatrix4(m), L = 0.095;
    if (this.scReset || p[0].distanceTo(root) > 3) { for (let i = 0; i < N; i++) { p[i].copy(root); p[i].y -= i * L; o[i].copy(p[i]); } this.scReset = false; }
    p[0].copy(root); const d = Math.min(dt, 0.033);
    for (let i = 1; i < N; i++) {
      const vx = (p[i].x - o[i].x) * 0.93, vy = (p[i].y - o[i].y) * 0.93, vz = (p[i].z - o[i].z) * 0.93; o[i].copy(p[i]);
      p[i].x += vx + Math.sin(t * 5 + i * 0.7) * 1.5 * d * d; p[i].y += vy - 7 * d * d; p[i].z += vz + Math.cos(t * 4.1 + i * 0.6) * 1.5 * d * d;
      p[i].x -= Math.sin(P.yaw) * 1.6 * d * d; p[i].z -= Math.cos(P.yaw) * 1.6 * d * d;
    }
    for (let k = 0; k < 5; k++) for (let i = 1; i < N; i++) {
      const a = p[i - 1], b = p[i], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1e-4, f = (l - L) / l;
      if (i === 1) { b.x -= dx * f; b.y -= dy * f; b.z -= dz * f; } else { a.x += dx * f * 0.5; a.y += dy * f * 0.5; a.z += dz * f * 0.5; b.x -= dx * f * 0.5; b.y -= dy * f * 0.5; b.z -= dz * f * 0.5; }
      if (b.y < P.groundY + 0.03) b.y = P.groundY + 0.03;
    }
    const A = this.scarf.geometry.attributes.position, c = Math.cos(P.yaw), s = -Math.sin(P.yaw);
    for (let i = 0; i < N; i++) { const w = 0.05 - i * 0.0012 + Math.sin(i * 1.3 + t * 6) * 0.007; A.setXYZ(i * 2, p[i].x + c * w, p[i].y, p[i].z + s * w); A.setXYZ(i * 2 + 1, p[i].x - c * w, p[i].y, p[i].z - s * w); }
    A.needsUpdate = true; this.scarf.geometry.computeVertexNormals();
  }
  poseOf(p, t, dt) {
    const o = { ...REST }, ph = p.ph; let k = 12; const br = Math.sin(t * 1.7 + ph);
    switch (p.mode) {
      case 'idle': o.y = br * 0.006; o.tx = 0.02 + br * 0.012; o.hy = Math.sin(t * 0.6 + ph) * 0.3; o.hx = Math.sin(t * 0.43 + ph) * 0.08; o.la += br * 0.02; o.ra += br * 0.02; k = 7; break;
      case 'run': {
        const a = p.stride, s = Math.sin(a), c = Math.cos(a), f = clamp(p.speed / 5.5, 0.25, 1.25);
        o.lh = -s * 0.95 * f - 0.12; o.rh = s * 0.95 * f - 0.12; o.lk = Math.max(0, -c) * 1.5 * f + 0.12; o.rk = Math.max(0, c) * 1.5 * f + 0.12;
        o.la = s * 1.05 * f; o.ra = -s * 1.05 * f; o.le = -1.35 * f - 0.1; o.re = -1.35 * f - 0.1; o.y = Math.abs(c) * 0.075 * f - 0.05; o.lean = 0.24 * f; o.tw = -s * 0.16 * f; o.hx = -0.12 * f; o.hz = s * 0.05; o.sk = 0.45 * f; k = 26; break;
      }
      case 'freeze': { Object.assign(o, p.pose); o.roll = (p.sway || 0) * 0.3; o.lz = 0.35 + Math.abs(p.sway || 0) * 0.9; o.rz = -0.35 - Math.abs(p.sway || 0) * 0.9; o.hz = -(p.sway || 0) * 0.25; k = 9; break; }
      case 'sneak': { const a = p.stride, s = Math.sin(a), c = Math.cos(a); o.y = -0.13; o.lh = -s * 0.5 - 0.55; o.rh = s * 0.5 - 0.55; o.lk = 0.85 + Math.max(0, -c) * 0.5; o.rk = 0.85 + Math.max(0, c) * 0.5; o.lean = 0.4; o.hx = -0.25; o.la = -0.5; o.ra = -0.5; o.le = o.re = -1.1; break; }
      case 'jump': o.lh = -0.95; o.rh = -0.35; o.lk = 1.35; o.rk = 0.95; o.la = -0.9; o.ra = 0.6; o.lz = 0.9; o.rz = -0.9; o.le = o.re = -0.6; o.lean = 0.1; o.sk = -0.35; k = 20; break;
      case 'duck': o.y = -0.42; o.lh = -1.75; o.rh = -1.5; o.lk = 2.25; o.rk = 2.1; o.lean = 0.55; o.tx = 0.45; o.hx = 0.2; o.la = -1.4; o.ra = -1.4; o.le = o.re = -1.7; k = 24; break;
      case 'chain': { const a = p.stride, s = Math.sin(a), c = Math.cos(a), f = clamp(p.speed / 5, 0.05, 1.1); o.lh = -s * 0.8 * f - 0.15; o.rh = s * 0.8 * f - 0.15; o.lk = Math.max(0, -c) * 1.2 * f + 0.25; o.rk = Math.max(0, c) * 1.2 * f + 0.25; o.y = -0.05 + Math.abs(c) * 0.05 * f; o.la = o.ra = -1.25; o.le = o.re = -0.3; o.lz = 0.02; o.rz = -0.02; o.lean = 0.16; o.hx = -0.2; o.sk = 0.2 * f; k = 18; break; }
      case 'hen': { const a = p.stride, s = Math.sin(a), c = Math.cos(a), f = clamp(p.speed / 5, 0.1, 1); o.lh = -s * 0.7 * f - 0.2; o.rh = s * 0.7 * f - 0.2; o.lk = Math.max(0, -c) * f + 0.35; o.rk = Math.max(0, c) * f + 0.35; o.y = -0.08; o.lz = 1.45 + Math.sin(t * 5) * 0.12; o.rz = -o.lz; o.la = o.ra = -0.25; o.le = o.re = -0.15; o.lean = 0.2; o.hx = -0.45; k = 16; break; }
      case 'fly': { const w = t * 13 + ph; o.la = Math.sin(w) * 1.6 - 1; o.ra = Math.cos(w * 1.1) * 1.6 - 1; o.lz = 1.2; o.rz = -1.2; o.lh = Math.sin(w * 0.8); o.rh = -Math.sin(w * 0.9); o.lk = 0.7; o.rk = 0.9; k = 14; break; }
      case 'dead': { const q = clamp(p.t * 1.5); o.y = -0.42 * Math.min(1, q * 1.6); o.lk = 1.9 * Math.min(1, q * 2); o.rk = 2.0 * Math.min(1, q * 2); o.lh = -0.5; o.rh = -0.35; o.tx = q * 0.8; o.hx = 0.6; o.la = 0.3; o.ra = 0.3; o.le = o.re = -0.1; if (q > 0.55) { o.lean = 1.15; o.y = -0.68; o.lh = 0.1; o.rh = -0.15; o.lk = 0.5; o.rk = 0.3; } k = 7; break; }
      case 'cheer': o.la = o.ra = -2.8; o.lz = 0.3 + Math.sin(t * 8 + ph) * 0.12; o.rz = -o.lz; o.le = o.re = -0.2; o.y = Math.abs(Math.sin(t * 5 + ph)) * 0.05; o.hx = -0.25; break;
      case 'offer': o.la = o.ra = -1.35; o.le = o.re = -0.35; o.lean = 0.12; o.hx = 0.15; k = 5; break;
      case 'kneel': o.y = -0.44; o.lh = -1.3; o.lk = 1.75; o.rh = 0.15; o.rk = 1.55; o.tx = 0.35; o.hx = 0.45; o.la = -0.5; o.le = -0.9; k = 6; break;
    }
    if (p.fear > 0.05 && p.alive) { const f = p.fear, w = t * 31 + ph; o.roll += Math.sin(w) * 0.012 * f; o.hy += Math.sin(w * 1.3) * 0.03 * f; o.tx += 0.08 * f; }
    if (p.lookYaw != null) o.hy = clamp(p.lookYaw, -1.2, 1.2);
    const c = p.pose, f = 1 - Math.exp(-dt * k); for (const q of KEYS) c[q] += (o[q] - c[q]) * f;
    return c;
  }
  update(dt, t) {
    const { I, tmp: T } = this, { iPos, iCol, iVel } = this;
    for (const p of this.people) {
      const i = p.i; p.t += dt; p.stride += p.speed * dt * (p.speed < 3 ? 2.4 : 1.85);
      if (p.mode === 'fly') { p.vel.y -= 18 * dt; p.pos.addScaledVector(p.vel, dt); p.rx += p.spin.x * dt; p.rz += p.spin.z * dt; }
      if (!p.alive) p.lit = Math.max(0, p.lit - dt * 5);
      if (this.isolate) this.isolate(p);
      const c = this.poseOf(p, t, dt), s = p.visible ? p.scale : 0.0001;
      T.root.compose(p.pos, _q.setFromEuler(_e.set(p.rx, p.yaw, p.rz, 'YXZ')), _s.setScalar(s)); _e.order = 'XYZ';
      T.hip.multiplyMatrices(T.root, mk(T.a, 0, 0.875 + c.y, 0, c.lean, 0, c.roll));
      T.tor.multiplyMatrices(T.hip, mk(T.a, 0, 0, 0, c.tx, c.tw, 0));
      I.torso.setMatrixAt(i, T.tor);
      if (p.player) { T.sc ||= M(); T.sc.copy(T.tor); }
      T.a.multiplyMatrices(T.hip, mk(T.b, 0, 0.02, 0, c.sk * 0.5 + (c.lh + c.rh) * 0.22 - c.lean * 0.5, 0, 0)); I.skirt.setMatrixAt(i, T.a);
      T.a.multiplyMatrices(T.tor, mk(T.b, 0, 0.665, 0, c.hx, c.hy, c.hz)); T.s.makeScale(0, 0, 0);
      I.headA.setMatrixAt(i, p.headB ? T.s : T.a); I.headB.setMatrixAt(i, p.headB ? T.a : T.s); this.glass.setMatrixAt(i, p.headB ? T.s : T.a);
      p.lamp.set(0, 0.2, 0).applyMatrix4(T.a);
      for (let k = 0; k < 2; k++) {
        const L = k === 0, sx = L ? 1 : -1, j = i * 2 + k;
        T.a.multiplyMatrices(T.tor, mk(T.b, sx * 0.235, 0.47, 0, L ? c.la : c.ra, 0, L ? c.lz : c.rz)); I.uarm.setMatrixAt(j, T.a);
        T.a.multiply(mk(T.b, 0, -0.27, 0, L ? c.le : c.re, 0, 0)); I.farm.setMatrixAt(j, T.a);
        T.a.multiplyMatrices(T.hip, mk(T.b, sx * 0.095, -0.02, 0, (L ? c.lh : c.rh) - c.lean, 0, L ? c.lhz : c.rhz)); I.thigh.setMatrixAt(j, T.a);
        T.a.multiply(mk(T.b, 0, -0.4, 0, L ? c.lk : c.rk, 0, 0)); I.shin.setMatrixAt(j, T.a);
      }
      const fl = p.lit * p.light * (1 - p.fear * 0.35 * (0.5 + 0.5 * Math.sin(t * 23 + p.ph) * Math.sin(t * 17.3))) * (p.visible ? 1 : 0);
      iPos.setXYZW(i, p.lamp.x, p.lamp.y, p.lamp.z, fl); iCol.setXYZW(i, p.flame.r, p.flame.g, p.flame.b, (i * 0.618) % 1);
      iVel.setXYZ(i, p.vel.x, p.visible ? p.groundY : -999, p.vel.z);
      for (const k in I) { const m = I[k], q = m.mul === 2 ? i * 2 : i; for (let j = 0; j < m.mul; j++) { m.la.setXYZW(q + j, p.lamp.x, p.lamp.y, p.lamp.z, fl * 0.55); m.lc.setXYZ(q + j, p.flame.r, p.flame.g, p.flame.b); } }
    }
    for (const k in I) { I[k].instanceMatrix.needsUpdate = true; I[k].la.needsUpdate = true; I[k].lc.needsUpdate = true; }
    this.glass.instanceMatrix.needsUpdate = true; iPos.needsUpdate = iCol.needsUpdate = iVel.needsUpdate = true;
    for (const m of this.sprites) if (m.material.uniforms.t) m.material.uniforms.t.value = t % 500;
    if (this.pl) { const P = this.people[0]; this.pl.position.copy(P.lamp); this.pl.position.y += 0.35; this.pl.intensity = P.visible ? 9 * P.lit * P.light : 0; }
    if (this.scarf) { const P = this.people[0]; this.scarf.visible = P.visible; if (dt > 0) this.simScarf(P, dt, t); }
  }
  get aliveCount() { return this.people.filter((p) => p.alive).length; }
}
export { NOISE };
