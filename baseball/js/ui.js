/* Ninth & Glory: menus, store, market, lineup, seasons, events */
{
const G = window.G;
const $ = id => document.getElementById(id);
const esc = G.esc, fmt = G.fmt;
let view = 'home';
let sub = {};

/* ---------------- sound ---------------- */
let AC = null, noiseBuf = null;
const ac = () => {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
  return AC;
};
const noise = a => {
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = a.createBufferSource(); s.buffer = noiseBuf; return s;
};
function tone(a, f, t0, dur, type, vol, f2) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
}
function burst(a, t0, dur, freq, q, vol, attack) {
  const s = noise(a), f = a.createBiquadFilter(), g = a.createGain();
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + (attack || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(f).connect(g).connect(a.destination); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
}
G.sfx = k => {
  if (!G.S.opts.sound) return;
  const a = ac(); if (!a) return;
  const t = a.currentTime;
  try {
    switch (k) {
      case 'tap': tone(a, 660, t, 0.06, 'triangle', 0.08); break;
      case 'crack': burst(a, t, 0.05, 2600, 0.8, 0.9, 0.002); tone(a, 900, t, 0.07, 'triangle', 0.4, 260); burst(a, t, 0.12, 700, 1, 0.4); break;
      case 'tick': burst(a, t, 0.04, 1500, 1, 0.4, 0.002); tone(a, 420, t, 0.05, 'triangle', 0.2, 200); break;
      case 'mitt': burst(a, t, 0.07, 900, 0.9, 0.6, 0.003); tone(a, 190, t, 0.08, 'sine', 0.4, 90); break;
      case 'throw': case 'whoosh': burst(a, t, 0.25, 1800, 0.8, 0.18, 0.06); break;
      case 'catch': tone(a, 180, t, 0.1, 'sine', 0.35, 90); burst(a, t, 0.08, 900, 1, 0.2); break;
      case 'thud': burst(a, t, 0.1, 200, 1, 0.25); break;
      case 'hit': burst(a, t, 0.22, 250, 0.7, 0.7); tone(a, 90, t, 0.2, 'sine', 0.5, 45); break;
      case 'whistle': { const o = a.createOscillator(), g = a.createGain(), l = a.createOscillator(), lg = a.createGain();
        o.frequency.value = 2900; l.frequency.value = 38; lg.gain.value = 140; l.connect(lg).connect(o.frequency);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.02); g.gain.setValueAtTime(0.09, t + 0.28); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        o.connect(g).connect(a.destination); o.start(t); l.start(t); o.stop(t + 0.4); l.stop(t + 0.4); break; }
      case 'cheer': burst(a, t, 2.2, 1400, 0.4, 0.35, 0.5); burst(a, t + 0.1, 2.0, 700, 0.5, 0.25, 0.6); break;
      case 'boo': burst(a, t, 1.4, 260, 0.9, 0.3, 0.4); break;
      case 'coin': tone(a, 988, t, 0.08, 'square', 0.06); tone(a, 1319, t + 0.08, 0.22, 'square', 0.06); break;
      case 'flip': burst(a, t, 0.12, 3000, 0.7, 0.15); break;
      case 'reveal': tone(a, 523, t, 0.12, 'triangle', 0.12); tone(a, 784, t + 0.1, 0.16, 'triangle', 0.12); tone(a, 1047, t + 0.22, 0.4, 'triangle', 0.14); break;
    }
  } catch (e) {}
};
document.addEventListener('pointerdown', () => { if (G.S.opts.sound) ac(); }, {once: true, capture: true});

/* ---------------- shared bits ---------------- */
G.shield = (t, size) => {
  const s = size || 44;
  return `<svg class="shield" width="${s}" height="${s * 1.15}" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2l16 5v14c0 11-7 18-16 23C11 39 4 32 4 21V7z" fill="${t.c1}" stroke="${t.c2}" stroke-width="2.5"/><path d="M20 6l12 4v11c0 8-5 14-12 18z" fill="rgba(255,255,255,.12)"/><text x="20" y="26" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="13" fill="${t.c2}">${t.id}</text></svg>`;
};
const coin = '<i class="coin"></i>', gem = '<i class="gem"></i>';
G.rewardLabel = r => r.k === 'coins' ? coin + fmt(r.n) : r.k === 'gems' ? gem + r.n : r.k === 'xp' ? '+' + r.n + ' XP' : r.k === 'badge' ? r.n + ' rookie badge' + (r.n > 1 ? 's' : '') : r.k === 'token' ? r.n + ' legend token' + (r.n > 1 ? 's' : '') : r.k === 'trophy' ? r.n + ' trophy' : r.k === 'level' ? 'Level ' + r.n + '!' : r.k === 'pack' ? 'Free ' + r.n : r.k === 'drafted' ? esc(r.n) + ' joins your cards' : r.k === 'rank' ? 'Promoted to ' + r.n : r.k;
const SKINS = ['#5c3a1e', '#8d5524', '#a0673a', '#c68642', '#e0ac69', '#f1c27d'];
const art = c => {
  const t = G.team(c.team);
  const sk = SKINS[(c.num * 7 + c.pos.length) % SKINS.length];
  const p = G.isP(c.pos);
  return `<svg viewBox="0 0 60 64" aria-hidden="true">
    <circle cx="30" cy="30" r="27" fill="rgba(255,255,255,.12)"/>
    ${p ? '' : '<path d="M47 50L55 8c.5-3 5-2.500 4.600.6L51 51z" fill="#c98f4e" stroke="rgba(0,0,0,.4)" stroke-width="1"/>'}
    <path d="M6 64l2-16c1-7 6-10 14-11h16c8 1 13 4 14 11l2 16z" fill="${t.c1}" stroke="rgba(0,0,0,.4)" stroke-width="1"/>
    <path d="M42 37c6 1.500 10 5 11 11l2 16H43z" fill="rgba(0,0,0,.16)"/>
    <path d="M30 41v23" stroke="${t.c2}" stroke-width="1.600"/><path d="M23 37l7 6 7-6" fill="none" stroke="${t.c2}" stroke-width="2.400" stroke-linejoin="round"/>
    <text x="40.500" y="57" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="12" fill="${t.c2}">${c.num}</text>
    <rect x="25" y="30" width="10" height="9" rx="3" fill="${sk}"/><path d="M25 35c3 2 7 2 10 0v-3H25z" fill="rgba(0,0,0,.18)"/>
    <ellipse cx="30" cy="22" rx="10" ry="12" fill="${sk}"/>
    <path d="M19 20c0-11 4-16 11-16s11 5 11 16c-6-2.500-16-2.500-22 0z" fill="${t.c1}" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>
    <path d="M17 20.500c5-4.500 21-4.500 26 0-4 2.300-22 2.300-26 0z" fill="${t.c2}" stroke="rgba(0,0,0,.35)" stroke-width=".8"/>
    <text x="30" y="15" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="8" fill="${t.c2}">${t.id[0]}</text>
    <circle cx="26" cy="24.500" r="1.200" fill="#1b1410"/><circle cx="34" cy="24.500" r="1.200" fill="#1b1410"/><path d="M27 30c2 1.200 4 1.200 6 0" fill="none" stroke="rgba(0,0,0,.5)" stroke-width="1.100" stroke-linecap="round"/>
    ${p ? '<circle cx="12" cy="52" r="6" fill="#f6f3ea" stroke="rgba(0,0,0,.35)" stroke-width=".8"/><path d="M8.500 47.500c2 2.500 2 6.500 0 9M15.500 47.500c-2 2.500-2 6.500 0 9" fill="none" stroke="#c8362f" stroke-width="1.100"/>' : ''}
  </svg>`;
};
G.cardHTML = (c, extra) => `<div class="cardw"><button class="card t-${c.tier} ${c.tier === 'L' ? 'L-glow' : ''}" data-pid="${c.id}" ${extra || ''}>
  <span class="in"></span><span class="ovr">${c.ovr}</span><span class="pos">${c.pos}</span>
  <span class="art">${art(c)}</span>
  <span class="nm"><b>${esc(c.name)}</b><span>${esc(c.prog === 'Core' ? G.TIERS[c.tier].name : c.prog)} · ${G.team(c.team).id}</span></span></button></div>`;
const mini = c => c ? `<span class="mini t-${c.tier}">${c.ovr}<small>${c.pos}</small></span>` : `<span class="mini none">–</span>`;

