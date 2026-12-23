// 《熄灯》主流程
import * as THREE from 'three';
import { Engine } from './engine.js';
import { bakeSurfaces } from './material.js';
import { input, initInput } from './input.js';
import { ui } from './ui.js';
import { initAudio, toggleMute, sfx, ambience, setHeart, audio } from './audio.js';
import { NAMES } from './people.js';
import { damp, clamp, shuffle, disposeScene } from './util.js';
import { Title } from './levels/title.js';
import { Frog } from './levels/frog.js';
import { Hawk } from './levels/hawk.js';
import { Seek } from './levels/seek.js';
import { Clock } from './levels/clock.js';
import { Sky } from './levels/sky.js';

const $ = (i) => document.getElementById(i), k = (s) => `<kbd>${s}</kbd>`, TOTAL = 46;
const eng = new Engine($('c'));
const WASD = `${k('W')}${k('A')}${k('S')}${k('D')}`;
const R = [
  { id: 'frog', name: '木头人', cls: Frog, from: 46, to: 30, amb: 'frog', lead: '操场上那只铁皮青蛙，上了三十年的发条。',
    li: ['它背对着你念「一二三木头人」，这时候拼命跑', '它转过来，两只眼睛就是探照灯。光照到谁在动，舌头就到', '急停会站不稳，左右按键扶住自己，别晃出去', '光没照到你的时候，可以赌一把，偷走几步'],
    keys: `${WASD} 跑　定住时 ${k('A')}${k('D')} 保持平衡　${k('空格')} 跳过冲击波`, hint: '红光照到之前停下来', touch: ['跳', ''] },
  { id: 'hawk', name: '老鹰捉小鸡', cls: Hawk, from: 30, to: 18, amb: 'hawk', lead: '教学楼天台，暴雨。那只纸鸢没有线，它自己会飞。',
    li: ['你是队尾。松手太久，它就只盯着你一个人', '地上的红印是它要落爪的地方，在它落下之前离开', '楼顶会一圈一圈塌下去，别被队伍甩出边缘', '撑过 60 秒'],
    keys: `${WASD} 移动　${k('空格')} 扑闪`, hint: '红印落下前离开 · 空格扑闪', touch: ['扑', ''] },
  { id: 'seek', name: '躲猫猫', cls: Seek, from: 18, to: 12, amb: 'seek', lead: '打更人没有眼睛，但他看得见光。',
    li: ['你的头就是灯。亮着看得见路，他也看得见你', '捂住灯、贴着墙，他就从你身边走过去。但火会闷，撑不了几秒', '跑步有声音，走路没有', '火苗会往火柴的方向偏。找齐三盒，从亮起的那扇门出去'],
    keys: `鼠标 看　${WASD} 走　按住 ${k('空格')} 捂灯　按住 ${k('Shift')} 跑`, hint: '按住空格捂灯 · Shift 跑 · 点击画面锁定鼠标', touch: ['捂', '跑'], look: true },
  { id: 'clock', name: '跳大绳', cls: Clock, from: 12, to: 6, amb: 'clock', lead: '钟楼的表盘放平了。绳子是指针，摇绳的是时间。',
    li: ['低的指针跳过去，高的指针蹲下去', '钟每敲一响，就有一格表盘掉下去，看清裂缝', '被扫中三次，你就出局', '等到场上只剩六盏灯'],
    keys: `${WASD} 移动　${k('空格')} 跳　按住 ${k('Shift')} 蹲`, hint: '低针跳 · 高针蹲 · 躲开裂开的格子', touch: ['跳', '蹲'] },
  { id: 'sky', name: '跳房子', cls: Sky, from: 6, to: 1, amb: 'sky', lead: '粉笔格子一直画到天上。黑潮从底下涨上来了。',
    li: ['踩过的格子会碎，别停下来', '黑潮只涨不退，碰到就熄', '轮胎能把你弹得更高', '最上面写着「天」。天亮之前跳到那里'],
    keys: `${WASD} 移动　${k('空格')} 跳（按久一点跳得更高）`, hint: '一直往上，别回头', touch: ['跳', ''] },
];
let level = null, idx = -1, alive = TOTAL, state = 'title', T = 0, tok = 0, scale = 1, slowT = 0, slowTo = 1, bpm = 62, peak = 62, roster = [], stats = { tries: 0, time: 0, peak: 0 }, introT = 0, playT = 0;
let done = 0; try { done = +localStorage.getItem('lamp.done') || 0; } catch { /* 隐私模式 */ }
const later = (ms, fn) => { const t = tok; setTimeout(() => t === tok && fn(), ms); };

