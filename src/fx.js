// 天空、光柱、雾、雨、粒子、碎块、冲击波、积水反射
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { NOISE } from './people.js';
import { surfaceMat, Builder } from './material.js';
import { rand, v3, TAU, clamp } from './util.js';

export function makeSky(o = {}) {
  const c = (x) => new THREE.Color(x);
  const u = { t: { value: 0 }, top: { value: c(o.top ?? 0x02050d) }, mid: { value: c(o.mid ?? 0x0a1a2c) }, bot: { value: c(o.bot ?? 0x16283a) }, moon: { value: v3(...(o.moon ?? [-0.35, 0.42, -0.8])).normalize() },
    mc: { value: c(o.moonCol ?? 0xcfe0ff) }, ms: { value: o.moonSize ?? 1 }, cloud: { value: o.cloud ?? 0.8 }, star: { value: o.star ?? 1 }, dawn: { value: 0 }, flash: { value: 0 }, sun: { value: v3(0, 0.12, -1).normalize() } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(600, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec3 vP; void main(){ vP=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vP; uniform float t,ms,cloud,star,dawn,flash; uniform vec3 top,mid,bot,moon,mc,sun; ${NOISE}
      float fb(vec2 p){float r=0.,a=.5;for(int i=0;i<5;i++){r+=a*ns(p);p=p*2.03+7.1;a*=.5;}return r;}
      void main(){ vec3 d=normalize(vP); float h=d.y;
        vec3 T=mix(top,vec3(.10,.20,.42),dawn), Mi=mix(mid,vec3(.85,.36,.26),dawn), B=mix(bot,vec3(1.5,.72,.28),dawn);
        vec3 c=mix(B,Mi,smoothstep(-.08,.22,h)); c=mix(c,T,smoothstep(.1,.7,h));
        vec2 sp=vec2(atan(d.x,d.z)*90.,h*110.); vec2 id=floor(sp); float s=h1(id); vec2 f=fract(sp)-.5; float tw=.6+.4*sin(t*2.+s*90.);
        c+=vec3(.8,.9,1.)*smoothstep(.14,.0,length(f-(vec2(h1(id+3.),h1(id+7.))-.5)*.6))*step(.965,s)*tw*star*(1.-dawn)*smoothstep(.02,.3,h);
        float md=dot(d,moon); float r=acos(clamp(md,-1.,1.))/(.075*ms); float disc=smoothstep(1.,.96,r);
        vec2 mu=vec2(dot(d,normalize(cross(moon,vec3(0.,1.,0.)))),d.y-moon.y)*22./ms; float cr=.55+.6*fb(mu+3.);
        c=mix(c,mc*cr*1.5,disc*(1.-dawn)); c+=mc*(exp(-max(r-1.,0.)*1.1)*.2+exp(-max(r-1.,0.)*.22)*.09)*(1.-dawn);
        vec2 cu=d.xz/(max(h,0.)+.16)*1.3; float n=fb(cu+vec2(t*.012,t*.006)); float cl=smoothstep(.46,.82,n)*cloud*smoothstep(-.02,.18,h);
        float lit=pow(max(md,0.),6.); vec3 cc=mix(mix(B,Mi,.6)*.5,mc*.5,lit*.7); cc=mix(cc,vec3(1.4,.62,.4)*n,dawn); c=mix(c,cc,cl*.85);
        float sd=max(dot(d,sun),0.); c+=dawn*(vec3(1.6,.75,.3)*(pow(sd,7.)*.32+pow(sd,60.)*.6)+vec3(5.,3.2,1.6)*smoothstep(.9982,.9988,sd)); c+=vec3(.6,.75,1.)*flash*(.25+n*1.2);
        gl_FragColor=vec4(c,1.); }` }));
  m.renderOrder = -10; m.frustumCulled = false; m.u = u; m.update = (t) => { u.t.value = t; u.flash.value *= 0.9; };
  return m;
}

// 体积光柱：原点出发沿 +Z
export function makeBeam(len, r0, r1, color, k = 1) {
  const g = new THREE.CylinderGeometry(r1, r0, len, 40, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, len / 2);
  const u = { t: { value: 0 }, c: { value: new THREE.Color(color) }, k: { value: k }, L: { value: len } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u,
    vertexShader: 'varying vec3 vN,vV,vW; varying float vZ,vC; void main(){ vZ=position.z; vN=normalize(normalMatrix*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 v=viewMatrix*w; vV=normalize(-v.xyz); vC=-v.z; gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec3 vN,vV,vW; varying float vZ,vC; uniform float t,k,L; uniform vec3 c; ${NOISE}
      void main(){ float e=pow(abs(dot(normalize(vN),vV)),2.2); float a=vZ/L; float n=.55+.9*ns(vW.xz*.22+vec2(t*.5,vW.y*.3-t*.2))*ns(vW.xy*.5-t*.3); gl_FragColor=vec4(c*k*e*n*(1.-a*.75)*smoothstep(0.,.015,a)*(.12+.88*smoothstep(3.,22.,vC))*.55,1.); }` }));
  m.u = u; m.frustumCulled = false; m.renderOrder = 5; return m;
}