const HI = {
  bat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l5-5M8 16L18 5c1.500-1.500 4 1 2.500 2.500L10 18z"/></svg>',
  ball: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M6 5.500c3 3.500 3 9.500 0 13M18 5.500c-3 3.500-3 9.500 0 13"/></svg>',
  glove: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M5 11V7a1.500 1.500 0 0 1 3 0M8 10V5a1.500 1.500 0 0 1 3 0M11 10V4.500a1.500 1.500 0 0 1 3 0V10M14 6a1.500 1.500 0 0 1 3 0v6c2-1.500 4-.5 3 1.500l-3 5c-1 1.500-2.500 2-5 2-5 0-7-3-7-9"/></svg>',
  run: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l9 9-9 9-9-9z"/><path d="M12 8l4 4-4 4-4-4z" fill="currentColor"/></svg>',
  pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3-3M20 16H7l3 3"/></svg>',
  coach: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/></svg>',
};
G.helpHTML = () => `<h2 class="help-title">How to play</h2><div class="help">
  <div><i>${HI.bat}</i><p><b>Hit</b>A ring closes in on the pitch. Press <b style="display:inline;font:inherit;font-weight:700">Swing</b> when it turns green. Get the yellow circle on the ball: drag anywhere, or tap a spot in the box. Early pulls the ball, late sends it the other way. Aim just under the ball to lift it. The meter after each swing shows what to fix. Let pitches outside the box go by: four balls is a walk. Power hits farther but is harder to time. Bunt drops one in front of the plate.</p></div>
  <div><i>${HI.ball}</i><p><b>Pitch</b>Pick a pitch, drag the target, then press Pitch. Press Release when the ring meets the target: <em class="g">green</em> goes where you aimed, <em class="r">red</em> drifts. Mix speeds and work the edges. The starred pitch is the coach's idea.</p></div>
  <div><i>${HI.glove}</i><p><b>Field</b>Your fielder goes to the ball automatically. Drag your thumb to steer, press Dive to stretch for it, and tap a base to throw there. You can tap the base before the ball gets there. No tap means the coach picks the throw.</p></div>
  <div><i>${HI.run}</i><p><b>Run</b>Runners take the bases they can make. Tap a base on the small diamond to send a runner there: <em class="g">green</em> looks safe, yellow is close, <em class="r">red</em> is a gamble. Tap the base behind a runner to bring them back. Before a pitch, tap a base to steal it.</p></div>
  <div><i>${HI.pen}</i><p><b>Bullpen</b>Pitchers tire: their speed and control drop as the energy bar empties. Press Bullpen between pitches to bring in your reliever or closer.</p></div>
  <div><i>${HI.coach}</i><p><b>The game</b>You take over late, with the score tied. Three outs end each half inning. Still tied after nine? Extra innings start with a runner on second.</p></div>
</div>
<h3 class="help-h">Building your team</h3>
<ol class="help-steps"><li>Win season games and events to earn coins and XP.</li><li>Open packs in the Store or buy players in the Auction house.</li><li>On Lineup, tap <b>Best lineup</b> to start your top players, then set your batting order.</li><li>Rookie badges and legend tokens from events unlock big players in Sets.</li></ol>`;
function toast(html, ms) {
  const d = document.createElement('div');
  d.innerHTML = html;
  $('toast').appendChild(d);
  setTimeout(() => d.remove(), ms || 2600);
}
G.toast = toast;
function sheet(title, body, onDraw) {
  const s = $('sheet');
  s.innerHTML = `<div class="sh" role="dialog" aria-label="${esc(title)}"><div class="sh-h"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="sh-b">${body}</div></div>`;
  s.hidden = false;
  s.querySelector('[data-close]').onclick = closeSheet;
  s.onclick = e => { if (e.target === s) closeSheet(); };
  onDraw && onDraw(s.querySelector('.sh-b'));
}
function closeSheet() { $('sheet').hidden = true; $('sheet').innerHTML = ''; }
function confirmBox(title, text, okText, ok) {
  sheet(title, `<p>${text}</p><div class="bar-row"><button class="btn alt" data-no>Cancel</button><button class="btn go" data-yes>${esc(okText)}</button></div>`, b => {
    b.querySelector('[data-no]').onclick = closeSheet;
    b.querySelector('[data-yes]').onclick = () => { closeSheet(); ok(); };
  });
}

/* ---------------- full screen ---------------- */
const FS = {
  can: () => !standalone && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
  on: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  enter() {
    const el = document.documentElement;
    try {
      const r = el.requestFullscreen ? el.requestFullscreen({navigationUI: 'hide'}) : el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null;
      if (r && r.then) r.then(lockLandscape, () => {});
    } catch (e) {}
  },
  exit() {
    try {
      const r = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen ? document.webkitExitFullscreen() : null;
      if (r && r.catch) r.catch(() => {});
    } catch (e) {}
  },
  toggle() { if (FS.on()) { FS.userLeft = true; FS.exit(); } else FS.enter(); },
  icon: () => FS.on() ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>' : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
};
G.fs = FS;
/* the game is played sideways: hold landscape where the browser allows it (Android full screen or app) */
function lockLandscape() { try { const o = screen.orientation; if (o && o.lock) o.lock('landscape').catch(() => {}); } catch (e) {} }
/* turned upright mid-game: pause so nothing happens while the turn-sideways screen shows */
try {
  const upright = matchMedia('(orientation: portrait)');
  const onTurn = () => { if (upright.matches && G.E.running()) G.E.pause(); };
  upright.addEventListener ? upright.addEventListener('change', onTurn) : upright.addListener(onTurn);
} catch (e) {}
const standalone = (() => { try { return navigator.standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches; } catch (e) { return false; } })();
const touchPhone = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();
/* on phones the first tap goes full screen, until the person leaves it themselves */
const autoFS = e => {
  if (!G.S.opts.fs || !touchPhone || FS.userLeft || !FS.can() || FS.on()) return;
  if (e.target && e.target.closest && e.target.closest('[data-fs]')) return;
  FS.enter();
};
window.addEventListener('pointerup', autoFS, true);
if (standalone) { lockLandscape(); window.addEventListener('pointerup', lockLandscape, {once: true, capture: true}); }
window.addEventListener('click', autoFS, true);
const fsChanged = () => {
  if (FS.on()) FS.was = true; else if (FS.was) { FS.was = false; FS.userLeft = true; }
  document.querySelectorAll('[data-fs]').forEach(b => { b.innerHTML = FS.icon(); b.setAttribute('aria-label', FS.on() ? 'Exit full screen' : 'Full screen'); });
};
document.addEventListener('fullscreenchange', fsChanged);
document.addEventListener('webkitfullscreenchange', fsChanged);
const fsBtn = cls => FS.can() ? `<button class="${cls}" data-fs aria-label="${FS.on() ? 'Exit full screen' : 'Full screen'}">${FS.icon()}</button>` : '';
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-fs]'); if (b) { G.sfx('tap'); FS.toggle(); } });
{ const fw = $('fsWrap'); if (fw) fw.innerHTML = fsBtn('hudfs'); }

/* ---------------- top bar & nav ---------------- */
function drawTop() {
  const t = G.team(G.S.team || 'SML');
  const need = G.xpNeed(G.S.level);
  $('top').innerHTML = G.S.started ? `
    <div class="me">${G.shield(t, 34)}<div class="lvl"><b>Level ${G.S.level}</b><span class="xpbar"><i style="width:${Math.round(G.S.xp / need * 100)}%"></i></span></div></div>
    <span class="cur" title="Coins">${coin}${fmt(G.S.coins)}</span>
    <span class="cur" title="Gems">${gem}${fmt(G.S.gems)}</span>
    ${fsBtn('icon-btn')}
    <button class="icon-btn" id="setBtn" aria-label="Settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>`
    : `<div class="me"><b style="font:800 22px/1 var(--hd)">Ninth <span style="color:var(--gold)">&amp;</span> Glory</b></div>${fsBtn('icon-btn')}`;
  const sb = $('setBtn'); if (sb) sb.onclick = settings;
}
$('nav').addEventListener('click', e => {
  const b = e.target.closest('[data-v]');
  if (!b || !G.S.started) return;
  G.sfx('tap');
  go(b.dataset.v);
});
function go(v, s) {
  if (!$('sheet').hidden) closeSheet();
  view = v; sub = s || {};
  const PLAYV = ['climb', 'ladder', 'gaunt', 'ms', 'season'];
  document.querySelectorAll('#nav [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v || (PLAYV.includes(v) && b.dataset.v === 'play') || (v === 'sets' && b.dataset.v === 'home') || (v === 'cards' && b.dataset.v === 'lineup')));
  render();
  $('view').scrollTop = 0;
  const vw = $('view');
  vw.classList.remove('anim'); void vw.offsetWidth; vw.classList.add('anim');
  clearTimeout(go.t); go.t = setTimeout(() => vw.classList.remove('anim'), 400);
}
G.go = go;
const backBtn = (to, label) => `<button class="back" data-back="${to}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>${label}</button>`;
function render() {
  drawTop();
  $('nav').style.display = G.S.started ? '' : 'none';
  $('app').classList.toggle('norail', !G.S.started); document.body.classList.toggle('norail', !G.S.started);
  const v = $('view');
  if (!G.S.started) return onboarding(v);
  (Object.assign({home, season, events, lineup, cards, store, market, sets}, G.XVIEWS)[view] || home)(v);
  v.querySelectorAll('[data-back]').forEach(b => b.onclick = () => { G.sfx('tap'); go(b.dataset.back); });
}
G.render = render;

/* ---------------- onboarding ---------------- */
function onboarding(v) {
  let pick = sub.pick || null;
  const keep = v.querySelector('.ob .main'), y = keep ? keep.getBoundingClientRect().top : null;
  v.innerHTML = `<div class="ob">
    <div class="side">
      <div class="logo stadium"><h1>Ninth <span>&amp;</span> Glory</h1><p>Build a team from player cards. Win seasons. Chase the Glory Series.</p></div>
      <button class="btn go" id="startBtn" ${pick ? '' : 'disabled'} style="width:100%;min-height:54px;font-size:22px">${pick ? 'Start as the ' + esc(G.team(pick).name) : 'Pick a team to start'}</button>
      <p class="muted" style="margin:0;text-align:center;font-size:14px">You start with a rookie roster, 5,000 coins, 60 gems and a free Gold pack.</p>
      <button class="btn alt" id="haveCode" style="width:100%">I have a save code</button>
    </div>
    <div class="main"><h2>Choose your franchise</h2>
    <div class="teams">${G.TEAMS.map(t => `<button class="teambtn ${pick === t.id ? 'on' : ''}" data-t="${t.id}">${G.shield(t, 40)}<span><b>${esc(t.city)}</b><b>${esc(t.name)}</b></span></button>`).join('')}</div></div>
  </div>`;
  if (y != null) { const m = v.querySelector('.ob .main'); v.scrollTop += m.getBoundingClientRect().top - y; }
  $('haveCode').onclick = () => moveSave(true);
  v.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { sub.pick = b.dataset.t; G.sfx('tap'); onboarding(v); });
  const sb = $('startBtn');
  if (sb) sb.onclick = () => {
    if (!sub.pick) return;
    G.startFranchise(sub.pick);
    go('home');
    openPack(G.PACKS.find(p => p.id === 'gold'), true);
  };
}