const ctx = {
  eng, input, ui, sfx, ambience, cam: eng.camera, get T() { return T; }, get state() { return state; }, fear: 0,
  get total() { return R[idx]?.from ?? TOTAL; },
  out(p, how) { if (!p.alive) return; p.level?.kill(p); alive--; ui.lamps(alive, TOTAL); ui.feed(p.name, how); const i = roster.findIndex((r) => r.name === p.name); if (i >= 0) roster[i].out = true; sfx.out((Math.random() - 0.5) * 1.2, 0.8); },
  budget() { return alive - R[idx].to; }, // 本关还能淘汰几个人
  slow(s, d) { slowTo = s; slowT = d; },
  camTo(p, l, q, dt) { const f = dt === 0 ? 1 : 1 - Math.exp(-q * dt), c = eng.camera; c.position.lerp(p, f); eng.look.lerp(l, f); c.lookAt(eng.look); },
  win() { if (state !== 'play') return; state = 'won'; done = Math.max(done, idx + 1); try { localStorage.setItem('lamp.done', done); } catch { /* 忽略 */ } sfx.win(); input.unlock(); stats.time += playT; later(level.outro ?? 2600, idx === 4 ? ending : rollcall); },
  lose(msg) { if (state !== 'play') return; state = 'lost'; stats.tries++; stats.time += playT; sfx.lose(); input.unlock(); setHeart(40, 0); eng.u.uFade.value = 0; later(level.deathT ?? 2200, () => { ui.hud(false); ui.cine(true); ui.card(`<h1>灯灭了</h1><p class="lead">${msg}</p><div class="stat"><div><b>${alive}</b>盏还亮着</div><div><b>${Math.round(peak)}</b>最高心率</div></div>`, [['重新点灯', () => load(idx)], ['离开', title, 1]]); }); },
};
const names = () => shuffle(roster.filter((r) => !r.out && !r.me)).map((r) => r.name);

function setLevel(L) { tok++; if (level) { level.dispose?.(); disposeScene(level.scene); } eng.reflectors.length = 0; input.wantLock = false; input.unlock(); ui.clear(); ui.noCard(); ctx.fear = 0; scale = 1; slowT = 0; level = L; eng.setScene(L.scene, L.grade); eng.u.uFade.value = 1; fade = 0; introT = 0; L.update(0, T, 0); ready = false; $('load').classList.remove('off'); const q = tok; eng.warm(L.scene).catch(() => {}).then(() => { if (q !== tok) return; eng.render(0); ready = true; last = performance.now(); $('load').classList.add('off'); }); }
let ready = false;
let fade = 0;
function newRoster() { roster = [{ name: '你', me: true }, ...NAMES.slice(0, TOTAL - 1).map((name) => ({ name }))]; }
function title() { idx = -1; alive = TOTAL; state = 'title'; newRoster(); stats = { tries: 0, time: 0, peak: 0 }; ambience('title'); setHeart(60, 0); setLevel(new Title(ctx)); eng.setFov(42); ui.hud(false); ui.cine(true);
  const c = ui.card(`<h1 class="t">熄灯</h1><p class="lead">向阳小学关了三十年。<br>今晚零点，铃又响了。来了四十六个人，每个人顶着一盏灯。<br>灯灭了，人就没了。天亮之前，它只肯留一盏。</p>`, [[done >= 5 ? '再来一夜' : '进去', () => { initAudio(); sfx.bell(); load(0); }]]);
  if (done > 0) { const d = document.createElement('div'); d.className = 'chap'; R.forEach((r, i) => { const b = document.createElement('button'); b.textContent = r.name; b.disabled = i > done; b.onclick = () => { initAudio(); load(i); }; d.appendChild(b); }); c.firstChild.appendChild(d); } }
function sync(n) { const L = shuffle(roster.filter((r) => !r.me && !r.out)); let a = roster.filter((r) => !r.out).length; while (a > n && L.length) { L.pop().out = true; a--; } if (a < n) for (const r of shuffle(roster.filter((x) => x.out))) { if (a >= n) break; r.out = false; a++; } alive = n; }
function load(i) {
  idx = i; const D = R[i]; sync(D.from); state = 'intro'; peak = 62; bpm = 62; playT = 0; ambience(D.amb); setHeart(60, 0); setLevel(new D.cls(ctx, names())); eng.setFov(level.fov ?? 55); ui.hud(false); ui.cine(true); ui.round(D.name); ui.lamps(alive, TOTAL); ui.touch(...D.touch);
  ui.card(`<h1>${D.name}</h1><p class="lead">${D.lead}</p><ul>${D.li.map((x) => `<li>${x}</li>`).join('')}</ul><p class="keys">${input.touch ? `左半屏拖动移动${D.look ? '，右半屏转视角' : ''}　按钮：${D.touch.filter(Boolean).join('、')}` : D.keys}</p>`, [['点灯', () => begin(D)]]);
}
function begin(D) {
  initAudio(); sfx.ui(); ui.noCard(); ui.cine(false); ui.hud(true); ui.hint(input.touch ? '' : D.hint); state = 'count'; if (D.look) { input.wantLock = true; input.lock(); }
  let n = 3; const st = () => { if (n) { ui.big(n--, 560); sfx.count(); later(620, st); } else { ui.big('跑', 600); sfx.go(); state = 'play'; input.flush(); level.start(); } }; st();
}
function rollcall() {
  const D = R[idx], before = roster.map((r) => !!r.out); while (alive > D.to) { const L = roster.filter((r) => !r.me && !r.out); if (!L.length) break; L[Math.floor(Math.random() * L.length)].out = true; alive--; } sync(D.to); stats.peak = Math.max(stats.peak, peak); ui.hud(false); ui.cine(true); eng.u.uExp.value *= 0.45;
  const c = ui.card(`<h1 style="font-size:clamp(40px,6vw,72px)">还剩 ${D.to} 盏</h1><div class="roll">${roster.map((r, i) => `<span class="${before[i] ? 'x' : ''} ${r.me ? 'me' : ''}">${r.name}</span>`).join('')}</div><div class="stat"><div><b>${playT.toFixed(1)}</b>秒</div><div><b>${Math.round(peak)}</b>最高心率</div></div>`, [['下一局', () => load(idx + 1)]], true);
  const s = c.querySelectorAll('.roll span'); let d = 500; roster.forEach((r, i) => { if (r.out && !before[i]) later((d += 90), () => { s[i].classList.add('x'); sfx.out(0, 0.25); }); });
}
function ending() { stats.peak = Math.max(stats.peak, peak); setHeart(60, 0); ui.hud(false); ui.cine(true);
  ui.card(`<h1 style="font-size:clamp(40px,6vw,76px)">天快亮了</h1><p class="lead">你站在「天」上。身后还有一个人爬了上来，灯芯只剩一点火星。<br>规矩是只留一盏。</p>`, [['分他一半火', () => fin(true)], ['转身离开', () => fin(false), 1]], true); }
