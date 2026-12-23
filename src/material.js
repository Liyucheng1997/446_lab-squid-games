// 程序化材质：8 种表面烘焙进一张贴图数组，三平面投影，整个场景共用一个材质
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, smooth, lerp } from './util.js';

export const K = { paint: 0, concrete: 1, brick: 2, plank: 3, plaster: 4, cloth: 5, dirt: 6, tile: 7 };

const S = 512;
const HT = new Float32Array(65536);
{ let s = 1234567; for (let i = 0; i < 65536; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; HT[i] = ((s >>> 8) & 0xffff) / 65535; } }
const h2 = (x, y, s) => HT[(x * 7919 + y * 104729 + s * 31337) & 65535];
function vn(u, v, per, s) { // 可无缝平铺的值噪声
  const x = u * per, y = v * per, xi = Math.floor(x), yi = Math.floor(y);
  let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % per) + per) % per, y0 = ((yi % per) + per) % per, x1 = (x0 + 1) % per, y1 = (y0 + 1) % per;
  const a = h2(x0, y0, s), b = h2(x1, y0, s), c = h2(x0, y1, s), d = h2(x1, y1, s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const fbm = (u, v, per, oct, s) => { let r = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { r += a * vn(u, v, per << i, s + i); n += a; a *= 0.5; } return r / n; };
const ridge = (u, v, per, s) => 1 - Math.abs(fbm(u, v, per, 3, s) * 2 - 1);

// 每层返回 [高度, 明暗, 次要颜色遮罩]
const LAYERS = [
  (u, v) => { // 掉漆铁皮
    const n = fbm(u, v, 6, 5, 1), chip = smooth(0.6, 0.66, n), sc = smooth(0.8, 0.95, vn(u, v, 200, 9)) * 0.4;
    return [0.5 - chip * 0.35 + fbm(u, v, 40, 2, 3) * 0.05, 0.93 + fbm(u, v, 4, 3, 5) * 0.2 - sc * 0.25, Math.max(chip, sc * 0.5) * (0.6 + 0.4 * vn(u, v, 60, 2))];
  },
  (u, v) => { // 混凝土
    const p = smooth(0.8, 0.94, vn(u, v, 90, 22)) * vn(u, v, 9, 25), n = fbm(u, v, 5, 6, 23), sp = fbm(u, v, 64, 2, 24), st = smooth(0.5, 0.75, fbm(u, v, 3, 5, 27));
    return [n * 0.45 + sp * 0.12 - p * 0.3, 0.62 + n * 0.55 + sp * 0.22 - p * 0.2, st * 0.55 + p * 0.3];
  },
  (u, v) => { // 砖
    const row = Math.floor(v * 16), uu = u * 8 + (row % 2) * 0.5, col = Math.floor(uu) % 8, fx = uu - Math.floor(uu), fy = v * 16 - row;
    const w = fbm(u, v, 24, 3, 31) * 0.05, e = Math.min(smooth(0.02 + w, 0.09 + w, Math.min(fx, 1 - fx)), smooth(0.05 + w, 0.17 + w, Math.min(fy, 1 - fy)));
    const id = h2(col, row, 33);
    return [e * (0.7 + id * 0.25) + fbm(u, v, 30, 4, 34) * 0.25, 0.62 + id * 0.55 + fbm(u, v, 20, 3, 35) * 0.25, 1 - e];
  },
  (u, v) => { // 木板
    const row = Math.floor(v * 8), fy = v * 8 - row, id = h2(row, 3, 41), e = smooth(0.015, 0.07, Math.min(fy, 1 - fy));
    const jx = (u + id) % 1, j = smooth(0, 0.004, Math.abs(jx - 0.5)), g = fbm(u, v * 1, 4, 2, 42 + row) * 0.6 + vn(u * 1, v, 128, 43) * 0.25 + Math.sin((v * 160 + fbm(u, v, 4, 3, 44) * 14)) * 0.12;
    return [e * j * 0.8 + g * 0.35, 0.6 + id * 0.4 + g * 0.3, 1 - e * j];
  },
  (u, v) => { // 剥落的灰泥
    const n = fbm(u, v, 4, 6, 51), p = smooth(0.61, 0.64, n), row = Math.floor(v * 16), uu = u * 8 + (row % 2) * 0.5, fx = uu - Math.floor(uu), fy = v * 16 - row;
    const b = smooth(0.02, 0.09, Math.min(fx, 1 - fx)) * smooth(0.05, 0.17, Math.min(fy, 1 - fy));
    return [lerp(0.9 + fbm(u, v, 30, 3, 52) * 0.1, 0.15 + b * 0.3, p), 0.78 + fbm(u, v, 3, 4, 53) * 0.42 - p * 0.15 * (1 - b), p * (0.45 + 0.55 * b)];
  },
  (u, v) => { // 粗呢布
    const wv = Math.sin(u * S * 0.8) * Math.sin(v * S * 0.8), n = fbm(u, v, 10, 4, 61);
    return [wv * 0.25 + n * 0.5, 0.72 + n * 0.5 + wv * 0.08, smooth(0.62, 0.8, fbm(u, v, 5, 4, 63)) * 0.5];
  },
  (u, v) => { // 泥地碎石
    const n = fbm(u, v, 5, 6, 71), st = smooth(0.7, 0.86, vn(u, v, 48, 72)), st2 = smooth(0.74, 0.9, vn(u, v, 96, 73));
    return [n * 0.8 + st * 0.4 + st2 * 0.25, 0.62 + n * 0.6 + st * 0.3, smooth(0.5, 0.72, fbm(u, v, 3, 5, 74))];
  },
  (u, v) => { // 地砖
    const cx = Math.floor(u * 4), cy = Math.floor(v * 4), fx = u * 4 - cx, fy = v * 4 - cy, e = smooth(0.008, 0.03, Math.min(fx, 1 - fx, fy, 1 - fy));
    const id = h2(cx, cy, 81), n = fbm(u, v, 6, 5, 82), c = smooth(0.6, 0.72, n);
    return [e * (0.8 + id * 0.15) + n * 0.12, 0.66 + id * 0.35 + fbm(u, v, 8, 4, 83) * 0.35 - c * 0.12, Math.max(1 - e, c * 0.45)];
  },
];
const BUMP = [3, 4, 6, 4, 5, 2.2, 6, 5];
const SCALE = [0.28, 0.24, 0.5, 0.42, 0.26, 1.8, 0.2, 0.5]; // 每米重复次数
const MASKCOL = [0x47200e, 0x2b2e24, 0x5e564b, 0x120b07, 0x6e3c2c, 0x1c1814, 0x15120f, 0x191715];

let texArray = null;
export function bakeSurfaces(onStep) {
  const data = new Uint8Array(S * S * 4 * LAYERS.length);
  const H = new Float32Array(S * S);
  let L = 0;
  return new Promise((done) => {
    const one = () => {
      const fn = LAYERS[L], off = L * S * S * 4;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const r = fn(x / S, y / S), i = y * S + x;
        H[i] = r[0]; data[off + i * 4 + 2] = clamp(r[1] * 0.5) * 255; data[off + i * 4 + 3] = clamp(r[2]) * 255;
      }
      const B = BUMP[L] * 0.5;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const i = y * S + x, dx = H[y * S + ((x + 1) % S)] - H[y * S + ((x + S - 1) % S)], dy = H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x];
        data[off + i * 4] = clamp(0.5 - dx * B) * 255; data[off + i * 4 + 1] = clamp(0.5 - dy * B) * 255;
      }
      onStep?.(++L / LAYERS.length);
      if (L < LAYERS.length) return setTimeout(one, 0);
      texArray = new THREE.DataArrayTexture(data, S, S, LAYERS.length);
      texArray.wrapS = texArray.wrapT = THREE.RepeatWrapping;
      texArray.minFilter = THREE.LinearMipmapLinearFilter; texArray.magFilter = THREE.LinearFilter;
      texArray.generateMipmaps = true; texArray.anisotropy = 8; texArray.needsUpdate = true;
      done();
    };
    one();
  });
}