/* ---------------- home ---------------- */
function home(v) {
  const R = G.ratings();
  const se = G.S.season;
  const ng = G.nextGame();
  const me = G.team(G.S.team);
  const rec = se ? se.table[G.S.team] : {w: 0, l: 0, t: 0};
  const daily = G.dailyEvents();
  const dailyLeft = daily.filter(e => !(G.S.daily[e.id])).length;
  let hero;
  if (ng) {
    const op = G.team(ng.opp);
    hero = `<div class="hero stadium">
      <div class="meta"><span>Season ${se.num} · ${esc(se.tier)}</span><span>${esc(ng.label)} · ${rec.w}-${rec.l}${rec.t ? '-' + rec.t : ''}</span></div>
      <div class="mu">
        <div class="side">${G.shield(me, 64)}<b>${esc(me.name)}</b><small>${R.ovr} OVR</small></div>
        <div class="vsx">VS</div>
        <div class="side">${G.shield(op, 64)}<b>${esc(op.name)}</b><small>${G.oppOvr(ng.opp)} OVR</small></div>
      </div>
      <button class="btn go play" id="playNext">Play ${esc(ng.label.toLowerCase())}</button></div>`;
  } else {
    const po = se && se.po;
    const msg = !po ? '' : po.missed ? 'Missed the playoffs this year.' : po.out === 'champ' ? 'Glory Series champions!' : po.out === 'final' ? 'Lost in the Glory Series.' : 'Knocked out in the semifinal.';
    hero = `<div class="hero stadium"><div class="meta"><span>Season ${se ? se.num : 1} complete</span><span>${rec.w}-${rec.l}${rec.t ? '-' + rec.t : ''}</span></div>
      <div class="mu"><div class="side" style="grid-column:1/-1">${G.shield(me, 72)}<b>${esc(msg)}</b><small>Next: ${esc(G.SEASON_TIERS[Math.min(se ? se.num : 0, G.SEASON_TIERS.length - 1)].name)} difficulty</small></div></div>
      <button class="btn go play" id="newSeason">Start season ${se ? se.num + 1 : 1}</button></div>`;
  }
  const seen = G.S.seen || (G.S.seen = {});
  const nstep = nextStep(ng, dailyLeft);
  const guide = !seen.welcome ? `<div class="welcome">
      <h3>Welcome, skipper</h3>
      <ol><li><b>Open your free pack</b> in the Store for new players.</li><li><b>Try Spring training</b> in Events to learn the controls in a minute.</li><li><b>Play your first game</b> with the big Play button.</li></ol>
      <div class="bar-row"><button class="btn alt sm" id="howTo">How to play</button><button class="btn go sm" id="gotIt">Let's go</button></div></div>`
    : nstep ? `<button class="next" id="nextStep"><span class="ni">${nstep.icon}</span><span><small>Next step</small><b>${esc(nstep.t)}</b><span>${esc(nstep.d)}</span></span><span class="go-arrow">›</span></button>` : '';
  v.innerHTML = `<div class="home"><div class="home-hero">${hero}</div><div class="home-main">${guide}
    <div class="grid">
      <button class="tile t-play" data-go="play" style="grid-column:1/-1"><div><h3>Game modes</h3><p>The Call-Up career story · Ladder · Gauntlet · Milestones</p></div><span class="pill ${G.msClaimable() ? 'hot' : ''}">${G.msClaimable() ? G.msClaimable() + ' reward' + (G.msClaimable() > 1 ? 's' : '') + ' to claim' : G.S.career && !G.S.career.done ? 'The Call-Up · Chapter ' + (G.S.career.ch + 1) : G.LADDER[G.ladderRank()].name + ' on the Ladder'}</span></button>
      <button class="tile" data-go="season"><div><h3>Season</h3><p>Schedule, standings and playoffs</p></div><span class="pill">${rec.w}-${rec.l}${rec.t ? '-' + rec.t : ''} record</span></button>
      <button class="tile t-ev" data-go="events"><div><h3>Live events</h3><p>Daily challenges, programs and rewards</p></div>${dailyLeft ? `<span class="pill hot">${dailyLeft} daily left</span>` : `<span class="pill">Dailies done</span>`}</button>
      <button class="tile" data-go="lineup"><div><h3>Lineup</h3><p>BAT ${R.bat} · PIT ${R.pit} · FLD ${R.fld}</p></div><span class="big">${R.ovr} <small style="font-size:16px">OVR</small></span></button>
      <button class="tile t-st" data-go="store"><div><h3>Store</h3><p>${G.S.free && G.S.free.length ? 'You have a free pack to open' : 'Packs from Bronze to Legend'}</p></div>${G.S.free && G.S.free.length ? '<span class="pill hot">Free pack</span>' : '<span class="pill">6 packs</span>'}<span class="art"><span class="pk gold" style="width:54px;height:74px"><span style="font-size:20px">G</span></span></span></button>
      <button class="tile t-ah" data-go="market"><div><h3>Auction house</h3><p>Buy players or list your own</p></div><span class="pill">${G.S.listings.length} listed</span></button>
      <button class="tile t-se" data-go="sets"><div><h3>Sets</h3><p>Trade players and badges for upgrades</p></div><span class="pill">${G.S.items.badge} badges · ${G.S.items.token} tokens</span></button>
      <button class="tile" data-go="cards" style="grid-column:1/-1;min-height:84px"><div><h3>My cards</h3><p>${G.S.cards.length} players in your collection · ${G.S.items.trophy} trophies · ${G.S.stats.titles} titles</p></div></button>
    </div></div></div>`;
  v.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { G.sfx('tap'); go(b.dataset.go); });
  const pn = $('playNext'); if (pn) pn.onclick = playSeasonGame;
  const gi = $('gotIt'); if (gi) gi.onclick = () => { seen.welcome = 1; G.save(); G.sfx('tap'); render(); };
  const ht = $('howTo'); if (ht) ht.onclick = () => { G.sfx('tap'); sheet('How to play', G.helpHTML()); };
  const nx = $('nextStep'); if (nx) nx.onclick = () => { G.sfx('tap'); if (nstep.fn) nstep.fn(); else go(nstep.go, nstep.sub); };
  const ns = $('newSeason'); if (ns) ns.onclick = () => { G.newSeason(); G.sfx('coin'); render(); };
}

function upgrades() {
  const used = new Set(Object.values(G.S.lineup));
  const all = G.owned().sort((a, b) => b.c.ovr - a.c.ovr);
  let n = 0;
  for (const sl of G.SLOTS) {
    const cur = G.slotCard(sl.s);
    const pick = all.find(o => G.fits(o.c.pos, sl.p) && !used.has(o.uid));
    if (pick && (!cur || pick.c.ovr > cur.ovr)) { n++; used.add(pick.uid); }
  }
  return n;
}
const NI = {
  pack: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="6" y="3" width="12" height="18" rx="2" transform="rotate(-6 12 12)"/><path d="M9 8h6"/></svg>',
  learn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20V5M5 12l7-7 7 7"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/></svg>',
};
function nextStep(ng, dailyLeft) {
  if (G.S.free && G.S.free.length) return {go: 'store', icon: NI.pack, t: 'Open your free pack', d: 'New players are waiting in the Store.'};
  const tn = G.EVENTS.find(e => e.prog === 'train' && !G.S.ev[e.id]);
  if (tn && G.S.stats.games < 3) return {go: 'events', sub: {tab: 'train'}, icon: NI.learn, t: 'Spring training: ' + tn.name, d: 'A quick lesson that pays coins the first time.'};
  const up = upgrades();
  if (up) return {icon: NI.up, t: `Start your best players (${up} upgrade${up > 1 ? 's' : ''})`, d: 'Tap to put your highest-rated players in the lineup.', fn: () => { G.bestLineup(); G.save(); G.sfx('coin'); toast('Lineup set to your best players.'); render(); }};
  const ms = G.msClaimable();
  if (ms) return {go: 'ms', icon: NI.star, t: `${ms} milestone reward${ms > 1 ? 's' : ''} to claim`, d: 'Goals you reached are paying out. Tap to collect.'};
  if (!G.S.career && G.S.stats.games >= 1) return {go: 'climb', icon: NI.learn, t: 'New: The Call-Up', d: 'Create a player and live the story from a small-town diamond to the Glory Series.'};
  if (dailyLeft) return {go: 'events', sub: {tab: 'daily'}, icon: NI.star, t: `${dailyLeft} daily challenge${dailyLeft > 1 ? 's' : ''} left`, d: 'Quick wins for coins and XP. New ones every day.'};
  if (G.S.coins >= 2500) return {go: 'store', icon: NI.pack, t: 'You can afford a Silver pack', d: G.fmt(G.S.coins) + ' coins to spend in the Store.'};
  return null;
}