// 贴地流动的雾（噪声烘成一张小贴图，避免逐像素计算）
let mistTex = null;
function mistNoise() {
  if (mistTex) return mistTex; const S = 128, d = new Uint8Array(S * S), H = []; const lat = (p) => { const a = []; for (let i = 0; i < p * p; i++) a.push(Math.random()); return (u, v) => { const x = u * p, y = v * p, xi = x | 0, yi = y | 0; let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const g = (i, j) => a[(j % p) * p + (i % p)]; return (g(xi, yi) * (1 - fx) + g(xi + 1, yi) * fx) * (1 - fy) + (g(xi, yi + 1) * (1 - fx) + g(xi + 1, yi + 1) * fx) * fy; }; };
  for (const p of [4, 9, 19]) H.push(lat(p)); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) d[y * S + x] = (H[0](x / S, y / S) * 0.55 + H[1](x / S, y / S) * 0.3 + H[2](x / S, y / S) * 0.15) * 255;
  mistTex = new THREE.DataTexture(d, S, S, THREE.RedFormat); mistTex.wrapS = mistTex.wrapT = THREE.RepeatWrapping; mistTex.magFilter = THREE.LinearFilter; mistTex.minFilter = THREE.LinearMipmapLinearFilter; mistTex.generateMipmaps = true; mistTex.needsUpdate = true; return mistTex;
}
export function makeMist(n, area, color = 0x8fa8c0, op = 0.09, y = 0.8, size = 16) {
  n = Math.round(n * 0.6); op *= 1.35;
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
  const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([rand(-area[0], area[0]), y + rand(-0.3, 0.9), rand(area[1], area[2]), rand(100)], i * 4);
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const u = { t: { value: 0 }, c: { value: new THREE.Color(color) }, op: { value: op }, sz: { value: size }, ar: { value: area[0] }, nz: { value: mistNoise() } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'attribute vec4 iP; uniform float t,sz,ar; varying vec2 vUv; varying float vS,vD; void main(){ vUv=uv; vS=iP.w; vec3 w=iP.xyz; w.x=mod(w.x+t*(.35+fract(iP.w)*.5)+ar,ar*2.)-ar; vec4 v=viewMatrix*vec4(w,1.); vD=smoothstep(2.,9.,-v.z); v.xy+=position.xy*vec2(sz,sz*.38); gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec2 vUv; varying float vS,vD; uniform float t,op; uniform vec3 c; uniform sampler2D nz; void main(){ vec2 d=(vUv-.5)*2.; float e=smoothstep(1.,.1,length(d)); if(e*vD<.004) discard; float n=texture2D(nz,vUv*vec2(1.1,.55)+vS*.13+t*.012).r; gl_FragColor=vec4(c,e*smoothstep(.25,.9,n)*op*vD); }` }));
  m.frustumCulled = false; m.renderOrder = 4; m.update = (t) => (u.t.value = t); m.u = u; return m;
}

export function makeRain(n = 2200, box = 26, op = 0.3) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 6), e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { const x = rand(box), y = rand(16), z = rand(box); a.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const u = { t: { value: 0 }, B: { value: box }, op: { value: op }, wx: { value: 0.18 } };
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'attribute float e; uniform float t,B,wx; varying float vA; void main(){ vec3 p=position; float sp=17.+fract(p.x*7.)*7.; p.y=mod(p.y-t*sp,16.); vec3 c=cameraPosition; p.x=mod(p.x+t*sp*wx-c.x+B*.5,B)-B*.5+c.x; p.z=mod(p.z-c.z+B*.5,B)-B*.5+c.z; p.y+=c.y-9.; p+=vec3(-wx,1.,0.)*e*.55; vA=e; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
    fragmentShader: 'varying float vA; uniform float op; void main(){ gl_FragColor=vec4(.6,.72,.9,op*vA); }' }));
  m.frustumCulled = false; m.renderOrder = 8; m.update = (t) => (u.t.value = t % 900); m.u = u; return m;
}