const glArr = (a) => a.map((x) => x.toFixed(3)).join(',');
const maskGL = () => MASKCOL.map((c) => { const k = new THREE.Color(c); return `vec3(${glArr([k.r, k.g, k.b])})`; }).join(',');

// opt.people: 每个实例带自己的灯光；opt.wet: 地面积水遮罩
export function surfaceMat(opt = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: opt.double ? THREE.DoubleSide : THREE.FrontSide });
  m.userData.uni = { uSurf: { value: texArray }, uWet: { value: opt.wet || 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, m.userData.uni);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aSurf; attribute float aKind; varying vec4 vSurf; flat varying float vKind; varying vec3 vOP; varying vec3 vON; varying mat3 vO2V;
        ${opt.people ? 'attribute vec4 iLamp; attribute vec3 iLampCol; varying vec4 vLamp; varying vec3 vLampCol; varying vec3 vWP;' : ''}`)
      .replace('#include <color_vertex>', `vColor = color;
        #ifdef USE_INSTANCING_COLOR
        vColor = mix(color, color * instanceColor, aSurf.z);
        #endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSurf = aSurf; vKind = aKind; vOP = position; vON = normal; mat3 o2v = normalMatrix;
        #ifdef USE_INSTANCING
        o2v = normalMatrix * mat3(instanceMatrix);
        #endif
        vO2V = o2v;
        ${opt.people ? 'vWP = (modelMatrix * instanceMatrix * vec4(position,1.)).xyz; vLamp = iLamp; vLampCol = iLampCol;' : ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray; uniform sampler2DArray uSurf; uniform float uWet;
        varying vec4 vSurf; flat varying float vKind; varying vec3 vOP; varying vec3 vON; varying mat3 vO2V;
        ${opt.people ? 'varying vec4 vLamp; varying vec3 vLampCol; varying vec3 vWP;' : ''}
        const float KS[8] = float[8](${glArr(SCALE)}); const vec3 KM[8] = vec3[8](${maskGL()}); vec4 gT; vec3 gN; float gWet;`)
      .replace('#include <color_fragment>', `
        { int k = int(vKind + .5); float sc = KS[k]; vec3 w = pow(abs(normalize(vON)), vec3(6.)); w /= w.x + w.y + w.z; vec3 q = vOP * sc;
          vec4 tx = texture(uSurf, vec3(q.zy, vKind)), ty = texture(uSurf, vec3(q.xz, vKind)), tz = texture(uSurf, vec3(q.xy, vKind));
          gT = tx * w.x + ty * w.y + tz * w.z;
          gN = vec3(0., tx.y - .5, tx.x - .5) * w.x + vec3(ty.x - .5, 0., ty.y - .5) * w.y + vec3(tz.xy - .5, 0.) * w.z;
          gWet = 0.;
          if (uWet > 0.) { float p = texture(uSurf, vec3(vOP.xz * .017, 1.)).z; gWet = smoothstep(.5, .56, p) * uWet; gN *= 1. - gWet; }
          vec3 base = vColor * gT.z * 2.;
          diffuseColor.rgb = mix(base, KM[k] * (.5 + gT.z), gT.w * vSurf.w);
          diffuseColor.rgb *= 1. - gWet * .55;
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(vSurf.x + (gT.z - .5) * .25, .92, gT.w * vSurf.w * .7), .05, 1.); roughnessFactor = mix(roughnessFactor, .06, gWet);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(vSurf.y, 0., 1.) * (1. - gT.w * vSurf.w * .8);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (vO2V * gN) * 1.5 * (gl_FrontFacing ? 1. : -1.));')
      .replace('#include <emissivemap_fragment>', `
        if (vSurf.y > 1.5) totalEmissiveRadiance += vColor * (vSurf.y - 1.5);
        ${opt.people ? `{ vec3 L = vLamp.xyz - vWP; float d2 = dot(L, L); vec3 vl = normalize((viewMatrix * vec4(L, 0.)).xyz);
          float nl = max(dot(normal, vl) * .8 + .2, 0.); totalEmissiveRadiance += diffuseColor.rgb * vLampCol * vLamp.w * nl / (d2 * 2.2 + .12); }` : ''}`);
  };
  m.customProgramCacheKey = () => 'surf' + (opt.people ? 'p' : '');
  return m;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3();