/* ---------------- season ---------------- */
function playSeasonGame() {
  const ng = G.nextGame();
  if (!ng) return;
  G.sfx('tap');
  const se = G.S.season;
  const playoff = se.phase === 'po';
  G.E.startGame({oppId: ng.opp, oppOvr: G.oppOvr(ng.opp), label: (playoff ? '' : 'Season ' + se.num + ' · ') + ng.label, onEnd: r => {
    const wk = se.week;
    const rw = [];
    const base = playoff ? 2000 : 700 + wk * 60;
    G.give({coins: r.res === 'W' ? base : r.res === 'T' ? Math.round(base * 0.5) : Math.round(base * 0.3), xp: r.res === 'W' ? 160 : 80}, rw);
    if (r.us) G.give({coins: Math.min(10, r.us) * 40}, rw);
    G.S.stats.games++; if (r.res === 'W') G.S.stats.wins++; G.addStats(r);
    G.finishSeasonGame(r.us, r.them);
    const s2 = G.S.season;
    if (s2.phase === 'done' && s2.po && !s2.po.paid) {
      s2.po.paid = 1;
      if (s2.po.out === 'champ') { G.give({coins: 5000, gems: 60, trophy: 1, xp: 400}, rw); G.S.free = [...(G.S.free || []), 'elite']; rw.push({k: 'pack', n: 'Elite pack'}); }
      else if (s2.po.out === 'final') G.give({coins: 2500, gems: 25, xp: 250}, rw);
      else if (s2.po.out === 'semi') G.give({coins: 1500, gems: 15, xp: 150}, rw);
      else G.give({coins: 600, xp: 100}, rw);
    }
    G.save();
    return {rewards: rw, kind: 'season'};
  }});
}
function season(v) {
  const se = G.S.season;
  const tab = sub.tab || 'sched';
  const me = G.S.team;
  const st = G.standings();
  const ng = G.nextGame();
  let body = '';
  if (tab === 'sched') {
    body = `<div class="sched">${se.sched.map((g, i) => {
      const t = G.team(g.opp);
      const done = g.us != null;
      const res = done ? (g.us > g.them ? 'W' : g.us < g.them ? 'L' : 'T') : '';
      const next = !done && i === se.week && se.phase === 'reg';
      return `<div class="row"><span class="slotlbl">G${i + 1}</span>${G.shield(t, 34)}<div class="grow"><h3>${esc(t.city)} ${esc(t.name)}</h3><p>${G.oppOvr(g.opp)} OVR</p></div>${done ? `<span class="res ${res}">${res} ${g.us}-${g.them}</span>` : next ? `<button class="btn go sm" data-play>Play</button>` : '<span class="muted">Upcoming</span>'}</div>`;
    }).join('')}</div>`;
  } else if (tab === 'table') {
    body = `<div class="panel" style="padding:6px 8px;overflow-x:auto"><table class="tbl"><thead><tr><th>#</th><th>Team</th><th>W</th><th>L</th><th>T</th><th>Diff</th></tr></thead><tbody>
      ${st.map((r, i) => { const t = G.team(r.id); return `<tr class="${r.id === me ? 'me' : ''} ${i === 4 ? 'cut' : ''}"><td>${i + 1}</td><td><span class="tn"><i style="background:${t.c1};color:${t.c2}">${t.id}</i>${esc(t.name)}</span></td><td>${r.w}</td><td>${r.l}</td><td>${r.t}</td><td>${r.pf - r.pa > 0 ? '+' : ''}${r.pf - r.pa}</td></tr>`; }).join('')}
      </tbody></table></div><p class="muted">Top 4 make the playoffs. The 1 seed plays the 4 seed, 2 plays 3, and the winners meet in the Glory Series.</p>`;
  } else {
    const po = se.po;
    if (!po) body = `<p class="empty">The playoffs start after game ${se.sched.length}.</p>`;
    else if (po.missed) body = `<p class="empty">You finished outside the top 4 this season.</p>`;
    else {
      const T = id => { const t = G.team(id); return `<span class="tn"><i style="background:${t.c1};color:${t.c2}">${t.id}</i>${esc(t.name)}</span>`; };
      const s = po.seeds;
      body = `<div class="row"><div class="grow"><h3>Semifinal</h3><p>${s.map((id, i) => (i + 1) + '. ' + G.team(id).name).join(' · ')}</p></div></div>
        ${po.semi ? `<div class="row"><div class="grow">${T(me)} vs ${T(po.semi.opp)}</div><span class="res ${po.semi.us > po.semi.them ? 'W' : 'L'}">${po.semi.us}-${po.semi.them}</span></div>` : ''}
        ${po.otherResult ? `<div class="row"><div class="grow">${T(po.otherSemi[0])} vs ${T(po.otherSemi[1])}</div><span class="res">${po.otherResult[0]}-${po.otherResult[1]}</span></div>` : ''}
        ${po.final ? `<div class="row"><div class="grow"><h3>Glory Series</h3>${T(me)} vs ${T(po.final.opp)}</div><span class="res ${po.final.us > po.final.them ? 'W' : 'L'}">${po.final.us}-${po.final.them}</span></div>` : ''}
        ${ng ? `<button class="btn go" data-play style="width:100%;margin-top:12px">Play ${esc(ng.label)}</button>` : ''}`;
    }
  }
  const rec = se.table[me] || {w: 0, l: 0, t: 0};
  v.innerHTML = `<div class="split"><aside class="side">${backBtn('home', 'Home')}
      <div><h2>Season ${se.num}</h2><p class="sub">${esc(se.tier)} difficulty · opponents ${Math.min(...se.sched.map(g => G.oppOvr(g.opp)))}-${Math.max(...se.sched.map(g => G.oppOvr(g.opp)))} OVR · record ${rec.w}-${rec.l}${rec.t ? '-' + rec.t : ''}</p></div>
      <div class="vtabs">${[['sched', 'Schedule'], ['table', 'Standings'], ['po', 'Playoffs']].map(([k, n]) => `<button class="vtab ${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
      ${se.phase === 'done' ? `<button class="btn go" id="ns">New season</button>` : ng && tab !== 'sched' ? `<button class="btn go" data-play>Play ${esc(ng.label.toLowerCase())}</button>` : ''}
    </aside><div class="main">${body}</div></div>`;
  v.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sub.tab = b.dataset.tab; render(); });
  v.querySelectorAll('[data-play]').forEach(b => b.onclick = playSeasonGame);
  const ns = $('ns'); if (ns) ns.onclick = () => { G.newSeason(); render(); };
}

/* ---------------- events ---------------- */
function events(v) {
  const tab = sub.tab || 'daily';
  const progs = [{id: 'daily', name: 'Daily', blurb: 'Three new challenges every day. First clear pays full rewards.'}, ...G.PROGRAMS];
  const P = progs.find(p => p.id === tab);
  const list = tab === 'daily' ? G.dailyEvents() : G.EVENTS.filter(e => e.prog === tab);
  const left = p => p.id === 'daily' ? G.dailyEvents().filter(e => !G.S.daily[e.id]).length : 0;
  const stars = p => p.id === 'daily' ? '' : (() => { const ev = G.EVENTS.filter(e => e.prog === p.id); return ev.reduce((a, e) => a + (G.S.ev[e.id] || 0), 0) + '/' + ev.length * 3 + ' ★'; })();
  v.innerHTML = `<div class="split"><aside class="side"><h2>Events</h2>
    <div class="vtabs">${progs.map(p => `<button class="vtab ${p.id === tab ? 'on' : ''}" data-tab="${p.id}">${esc(p.name)}${left(p) ? `<small>${left(p)} left</small>` : stars(p) ? `<small>${stars(p)}</small>` : ''}</button>`).join('')}</div></aside>
    <div class="main"><div class="prog-head ${tab}"><h2>${esc(P.name)}</h2><p>${esc(P.blurb)}</p>${tab === 'rr' ? `<p><b>${G.S.items.badge}</b> rookie badges. Spend 12 in Sets for an 85+ player.</p>` : tab === 'leg' ? `<p><b>${G.S.items.token}</b> legend tokens. Spend 15 in Sets for a 95+ legend.</p>` : ''}</div>
    ${list.map(e => {
      const st = tab === 'daily' ? (G.S.daily[e.id] || 0) : (G.S.ev[e.id] || 0);
      const done = tab === 'train' && st > 0;
      const r = e.reward;
      return `<div class="row evc"><div><h3>${esc(e.name)}</h3><p>${esc(e.desc)}</p>${G.E.starGoal(e) ? `<p class="star3">★★★ ${esc(G.E.starGoal(e))}</p>` : ''}
        <div class="meta"><span class="pill">${G.E.sideName(e)}</span><span class="pill">Opp ${e.opp} OVR</span><span class="pill">${coin}${fmt(r.coins)}</span>${r.gems ? `<span class="pill">${gem}${r.gems}</span>` : ''}${tab === 'rr' ? '<span class="pill">Up to 3 badges</span>' : tab === 'leg' ? '<span class="pill">Up to 3 tokens</span>' : ''}</div></div>
        <div style="display:grid;gap:8px;justify-items:end"><div class="stars">${[1, 2, 3].map(i => `<i class="${i <= st ? 'on' : ''}"></i>`).join('')}</div><button class="btn ${done ? 'alt' : 'go'} sm" data-ev="${e.id}">${done ? 'Replay' : st ? 'Replay' : 'Play'}</button></div></div>`;
    }).join('')}</div></div>`;
  v.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sub.tab = b.dataset.tab; render(); });
  v.querySelectorAll('[data-ev]').forEach(b => b.onclick = () => {
    const e = list.find(x => x.id === b.dataset.ev);
    G.sfx('tap');
    G.E.startEvent(e, res => eventReward(e, res));
  });
}
function eventReward(e, res) {
  const rw = [];
  if (!res.win) return {rewards: rw};
  const daily = e.prog === 'daily';
  const prev = daily ? (G.S.daily[e.id] || 0) : (G.S.ev[e.id] || 0);
  const k = 0.55 + 0.15 * res.stars;
  const first = prev === 0;
  if (e.prog === 'train') {
    if (first) G.give({coins: e.reward.coins, xp: e.reward.xp, gems: e.reward.gems || 0}, rw);
    else G.give({xp: 10}, rw);
  } else {
    const mult = first ? 1 : daily ? 0.2 : 0.45;
    G.give({coins: Math.round(e.reward.coins * k * mult / 10) * 10, xp: Math.round(e.reward.xp * k * (first ? 1 : 0.5)), gems: first ? (e.reward.gems || 0) : 0}, rw);
    if (res.stars > prev && !first && e.reward.gems && res.stars === 3) G.give({gems: Math.round(e.reward.gems / 2)}, rw);
    if (e.prog === 'rr') G.give({badge: res.stars}, rw);
    if (e.prog === 'leg') G.give({token: res.stars}, rw);
  }
  if (daily) {
    // keep only today's entries
    const keep = {};
    for (const id in G.S.daily) if (id.endsWith(G.today())) keep[id] = G.S.daily[id];
    keep[e.id] = Math.max(prev, res.stars);
    G.S.daily = keep;
  } else G.S.ev[e.id] = Math.max(prev, res.stars);
  G.save();
  return {rewards: rw};
}

/* ---------------- lineup ---------------- */
const orderHTML = () => '<div class="sec"><h2>Batting order</h2></div>' + G.order().map((s, i) => {
  const c = G.slotCard(s);
  return `<button class="row ${sub.swap === i ? 'picked' : ''}" data-ord="${i}" style="width:100%;text-align:left"><span class="slotlbl">${i + 1}</span>${mini(c)}<div class="grow"><h3>${c ? esc(c.name) : 'Empty'}</h3><p>${s}${c ? ` · CON ${c.a.CON} · POW ${c.a.POW} · EYE ${c.a.EYE} · SPD ${c.a.SPD}` : ''}</p></div>${sub.swap === i ? '<span class="pill hot">Trade with…</span>' : ''}</button>`;
}).join('');
function lineup(v) {
  const R = G.ratings();
  const tab = sub.tab || 'field';
  const sec = (title, side) => `<div class="sec"><h2>${title}</h2></div>` + G.SLOTS.filter(s => s.side === side).map(s => {
    const c = G.slotCard(s.s);
    return `<button class="row" data-slot="${s.s}" style="width:100%;text-align:left"><span class="slotlbl">${s.s}</span>${mini(c)}<div class="grow"><h3>${c ? esc(c.name) : 'Empty'}</h3><p>${c ? G.KEY_ATTRS[c.pos].slice(0, 4).map(k => k + ' ' + c.a[k]).join(' · ') : 'Tap to add a ' + G.POS_NAME[s.p].toLowerCase()}</p></div></button>`;
  }).join('');
  v.innerHTML = `<div class="split"><aside class="side"><h2>Lineup</h2>
    <div class="rat"><div class="main"><b>${R.ovr}</b><span>Team OVR</span></div><div><b>${R.bat}</b><span>Batting</span></div><div><b>${R.pit}</b><span>Pitching</span></div><div><b>${R.fld}</b><span>Fielding</span></div></div>
    <div class="tabs">${[['field', 'Players'], ['order', 'Batting order']].map(([k, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
    <div class="bar-row"><button class="btn go" id="best">Best lineup</button><button class="btn alt" id="toCards">My cards (${G.S.cards.length})</button></div>
    <p class="note">${tab === 'order' ? 'Tap two hitters to trade their spots. Best lineup resets the order.' : 'Tap a player to make a change.'}</p></aside>
    <div class="main">${tab === 'order' ? orderHTML() : sec('Hitters', 'H') + sec('Pitchers', 'P')}</div></div>`;
  v.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sub.tab = b.dataset.tab; sub.swap = null; render(); });
  v.querySelectorAll('[data-ord]').forEach(b => b.onclick = () => {
    const i = +b.dataset.ord;
    G.sfx('tap');
    if (sub.swap == null) sub.swap = i;
    else { const o = G.order().slice(); [o[i], o[sub.swap]] = [o[sub.swap], o[i]]; G.S.order = o; sub.swap = null; G.save(); }
    render();
  });
  $('best').onclick = () => { G.bestLineup(); G.save(); G.sfx('coin'); toast('Lineup set to your best players.'); render(); };
  $('toCards').onclick = () => go('cards');
  v.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => pickSlot(b.dataset.slot));
}
function pickSlot(slot) {
  const sl = G.SLOTS.find(s => s.s === slot);
  const cur = G.S.lineup[slot];
  const list = G.owned().filter(o => G.fits(o.c.pos, sl.p)).sort((a, b) => b.c.ovr - a.c.ovr);
  const where = uid => { for (const k in G.S.lineup) if (G.S.lineup[k] === uid) return k; return null; };
  sheet(G.SLOT_NAME[slot], list.length ? `<div class="cards">${list.map(o => { const w = where(o.uid); return `<div style="position:relative">${G.cardHTML(o.c, `data-uid="${o.uid}"`)}${w ? `<span class="tag">${w === slot ? 'Starting' : w}</span>` : ''}</div>`; }).join('')}</div>
    <p class="muted">Picking someone who starts elsewhere trades the two spots when both can play them.</p>` : `<p class="empty">You don't own a ${G.POS_NAME[sl.p].toLowerCase()} yet. Find one in the Store or the Auction house.</p>`, b => {
    b.querySelectorAll('[data-uid]').forEach(el => el.onclick = () => {
      const uid = +el.dataset.uid;
      const w = where(uid);
      if (w && w !== slot) {
        // trade places when the current starter can play the other spot, otherwise leave it open
        const cp = cur != null ? G.card(G.pidOf(cur)) : null;
        if (cp && G.fits(cp.pos, G.SLOTS.find(s => s.s === w).p)) G.S.lineup[w] = cur; else delete G.S.lineup[w];
      }
      G.S.lineup[slot] = uid;
      G.save(); G.sfx('tap'); closeSheet(); render();
    });
  });
}

/* ---------------- collection ---------------- */
function cards(v) {
  const pos = sub.pos || 'All';
  const sort = sub.sort || 'ovr';
  let list = G.owned();
  if (pos !== 'All') list = list.filter(o => o.c.pos === pos);
  list.sort(sort === 'ovr' ? (a, b) => b.c.ovr - a.c.ovr : (a, b) => b.uid - a.uid);
  v.innerHTML = `<div class="split"><aside class="side">${backBtn('lineup', 'Lineup')}
    <div><h2>My cards</h2><p class="sub">${list.length} ${pos === 'All' ? 'players' : G.POS_NAME[pos].toLowerCase() + (list.length === 1 ? '' : 's')}</p></div>
    <div class="fgrid">${['All', ...G.POS_LIST].map(p => `<button class="chip ${p === pos ? 'on' : ''}" data-pos="${p}">${p}</button>`).join('')}</div>
    <button class="btn alt sm" id="srt">${sort === 'ovr' ? 'Sort: rating' : 'Sort: newest'}</button></aside>
    <div class="main">${list.length ? `<div class="cards">${list.map(o => `<div style="position:relative">${G.cardHTML(o.c, `data-uid="${o.uid}"`)}${G.inLineup(o.uid) ? '<span class="tag">Starter</span>' : ''}</div>`).join('')}</div>` : '<p class="empty">No players here.</p>'}</div></div>`;
  v.querySelectorAll('[data-pos]').forEach(b => b.onclick = () => { sub.pos = b.dataset.pos; render(); });
  $('srt').onclick = () => { sub.sort = sort === 'ovr' ? 'new' : 'ovr'; render(); };
  v.querySelectorAll('[data-uid]').forEach(b => b.onclick = () => cardDetail(+b.dataset.uid));
}
function attrsHTML(c) {
  const keys = G.KEY_ATTRS[c.pos];
  return `<div class="attrs">${keys.map(k => `<div class="attr"><span>${G.ATTR_NAME[k]}</span><b>${c.a[k]}</b><i><em style="width:${c.a[k]}%;background:${c.a[k] >= 85 ? 'var(--good)' : c.a[k] >= 70 ? 'var(--gold)' : 'var(--acc)'}"></em></i></div>`).join('')}</div>`;
}
function cardDetail(uid) {
  const pid = G.pidOf(uid); if (pid == null) return;
  const c = G.card(pid);
  const starter = G.inLineup(uid);
  const qs = G.quickSell(c);
  sheet(c.name, `<div class="det"><div>${G.cardHTML(c)}</div><div>
      <p style="margin:0 0 8px"><b>${c.ovr} OVR ${G.POS_NAME[c.pos]}</b><br><span class="muted">${esc(c.prog === 'Core' ? G.TIERS[c.tier].name : c.prog)} · ${esc(G.team(c.team).city)} ${esc(G.team(c.team).name)} · #${c.num}<br>${G.handText(c)}${G.isP(c.pos) ? ' · ' + G.traitsOf(c.name, c.pos).mix.map(k => G.PITCHES[k].name).join(', ') : ''}</span></p>
      ${attrsHTML(c)}
      ${c.career ? '' : `<p class="muted" style="margin:10px 0 0">Market value about ${coin}${fmt(G.value(c))}</p>`}</div></div>
    ${c.career ? `<p class="muted" style="margin:10px 0 0">Your player from The Call-Up. The rating grows as the story goes on, and this card can't be sold.</p>` : ''}
    <div class="bar-row">${starter ? '<button class="btn alt" disabled>In your lineup</button>' : c.career ? '<button class="btn go" id="st">Start</button>' : `<button class="btn alt" id="qs">Quick sell ${coin}${fmt(qs)}</button><button class="btn gold" id="lst">List on market</button><button class="btn go" id="st">Start</button>`}</div>`, b => {
    const q = b.querySelector('#qs');
    if (q) q.onclick = () => confirmBox('Quick sell', `Sell ${esc(c.name)} for ${fmt(qs)} coins? This can't be undone.`, 'Sell', () => { G.removeCard(uid); G.S.coins += qs; G.save(); G.sfx('coin'); toast(`Sold for ${fmt(qs)} coins.`); render(); });
    const l = b.querySelector('#lst');
    if (l) l.onclick = () => listSheet(uid);
    const s = b.querySelector('#st');
    if (s) s.onclick = () => {
      // the first open spot this player can fill, otherwise the weakest starter's
      if (starter) return;
      const slots = G.SLOTS.filter(x => G.fits(c.pos, x.p)).map(x => x.s);
      let target = slots.find(x => G.S.lineup[x] == null);
      if (!target) target = slots.sort((a, b2) => (G.slotCard(a) ? G.slotCard(a).ovr : 0) - (G.slotCard(b2) ? G.slotCard(b2).ovr : 0))[0];
      G.S.lineup[target] = uid; G.save(); closeSheet(); toast(`${esc(c.name)} now starts at ${target}.`); render();
    };
  });
}

/* ---------------- store & packs ---------------- */
function store(v) {
  const free = G.S.free || [];
  v.innerHTML = `<form class="promo" id="promoForm" autocomplete="off">
      <label for="promoIn"><b>Promo code</b><span>Got a code? Type it in for a reward.</span></label>
      <div class="promo-row"><input id="promoIn" type="text" inputmode="text" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="32" placeholder="Enter code"><button class="btn go" type="submit">Redeem</button></div>
      <p id="promoMsg" aria-live="polite"></p>
    </form>
    ${free.length ? `<div class="row free" style="margin-bottom:12px"><div class="grow"><h3>Free ${esc(G.PACKS.find(p => p.id === free[0]).name)}</h3><p>A reward waiting for you.</p></div><button class="btn gold" id="claim">Open</button></div>` : ''}
    <div class="packs">${G.PACKS.map(p => {
      const can = (p.cur === 'coins' ? G.S.coins : G.S.gems) >= p.cost;
      return `<div class="pack"><div class="packart"><span class="pk ${p.id}"><span>${p.name[0]}</span></span></div><h3>${esc(p.name)}</h3><p>${esc(p.blurb)}</p>
        <button class="btn ${can ? 'go' : 'alt'}" data-buy="${p.id}" ${can ? '' : 'disabled'}>${p.cur === 'coins' ? coin : gem}${fmt(p.cost)}</button></div>`;
    }).join('')}</div>
    <div class="sec"><h2>Pack odds</h2></div>
    <div class="panel" style="overflow-x:auto"><table class="tbl"><thead><tr><th style="text-align:left">Pack</th><th>Bronze</th><th>Silver</th><th>Gold</th><th>Elite</th><th>Legend</th></tr></thead><tbody>
      ${G.PACKS.map(p => `<tr><td style="text-align:left">${esc(p.name)}</td>${['B', 'S', 'G', 'E', 'L'].map(t => `<td>${p.odds[t] ? Math.round(p.odds[t] * 100) + '%' : '–'}</td>`).join('')}</tr>`).join('')}
    </tbody></table></div><p class="muted">Odds are per card. Gold, Pro, Elite and Legends packs also guarantee one card of their headline tier. Earn gems from level-ups, events, daily logins and playoff runs.</p>`;
  v.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const p = G.PACKS.find(x => x.id === b.dataset.buy);
    confirmBox('Buy ' + p.name, `Spend ${fmt(p.cost)} ${p.cur} on a ${esc(p.name)}?`, 'Buy and open', () => {
      if (p.cur === 'coins') { if (G.S.coins < p.cost) return; G.S.coins -= p.cost; } else { if (G.S.gems < p.cost) return; G.S.gems -= p.cost; }
      openPack(p);
    });
  });
  const cl = $('claim');
  if (cl) cl.onclick = () => { const id = G.S.free.shift(); openPack(G.PACKS.find(p => p.id === id), true); };
  $('promoForm').onsubmit = e => {
    e.preventDefault();
    const inp = $('promoIn'), msg = $('promoMsg');
    const r = G.redeemCode(inp.value);
    if (!r.ok) { G.sfx('tap'); msg.className = 'bad'; msg.textContent = r.msg; return; }
    inp.blur();
    G.sfx('coin');
    if (r.team) { toast('Code accepted: a full team of Legends!'); return legendTeam(r.team); }
    const p = G.PACKS.find(x => x.id === r.pack);
    toast(`Code accepted: free ${esc(p.name)}!`);
    // open it right away; the pack is already saved, so leaving now keeps it
    G.S.free.splice(G.S.free.lastIndexOf(r.pack), 1);
    openPack(p, true);
  };
}
function legendTeam(cards) {
  const o = $('opener');
  o.hidden = false;
  o.innerHTML = `<div class="wrap lt"><h2 style="font-size:34px">Legendary team!</h2>
    <p class="muted" style="margin:0">${cards.length} Legends joined your club, and they're already starting in your lineup.</p>
    <div class="cards lt-cards">${cards.map(c => G.cardHTML(c)).join('')}</div>
    <div class="bar-row" style="width:min(420px,100%)"><button class="btn alt" id="ltLineup">See lineup</button><button class="btn go" id="ltDone">Collect</button></div></div>`;
  G.sfx('reveal');
  $('ltDone').onclick = () => { o.hidden = true; o.innerHTML = ''; render(); };
  $('ltLineup').onclick = () => { o.hidden = true; o.innerHTML = ''; go('lineup'); };
}
function openPack(p, free) {
  const got = G.openPack(p);
  for (const c of got) G.addCard(c.id);
  G.save();
  const o = $('opener');
  o.hidden = false;
  o.innerHTML = `<div class="wrap"><h2 style="font-size:34px">${free ? 'Free ' : ''}${esc(p.name)}</h2><button class="pk ${p.id} bigpk" id="tapPack" aria-label="Open pack"><span>${p.name[0]}</span></button><p class="muted">Tap the pack to open it</p></div>`;
  G.sfx('tap');
  $('tapPack').onclick = () => {
    G.sfx('flip');
    o.innerHTML = `<div class="wrap"><h2 style="font-size:34px">${esc(p.name)}</h2>
      <div class="row5" style="--n:${got.length}">${got.map((c, i) => `<div class="flip" data-i="${i}"><div class="fb">9&amp;G</div><div class="ff">${G.cardHTML(c)}</div></div>`).join('')}</div>
      <div class="bar-row" style="width:min(420px,100%)"><button class="btn alt" id="pkLineup">Best lineup</button><button class="btn go" id="pkDone">Collect</button></div></div>`;
    const flips = [...o.querySelectorAll('.flip')];
    flips.forEach((f, i) => setTimeout(() => { f.classList.add('open'); G.sfx(i === flips.length - 1 && got[i].tier >= 'E' && ['E', 'L'].includes(got[i].tier) ? 'reveal' : 'flip'); }, 350 + i * 420));
    $('pkDone').onclick = () => { o.hidden = true; o.innerHTML = ''; render(); };
    $('pkLineup').onclick = () => { G.bestLineup(); G.save(); o.hidden = true; o.innerHTML = ''; toast('Lineup updated with your best players.'); render(); };
  };
}

