import { clamp } from './util.js';
const $ = (i) => document.getElementById(i);
let bigT = 0, ecgX = 0, ecgPh = 0; const ec = $('ecgc').getContext('2d');
export const ui = {
  hud(on) { $('hud').classList.toggle('off', !on); document.body.classList.toggle('play', on); },
  cine(on) { document.body.classList.toggle('cine', on); },
  round(n) { $('rname').textContent = n; }, obj(t) { if ($('obj').textContent !== t) $('obj').textContent = t || ''; }, hint(h) { $('hint').innerHTML = h || ''; },
  timer(s) { const e = $('timer'), v = s == null ? '' : String(Math.max(0, Math.ceil(s))); if (e.textContent !== v) e.textContent = v; e.className = s != null && s < 10 ? 'low' : ''; },
  track(p) { $('track').style.opacity = p == null ? 0 : 1; $('track').firstElementChild.style.width = clamp(p || 0) * 100 + '%'; },
  lamps(n, total) { const b = $('lamps'); if (b.children.length !== total) b.innerHTML = '<i></i>'.repeat(total); [...b.children].forEach((e, i) => e.classList.toggle('x', i >= n)); $('cnt').innerHTML = `还亮着<b>${n}</b>盏`; },
  feed(name, how = '灯灭') { const p = document.createElement('p'); p.innerHTML = `<s>${name}</s>${how}`; $('feed').appendChild(p); setTimeout(() => p.remove(), 3700); while ($('feed').children.length > 5) $('feed').firstChild.remove(); },
  big(h, ms = 1100, red) { clearTimeout(bigT); $('big').innerHTML = h ? `<span class="${red ? 'r' : ''}">${h}</span>` : ''; if (h && ms) bigT = setTimeout(() => ($('big').innerHTML = ''), ms); },
  chant(w, n) { $('chant').innerHTML = n < 0 ? '' : [...w].map((c, i) => (i <= n ? `<b>${c}</b>` : `<i>${c}</i>`)).join(''); },
  bal(v) { $('bal').classList.toggle('on', v != null); if (v != null) $('bal').firstElementChild.style.left = 50 + clamp(v, -1, 1) * 50 + '%'; },
  needle(a) { $('needle').classList.toggle('on', a != null); if (a != null) $('needle').style.transform = `rotate(${a}rad)`; },
  // [{label, v:0..1} | {label, hp, max}]
  gauges(list) { const b = $('gauges'); const key = list.map((g) => g.label + (g.hp != null ? g.hp : '')).join(); if (b.dataset.k !== key) { b.dataset.k = key; b.innerHTML = list.map((g) => `<div class="gz">${g.label}${g.hp != null ? `<div class="hp">${'●'.repeat(Math.max(0, g.hp))}${'○'.repeat(g.max - Math.max(0, g.hp))}</div>` : '<u><i></i></u>'}</div>`).join(''); } list.forEach((g, i) => { if (g.hp == null) { const e = b.children[i]; e.classList.toggle('bad', g.v < 0.3); e.querySelector('i').style.width = clamp(g.v) * 100 + '%'; } }); },
  touch(a, b) { $('btnA').textContent = a || ''; $('btnA').classList.toggle('on', !!a); $('btnB').textContent = b || ''; $('btnB').classList.toggle('on', !!b); },
  ecg(bpm, dt) {
    const W = 260, H = 64, sp = 90 * dt; ec.globalCompositeOperation = 'destination-out'; ec.fillStyle = 'rgba(0,0,0,1)'; ec.fillRect(ecgX, 0, 26, H); if (ecgX > W - 26) ec.fillRect(0, 0, 26 - (W - ecgX), H); ec.globalCompositeOperation = 'source-over';
    const f = (p) => { const g = (c, w, a) => a * Math.exp(-((p - c) ** 2) / (w * w)); return g(0.15, 0.03, 4) - g(0.24, 0.012, 7) + g(0.27, 0.014, 27) - g(0.31, 0.015, 11) + g(0.5, 0.05, 6); };
    const n = Math.max(1, Math.ceil(sp / 1.2)); ec.strokeStyle = bpm > 130 ? '#ff4a2e' : '#ff9a3c'; ec.lineWidth = 2; ec.beginPath(); ec.moveTo(ecgX, 40 - f(ecgPh)); for (let i = 0; i < n; i++) { ecgX += sp / n; ecgPh = (ecgPh + ((bpm / 60) * dt) / n) % 1; if (ecgX > W) { ecgX = 0; ec.stroke(); ec.beginPath(); } ec.lineTo(ecgX, 40 - f(ecgPh)); } ec.stroke(); const s = Math.round(bpm) + ''; if ($('bpm').textContent !== s) { $('bpm').textContent = s; $('bpm').style.color = bpm > 130 ? '#ff5a3e' : ''; }
  },
  card(html, btns = [], mid) { const c = $('card'); c.className = mid ? 'mid' : ''; c.innerHTML = `<div>${html}<div class="btns"></div></div>`; const b = c.querySelector('.btns'); btns.forEach(([t, fn, ghost]) => { const e = document.createElement('button'); e.textContent = t; if (ghost) e.className = 'g'; e.onclick = fn; b.appendChild(e); }); void c.offsetWidth; c.classList.add('show'); return c; },
  noCard() { $('card').className = ''; $('card').innerHTML = ''; }, get carded() { return $('card').classList.contains('show'); }, primary() { $('card').querySelector('.btns button')?.click(); },
  clear() { this.big(''); this.chant('', -1); this.bal(null); this.needle(null); this.gauges([]); this.timer(null); this.track(null); this.obj(''); this.hint(''); $('feed').innerHTML = ''; this.touch(); },
};
