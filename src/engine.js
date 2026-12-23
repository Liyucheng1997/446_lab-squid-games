// 渲染管线：HDR + MSAA → 泛光 → 自定义电影调色
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const Grade = {
  uniforms: {
    tDiffuse: { value: null }, uT: { value: 0 }, uExp: { value: 1 }, uSat: { value: 1 }, uLift: { value: new THREE.Vector3() }, uGain: { value: new THREE.Vector3(1, 1, 1) },
    uVig: { value: 0.9 }, uDanger: { value: 0 }, uFade: { value: 1 }, uCA: { value: 0.0012 }, uBlur: { value: 0 }, uFlash: { value: 0 }, uGrain: { value: 0.05 }, uCover: { value: 0 }, uAsp: { value: 1 },
  },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uT,uExp,uSat,uVig,uDanger,uFade,uCA,uBlur,uFlash,uGrain,uCover,uAsp; uniform vec3 uLift,uGain; varying vec2 vUv;
    float h(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    vec3 tap(vec2 uv){vec2 d=(uv-.5);float r=dot(d,d);vec2 o=d*r*uCA*18.;return vec3(texture2D(tDiffuse,uv+o).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-o).b);}
    void main(){
      vec2 d=vUv-.5; vec3 c=tap(vUv);
      if(uBlur>.001){ float j=h(vUv+uT); for(int i=1;i<9;i++) c+=tap(vUv-d*uBlur*(float(i)+j-.5)*.03*min(dot(d,d)*6.,1.)); c/=9.; }
      c*=uExp; c=aces(c);
      float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat);
      c=c*uGain+uLift*(1.-l)*(1.-l);
      vec2 e=d*vec2(mix(1.,uAsp,.35),1.); float v=smoothstep(.2,.82,length(e)*uVig);
      c*=1.-v*.85;
      c=mix(c,vec3(l*1.1+.09,l*.16,l*.12),uDanger*smoothstep(.3,.8,length(d)*1.12)*.72);
      float cv=smoothstep(1.05-uCover*1.05,1.35-uCover*1.05,length(e)*1.5+.12*sin(atan(d.y,d.x)*5.+1.)); c*=1.-cv*step(.001,uCover)*.96;
      c+=uFlash; c=pow(max(c,0.),vec3(1./2.2));
      c+=(h(vUv*vec2(1.1,.97)+fract(uT*.37))-.5)*uGrain*(1.2-l);
      gl_FragColor=vec4(c*(1.-uFade),1.);
    }`,
};

export class Engine {
  constructor(canvas) {
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NoToneMapping;
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.08, 900);
    this.baseFov = 55; this.look = new THREE.Vector3(); this.trauma = 0; this.t = 0;
    const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(r, rt);
    this.rp = new RenderPass(new THREE.Scene(), this.camera); this.composer.addPass(this.rp);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(8, 8), 0.55, 0.75, 0.9); this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(Grade); this.composer.addPass(this.grade);
    this.u = this.grade.uniforms;
    this.q = matchMedia('(pointer:coarse)').matches ? 0.8 : 1; this.maxDpr = Math.min(devicePixelRatio, 1.75);
    this.acc = 0; this.fr = 0; this.prev = 0; this.stop = false; this.reflectors = [];
    addEventListener('resize', () => this.resize()); this.resize();
    this.pmrem = new THREE.PMREMGenerator(r);
  }
  resize() {
    const w = Math.max(innerWidth, 1), h = Math.max(innerHeight, 1);
    this.renderer.setPixelRatio(this.maxDpr * this.q); this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.maxDpr * this.q); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.u.uAsp.value = w / h; this.setFov(this.baseFov);
  }
  setFov(f) { this.baseFov = f; const c = this.camera; c.fov = c.aspect < 1 ? Math.min(92, f * 1.4) : f; c.updateProjectionMatrix(); }
  setScene(scene, g = {}) {
    this.rp.scene = scene; const u = this.u;
    u.uExp.value = g.exp ?? 1; u.uSat.value = g.sat ?? 1; u.uLift.value.fromArray(g.lift ?? [0, 0, 0]); u.uGain.value.fromArray(g.gain ?? [1, 1, 1]); u.uVig.value = g.vig ?? 0.95;
    this.bloom.strength = g.bloom ?? 0.5; u.uDanger.value = u.uBlur.value = u.uCover.value = u.uFlash.value = 0; this.trauma = 0;
  }
  // 用一小块虚拟布景烘焙环境反射
  env(scene, { sky = 0x0a1626, ground = 0x080706, panels = [], k = 1 }) {
    const s = new THREE.Scene(); s.background = new THREE.Color(sky);
    const g = new THREE.Mesh(new THREE.CircleGeometry(50, 24), new THREE.MeshBasicMaterial({ color: ground })); g.rotation.x = -Math.PI / 2; g.position.y = -3; s.add(g);
    for (const [x, y, z, w, h, c, i] of panels) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); }
    this.envRT?.dispose(); this.envRT = this.pmrem.fromScene(s, 0.03);
    scene.environment = this.envRT.texture; scene.environmentIntensity = k;
  }
  async warm(scene) { const r = this.renderer; r.setRenderTarget(this.composer.renderTarget1); const ms = [...r.compile(scene, this.camera)]; r.setRenderTarget(null); const t = performance.now(); while (performance.now() - t < 15000 && ms.some((m) => { const p = r.properties.get(m).currentProgram; return p && !p.isReady(); })) await new Promise((f) => setTimeout(f, 30)); }
  shake(x) { this.trauma = Math.min(1, this.trauma + x); }
  // 自动降画质，优先保证流畅
  adapt(dt) {
    if (this.stop || document.hidden || dt > 0.2) return;
    this.acc += dt; if (++this.fr < 90) return;
    const ms = (this.acc / this.fr) * 1000; this.acc = this.fr = 0;
    if (this.prev && ms > this.prev * 0.9) { this.q = this.q0; this.stop = true; for (const r of this.reflectors) r.visible = true; this.resize(); return; } // 降了也没变快，说明瓶颈不在这里，恢复画质
    this.prev = 0;
    if (ms > 24 && this.q > 0.45) { this.prev = ms; this.q0 = this.q; this.q = Math.max(0.45, this.q - 0.15); if (this.q < 0.75) for (const r of this.reflectors) r.visible = false; this.resize(); }
  }
  render(dt) {
    this.t += dt; this.trauma = Math.max(0, this.trauma - dt * 1.5);
    const c = this.camera, k = this.trauma * this.trauma, t = this.t * 38, px = c.position.x, py = c.position.y, pz = c.position.z, q = c.quaternion.clone();
    if (k > 0.0005) {
      c.position.x += Math.sin(t * 1.1) * k * 0.5; c.position.y += Math.sin(t * 1.37 + 1) * k * 0.45; c.position.z += Math.sin(t * 0.93 + 2) * k * 0.3;
      c.rotateZ(Math.sin(t * 0.83) * k * 0.06); c.rotateX(Math.sin(t * 1.21) * k * 0.03);
    }
    this.u.uT.value = this.t % 100; this.u.uFlash.value *= Math.exp(-dt * 7);
    this.composer.render(dt);
    c.position.set(px, py, pz); c.quaternion.copy(q);
  }
}