/* ---------------- auction house ---------------- */
function market(v) {
  const tab = sub.tab || 'buy';
  const pos = sub.pos || 'All', tier = sub.tier || 'All';
  let body = '', side = '';
  if (tab === 'buy') {
    let ls = G.listings();
    if (pos !== 'All') ls = ls.filter(l => G.card(l.pid).pos === pos);
    if (tier !== 'All') ls = ls.filter(l => G.card(l.pid).tier === tier);
    ls.sort((a, b) => sub.sort === 'price' ? a.price - b.price : G.card(b.pid).ovr - G.card(a.pid).ovr);
    const mins = Math.ceil((600000 - Date.now() % 600000) / 60000);
    side = `<div class="sel-row"><label class="sel">Position<select id="fPos">${['All', ...G.POS_LIST].map(p => `<option value="${p}" ${p === pos ? 'selected' : ''}>${p === 'All' ? 'All' : p}</option>`).join('')}</select></label>
      <label class="sel">Tier<select id="fTier">${['All', 'B', 'S', 'G', 'E', 'L'].map(t => `<option value="${t}" ${t === tier ? 'selected' : ''}>${t === 'All' ? 'All' : G.TIERS[t].name}</option>`).join('')}</select></label></div>
      <button class="btn alt sm" id="msort">${sub.sort === 'price' ? 'Sort: lowest price' : 'Sort: best rating'}</button>
      <p class="note">${ls.length} for sale. New listings arrive in ${mins} min.</p>`;
    body = `${ls.length ? ls.map(l => { const c = G.card(l.pid); return `<div class="row">${mini(c)}<button class="grow" data-view="${l.pid}" style="text-align:left"><h3>${esc(c.name)}</h3><p>${G.POS_NAME[c.pos]} · ${esc(c.prog === 'Core' ? G.TIERS[c.tier].name : c.prog)} · ${l.mins}m left</p></button><div style="display:grid;gap:6px;justify-items:end"><span class="price">${coin}${fmt(l.price)}</span><button class="btn ${G.S.coins >= l.price ? 'go' : 'alt'} sm" data-buy="${l.i}" ${G.S.coins >= l.price ? '' : 'disabled'}>Buy now</button></div></div>`; }).join('') : '<p class="empty">Nothing matches. Try other filters.</p>'}`;
  } else {
    const now = Date.now();
    side = `<button class="btn go" id="newList" style="width:100%">List a player</button><p class="note">Listing near market value sells most often. The house keeps 10%.</p>`;
    body = `${G.S.listings.length ? G.S.listings.map(l => { const c = G.card(l.pid); const s = Math.max(0, Math.ceil((l.until - now) / 1000)); return `<div class="row">${mini(c)}<div class="grow"><h3>${esc(c.name)}</h3><p>Listed for ${fmt(l.price)} · ${s > 0 ? 'ends in ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : 'settling…'}</p></div><span class="price">${coin}${fmt(l.price)}</span></div>`; }).join('') : '<p class="empty">You have no players listed. Listing near market value sells most often; the house keeps 10%.</p>'}`;
  }
  v.innerHTML = `<div class="split"><aside class="side"><h2>Auction house</h2>
    <div class="tabs">${[['buy', 'Buy'], ['sell', 'Selling (' + G.S.listings.length + ')']].map(([k, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>${side}</aside>
    <div class="main">${body}</div></div>`;
  const fp = $('fPos'); if (fp) fp.onchange = () => { sub.pos = fp.value; render(); };
  const ft = $('fTier'); if (ft) ft.onchange = () => { sub.tier = ft.value; render(); };
  v.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sub.tab = b.dataset.tab; render(); });
  v.querySelectorAll('[data-pos]').forEach(b => b.onclick = () => { sub.pos = b.dataset.pos; render(); });
  v.querySelectorAll('[data-tier]').forEach(b => b.onclick = () => { sub.tier = b.dataset.tier; render(); });
  const ms = $('msort'); if (ms) ms.onclick = () => { sub.sort = sub.sort === 'price' ? 'ovr' : 'price'; render(); };
  v.querySelectorAll('[data-view]').forEach(b => b.onclick = () => { const c = G.card(+b.dataset.view); sheet(c.name, `<div class="det"><div>${G.cardHTML(c)}</div><div>${attrsHTML(c)}</div></div>`); });
  v.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
    const l = G.listings().find(x => x.i === +b.dataset.buy);
    if (!l) return;
    const c = G.card(l.pid);
    confirmBox('Buy now', `Buy ${esc(c.name)} (${c.ovr} ${c.pos}) for ${fmt(l.price)} coins?`, 'Buy', () => {
      if (G.buyListing(l)) { G.sfx('coin'); toast(`${esc(c.name)} joined your collection.`); render(); }
    });
  });
  const nl = $('newList'); if (nl) nl.onclick = () => {
    const avail = G.owned().filter(o => !G.inLineup(o.uid) && !o.c.career).sort((a, b) => b.c.ovr - a.c.ovr);
    sheet('Pick a player to list', avail.length ? `<div class="cards">${avail.map(o => G.cardHTML(o.c, `data-uid="${o.uid}"`)).join('')}</div>` : '<p class="empty">Only players outside your lineup can be listed.</p>', b => {
      b.querySelectorAll('[data-uid]').forEach(el => el.onclick = () => listSheet(+el.dataset.uid));
    });
  };
}
function listSheet(uid) {
  const c = G.card(G.pidOf(uid));
  const val = G.value(c);
  let price = Math.round(val / 10) * 10;
  const step = Math.max(10, Math.round(val * 0.05 / 10) * 10);
  const draw = b => {
    const ratio = price / val;
    const odds = ratio < 0.95 ? 'Sells fast' : ratio < 1.15 ? 'Likely to sell' : ratio < 1.4 ? 'Might sell' : 'Unlikely to sell';
    b.innerHTML = `<div class="row">${mini(c)}<div class="grow"><h3>${esc(c.name)}</h3><p>Market value about ${fmt(val)}</p></div></div>
      <div class="stepper" style="margin-top:14px"><button data-d="-1" aria-label="Lower price">−</button><span class="pv">${coin} ${fmt(price)}</span><button data-d="1" aria-label="Raise price">+</button></div>
      <p class="muted" style="text-align:center">${odds}. You receive ${fmt(Math.round(price * 0.9))} after the 10% fee. Results arrive within a few minutes.</p>
      <div class="bar-row"><button class="btn alt" data-x>Cancel</button><button class="btn gold" data-ok>List player</button></div>`;
    b.querySelectorAll('[data-d]').forEach(x => x.onclick = () => { price = Math.max(step, price + step * +x.dataset.d); draw(b); });
    b.querySelector('[data-x]').onclick = closeSheet;
    b.querySelector('[data-ok]').onclick = () => { G.listCard(uid, price); closeSheet(); toast(`${esc(c.name)} listed for ${fmt(price)}.`); go('market', {tab: 'sell'}); };
  };
  sheet('List on the market', '', draw);
}