// 积水镜面：真的把场景镜像渲染一遍
export function makePuddles(eng, w, h, { y = 0.012, k = 1, fog = 0.012, wetAll = 0 } = {}) {
  const r = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 1024, textureHeight: 576, clipBias: 0.003, multisample: 0, shader: { name: 'puddle',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uSurf: { value: surfaceMat().userData.uni.uSurf.value }, t: { value: 0 }, k: { value: k }, fg: { value: fog }, wa: { value: wetAll } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vU; varying vec3 vW; void main(){ vU=textureMatrix*vec4(position,1.); vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `precision highp sampler2DArray; uniform sampler2D tDiffuse; uniform sampler2DArray uSurf; uniform float t,k,fg,wa; varying vec4 vU; varying vec3 vW; ${NOISE}
      vec2 rip(vec2 p){ vec2 r=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(.8+float(i)*.5)+float(i)*3.7; vec2 id=floor(q),f=fract(q)-.5; float h=h1(id); float a=fract(t*.9+h); vec2 o=(vec2(h1(id+1.),h1(id+2.))-.5)*.5; float d=length(f-o); r+=normalize(f-o+1e-4)*sin((d-a*.45)*60.)*smoothstep(.06,.0,abs(d-a*.45))*(1.-a); } return r; }
      void main(){ float p=texture(uSurf,vec3(vW.xz*.017,1.)).z; float m=max(smoothstep(.5,.56,p),wa*(.35+.5*texture(uSurf,vec3(vW.xz*.2,6.)).z)); if(m<.01) discard;
        vec3 V=cameraPosition-vW; float D=length(V); float fr=.12+.88*pow(1.-max(V.y/D,0.),3.); vec2 n=rip(vW.xz)*.018+(vec2(ns(vW.xz*3.+t),ns(vW.zx*3.-t))-.5)*.012;
        vec3 c=texture2D(tDiffuse,vU.xy/vU.w+n).rgb; gl_FragColor=vec4(c,m*fr*k*exp(-D*D*fg*fg)); }` } });
  r.material.transparent = true; r.material.depthWrite = false; r.rotation.x = -Math.PI / 2; r.position.y = y; r.renderOrder = 0;
  r.update = (t) => (r.material.uniforms.t.value = t % 500); eng.reflectors.push(r); if (eng.q < 0.75) r.visible = false;
  return r;
}