function fin(share) { ui.noCard(); state = 'ending'; ambience('dawn'); level.ending(share); later(share ? 9500 : 7000, () => ui.card(`<h1 style="font-size:clamp(44px,7vw,90px)">${share ? '灯都亮了' : '只剩一盏'}</h1><p class="lead">${share ? '规矩是人定的。火分出去，一点也没少。<br>四十六盏灯，一盏接一盏，全亮了。' : '天亮了，你走出校门。<br>身后那点火星晃了晃，灭了。<br>没有人知道，它本来可以不灭。'}</p><div class="stat"><div><b>${Math.floor(stats.time / 60)}:${String(Math.floor(stats.time % 60)).padStart(2, '0')}</b>用时</div><div><b>${stats.tries}</b>次熄灭</div><div><b>${Math.round(stats.peak)}</b>最高心率</div></div>`, [['再来一夜', () => title()]], true)); }

initInput((e) => { if (e.code === 'KeyM') { mute(); return true; } if ((e.code === 'Enter' || e.code === 'Space') && ui.carded && state !== 'title' && !document.querySelector('.btns .g')) { ui.primary(); return true; } if (e.code === 'Enter' && ui.carded) { ui.primary(); return true; } if (ui.carded) return true; });
const mute = () => $('mute').classList.toggle('m', toggleMute()); $('mute').onclick = () => { initAudio(); mute(); $('mute').blur(); };
function step(raw) {
  slowT -= raw; scale = damp(scale, slowT > 0 ? slowTo : 1, slowT > 0 ? 30 : 6, raw); const dt = raw * scale; T += dt; input.poll(); if (state === 'play') playT += dt; if (state === 'intro' || state === 'title') introT += raw;
  level.update(dt, T, introT); input.flush();
  const on = state === 'play' || state === 'count'; const want = on ? 68 + ctx.fear * 108 : 62; bpm = damp(bpm, want, want > bpm ? 2.4 : 0.6, raw); if (state === 'play') peak = Math.max(peak, bpm); setHeart(bpm, on ? clamp((bpm - 72) / 70) : 0);
  const pul = Math.pow(Math.max(0, Math.sin((T * bpm) / 60 * Math.PI * 2)), 6); eng.u.uDanger.value = on ? clamp((bpm - 105) / 65) * (0.45 + 0.55 * pul) : damp(eng.u.uDanger.value, 0, 3, raw);
  fade = damp(fade, 1, 2.2, raw); eng.u.uFade.value = 1 - fade; if (on) ui.ecg(bpm, raw);
}
let last = 0; function frame(now) { requestAnimationFrame(frame); const raw = Math.max(0, Math.min((now - last) / 1000 || 0, 0.05)); if (!window.__pause && ready) eng.adapt((now - last) / 1000); last = now; if (window.__pause || !ready) return; step(raw); eng.render(raw); }
window.__g = { THREE, eng, input, ctx, load, begin: () => begin(R[idx]), title, ending, fin, get level() { return level; }, get state() { return state; }, get alive() { return alive; }, get bpm() { return bpm; }, step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) step(dt); }, draw() { eng.render(0.016); }, play() { ui.noCard(); ui.cine(false); ui.hud(true); state = 'play'; tok++; level.start(); }, audio };
const bar = document.querySelector('#load b');
bakeSurfaces((p) => (bar.style.width = p * 100 + '%')).then(() => { const q = new URLSearchParams(location.search).get('r'); if (q) { newRoster(); load(clamp(+q - 1, 0, 4)); } else title(); requestAnimationFrame(frame); });