const _c = new THREE.Color();
// 把很多零件合并成一个网格。每个零件自带颜色 / 粗糙度 / 金属度 / 表面种类
export class Builder {
  constructor(ao = 0) { this.parts = []; this.ao = ao; this.base = null; }
  add(geo, o = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const { p = [0, 0, 0], r = [0, 0, 0], s = 1, c = 0xffffff, rough = 0.8, metal = 0, tint = 0, mask = 1, emit = 0, k = 'paint', colorFn, flat } = o;
    if (flat) g.computeVertexNormals();
    _e.set(r[0], r[1], r[2]); _q.setFromEuler(_e); _p.fromArray(p); Array.isArray(s) ? _s.fromArray(s) : _s.setScalar(s);
    _m.compose(_p, _q, _s); g.applyMatrix4(_m); if (this.base) g.applyMatrix4(this.base);
    const pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
    const col = new Float32Array(n * 3), sf = new Float32Array(n * 4), kd = new Float32Array(n).fill(K[k]);
    _c.set(c); const cr = _c.r, cg = _c.g, cb = _c.b;
    for (let i = 0; i < n; i++) {
      let R = cr, G = cg, B = cb;
      _p.fromBufferAttribute(pos, i);
      if (colorFn) { _n.fromBufferAttribute(nor, i); const f = colorFn(_p, _n); if (f != null) { _c.set(f); R = _c.r; G = _c.g; B = _c.b; } }
      const a = this.ao ? 1 - this.ao * Math.exp(-Math.max(0, _p.y) * 1.6) : 1;
      col[i * 3] = R * a; col[i * 3 + 1] = G * a; col[i * 3 + 2] = B * a;
      sf[i * 4] = rough; sf[i * 4 + 1] = emit ? 1.5 + emit : metal; sf[i * 4 + 2] = tint; sf[i * 4 + 3] = mask;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSurf', new THREE.BufferAttribute(sf, 4)); g.setAttribute('aKind', new THREE.BufferAttribute(kd, 1));
    this.parts.push(g);
    return this;
  }
  box(w, h, d, o) { return this.add(new THREE.BoxGeometry(w, h, d), o); }
  cyl(r0, r1, h, o, seg = 16) { return this.add(new THREE.CylinderGeometry(r0, r1, h, seg), o); }
  sph(r, o, a = 24, b = 16) { return this.add(new THREE.SphereGeometry(r, a, b), o); }
  torus(R, r, o, a = 8, b = 32, arc) { return this.add(new THREE.TorusGeometry(R, r, a, b, arc), o); }
  lathe(pts, o, seg = 28) { return this.add(new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0], q[1])), seg), o); }
  rod(a, b, r, o, seg = 8, r2 = r) {
    const va = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(va), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    const g = new THREE.CylinderGeometry(r2, r, len, seg); g.applyQuaternion(q);
    const c = va.addScaledVector(d, 0.5); g.translate(c.x, c.y, c.z);
    return this.add(g, o);
  }
  tube(pts, r, o, seg = 32, rs = 8) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), seg, r, rs), o); }
  // 在一段变换里添加零件
  at(p, r, s, fn) {
    const old = this.base, m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...(s || [1, 1, 1])));
    this.base = old ? old.clone().multiply(m) : m; fn(this); this.base = old; return this;
  }
  geo() { const g = mergeGeometries(this.parts); this.parts.forEach((x) => x.dispose()); this.parts = []; return g; }
  mesh(mat, shadow = true) { const m = new THREE.Mesh(this.geo(), mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
}