/* ---------------- sets ---------------- */
function sets(v) {
  v.innerHTML = `<div class="split"><aside class="side">${backBtn('home', 'Home')}<div><h2>Sets</h2><p class="sub">${G.S.items.badge} rookie badges · ${G.S.items.token} legend tokens</p></div>
    <p class="note">Trade players you don't need for better ones. Sets use your lowest-rated players outside the lineup first.</p></aside>
    <div class="main">${G.SETS.map(s => {
      const plan = G.setPlan(s);
      const done = !s.repeat && G.S.ev['set_' + s.id];
      const prize = s.give.pid != null ? G.card(s.give.pid) : null;
      const needs = s.need.map(n => {
        if (n.item) { const have = G.S.items[n.item] || 0; return `<span class="pill" style="${have >= n.n ? 'background:rgba(61,220,151,.25)' : ''}">${Math.min(have, n.n)}/${n.n} ${n.item === 'badge' ? 'badges' : 'tokens'}</span>`; }
        const have = G.owned().filter(o => !G.inLineup(o.uid) && o.c.tier === n.tier && (!n.pos || o.c.pos === n.pos)).length;
        return `<span class="pill" style="${have >= n.n ? 'background:rgba(61,220,151,.25)' : ''}">${Math.min(have, n.n)}/${n.n} ${G.TIERS[n.tier].name}${n.pos ? ' ' + n.pos : ''}</span>`;
      }).join('');
      return `<div class="row">${prize ? mini(prize) : `<span class="mini t-${s.give.tier}">?<small>${G.TIERS[s.give.tier].name}</small></span>`}<div class="grow"><h3>${esc(s.name)}</h3><p>${prize ? `${esc(prize.name)}, ${prize.ovr} ${prize.pos}. ` : ''}${esc(s.desc)}</p><div class="evc"><div class="meta">${needs}</div></div></div>
        <button class="btn ${plan.ok ? 'go' : 'alt'} sm" data-set="${s.id}" ${plan.ok ? '' : 'disabled'}>${done ? 'Done' : 'Trade'}</button></div>`;
    }).join('')}</div></div>`;
  v.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
    const s = G.SETS.find(x => x.id === b.dataset.set);
    const plan = G.setPlan(s);
    if (!plan.ok) return;
    sheet(s.name, `<p>You will trade:</p><div class="cards">${plan.picks.map(o => G.cardHTML(o.c)).join('')}</div>${s.need.filter(n => n.item).map(n => `<p>and ${n.n} ${n.item === 'badge' ? 'rookie badges' : 'legend tokens'}.</p>`).join('')}
      <div class="bar-row"><button class="btn alt" data-x>Cancel</button><button class="btn go" data-ok>Trade</button></div>`, sb => {
      sb.querySelector('[data-x]').onclick = closeSheet;
      sb.querySelector('[data-ok]').onclick = () => {
        const c = G.doSet(s);
        closeSheet();
        if (!c) return;
        const o = $('opener');
        o.hidden = false;
        o.innerHTML = `<div class="wrap"><h2 style="font-size:34px">Set complete</h2><div class="setcard">${G.cardHTML(c)}</div><button class="btn go" id="setOk" style="min-width:200px">Collect</button></div>`;
        G.sfx('reveal');
        $('setOk').onclick = () => { o.hidden = true; render(); };
      };
    });
  });
}

