// 键鼠 + 触屏。move: 摇杆；A=跳/主动作；B=蹲/副动作；look: 视角增量
const $ = (i) => document.getElementById(i);
export const input = {
  keys: {}, hit: {}, mx: 0, my: 0, lookX: 0, lookY: 0, tA: false, tB: false, stick: null, touch: matchMedia('(pointer:coarse)').matches, bot: null,
  held(...c) { return c.some((k) => this.keys[k]); },
  get A() { return this.bot ? !!this.bot.A : this.held('Space') || this.tA; },
  get B() { return this.bot ? !!this.bot.B : this.held('ShiftLeft', 'ShiftRight', 'KeyC') || this.tB; },
  get Ahit() { return this.bot ? !!this.bot.Ahit : !!this.hit.A; },
  get Bhit() { return this.bot ? !!this.bot.Bhit : !!this.hit.B; },
  poll() {
    if (this.bot) { this.mx = this.bot.mx || 0; this.my = this.bot.my || 0; return; }
    let x = (this.held('KeyD', 'ArrowRight') ? 1 : 0) - (this.held('KeyA', 'ArrowLeft') ? 1 : 0), y = (this.held('KeyW', 'ArrowUp') ? 1 : 0) - (this.held('KeyS', 'ArrowDown') ? 1 : 0);
    if (this.stick) { x = this.stick.x; y = this.stick.y; }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.mx = x; this.my = y;
  },
  flush() { this.hit = {}; this.lookX = this.lookY = 0; },
  reset() { this.keys = {}; this.hit = {}; this.stick = null; this.tA = this.tB = false; },
  lock() { if (!this.touch) try { $('c').requestPointerLock()?.catch?.(() => {}); } catch { /* 用拖拽代替 */ } },
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
};
export function initInput(onKey) {
  const c = $('c');
  addEventListener('keydown', (e) => {
    if (/^(Space|Arrow|Tab)/.test(e.code)) e.preventDefault();
    if (!e.repeat) { if (onKey(e)) return; if (e.code === 'Space') input.hit.A = true; if (/^Shift|KeyC/.test(e.code)) input.hit.B = true; }
    input.keys[e.code] = true;
  });
  addEventListener('keyup', (e) => { input.keys[e.code] = false; });
  addEventListener('blur', () => input.reset());
  let drag = null;
  c.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { drag = 1; if (input.wantLock) input.lock(); } });
  addEventListener('pointerup', () => (drag = null));
  addEventListener('mousemove', (e) => { if (document.pointerLockElement || drag) { input.lookX += e.movementX; input.lookY += e.movementY; } });
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  // 触屏：左半边虚拟摇杆，右半边转视角
  const st = $('stick'), kn = $('knob'); let sid = null, sx = 0, sy = 0; const looks = {};
  c.addEventListener('touchstart', (e) => { e.preventDefault(); input.touch = true; document.body.classList.add('touch');
    for (const t of e.changedTouches) if (t.clientX < innerWidth * 0.5 && sid === null) { sid = t.identifier; sx = t.clientX; sy = t.clientY; st.style.cssText = `display:block;left:${sx}px;top:${sy}px`; input.stick = { x: 0, y: 0 }; } else looks[t.identifier] = [t.clientX, t.clientY]; }, { passive: false });
  c.addEventListener('touchmove', (e) => { e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === sid) { let x = (t.clientX - sx) / 52, y = (t.clientY - sy) / 52; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; input.stick = { x, y: -y }; kn.style.transform = `translate(${x * 40}px,${y * 40}px)`; } else if (looks[t.identifier]) { const q = looks[t.identifier]; input.lookX += (t.clientX - q[0]) * 2.4; input.lookY += (t.clientY - q[1]) * 2.4; looks[t.identifier] = [t.clientX, t.clientY]; } }, { passive: false });
  const end = (e) => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; input.stick = null; st.style.display = 'none'; kn.style.transform = ''; } delete looks[t.identifier]; } };
  c.addEventListener('touchend', end); c.addEventListener('touchcancel', end);
  for (const [id, k] of [['btnA', 'A'], ['btnB', 'B']]) { const b = $(id); b.addEventListener('touchstart', (e) => { e.preventDefault(); input['t' + k] = true; input.hit[k] = true; }, { passive: false }); for (const ev of ['touchend', 'touchcancel']) b.addEventListener(ev, () => (input['t' + k] = false)); }
}