const MAXP = 900;
export class FX {
  constructor(scene) {
    this.scene = scene; this.S = this.pool(false); this.A = this.pool(true); this.rings = []; this.bits = [];
    const b = new Builder(); b.add(new THREE.DodecahedronGeometry(0.5), { c: 0xffffff, k: 'concrete', tint: 1, flat: true }); this.bitN = 260;
    this.bm = new THREE.InstancedMesh(b.geo(), surfaceMat(), this.bitN); this.bm.frustumCulled = false; this.bm.castShadow = true; this.bm.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(this.bm);
    this.z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.bitN; i++) this.bm.setMatrixAt(i, this.z); this.bi = 0;
  }
  pool(addv) {
    const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
    const P = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4), V = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 3), 3);
    for (const x of [P, C, V]) x.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iP', P); g.setAttribute('iC', C); g.setAttribute('iV', V); g.instanceCount = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: addv ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 iP,iC; attribute vec3 iV; varying vec2 vUv; varying vec4 vC; void main(){ vUv=uv; vC=iC; vec4 c=viewMatrix*vec4(iP.xyz,1.); vec2 q=position.xy*iP.w;
        ${addv ? 'vec3 v=(viewMatrix*vec4(iV,0.)).xyz; float l=length(v.xy); vec2 d=l>.01?v.xy/l:vec2(0.,1.); float st=1.+min(l*.35,7.); q=d*position.y*iP.w*st+vec2(d.y,-d.x)*position.x*iP.w;' : ''} c.xy+=q; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 vUv; varying vec4 vC; ${NOISE} void main(){ float d=length(vUv-.5)*2.; ${addv ? 'gl_FragColor=vec4(vC.rgb*vC.a*pow(max(0.,1.-d),1.5)*3.,1.);' : 'float n=ns(vUv*4.+vC.a*9.); gl_FragColor=vec4(vC.rgb,vC.a*smoothstep(1.,.0,d+n*.4));'} }` }));
    m.frustumCulled = false; m.renderOrder = addv ? 9 : 6; this.scene.add(m); return { m, P, C, V, items: [], addv };
  }
  emit(pool, o) { if (pool.items.length < MAXP) pool.items.push(o); }
  smoke(p, n = 12, s = 1, col = 0x1c1e22, up = 1.2, op = 0.55) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) this.emit(this.S, { x: p.x + rand(-0.15, 0.15) * s, y: p.y + rand(-0.1, 0.2) * s, z: p.z + rand(-0.15, 0.15) * s, vx: rand(-0.6, 0.6) * s, vy: rand(0.4, 1) * up, vz: rand(-0.6, 0.6) * s, s: rand(0.4, 0.9) * s, gr: 1.4 * s, l: rand(0.9, 2), t: 0, g: 0, dr: 1.2, c, a: op }); }
  dust(p, n = 20, r = 1, col = 0x6d6152, sp = 5, op = 0.4) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const a = rand(TAU), v = rand(0.4, 1) * sp; this.emit(this.S, { x: p.x + Math.cos(a) * r, y: p.y + rand(0.5), z: p.z + Math.sin(a) * r, vx: Math.cos(a) * v, vy: rand(0.2, 1.8), vz: Math.sin(a) * v, s: rand(0.8, 1.8), gr: 2.5, l: rand(0.8, 1.9), t: 0, g: 0, dr: 2.4, c, a: op }); } }
  sparks(p, n = 20, col = 0xffa040, sp = 5, s = 0.05, g = -9) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const a = rand(TAU), e = rand(-0.4, 1.2), v = rand(0.3, 1) * sp; this.emit(this.A, { x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * Math.cos(e) * v, vy: Math.sin(e) * v + 1, vz: Math.sin(a) * Math.cos(e) * v, s: s * rand(0.6, 1.5), gr: 0, l: rand(0.35, 1.1), t: 0, g, dr: 0.8, c, a: 1 }); } }
  ember(p, spread, col = 0xff7a20, up = 1.2, s = 0.045) { this.emit(this.A, { x: p.x + rand(-spread, spread), y: p.y + rand(-0.3, 0.3), z: p.z + rand(-spread, spread), vx: rand(-0.4, 0.4), vy: up * rand(0.5, 1.2), vz: rand(-0.4, 0.4), s, gr: 0, l: rand(1.5, 3.5), t: 0, g: 0.2, dr: 0.2, c: new THREE.Color(col), a: 0.8 }); }
  debris(p, n = 10, s = 0.3, col = 0x8a8378, sp = 6, floor = 0) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const j = this.bi++ % this.bitN, a = rand(TAU), v = rand(0.3, 1) * sp; this.bm.setColorAt(j, c); this.bm.instanceColor.needsUpdate = true; this.bits = this.bits.filter((q) => q.j !== j); this.bits.push({ j, p: v3(p.x + rand(-1, 1) * s * 2, p.y + rand(0.3), p.z + rand(-1, 1) * s * 2), v: v3(Math.cos(a) * v, rand(0.4, 1.3) * sp, Math.sin(a) * v), q: new THREE.Euler(rand(6), rand(6), 0), w: v3(rand(-9, 9), rand(-9, 9), 0), s: v3(rand(0.4, 1.2), rand(0.3, 0.9), rand(0.4, 1.2)).multiplyScalar(s), t: 0, floor }); } }
  ring(p, r1, dur = 0.8, col = 0xffc890, k = 1.5) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 }, c: { value: new THREE.Color(col).multiplyScalar(k) } }, vertexShader: 'varying vec2 u; void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float a; uniform vec3 c; void main(){ float d=length(u); gl_FragColor=vec4(c*smoothstep(.72,.96,d)*smoothstep(1.,.97,d)*(1.-a),1.);}' })); m.rotation.x = -Math.PI / 2; m.position.copy(p); m.position.y += 0.08; this.scene.add(m); this.rings.push({ m, t: 0, dur, r1 }); }
  update(dt) {
    for (const q of [this.S, this.A]) {
      let n = 0; const keep = [];
      for (const i of q.items) {
        i.t += dt; if (i.t >= i.l) continue; const d = Math.exp(-i.dr * dt); i.vx *= d; i.vz *= d; i.vy = i.vy * d + i.g * dt; i.x += i.vx * dt; i.y += i.vy * dt; i.z += i.vz * dt; i.s += i.gr * dt;
        const k = i.t / i.l, a = i.a * (q.addv ? 1 - k * k : Math.min(1, k * 6) * (1 - k)); q.P.setXYZW(n, i.x, i.y, i.z, i.s); q.C.setXYZW(n, i.c.r, i.c.g, i.c.b, a); q.V.setXYZ(n, i.vx, i.vy, i.vz); n++; keep.push(i);
      }
      q.items = keep; q.m.geometry.instanceCount = n; q.m.visible = n > 0; if (n) q.P.needsUpdate = q.C.needsUpdate = q.V.needsUpdate = true;
    }
    this.rings = this.rings.filter((r) => { r.t += dt / r.dur; if (r.t >= 1) { this.scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); return false; } const s = r.r1 * (1 - Math.pow(1 - r.t, 2)); r.m.scale.setScalar(Math.max(s, 0.01)); r.m.material.uniforms.a.value = r.t; return true; });
    if (this.bits.length) {
      const m = new THREE.Matrix4(), Q = new THREE.Quaternion();
      this.bits = this.bits.filter((b) => { b.t += dt; if (b.t > 4) { this.bm.setMatrixAt(b.j, this.z); return false; } b.v.y -= 16 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < b.floor + 0.05) { b.p.y = b.floor + 0.05; b.v.y *= -0.35; b.v.x *= 0.6; b.v.z *= 0.6; b.w.multiplyScalar(0.5); } b.q.x += b.w.x * dt; b.q.y += b.w.y * dt; m.compose(b.p, Q.setFromEuler(b.q), b.s.clone().multiplyScalar(clamp((4 - b.t) * 2))); this.bm.setMatrixAt(b.j, m); return true; });
      this.bm.instanceMatrix.needsUpdate = true;
    }
  }
}