/* ---------------- settings ---------------- */
function settings() {
  const o = G.S.opts;
  const seg = (k, opts) => `<div class="tabs">${opts.map(([v, n]) => `<button class="tab ${o[k] === v ? 'on' : ''}" data-k="${k}" data-v="${v}">${n}</button>`).join('')}</div>`;
  sheet('Settings', `<div class="set-grid">
    <div class="switch"><span>Sound</span>${seg('sound', [[true, 'On'], [false, 'Off']])}</div>
    ${standalone ? `<div class="switch" style="display:grid;gap:4px"><span>Full screen</span><small class="muted">You're playing the Home Screen app, so it's already full screen.</small></div>`
      : FS.can() ? `<div class="switch"><span>Full screen on first tap <small class="muted" style="display:block">Hides the Claude and browser bars. The button at the top also switches it.</small></span>${seg('fs', [[true, 'On'], [false, 'Off']])}</div>`
      : `<div class="switch" style="display:grid;gap:4px"><span>Full screen</span><small class="muted">This browser doesn't let pages go full screen here. On iPhone, only a game added to the Home Screen opens without bars. </small></div>`}
    <div class="switch"><span>On-field tips</span>${seg('hint', [[true, 'On'], [false, 'Off']])}</div>
    <div class="switch wide" style="display:grid;gap:8px"><span>Game length <small class="muted">(innings you play, ending with the 9th)</small></span>${seg('len', [['short', 'Short · 2'], ['std', 'Standard · 3'], ['long', 'Long · 5']])}</div>
    <div class="switch"><span>Fielding <small class="muted" style="display:block">Steer your fielder and pick the throws, or let the coach do it.</small></span>${seg('field', [[true, 'Me'], [false, 'Coach']])}</div>
    <div class="switch wide" style="display:grid;gap:8px"><span>Difficulty</span>${seg('diff', [[0, 'Rookie'], [1, 'Pro'], [2, 'All-Star']])}</div>
    <div class="switch wide" style="display:grid;gap:8px"><span>Aim help when hitting</span>${seg('aim', [[0, 'Off'], [1, 'Some'], [2, 'More']])}</div>
    <div class="switch" style="display:grid;gap:4px"><span>Saving</span><small class="muted">${G.saveStatus === 'cloud' ? 'Progress saves to your Claude account, so it follows you to other devices.' : 'Progress saves in this browser. Signed in on claude.ai, it also saves to your account.'}</small></div>
    <div class="switch"><span>How to play <small class="muted" style="display:block">Controls and tips. On a keyboard: arrows or WASD to aim and move, space to swing or pitch, J for a power swing, 1-4 to pick a pitch or a base.</small></span><button class="btn alt sm" id="helpBtn">Open</button></div>
    <div class="switch"><span>Move your progress <small class="muted" style="display:block">Copy a save code here and load it in another copy of the game, such as the Home Screen app.</small></span><button class="btn alt sm" id="moveSave">Open</button></div>
    <div class="switch"><span>Show the tips again</span><button class="btn alt sm" id="tipsAgain">Reset tips</button></div>
    <div class="switch"><span>Version</span><small class="muted">${esc(G.VERSION)}</small></div>
    <div class="switch"><span>Start over</span><button class="btn alt sm" id="reset">Reset save</button></div></div>`, b => {
    b.querySelectorAll('[data-k]').forEach(x => x.onclick = () => {
      const k = x.dataset.k; let v = x.dataset.v;
      v = v === 'true' ? true : v === 'false' ? false : /^\d$/.test(v) ? +v : v;
      o[k] = v; G.save(); G.sfx('tap'); settings();
    });
    b.querySelector('#helpBtn').onclick = () => sheet('How to play', G.helpHTML());
    b.querySelector('#moveSave').onclick = () => moveSave(false);
    b.querySelector('#tipsAgain').onclick = () => { G.S.seen = {}; G.S.opts.hint = true; G.save(); toast('Tips will show again.'); closeSheet(); render(); };
    b.querySelector('#reset').onclick = () => confirmBox('Reset save', 'This erases your team, cards, coins and progress for good.', 'Erase everything', () => { G.resetSave(); sub = {}; go('home'); });
  });
}

/* ---------------- moving progress ---------------- */
function moveSave(loadOnly) {
  const code = loadOnly ? '' : G.exportSave();
  sheet(loadOnly ? 'Load a save code' : 'Move your progress', `${loadOnly ? '' : `
    <h3 style="font-size:21px">1. Copy your save code</h3>
    <p class="muted" style="margin:4px 0 8px">It holds your team, cards, coins and season. Keep it to yourself: anyone with it gets a copy of your progress.</p>
    <textarea id="saveOut" readonly rows="3" class="code">${esc(code)}</textarea>
    <div class="bar-row" style="margin-top:8px"><button class="btn go" id="copySave">Copy code</button></div>
    <h3 style="font-size:21px;margin-top:18px">2. Load a save code</h3>`}
    <p class="muted" style="margin:4px 0 8px">Paste a code from another copy of the game${loadOnly ? ' (Settings, then Move your progress)' : ''}. It replaces the progress here.</p>
    <textarea id="saveIn" rows="3" class="code" placeholder="Paste a code that starts with NG1."></textarea>
    <div class="bar-row" style="margin-top:8px"><button class="btn alt" id="loadSave">Load this save</button></div>
    <p id="saveMsg" class="muted" style="margin:8px 0 0"></p>`, b => {
    const out = b.querySelector('#saveOut');
    if (out) b.querySelector('#copySave').onclick = () => {
      out.focus(); out.select();
      const done = ok => { b.querySelector('#saveMsg').textContent = ok ? 'Copied. Now paste it into the other copy of the game.' : 'Copy the selected code by hand: press and hold it, then Copy.'; };
      try { navigator.clipboard.writeText(code).then(() => done(true), () => done(false)); } catch (e) { done(false); }
    };
    b.querySelector('#loadSave').onclick = () => {
      const o = G.readSaveCode(b.querySelector('#saveIn').value);
      if (!o) { b.querySelector('#saveMsg').textContent = "That isn't a save code from this game. Copy the whole code, starting with NG1."; return; }
      const t = G.team(o.team);
      confirmBox('Load this save?', `It has the ${esc(t ? t.name : 'team')}, level ${o.level}, ${fmt(o.coins)} coins and ${o.cards.length} cards.${G.S.started ? ' Your progress here will be replaced.' : ''}`, 'Load save', () => {
        G.importSave(o); sub = {}; go('home'); toast('Progress loaded.');
      });
    };
  });
}

/* ---------------- boot ---------------- */
G.onGameExit = out => {
  if (out && out.after) { out.after(); return; }
  render();
  if (G.S.free && G.S.free.length && out && out.kind === 'season') toast('You earned a free pack. Open it in the Store.', 3500);
};
G.UI = {sheet, closeSheet, confirmBox, toast, go, render, backBtn, mini, openPack, coin, gem, getSub: () => sub};
G.onRemoteLoad = () => { if (!G.E.running()) render(); };
G.E.init($('field'));
const login = G.S.started ? G.checkLogin() : null;
render();
if (login) setTimeout(() => toast(`Daily login bonus: ${coin}${fmt(login.coins)} and ${gem}${login.gems}`), 500);
setInterval(() => {
  if (!G.S.started) return;
  const done = G.resolveListings();
  for (const d of done) {
    const c = G.card(d.pid);
    toast(d.sold ? `${esc(c.name)} sold. You got ${coin}${fmt(d.net)}.` : `${esc(c.name)} didn't sell and is back in your cards.`, 3500);
  }
  if (done.length && !G.E.running()) render();
}, 5000);
G.initCloud();
// keep the person's progress across page updates
try {
  const h = window.claude && window.claude.hot;
  if (h) { h.snapshot && h.snapshot(() => ({t: G.S.t})); }
} catch (e) {}
}
