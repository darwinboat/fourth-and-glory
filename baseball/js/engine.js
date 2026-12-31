/* Ninth & Glory: on-field game engine (canvas)
   World units are yards. Home plate is (0,0), second base is straight up the y axis, z is height. */
{
const G = window.G;
const E = G.E = {};
const $ = id => document.getElementById(id);
const hyp = Math.hypot, rnd = Math.random, clamp = G.clamp;
const gauss = () => { let u = 0; while (!u) u = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.28318 * rnd()); };
const D45 = Math.SQRT1_2;
const BASE = [[0, 0], [30 * D45, 30 * D45], [0, 60 * D45], [-30 * D45, 30 * D45], [0, 0]];
const HOME_POS = {P: [0, 20.2], C: [0, -1.5], '1B': [17, 30], '2B': [9.5, 42], SS: [-9.5, 42], '3B': [-18, 29], LF: [-46, 76], CF: [0, 94], RF: [46, 76]};
const ZONE = {w: 0.42, lo: 0.5, hi: 1.35};
const ZC = (ZONE.lo + ZONE.hi) / 2, ZH = (ZONE.hi - ZONE.lo) / 2;
const WIND = 1.0, METER = 0.8;     // windup length, and when the release ring meets the target
const GRAV = 10.7, DRAG = 0.0042;
const fenceR = a => 101 + 22 * Math.cos(2 * a);
const nth = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

let cv, ctx, W = 0, H = 0, DPR = 1;
let GM = null;        // the whole game or event
let HF = null;        // the half inning being played
let PT = null;        // the pitch being thrown
let LV = null;        // a ball in play
let men = [];         // the nine fielders
let R = [];           // baserunners (and the batter once he runs)
let ball = null;
let user = null;      // fielder the person controls
let phase = 'idle';   // idle | modal | pre | wind | fly | post | live
let T0 = 0;           // seconds since the page's game clock started
let ret = {x: 0, z: ZC};        // where the bat is aimed
let aim = {x: 0, z: ZC, type: 'FF', sug: null};   // where the pitch is aimed
let fxs = [], parts = [], confetti = [], shake = 0, trail = [];
const inp = {jx: 0, jy: 0, on: false, id: null, ox: 0, oy: 0};
const keys = {};
E.auto = false;       // test autopilot: the computer plays the person's side
E.humanPow = false; E.humanAim = 0;       // and aims this far off by hand (yards) instead of using aim help
E.human = 0;          // test autopilot: presses Swing like a person with this timing error (seconds)

/* ---------------- teams ---------------- */
const FIELD_SLOTS = ['C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
const withHands = (pos, p) => Object.assign(p, G.traitsOf(p.name, pos));
function buildTeam(teamId, isUser, ovr, ally) {
  const team = G.team(teamId);
  const t = {id: teamId, team, slots: {}, ovr: Math.round(ovr || 0), bi: 0, pit: 'SP', energy: {SP: 100, RP: 100, CL: 100}, used: {SP: 1}};
  const r = G.rng(G.hash(teamId) + (ovr | 0) * 17);
  const diffOff = ally ? 0 : [-6, 0, 4][G.S.opts.diff] || 0;
  const nm = () => G.NAMES.FIRST[Math.floor(r() * G.NAMES.FIRST.length)] + ' ' + G.NAMES.LAST[Math.floor(r() * G.NAMES.LAST.length)];
  for (const sl of G.SLOTS) {
    const c = isUser ? G.slotCard(sl.s) : null;
    const pos = c ? c.pos : sl.p === '*' ? '1B' : sl.p;
    const o = isUser ? 40 : clamp(Math.round(ovr + diffOff + (r() - 0.5) * 8), 40, 99);
    t.slots[sl.s] = withHands(pos, c ? {a: c.a, num: c.num, ovr: c.ovr, name: c.name} : {a: G.makeAttrs(pos, o, r), num: G.numOf(pos, r), ovr: o, name: isUser ? 'Call-up' : nm()});
  }
  t.order = isUser ? G.order().slice() : G.autoOrder(s => t.slots[s].a);
  if (isUser) t.ovr = G.ratings().ovr;
  return t;
}
const mine = () => HF && HF.side === 'bat';
const offT = () => mine() ? GM.us : GM.them;
const defT = () => mine() ? GM.them : GM.us;
const batter = () => { const t = offT(); return t.slots[t.order[t.bi % 9]]; };
const pitcher = () => { const t = defT(); return t.slots[t.pit]; };
const lastName = p => p.name.split(' ').slice(1).join(' ') || p.name;
const energy = () => defT().energy[defT().pit];
const eff = () => { const e = energy(); return e > 35 ? 1 : 0.7 + 0.3 * e / 35; };
const boxX = b => b.bats === 'L' ? 1 : -1;      // which side of the plate he stands on

/* ---------------- camera & projection ---------------- */
const cam = {mode: '', x: 0, y: -9, h: 2.2, f: 900, hz: 80, cx: 0, dir: 1, ms: 1};
function resize() {
  const r = cv.getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(200, r.width); H = Math.max(160, r.height);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  crowd = {}; vig = null; grain = null; bgKey = '';
  if (cam.mode) setCam(cam.mode, true);
}
function setCam(mode, snap) {
  if (cam.mode === mode && !snap) return;
  cam.mode = mode;
  if (mode === 'bat') Object.assign(cam, {x: 0, y: -9, h: 2.2, f: 3 * H, hz: 0.197 * H, cx: W * 0.47, dir: 1, ms: 1});
  else if (mode === 'pit') Object.assign(cam, {x: -6.5, y: 95, h: 5.28, f: 20.9 * H, hz: -0.5 * H, cx: W * 0.5 + 6.5 * 0.22 * H, dir: -1, ms: 1});
  else { const f = Math.max(W * 0.72, H * 1.3); Object.assign(cam, {x: 0, y: -38, h: 26, f, hz: 0.6 * H - 26 * f / 52, cx: W / 2, dir: 1, ms: 1.45}); }
}
function P(x, y, z) {
  const dz = (y - cam.y) * cam.dir;
  if (dz < 0.6) return null;
  const s = cam.f / dz;
  return {x: cam.cx + (x - cam.x) * cam.dir * s, y: cam.hz + (cam.h - (z || 0)) * s, s, dz};
}
/* a filled shape in the world, clipped so nothing behind the camera is drawn */
function poly3(pts, fill) {
  const near = 1.2, d = p => (p[1] - cam.y) * cam.dir - near;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], da = d(a), db = d(b);
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) { const k = da / (da - db); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * k]); }
  }
  if (out.length < 3) return;
  ctx.fillStyle = fill;
  ctx.beginPath();
  out.forEach((p, i) => { const q = P(p[0], p[1], p[2]); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); });
  ctx.closePath(); ctx.fill();
}
const ring = (x, y, r, n) => Array.from({length: n || 28}, (_, i) => { const a = i / (n || 28) * 6.2832; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
function line3(x0, y0, x1, y1, w, fill) { const l = hyp(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w; poly3([[x0 - nx, y0 - ny], [x1 - nx, y1 - ny], [x1 + nx, y1 + ny], [x0 + nx, y0 + ny]], fill); }

/* ---------------- drawing the ballpark ---------------- */
const SKIN = ['#5c3a1e', '#8d5524', '#a0673a', '#c68642', '#e0ac69', '#f1c27d'];
const REDUCED = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
let crowd = {}, vig = null, grain = null, bg = null, bgKey = '';
const STARS = Array.from({length: 60}, (_, i) => { const r = G.rng(900 + i * 13); return {x: r(), y: r() * 0.3, a: 0.2 + r() * 0.6, s: r() < 0.15 ? 2 : 1}; });
/* the outfield wall and the stands' edge in foul ground, from behind home round to the right and back */
const WALL = (() => {
  const w = [[0, -17], [12, -17], [27, -4], [50, 34]];
  for (let a = 45; a >= -45; a -= 6) { const t = a * Math.PI / 180, r = fenceR(t); w.push([Math.sin(t) * r, Math.cos(t) * r]); }
  return w.concat([[-50, 34], [-27, -4], [-12, -17]]);
})();
function crowdPat(k) {
  if (crowd[k]) return crowd[k];
  const c = document.createElement('canvas'); c.width = 120; c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = k ? '#0f1522' : '#172033'; g.fillRect(0, 0, 120, 72);
  const cols = ['#c94b3b', '#e8e2d0', '#3d6fb6', '#e0b13c', '#2e3440', '#8a96a6', '#d36f2d', '#f4f4f4', '#2f8f6a', '#7b4bb3', '#0f8b8d', '#b3202a'];
  const r = G.rng(44 + k * 7);
  for (let y = 2; y < 72; y += 6) for (let x = ((y - 2) / 6 % 2) * 3; x < 120; x += 6) {
    if (r() < 0.07) continue;
    g.globalAlpha = (k ? 0.45 : 0.7) + r() * 0.25;
    g.fillStyle = cols[(r() * cols.length) | 0]; g.fillRect(x + 0.4, y + 2.4, 3.6, 3.2);
    g.fillStyle = SKIN[(r() * SKIN.length) | 0]; g.beginPath(); g.arc(x + 2.2, y + 1.3, 1.4, 0, 7); g.fill();
  }
  return (crowd[k] = ctx.createPattern(c, 'repeat'));
}
function grainPat() {
  if (grain) return grain;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = G.rng(7);
  for (let i = 0; i < 1100; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,25,0,0.13)'; g.fillRect(r() * 128, r() * 128, 1, 1 + r() * 2.6); }
  return (grain = ctx.createPattern(c, 'repeat'));
}
function tower(x, y) {
  const b = P(x, y, 22), t = P(x, y, 31);
  if (!b || !t) return;
  ctx.strokeStyle = '#1d2536'; ctx.lineWidth = Math.max(1.5, b.s * 0.5);
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(t.x, t.y); ctx.stroke();
  ctx.fillStyle = '#fffbe8';
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) ctx.fillRect(t.x + (i - 2.5) * t.s * 1.5, t.y - j * t.s * 1.5, t.s * 1.1, t.s * 1.1);
  const rr = Math.max(50, t.s * 26), gr = ctx.createRadialGradient(t.x, t.y, 0, t.x, t.y, rr);
  gr.addColorStop(0, 'rgba(255,246,220,0.5)'); gr.addColorStop(0.2, 'rgba(255,240,200,0.16)'); gr.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = gr; ctx.fillRect(t.x - rr, t.y - rr, rr * 2, rr * 2);
}
function drawPark() {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.5);
  g.addColorStop(0, '#070d1f'); g.addColorStop(1, '#1b3260');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  for (const s of STARS) { ctx.globalAlpha = s.a; ctx.fillStyle = '#fff'; ctx.fillRect(s.x * W, s.y * H, s.s, s.s); }
  ctx.globalAlpha = 1;
  // ground
  poly3([[-190, -60], [190, -60], [190, 190], [-190, 190]], '#1c2333');
  const home = GM ? (GM.userHome ? GM.us : GM.them).team : G.TEAMS[0];
  // stands, farthest first
  const segs = WALL.map((a, i) => { const b = WALL[(i + 1) % WALL.length]; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; return {a, b, mx, my, d: (my - cam.y) * cam.dir}; })
    .filter(s => cam.dir > 0 ? s.my > 6 : s.my < 60).sort((p, q) => q.d - p.d);
  const outw = (p, k) => { const dx = p[0], dy = p[1] - 42, l = hyp(dx, dy); return [p[0] + dx / l * k, p[1] + dy / l * k]; };
  for (const s of segs) {
    const band = (k0, z0, k1, z1, fill) => { const a0 = outw(s.a, k0), b0 = outw(s.b, k0), a1 = outw(s.a, k1), b1 = outw(s.b, k1); poly3([[a0[0], a0[1], z0], [b0[0], b0[1], z0], [b1[0], b1[1], z1], [a1[0], a1[1], z1]], fill); };
    const far = s.my > 74;
    if (!far) { band(16, 12, 30, 22, crowdPat(1)); band(16, 10, 16, 12, home.c1); }
    else { band(14, 10.5, 14, 12, '#0c1220'); }
    if (far && Math.abs(s.mx) < 22) band(0, 2.9, 5, 9, '#12291b'); else band(0.4, 2.9, 14, 10.5, crowdPat(0));
  }
  if (cam.dir > 0) for (const [x, y] of [[-105, 60], [-62, 128], [62, 128], [105, 60]]) tower(x, y);
  // field: warning track, mown grass
  poly3(WALL.map(p => p), '#8a5a33');
  const inner = WALL.map(p => { const dx = p[0], dy = p[1] - 42, l = hyp(dx, dy); return [p[0] - dx / l * 4.6, p[1] - dy / l * 4.6]; });
  poly3(inner, '#2f7d36');
  for (let y = -12; y < 126; y += 14) {
    // light stripes, kept inside the grass
    const cut = yy => { let lo = 0; for (let i = 0; i < inner.length; i++) { const a = inner[i], b = inner[(i + 1) % inner.length]; if (a[0] < 0 || b[0] < 0) continue; if ((a[1] - yy) * (b[1] - yy) <= 0 && a[1] !== b[1]) lo = Math.max(lo, a[0] + (b[0] - a[0]) * (yy - a[1]) / (b[1] - a[1])); } return lo; };
    const y2 = Math.min(y + 7, 121), x0 = cut(y), x1 = cut(y2);
    if (x0 > 0 && x1 > 0) poly3([[-x0, y], [x0, y], [x1, y2], [-x1, y2]], '#38893d');
  }
  // infield dirt
  const arc = [], dirt = '#ad6f3d';
  for (let i = 0; i <= 26; i++) { const a = -0.02 + i / 26 * (Math.PI + 0.04); arc.push([Math.cos(a) * 32, 20.2 + Math.sin(a) * 32]); }
  poly3([[0, -1.4], [arc[0][0], arc[0][1] - 9], ...arc, [arc[26][0], arc[26][1] - 9]].map(p => [clamp(p[0], -(p[1] + 1.6), p[1] + 1.6), p[1]]), dirt);
  poly3(ring(0, 0, 4.6), dirt);
  const q = 1.3; poly3([[0, 2.4 * q], [30 * D45 - 1.4 * q, 30 * D45], [0, 60 * D45 - 1.4 * q], [-30 * D45 + 1.4 * q, 30 * D45]], '#358639');
  for (const b of [1, 2, 3]) poly3(ring(BASE[b][0], BASE[b][1], 3.6), dirt);
  poly3(ring(0, 0, 4.6), dirt);
  poly3(ring(0, 20.2, 3.1), dirt); poly3(ring(0, 20.2, 1.9), '#b97c49');
  // chalk
  const ch = 'rgba(255,255,255,0.92)', lw = cam.mode === 'field' ? 0.14 : 0.06;
  line3(1.2, 1.2, fenceR(Math.PI / 4) * D45, fenceR(Math.PI / 4) * D45, lw, ch);
  line3(-1.2, 1.2, -fenceR(Math.PI / 4) * D45, fenceR(Math.PI / 4) * D45, lw, ch);
  for (const sd of [-1, 1]) {
    const x0 = sd * 0.42, x1 = sd * 1.65, y0 = -1.05, y1 = 1.05;
    line3(x0, y0, x0, y1, lw * 0.8, ch); line3(x1, y0, x1, y1, lw * 0.8, ch); line3(x0, y0, x1, y0, lw * 0.8, ch); line3(x0, y1, x1, y1, lw * 0.8, ch);
  }
  const bs = cam.mode === 'field' ? 0.72 : 0.42;
  for (const b of [1, 2, 3]) { const [x, y] = BASE[b]; poly3([[x, y - bs], [x + bs, y], [x, y + bs], [x - bs, y]], '#fff'); }
  poly3([[0, -0.26], [0.24, 0], [0.24, 0.24], [-0.24, 0.24], [-0.24, 0]], '#fff');
  poly3([[-0.33, 20.15], [0.33, 20.15], [0.33, 20.32], [-0.33, 20.32]], '#fff');
  // wall, foul poles and distances
  for (const s of segs) {
    poly3([[...s.a, 0], [...s.b, 0], [...s.b, 2.9], [...s.a, 2.9]], s.my > 74 ? '#173f2c' : '#1b2a4a');
    poly3([[...s.a, 2.75], [...s.b, 2.75], [...s.b, 3], [...s.a, 3]], s.my > 74 ? '#f5c443' : home.c1);
  }
  if (cam.dir > 0) {
    for (const sd of [-1, 1]) {
      const r = fenceR(Math.PI / 4) * D45, a = P(sd * r, r, 0), b = P(sd * r, r, 14);
      if (a && b) { ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = Math.max(1.5, a.s * 0.3); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const a of [-40, -22, 0, 22, 40]) {
      const t = a * Math.PI / 180, r = fenceR(t) - 0.3, p = P(Math.sin(t) * r, Math.cos(t) * r, 1.4);
      if (p) { ctx.font = '800 ' + Math.max(8, Math.round(p.s * 2)) + 'px "Barlow Condensed", sans-serif'; ctx.fillText(Math.round(fenceR(t) * 3 / 5) * 5, p.x, p.y); }
    }
  }
  ctx.fillStyle = grainPat(); ctx.fillRect(0, Math.max(0, cam.dir > 0 ? P(0, 120, 0).y : H * 0.45), W, H);
}
/* the park only changes when the camera moves, so keep a copy */
function drawBack() {
  const key = [cam.mode, cam.x.toFixed(2), cam.y.toFixed(2), W, H, DPR, GM.userHome, GM.us.id, GM.them.id].join();
  if (key !== bgKey) {
    if (!bg) bg = document.createElement('canvas');
    if (bg.width !== cv.width || bg.height !== cv.height) { bg.width = cv.width; bg.height = cv.height; }
    const keep = ctx; ctx = bg.getContext('2d');
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawPark();
    ctx = keep; bgKey = key;
  }
  ctx.drawImage(bg, 0, 0, W, H);
}

/* ---------------- drawing people ----------------
   A pose is a small skeleton in yards, x to the player's front, y up. Knees and elbows are worked out. */
const POSES = {
  stand:  {hip: [0, .98], ch: [0, 1.6], lh: [-.36, .98], rh: [.36, .98], lf: [-.2, 0], rf: [.2, 0]},
  ready:  {hip: [0, .8],  ch: [0, 1.36], lh: [-.24, .78], rh: [.24, .78], lf: [-.36, 0], rf: [.36, 0]},
  squat:  {hip: [0, .42], ch: [0, .98], lh: [-.12, .82], rh: [.3, .55], lf: [-.34, 0], rf: [.34, 0]},
  up:     {hip: [0, 1.0], ch: [0, 1.62], lh: [-.16, 2.2], rh: [.2, 2.1], lf: [-.2, 0], rf: [.2, 0]},
  throw0: {hip: [0, .95], ch: [-.05, 1.55], lh: [-.5, 1.75], rh: [.45, 1.4], lf: [-.28, 0], rf: [.3, 0]},
  throw1: {hip: [.05, .95], ch: [.12, 1.5], lh: [.45, 1.7], rh: [-.1, 1.1], lf: [-.35, 0], rf: [.32, 0]},
  // the delivery
  set:    {hip: [0, 1.0], ch: [0, 1.62], lh: [-.06, 1.28], rh: [.08, 1.28], lf: [-.14, 0], rf: [.14, 0]},
  rock:   {hip: [-.03, .98], ch: [-.03, 1.6], lh: [-.05, 1.44], rh: [.08, 1.44], lf: [-.14, 0], rf: [.17, .08]},
  lift:   {hip: [-.05, 1.0], ch: [-.09, 1.6], lh: [-.08, 1.36], rh: [.08, 1.36], lf: [-.1, 0], rf: [.12, .66]},
  brk:    {hip: [0, .94], ch: [-.05, 1.54], lh: [-.38, 1.02], rh: [.36, 1.28], lf: [-.16, 0], rf: [.28, .3]},
  stride: {hip: [.06, .84], ch: [-.03, 1.46], lh: [-.62, 1.5], rh: [.54, 1.42], lf: [-.28, .02], rf: [.34, -.1]},
  cock:   {hip: [.1, .8], ch: [.03, 1.42], lh: [-.5, 1.84], rh: [.46, 1.2], lf: [-.3, .05], rf: [.32, -.12]},
  rel:    {hip: [.12, .8], ch: [.13, 1.38], lh: [-.12, 2.0], rh: [.32, 1.06], lf: [-.3, .1], rf: [.3, -.12]},
  ext:    {hip: [.13, .8], ch: [.22, 1.3], lh: [.32, 1.42], rh: [.3, 1.02], lf: [-.28, .22], rf: [.3, -.12]},
  follow: {hip: [.12, .82], ch: [.28, 1.2], lh: [.46, .66], rh: [.3, 1.0], lf: [-.2, .42], rf: [.28, -.12]},
  land:   {hip: [.04, .8], ch: [.06, 1.34], lh: [.02, .86], rh: [.3, .92], lf: [-.34, 0], rf: [.32, -.06]},
  // the swing. bat: its angle, turning one way all the way round. bl: how long it looks. sw: how square the shoulders are to us
  bat0:   {hip: [-.02, .93], ch: [-.03, 1.51], lh: [-.22, 1.5], rh: [-.17, 1.41], lf: [-.25, -.04], rf: [.2, .07], bat: 106, bl: .92, sw: .1},
  bat1:   {hip: [-.08, .91], ch: [-.09, 1.49], lh: [-.35, 1.53], rh: [-.3, 1.44], lf: [-.25, -.04], rf: [.16, .2], bat: 118, bl: .88, sw: .07},
  batS:   {hip: [-.01, .88], ch: [-.07, 1.47], lh: [-.37, 1.51], rh: [-.32, 1.42], lf: [-.25, -.04], rf: [.36, .06], bat: 126, bl: .85, sw: .08},
  batL:   {hip: [.05, .86], ch: [-.03, 1.45], lh: [-.2, 1.3], rh: [-.14, 1.24], lf: [-.24, -.02], rf: [.36, .06], bat: 176, bl: .8, sw: .16},
  batM:   {hip: [.08, .86], ch: [0, 1.44], lh: [.06, 1.14], rh: [.1, 1.12], lf: [-.23, 0], rf: [.36, .06], bat: 268, bl: .5, sw: .22},
  bat2:   {hip: [.09, .87], ch: [0, 1.45], lh: [.35, 1.09], rh: [.29, 1.06], lf: [-.21, .03], rf: [.36, .06], bat: 356, bl: 1, sw: .25},
  batX:   {hip: [.1, .89], ch: [0, 1.47], lh: [.38, 1.3], rh: [.34, 1.25], lf: [-.19, .06], rf: [.36, .06], bat: 432, bl: .5, sw: .25},
  bat3:   {hip: [.1, .91], ch: [-.03, 1.5], lh: [.12, 1.58], rh: [.14, 1.5], lf: [-.17, .09], rf: [.35, .06], bat: 508, bl: .82, sw: .2},
  bat4:   {hip: [.09, .92], ch: [-.05, 1.51], lh: [-.1, 1.6], rh: [-.05, 1.52], lf: [-.16, .11], rf: [.35, .06], bat: 560, bl: .85, sw: .16},
  slide:  {hip: [-.1, .2], ch: [-.52, .6], lh: [-.86, .3], rh: [-.36, 1.02], lf: [.42, .16], rf: [.82, .05]},
  bunt:   {hip: [0, .8], ch: [.06, 1.36], lh: [.1, 1.15], rh: [.42, 1.12], lf: [-.24, 0], rf: [.24, .05], bat: 8, bl: .9, sw: .22},
};
const JK = ['hip', 'ch', 'lh', 'rh', 'lf', 'rf'];
const val = (p, j, i) => i == null ? (p[j] == null ? (j === 'bl' ? 1 : null) : p[j]) : p[j][i];
function mix(a, b, k) {
  k = clamp(k, 0, 1); return blend(a, b, k * k * (3 - 2 * k));
}
function blend(a, b, k) {
  const o = {};
  for (const j of JK) o[j] = [a[j][0] + (b[j][0] - a[j][0]) * k, a[j][1] + (b[j][1] - a[j][1]) * k];
  for (const j of ['bat', 'bl', 'sw']) { const u = val(a, j), v = val(b, j); if (u != null && v != null) o[j] = u + (v - u) * k; else if (v != null) o[j] = v; }
  return o;
}
/* [[time, pose], ...]: one smooth curve through every pose, so the body flows through them instead of stopping at each */
function seq(t, list) {
  const n = list.length - 1;
  if (t <= list[0][0]) return list[0][1];
  if (t >= list[n][0]) return list[n][1];
  let i = 0; while (t >= list[i + 1][0]) i++;
  const [t0, a] = list[i], [t1, b] = list[i + 1], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  const h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = 3 * u2 - 2 * u3, h4 = u3 - u2;
  const at = (j, c) => {
    const x = val(a, j, c), y = val(b, j, c); if (x == null || y == null) return y == null ? x : y;
    const tan = k => {
      if (k < 1 || k >= n) return 0;
      const p = val(list[k - 1][1], j, c), q = val(list[k][1], j, c), w = val(list[k + 1][1], j, c); if (p == null || w == null) return 0;
      const d0 = (q - p) / (list[k][0] - list[k - 1][0]), d1 = (w - q) / (list[k + 1][0] - list[k][0]);
      return d0 * d1 <= 0 ? 0 : 2 * d0 * d1 / (d0 + d1);      // never swings past a pose
    };
    return x * h1 + h * tan(i) * h2 + y * h3 + h * tan(i + 1) * h4;
  };
  const o = {};
  for (const j of JK) o[j] = [at(j, 0), at(j, 1)];
  for (const j of ['bat', 'bl', 'sw']) { const v = at(j); if (v != null) o[j] = v; }
  return o;
}
/* one stride: the foot pushes back along the ground, then the heel comes up behind and the knee drives through.
   v: 0 walking to 1 flat out. face: running toward or away from us, so the stride shows as knees and hands going up and down */
function runPose(ph, v, face) {
  v = clamp(v == null ? 1 : v, .25, 1);
  const foot = a => { const c = Math.cos(a), up = Math.max(0, c); return [Math.sin(a) * (.2 + .32 * v) - up * .1 * v, Math.pow(up, .8) * (.12 + .36 * v)]; };
  const f1 = foot(ph), f2 = foot(ph + Math.PI), s = Math.sin(ph), bob = Math.abs(Math.cos(ph)) * .05 * v, hy = .93 - .03 * v + bob, ln = .06 + .15 * v;
  if (face) return {hip: [s * .02, hy], ch: [-s * .02, hy + .58], lh: [-.26 + s * .05, 1.14 + s * .24 * v], rh: [.26 + s * .05, 1.14 - s * .24 * v], lf: [-.11, f1[1] * .95], rf: [.11, f2[1] * .95]};
  const hand = k => [ln + .02 + k * (.2 + .2 * v), 1.12 + bob + Math.max(0, k) * .3 * v + Math.max(0, -k) * .06];
  return {hip: [0, hy], ch: [ln, hy + .57], lh: hand(-s), rh: hand(s), lf: f1, rf: f2};
}
const breathe = (p, n) => { const k = Math.sin(T0 * 2.1 + n * 1.7) * .014; return Object.assign({}, p, {hip: [p.hip[0], p.hip[1] + k * .4], ch: [p.ch[0], p.ch[1] + k], lh: [p.lh[0], p.lh[1] + k], rh: [p.rh[0], p.rh[1] + k]}); };
/* carries a player's body from one action into the next instead of snapping */
let poseDt = 0, poseT = 0;
function flow(who, pose, rate) {
  const d = who.ps && poseDt < .2 ? blend(who.ps, pose, 1 - Math.exp(-(rate || 16) * poseDt)) : pose;
  who.ps = d; return d;
}
function joint(a, b, l, bend) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.01, hyp(dx, dy)), h = Math.sqrt(Math.max(0, l * l - d * d / 4)) * bend;
  return [(a[0] + b[0]) / 2 - dy / d * h, (a[1] + b[1]) / 2 + dx / d * h];
}
function limb(p, w, col) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(p[0][0], -p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], -p[i][1]); ctx.stroke(); }
/* o: {flip, front, num, skin, helmet, glove:'l'|'r', bat, side, lie} */
function man(x, y, z, pose, look, o) {
  const q = P(x, y, z); if (!q || q.x < -200 || q.x > W + 200 || q.y < -60 || q.y > H + 260) return;
  const s = q.s * cam.ms;
  const skin = SKIN[(o.num * 7 + 3) % 6];
  ctx.save();
  ctx.translate(q.x, q.y);
  if (s < 5.5) {   // far away: a few blocks are enough
    ctx.fillStyle = look.pants; ctx.fillRect(-s * .3, -s * .95, s * .6, s * .95);
    ctx.fillStyle = look.jersey; ctx.fillRect(-s * .4, -s * 1.7, s * .8, s * .85);
    ctx.fillStyle = look.cap; ctx.fillRect(-s * .22, -s * 2.1, s * .44, s * .4);
    ctx.restore(); return;
  }
  ctx.scale(s * (o.flip ? -1 : 1), s);
  if (o.lie) { ctx.translate(0, -0.18); ctx.rotate(1.32); ctx.translate(0, 1); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const p = pose, det = s > 26;
  const hipW = o.side ? .07 : .12, shW = p.sw != null ? p.sw : o.side ? .1 : .27;
  const LH = [p.hip[0] - hipW, p.hip[1]], RH = [p.hip[0] + hipW, p.hip[1]];
  const LS = [p.ch[0] - shW, p.ch[1] - .05], RS = [p.ch[0] + shW, p.ch[1] - .05];
  const leg = (h, f, b) => {
    const k = joint(h, f, .52, o.fr ? b * .28 : o.side ? b : b * .5);
    const m = [k[0] + (f[0] - k[0]) * .35, k[1] + (f[1] - k[1]) * .35];
    limb([m, f], .15, look.sock); limb([h, k, m], .22, look.pants);
    if (det) { ctx.strokeStyle = look.trim; ctx.lineWidth = .025; ctx.beginPath(); ctx.moveTo(h[0], -h[1]); ctx.lineTo(k[0], -k[1]); ctx.stroke(); }
    ctx.fillStyle = '#17181d'; ctx.beginPath(); ctx.ellipse(f[0] + (o.side ? .07 : 0), -f[1] - .04, .14, .065, 0, 0, 7); ctx.fill();
  };
  const arm = (a, h, b, gl) => {
    const e = joint(a, h, .36, b);
    limb([e, h], .1, skin); limb([a, [a[0] + (e[0] - a[0]) * .85, a[1] + (e[1] - a[1]) * .85]], .165, look.jersey);
    if (gl) { ctx.fillStyle = '#8a4f22'; ctx.strokeStyle = '#4b2a10'; ctx.lineWidth = .025; ctx.beginPath(); ctx.ellipse(h[0], -h[1], .15, .18, .3, 0, 7); ctx.fill(); ctx.stroke(); }
    else { ctx.fillStyle = o.bat ? look.trim2 : skin; ctx.beginPath(); ctx.arc(h[0], -h[1], .07, 0, 7); ctx.fill(); }
  };
  const bat = () => {
    if (!o.bat || p.bat == null) return;
    const L = p.bl == null ? 1 : p.bl;
    if (o.trail) {   // the blur the barrel leaves
      ctx.fillStyle = 'rgba(255,240,205,.2)';
      for (let i = 1; i < o.trail.length; i++) { const e = (q, k) => { const a = q.bat * Math.PI / 180, l = (q.bl == null ? 1 : q.bl) * k; return [(q.lh[0] + q.rh[0]) / 2 + Math.cos(a) * l, -(q.lh[1] + q.rh[1]) / 2 - Math.sin(a) * l]; }; const A = o.trail[i - 1], C = o.trail[i]; ctx.beginPath(); ctx.moveTo(...e(A, .45)); ctx.lineTo(...e(A, .9)); ctx.lineTo(...e(C, .9)); ctx.lineTo(...e(C, .45)); ctx.closePath(); ctx.fill(); }
    }
    const a = p.bat * Math.PI / 180, hx = (p.lh[0] + p.rh[0]) / 2, hy = (p.lh[1] + p.rh[1]) / 2, dx = Math.cos(a) * L, dy = Math.sin(a) * L;
    limb([[hx - dx * .1, hy - dy * .1], [hx + dx * .4, hy + dy * .4]], .045, '#8f5a2a');
    limb([[hx + dx * .4, hy + dy * .4], [hx + dx * .88, hy + dy * .88]], .085, '#d8a562');
  };
  leg(LH, p.lf, o.side ? 1 : -1);
  arm(o.side ? LS : LS, p.lh, o.side ? -1 : 1, o.glove === 'l');
  leg(RH, p.rf, 1);
  // torso
  ctx.fillStyle = look.jersey; ctx.strokeStyle = 'rgba(8,12,22,.45)'; ctx.lineWidth = .03;
  ctx.beginPath();
  ctx.moveTo(LS[0] - .05, -LS[1]); ctx.quadraticCurveTo(p.ch[0], -p.ch[1] - .09, RS[0] + .05, -RS[1]);
  ctx.lineTo(p.hip[0] + hipW + .09, -p.hip[1] - .04); ctx.lineTo(p.hip[0] - hipW - .09, -p.hip[1] - .04); ctx.closePath(); ctx.fill(); ctx.stroke();
  limb([[p.hip[0] - hipW - .05, p.hip[1] + .04], [p.hip[0] + hipW + .05, p.hip[1] + .04]], .07, '#1b1d24');
  if (det && o.front) { ctx.strokeStyle = look.trim; ctx.lineWidth = .03; ctx.beginPath(); ctx.moveTo(p.ch[0], -p.ch[1]); ctx.lineTo(p.hip[0], -p.hip[1] - .1); ctx.stroke(); }
  if (s > 11) {
    ctx.save(); ctx.translate((p.ch[0] + p.hip[0]) / 2 + (o.front ? .15 : 0), -(p.ch[1] * .62 + p.hip[1] * .38)); if (o.flip) ctx.scale(-1, 1);
    ctx.font = `800 ${o.front ? .24 : .38}px "Barlow Condensed", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = look.num; ctx.fillText(o.num, 0, 0); ctx.restore();
  }
  bat();
  arm(RS, p.rh, -1, o.glove === 'r');
  // head
  const hx = p.ch[0] + (o.side ? .06 : 0), hy = p.ch[1] + .25;
  limb([[p.ch[0], p.ch[1] - .02], [hx, hy - .08]], .13, skin);
  ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(hx, -hy, .145, .175, 0, 0, 7); ctx.fill();
  if (!o.front && !o.side) { ctx.fillStyle = '#2a1d14'; ctx.beginPath(); ctx.ellipse(hx, -hy, .147, .15, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = look.cap; ctx.strokeStyle = 'rgba(8,12,22,.5)'; ctx.lineWidth = .02;
  ctx.beginPath(); ctx.ellipse(hx, -hy - .035, .165, .17, 0, Math.PI, 0); ctx.lineTo(hx + .165, -hy + (o.helmet ? .05 : 0)); ctx.lineTo(hx - .165, -hy + (o.helmet ? .05 : 0)); ctx.closePath();
  if (o.front) { ctx.beginPath(); ctx.ellipse(hx, -hy - .045, .165, .165, 0, Math.PI, 0); ctx.closePath(); }
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = look.brim;
  if (o.front) { ctx.beginPath(); ctx.ellipse(hx, -hy - .045, .18, .05, 0, 0, 7); ctx.fill(); if (det) { ctx.fillStyle = '#1b1410'; ctx.fillRect(hx - .075, -hy + .03, .035, .035); ctx.fillRect(hx + .04, -hy + .03, .035, .035); } }
  else if (o.side) { ctx.beginPath(); ctx.ellipse(hx + .2, -hy - .03, .12, .035, 0, 0, 7); ctx.fill(); if (o.helmet) { ctx.fillStyle = look.cap; ctx.beginPath(); ctx.arc(hx - .02, -hy + .05, .08, 0, 7); ctx.fill(); } }
  if (det) { ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(hx - .06, -hy - .13, .05, .025, -.5, 0, 7); ctx.fill(); }
  ctx.restore();
}
/* the home club wears white, the visitors wear color, unless that would clash */
function lookOf(t) {
  const c = t.team, home = (GM.us === t) === GM.userHome;
  return home ? {jersey: '#f4f3ee', pants: '#f4f3ee', trim: c.c1, trim2: c.c1, sock: c.c1, cap: c.c1, brim: c.c2, num: c.c1}
              : {jersey: c.c1, pants: '#c9ced8', trim: c.c2, trim2: '#2a2f3a', sock: c.c1, cap: c.c1, brim: c.c2, num: c.c2};
}
const UMP = {jersey: '#20242e', pants: '#3a404d', trim: '#3a404d', trim2: '#111', sock: '#20242e', cap: '#14161c', brim: '#14161c', num: 'rgba(0,0,0,0)'};
const shadow = (x, y, r) => { const p = P(x, y, 0); if (!p) return; const rx = p.s * r * (cam.ms > 1 ? 1.3 : 1); ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, Math.max(1, rx * clamp(cam.h / p.dz, .08, .6)), 0, 0, 7); ctx.fill(); };
const SWING = [[0, POSES.batS], [.024, POSES.batL], [.044, POSES.batM], [.066, POSES.bat2], [.115, POSES.batX], [.2, POSES.bat3], [.42, POSES.bat4]];
function swingPose() {
  if (PT && PT.bunt && phase !== 'pre') return mix(POSES.bat0, POSES.bunt, .5 + PT.wt);
  if (HF.bunt && phase === 'pre') return mix(POSES.bat0, POSES.bunt, .5);
  const t = PT && PT.swT != null ? PT.swT : -1;
  if (t >= 0) return seq(t, SWING);
  // sit back as the pitcher comes home, step toward the pitch, hands stay back
  if (phase === 'wind') return mix(POSES.bat0, POSES.bat1, (PT.wt - .55) / .45);
  if (phase === 'fly') return PT.done ? mix(POSES.batS, POSES.bat0, (PT.t - PT.T) * 3) : mix(POSES.bat1, POSES.batS, PT.t / (PT.T * .72));
  const w = Math.sin(T0 * 2.6);        // small waggle while waiting
  return Object.assign(breathe(mix(POSES.bat0, POSES.bat1, .1 + w * .1), 1), {bat: 106 + Math.sin(T0 * 3.4) * 7});
}
const PITCHING = [[0, POSES.set], [.2, POSES.rock], [.46, POSES.lift], [.68, POSES.brk], [.84, POSES.stride], [.94, POSES.cock], [WIND, POSES.rel], [WIND + .07, POSES.ext], [WIND + .2, POSES.follow], [WIND + .7, POSES.land]];
function pitchPose() {
  if (phase === 'pre' || !PT) return breathe(POSES.set, 3);
  const p = seq(phase === 'wind' ? PT.wt : WIND + PT.t + (PT.postT || 0), PITCHING);
  if (cam.dir < 0 && p.rf[1] < 0) p.rf = [p.rf[0], -p.rf[1] * .8];     // seen from behind, the step goes away from us
  return p;
}
function drawMen() {
  poseDt = T0 - poseT; poseT = T0;
  const dl = lookOf(defT()), ol = lookOf(offT()), list = [];
  const depth = (x, y) => (y - cam.y) * cam.dir;
  const live = phase === 'live';
  const batO = b => { const t = PT && !PT.bunt && PT.swT; return {num: b.num, side: true, helmet: true, bat: true, flip: (boxX(b) > 0) === (cam.dir > 0), trail: t > .01 && t < .17 ? [0, 1, 2, 3, 4, 5].map(i => seq(Math.max(0, t - i * .009), SWING)) : null}; };
  for (const f of men) {
    if (GM.ev && GM.ev.side === 'derby' && f.role !== 'P') continue;
    if (f.role === 'C' && cam.mode === 'bat') continue;     // he'd block the view of the pitch
    list.push({d: depth(f.x, f.y), sh: [f.x, f.y], f: () => {
      let pose, o = {num: f.p.num, glove: f.p.throws === 'L' ? 'l' : 'r'};
      const lat = f.vx * cam.dir, mv = hyp(f.vx, f.vy);
      o.front = mv > .8 ? f.vy * cam.dir < .5 * mv : cam.dir > 0;
      if (f.role === 'P' && !live) { pose = f.ps = pitchPose(); o.flip = (f.p.throws === 'L') !== (cam.dir < 0); o.glove = 'r'; }
      else if (f.role === 'C' && !live) { pose = breathe(POSES.squat, 2); }
      else if (f.stun > 0 && f.dove) { pose = POSES.up; o.lie = true; }
      else if (f.thr > 0) { pose = seq(.3 - f.thr, [[0, POSES.cock], [.05, POSES.rel], [.12, POSES.ext], [.26, POSES.follow]]); o.flip = f.fx * cam.dir < 0; o.glove = 'r'; }
      else if (live && ball && ball.state === 'hit' && ball.z > 2 && hyp(ball.x - f.x, ball.y - f.y) < 4) pose = POSES.up;
      else if (mv > .8) { o.side = Math.abs(lat) > .5 * mv; o.fr = !o.side; o.flip = lat < 0; pose = runPose(f.ph, mv / 7, o.fr); }
      else if (live && ball && ball.holder === f && (LV.q || LV.holdT > .22) && LV.doneAt == null && !LV.calm) { pose = POSES.throw0; o.glove = 'r'; }
      else pose = breathe(live && ball && ball.holder === f ? POSES.set : POSES.ready, f.p.num);
      if (f.role !== 'P' || live) pose = flow(f, pose, f.thr > 0 ? 45 : 16);
      man(f.x, f.y, 0, pose, dl, o);
      if (ball && ball.holder === f && live) { const q = P(f.x, f.y, 1.5); if (q) dot(q.x + q.s * .4, q.y, Math.max(2.6, q.s * .12)); }
    }});
  }
  const b = batter();
  if (!live && b) {
    const side = boxX(b);
    list.push({d: depth(side, 0) + (cam.dir > 0 ? 0 : .2), sh: [side * .98, 0], f: () => man(side * .98, 0, 0, swingPose(), ol, batO(b))});
  }
  if (cam.mode === 'pit' && !live) list.push({d: depth(0, -2.6), sh: [.15, -2.6], f: () => man(.15, -2.6, 0, POSES.ready, UMP, {num: 0, front: true})});
  for (const r of R) {
    if (r.out && r.outT > .5 || r.scored) continue;
    const [x, y, dx, dy] = rxy(r);
    list.push({d: depth(x, y) - .05, sh: [x, y], f: () => {
      if (r.bat && live && r.delay > 0 && r.cur < .8 && PT) return man(x, y, 0, swingPose(), ol, batO(r.p));   // still finishing the swing
      const mv = r.cur > .8, sl = r.slide > 0, dir = r.dir < 0 ? -1 : 1;
      const lat = dx * dir * cam.dir;
      const o = {num: r.p.num, helmet: true, side: mv || sl, flip: lat < 0, front: !mv && cam.dir < 0 || mv && dy * dir * cam.dir < 0, lie: r.out && !sl};
      if (mv && !sl && Math.abs(lat) < .4) { o.side = false; o.fr = true; }
      if (o.side) o.front = false;
      man(x, y, 0, flow(r, sl ? POSES.slide : mv ? runPose(r.ph, r.cur / 7.5, o.fr) : r.out ? POSES.stand : breathe(POSES.ready, r.p.num), 18), ol, o);
    }});
  }
  if (cam.mode !== 'bat') for (const m of list) shadow(m.sh[0], m.sh[1], .5);
  list.sort((a, c) => c.d - a.d);
  return list;
}

/* ---------------- drawing the ball, aim and effects ---------------- */
function dot(x, y, r, spin) {
  ctx.fillStyle = '#fdfcf6'; ctx.strokeStyle = 'rgba(20,24,34,.7)'; ctx.lineWidth = Math.max(.8, r * .1);
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
  if (r > 5) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(spin || 0); ctx.strokeStyle = '#c8362f'; ctx.lineWidth = Math.max(1, r * .13);
    ctx.beginPath(); ctx.arc(-r * 1.15, 0, r * .85, -.85, .85); ctx.stroke(); ctx.beginPath(); ctx.arc(r * 1.15, 0, r * .85, Math.PI - .85, Math.PI + .85); ctx.stroke(); ctx.restore();
  }
}
function pitchXYZ(u) {
  // starts at the pitcher's hand, bends late, ends at (tx, tz) over the plate
  const k = u * u - u;
  return [PT.x0 + (PT.tx - PT.x0) * u + PT.bx * k * -1.1, 19.2 * (1 - u), 1.85 + (PT.tz - 1.85) * u - PT.bz * k * 1.1 - k * .5];
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
function drawZone() {
  const a = P(-ZONE.w, 0, ZONE.hi), b = P(ZONE.w, 0, ZONE.lo);
  const x = Math.min(a.x, b.x), w = Math.abs(b.x - a.x), y = a.y, h = b.y - a.y;
  ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1; ctx.beginPath();
  for (const k of [1, 2]) { ctx.moveTo(x + w * k / 3, y); ctx.lineTo(x + w * k / 3, y + h); ctx.moveTo(x, y + h * k / 3); ctx.lineTo(x + w, y + h * k / 3); }
  ctx.stroke();
}
function circ(x, z, r, col, lw, fill) { const p = P(x, 0, z); if (!p) return; ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, r * p.s), 0, 7); if (fill) { ctx.fillStyle = fill; ctx.fill(); } ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); }
const reach = () => (HF.power ? (GM.ev && GM.ev.side === 'derby' ? .235 : .165) : .33) * (.8 + batter().a.CON / 300);
function drawAim() {
  const derby = GM.ev && GM.ev.side === 'derby';
  if (phase === 'live') return;
  drawZone();
  if (mine()) {
    const p = P(ret.x, 0, ret.z), r = reach() * p.s;
    if (phase === 'pre' || phase === 'wind' || phase === 'fly') {
      ctx.strokeStyle = HF.power ? '#ff9a66' : '#ffd23f'; ctx.lineWidth = 3; ctx.globalAlpha = .95;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.stroke();
      ctx.fillStyle = HF.power ? 'rgba(255,154,102,.16)' : 'rgba(255,210,63,.13)'; ctx.fill();
      ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x - 7, p.y); ctx.lineTo(p.x + 7, p.y); ctx.moveTo(p.x, p.y - 7); ctx.lineTo(p.x, p.y + 7); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // the ring that closes on the pitch: press Swing when it shuts
    if (phase === 'fly' && PT.swT == null && (G.S.opts.diff < 2 || derby)) {
      const left = PT.T - .06 - PT.t, u = PT.t / (PT.T - .06), te = -left / swingWin(), hot = Math.abs(te) < PERFECT;
      if (u > .15 && te < 1) {
        const ballish = G.S.opts.diff === 0 && !derby && !inZone(PT.tx, PT.tz);     // Rookie: warns you off a bad pitch
        const col = ballish ? '#ff8a8a' : hot ? '#3ddc97' : Math.abs(te) < GOOD ? '#ffd23f' : '#fff';
        if (hot && !ballish) circ(PT.tx, PT.tz, .15, col, 3, 'rgba(61,220,151,.35)');
        else circ(PT.tx, PT.tz, .1, 'rgba(255,255,255,.55)', 1.5);
        circ(PT.tx, PT.tz, .1 + Math.max(0, 1 - u) * .85, col, hot ? 6 : 3);
      }
    }
  } else {
    const col = G.PITCHES[aim.type].c;
    if (phase === 'pre' || phase === 'wind') {
      circ(aim.x, aim.z, .12, col, 3, 'rgba(255,255,255,.18)');
      const p = P(aim.x, 0, aim.z); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, 7); ctx.fill();
      if (phase === 'wind' && !E.auto) {
        const k = METER - PT.wt, near = Math.abs(k);
        if (PT.relE == null) circ(aim.x, aim.z, Math.max(.02, .12 + k * 1.05), near < .05 ? '#3ddc97' : near < .13 ? '#ffd23f' : '#fff', 3.5);
        else circ(aim.x, aim.z, .12, PT.relE < .05 ? '#3ddc97' : PT.relE < .13 ? '#ffd23f' : '#ff5a5a', 6);
      }
    }
  }
  if (phase === 'post' && PT && PT.swung && mine()) {      // where the bat went, next to where the ball was
    const p = P(ret.x, 0, ret.z); ctx.strokeStyle = 'rgba(255,210,63,.8)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(p.x, p.y, reach() * p.s, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
  if (phase === 'post' && PT && PT.mark && !derby) circ(PT.tx, PT.tz, .085, PT.mark, 3, 'rgba(255,255,255,.75)');
}
function drawBall() {
  if (!ball) return;
  if (ball.state === 'pitch') {
    const u = clamp(PT.t / PT.T, 0, 1.12), [x, y, z] = pitchXYZ(Math.min(1, u));
    const yy = u > 1 ? -(u - 1) * 12 : y, p = P(x, yy, z); if (!p) return;
    dot(p.x, p.y, Math.max(3, p.s * .075), T0 * 22); return;
  }
  if (ball.state === 'held') return;
  const p = P(ball.x, ball.y, ball.z); if (!p) return;
  if (ball.state !== 'foul') { const g = P(ball.x, ball.y, 0); if (g) { ctx.fillStyle = 'rgba(0,0,0,.4)'; const r = Math.max(2.5, g.s * .16); ctx.beginPath(); ctx.ellipse(g.x, g.y, r * 1.2, r * .55, 0, 0, 7); ctx.fill(); } }
  for (let i = 0; i < trail.length; i++) { const q = P(...trail[i]); if (!q) continue; ctx.globalAlpha = i / trail.length * .4; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.2, q.s * .1) * (i / trail.length), 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  dot(p.x, p.y, Math.max(cam.mode === 'field' ? 3.6 : 3, p.s * (cam.mode === 'field' ? .17 : .075)), T0 * 14);
}
function drawGroundMarks() {
  if (phase !== 'live' || !LV) return;
  // where a fly ball is coming down
  if (LV.land && ball.state === 'hit' && !LV.path.bounced(LV.pt)) {
    const p = P(LV.land.x, LV.land.y, 0);
    if (p) { const k = 1 + .15 * Math.sin(T0 * 8), rx = p.s * 1.5 * k; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * cam.h / p.dz, 0, 0, 7); ctx.stroke(); }
  }
  if (user && !mine()) {
    const p = P(user.x, user.y, 0); if (!p) return;
    const rx = p.s * 1.25; ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = Math.max(2, p.s * .14); ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, rx * clamp(cam.h / p.dz, .1, .6), 0, 0, 7); ctx.stroke();
    const q = P(user.x, user.y, 3.6), a = Math.max(6, q.s * .4), bob = Math.sin(T0 * 5) * 2;
    ctx.fillStyle = '#4cc9f0'; ctx.strokeStyle = '#0b1424'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(q.x - a, q.y - a + bob); ctx.lineTo(q.x + a, q.y - a + bob); ctx.lineTo(q.x, q.y + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}
function puff(x, y, n, spd, cols) {
  if (REDUCED) return;
  cols = cols || ['#c08a55', '#a06c3c', '#d8a56e'];
  for (let i = 0; i < n; i++) parts.push({x, y, z: .2, vx: (rnd() - .5) * spd, vy: (rnd() - .5) * spd, vz: 2 + rnd() * 3, t: 0, life: .4 + rnd() * .4, c: cols[i % cols.length], sz: .12 + rnd() * .12});
}
function celebrate(cols) {
  if (REDUCED) return;
  for (let i = 0; i < 150; i++) confetti.push({x: rnd() * W, y: -20 - rnd() * H * .4, vx: (rnd() - .5) * 70, vy: 90 + rnd() * 130, r: rnd() * 6, vr: (rnd() - .5) * 9, c: cols[i % cols.length], t: 0, life: 2.4 + rnd() * 1.2});
}
const winCols = () => [GM.us.team.c1, GM.us.team.c2, '#ffd23f', '#ffffff'];
function fxStep(dt) {
  for (const q of parts) { q.t += dt; q.vz -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z = Math.max(0, q.z + q.vz * dt); }
  parts = parts.filter(q => q.t < q.life);
  for (const c of confetti) { c.t += dt; c.x += (c.vx + Math.sin(c.t * 4 + c.r) * 30) * dt; c.y += c.vy * dt; c.r += c.vr * dt; }
  confetti = confetti.filter(c => c.t < c.life && c.y < H + 20);
  for (const f of fxs) f.t += dt;
  fxs = fxs.filter(f => f.t < f.life);
  shake *= Math.pow(.02, dt); if (shake < .2) shake = 0;
}
const say = (txt, x, y, z, c) => fxs.push({txt, x, y, z, t: 0, life: 1.1, c: c || '#fff'});
function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (shake > 0 && !REDUCED) ctx.translate((rnd() - .5) * shake, (rnd() - .5) * shake);
  if (!cam.mode) setCam('field');
  drawBack();
  if (HF) {
    drawGroundMarks();
    const list = drawMen();
    const pit = cam.mode === 'pit' && phase !== 'live';
    // from center field the pitch passes behind the pitcher and in front of everyone at the plate
    if (pit) { list.filter(m => m.d > 80).forEach(m => m.f()); drawAim(); drawBall(); list.filter(m => m.d <= 80).forEach(m => m.f()); }
    else if (cam.mode === 'bat') { list.filter(m => m.d > 12).forEach(m => m.f()); drawAim(); const near = list.filter(m => m.d <= 12); near.forEach(m => m.f()); drawBall(); }
    else { list.forEach(m => m.f()); drawBall(); }
  }
  for (const q of parts) { const p = P(q.x, q.y, q.z); if (!p) continue; const sz = Math.max(1.5, p.s * q.sz); ctx.globalAlpha = 1 - q.t / q.life; ctx.fillStyle = q.c; ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz); }
  ctx.globalAlpha = 1;
  if (!vig) { vig = ctx.createRadialGradient(W / 2, H * .55, Math.min(W, H) * .4, W / 2, H * .55, hyp(W, H) * .62); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,4,14,.45)'); }
  ctx.fillStyle = vig; ctx.fillRect(-10, -10, W + 20, H + 20);
  for (const f of fxs) {
    const p = P(f.x, f.y, f.z); if (!p) continue;
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life); ctx.font = '800 20px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineJoin = 'round'; ctx.strokeText(f.txt, p.x, p.y - f.t * 26); ctx.fillStyle = f.c; ctx.fillText(f.txt, p.x, p.y - f.t * 26); ctx.globalAlpha = 1;
  }
  for (const c of confetti) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.globalAlpha = Math.min(1, (c.life - c.t) * 2); ctx.fillStyle = c.c; ctx.fillRect(-5, -3, 10, 6); ctx.restore(); }
  ctx.globalAlpha = 1;
  if (HF) { drawReadout(); drawDia(); }
}

/* ---------------- game flow ---------------- */
E.init = canvas => { cv = canvas; ctx = cv.getContext('2d'); resize(); new ResizeObserver(resize).observe(cv); bindInput(); requestAnimationFrame(loop); };
E.running = () => !!GM;
const newStats = () => ({runs: 0, hr: 0, ks: 0, hits: {us: 0, them: 0}});

E.startGame = cfg => {
  // cfg: {oppId, oppOvr, label, onEnd, len, quitText}. You take over late and play through the ninth.
  const n = {short: 2, std: 3, long: 5}[cfg.len || G.S.opts.len] || 3;
  GM = {mode: 'game', cfg, us: buildTeam(G.S.team, true), them: buildTeam(cfg.oppId, false, cfg.oppOvr), userHome: rnd() < .5,
    inn: 10 - n, first: 10 - n, top: true, score: {us: 0, them: 0}, line: {us: {}, them: {}}, label: cfg.label, stats: newStats()};
  if (E.testEq) GM.us = buildTeam(G.S.team, false, cfg.oppOvr, true);
  showGameUI(); setCam('field', true); HF = null; phase = 'modal';
  modal(`<h2>${G.esc(GM.label)}</h2><div class="vs">${teamChip(GM.us)}<b>vs</b>${teamChip(GM.them)}</div>
    <p>It's scoreless after ${GM.inn - 1}. You take over for the last ${n} innings.</p>
    <p class="muted">${GM.userHome ? 'You are the home team, so you pitch first and bat last.' : 'You are the visitors, so you bat first.'}</p>`, [{t: 'Play ball', cls: 'go', f: startHalf}]);
};
E.startEvent = (ev, onEnd) => {
  const others = G.TEAMS.filter(t => t.id !== G.S.team);
  const oppId = ev.oppId || others[G.hash(ev.id) % others.length].id;
  // ev.us: play as another team (story mode); ev.star: put the career player in his slot
  const us = ev.us ? buildTeam(ev.us.id, false, ev.us.ovr, true) : buildTeam(G.S.team, true);
  if (ev.star) {
    const c = ev.star.card;
    us.slots[ev.star.slot] = withHands(c.pos, {a: c.a, num: c.num, ovr: c.ovr, name: c.name, star: true});
    const i = us.order.indexOf(ev.star.slot); if (i >= 0) us.bi = i;
  }
  const sc = ev.score || [0, 0];
  GM = {mode: 'event', ev, cfg: {onEnd}, us, them: buildTeam(oppId, false, ev.opp), userHome: ev.side !== 'pit', inn: ev.inn || (ev.side === 'derby' ? 1 : 7), top: ev.side === 'pit',
    score: {us: sc[0], them: sc[1]}, line: {us: {}, them: {}}, label: ev.name, stats: newStats()};
  if (GM.inn >= 9) { GM.them.pit = 'CL'; if (!ev.star) us.pit = 'CL'; us.used.CL = 1; }
  if (ev.side === 'derby') us.bi = us.order.indexOf(us.order.slice().sort((a, b) => us.slots[b].a.POW - us.slots[a].a.POW)[0]);
  showGameUI();
  HF = newHalf(ev.side === 'pit' ? 'pit' : 'bat', ev.outs || 0, ev.on || [0, 0, 0]);
  if (ev.side === 'derby') HF.left = ev.pitches;
  setField(); banner(ev.desc, 2.4);
  newBatter(1.6);
};
function newHalf(side, outs, on) {
  const h = {side, outs, bases: [null, null, null], pa: 0, hits: 0, xbh: 0, hr: 0, runs: 0, ks: 0, reached: 0, madeOuts: 0, balls: 0, strikes: 0, last: null, power: false, bunt: false};
  const t = side === 'bat' ? GM.us : GM.them;
  // the hitters just ahead in the order are the ones on base
  let k = 1;
  [2, 1, 0].forEach(i => { if (on[i]) { h.bases[i] = t.slots[t.order[(t.bi + 9 - (on.filter(Boolean).length - k + 1) + 9) % 9]]; k++; } });
  return h;
}
function startHalf() {
  const side = GM.top === GM.userHome ? 'pit' : 'bat';
  const extra = GM.inn > 9;
  HF = newHalf(side, 0, [0, extra ? 1 : 0, 0]);
  GM.line[side === 'bat' ? 'us' : 'them'][GM.inn] = 0;
  const t = side === 'bat' ? GM.them : GM.us;
  if (side === 'bat') { const want = GM.inn >= 9 ? 'CL' : GM.inn === 8 ? 'RP' : 'SP'; if (t.pit !== want && !(want === 'RP' && t.energy.SP > 60 && rnd() < .3)) { t.pit = want; t.used[want] = 1; } }
  setField(); setHUD();
  phase = 'modal';
  const p = pitcher();
  const btns = [{t: side === 'bat' ? 'Batter up' : 'Take the field', cls: 'go', f: () => newBatter(.7)}];
  if (side === 'pit' && !E.auto && nextArms().length) btns.unshift({t: 'Change pitcher', cls: 'alt', f: () => bullpen(startHalfAgain)});
  const startHalfAgain = () => newBatter(.7);
  modal(`<h2>${GM.top ? 'Top' : 'Bottom'} of the ${nth(GM.inn)}</h2>${lineScore()}
    <p>${side === 'bat' ? `You're batting against <b>${G.esc(p.name)}</b>, ${p.ovr} OVR.` : `<b>${G.esc(p.name)}</b> is on the mound. ${p.ovr} OVR, ${Math.round(energy())}% energy.`}${extra ? ' Extra innings start with a runner on second.' : ''}</p>`, btns);
  if (E.auto) { hideModal(); newBatter(.1); }
}
function setField() {
  const t = defT();
  men = Object.keys(HOME_POS).map(role => { const p = role === 'P' ? t.slots[t.pit] : t.slots[role]; const [x, y] = HOME_POS[role]; return {role, p, x, y, vx: 0, vy: 0, fx: 1, ph: 0, stun: 0, thr: 0}; });
  user = null;
}
function resetMen() { for (const f of men) { [f.x, f.y] = HOME_POS[f.role]; f.vx = f.vy = f.stun = f.thr = 0; f.dove = false; if (f.role === 'P') f.p = pitcher(); } user = null; }
const spdOf = p => 6.9 + (p.a.SPD - 50) * .05;
const mkRunner = (p, start) => ({p, start, pos: start, tgt: start, v: spdOf(p), cur: 0, dir: 1, ph: rnd() * 6, out: false, outT: 0, scored: false, slide: 0});
function rxy(r) {
  const p = clamp(r.pos, 0, 4), i = Math.min(3, Math.floor(p)), k = p - i, a = BASE[i], b = BASE[i + 1];
  const dx = b[0] - a[0], dy = b[1] - a[1], x = a[0] + dx * k, y = a[1] + dy * k;
  return [x + (r.start === 0 ? boxX(r.p) * .98 * Math.max(0, 1 - p / .15) : 0), y, dx / 30, dy / 30];
}
function placeRunners() { R = []; HF.bases.forEach((p, i) => { if (p) { const r = mkRunner(p, i + 1); r.pos += i === 2 ? .07 : .1; R.push(r); } }); }
function newBatter(wait) {
  HF.balls = HF.strikes = 0; HF.last = null; HF.pa++;
  newPitch(wait || .9);
}
function newPitch(wait) {
  if (!GM) return;
  phase = 'pre'; PT = null; LV = null; ball = null; trail = [];
  HF.wait = wait == null ? .7 : wait; HF.bunt = false; HF.steal = false;
  resetMen(); placeRunners();
  setCam(mine() ? 'bat' : 'pit', true);
  ret = {x: 0, z: ZC};
  if (!mine()) coachPitch();
  setHUD(); setControls(); tipsFor();
}
function tipsFor() {
  if (GM.ev && GM.ev.side === 'derby') return coachTip('derby', 'Home run derby', 'Easy pitches, big swings. A ring closes in on each pitch: press <b>Swing</b> just as it shuts.');
  if (mine()) {
    if (!(G.S.seen && G.S.seen.aim1)) coachTip('aim1', 'At the plate', 'A ring closes in on the pitch. Press <b>Swing</b> when it turns green. Get your yellow circle on the ball: drag anywhere, or tap a spot in the box. Aim help does part of the work. Let pitches outside the box go by.');
    else if (HF.pa > 1) coachTip('bat2', 'More ways to hit', 'Swing early to pull it, late to go the other way. Aim just under the ball to lift it. <b>Power</b> hits farther with a smaller circle. With runners on, tap a base on the small diamond to steal it.');
  } else coachTip('pit1', 'On the mound', 'Pick a pitch, then drag the target where you want it. Press <b>Pitch</b>, then <b>Release</b> when the ring meets the target. Green goes where you aimed. The starred pitch is the coach\'s idea.');
}

/* ---------------- the pitch ---------------- */
const mphOf = (p, type) => 86 + (p.a.VEL - 50) * .27 + G.PITCHES[type].mph * (type === 'FF' ? 1 : .95 + p.a.BRK / 1000);
const inZone = (x, z) => Math.abs(x) <= ZONE.w + .06 && Math.abs(z - ZC) <= ZH + .06;
function coachPitch() {
  // a sensible idea for the count: strikes when behind, something that moves off the edge when ahead
  const p = pitcher(), b = HF.balls, s = HF.strikes, side = boxX(batter());
  const off = p.mix.filter(k => k !== 'FF'), last = HF.last && HF.last.type;
  let type = s === 2 ? off[Math.floor(rnd() * off.length)] : b > s ? 'FF' : rnd() < .5 ? 'FF' : off[Math.floor(rnd() * off.length)];
  if (type === last && rnd() < .6) type = p.mix[(p.mix.indexOf(type) + 1) % p.mix.length];
  const away = -side, chase = s === 2 && b < 3;
  aim = {type, sug: type, x: (rnd() < .7 ? away : side) * (chase ? .44 : .27), z: G.PITCHES[type].bz > .5 ? ZONE.lo + (chase ? -.02 : .16) : rnd() < .5 ? ZONE.hi - .14 : ZONE.lo + .16};
}
function startWind() {
  hideTip(); hint('');
  const p = pitcher(), derby = GM.ev && GM.ev.side === 'derby';
  let type = aim.type, tx = aim.x, tz = aim.z;
  if (mine() || E.auto) {
    if (derby) { type = 'FF'; tx = (rnd() - .5) * .4; tz = ZC + (rnd() - .5) * .4; }
    else {
      const b = HF.balls, s = HF.strikes;
      type = rnd() < (b > s ? .68 : s === 2 ? .3 : .48) ? 'FF' : p.mix[1 + Math.floor(rnd() * (p.mix.length - 1))];
      const waste = b === 3 ? .04 : s === 2 ? .38 : b > s ? .12 : .25;
      const w = rnd() < waste ? 1.42 : .3 + rnd() * .55, a = rnd() * 6.283;
      tx = Math.cos(a) * ZONE.w * w; tz = ZC + Math.sin(a) * ZH * w - (G.PITCHES[type].bz > .5 ? .08 : 0);
    }
  }
  phase = 'wind';
  PT = {type, wt: 0, t: 0, aimX: tx, aimZ: tz, relE: null, swT: null, derby, bunt: HF.bunt && mine()};
  if (HF.steal) for (const r of R) if (r.want) { r.tgt = r.start + 1; r.going = true; }
  if (!mine() && !E.auto) hint('Press Release when the ring meets the target');
  setControls();
}
function releasePitch() {
  const p = pitcher(), t = defT(), e = eff(), K = G.PITCHES[PT.type], diff = [1.3, 1.12, .96][G.S.opts.diff] || 1;
  let k = 1, hang = false;
  if (!mine() && !E.auto) {
    const q = PT.relE;
    k = q == null ? 1.15 : q < .05 ? .3 : q < .13 ? .75 : 1.5;
    hang = q != null && q >= .13 && rnd() < .35;
    say(q == null ? 'No release' : q < .05 ? 'Perfect' : q < .13 ? 'Good' : 'Off target', 0, 0, .12, q != null && q < .05 ? '#3ddc97' : q != null && q < .13 ? '#ffd23f' : '#ff8a8a');
  }
  const sig = PT.derby ? .03 : (.3 - p.a.CTL * .0021) * k / Math.sqrt(e);
  PT.mph = PT.derby ? 62 + rnd() * 4 : mphOf(p, PT.type) + gauss() * .8 - (1 - e) * 10 + (k < .5 ? 1 : 0);
  PT.T = clamp(1.12 - (PT.mph - 78) * .0165, .72, 1.4) * (mine() ? diff : .8);
  PT.x0 = p.throws === 'L' ? .62 : -.62;
  const br = (.7 + p.a.BRK / 230) * (hang ? .35 : 1), gs = p.throws === 'L' ? -1 : 1;
  PT.bx = K.bx * gs * br * (PT.derby ? 0 : 1); PT.bz = K.bz * br * (PT.derby ? 0 : 1); PT.hang = hang;
  PT.tx = PT.aimX + gauss() * sig; PT.tz = Math.max(.12, PT.aimZ + gauss() * sig);
  if (!PT.derby) t.energy[t.pit] = Math.max(0, energy() - 100 / (14 + p.a.STA * .35));
  HF.n = (HF.n || 0) + 1; inp.aimed = false; inp.sx = inp.lx; inp.sy = inp.ly;
  phase = 'fly'; ball = {state: 'pitch'};
  if (!mine() || (E.auto && !E.human)) PT.ai = aiSwing();
  if (E.auto && E.human && mine()) {
    const o = Math.max(Math.abs(PT.tx) - ZONE.w, Math.abs(PT.tz - ZC) - ZH, 0);
    if (PT.derby || E.humanPow) HF.power = true;
    if (PT.derby || rnd() < (o ? .5 * Math.exp(-o / .15) : .85)) PT.press = PT.T - .06 + gauss() * E.human;
  }
  G.sfx('whoosh'); setControls();
}
/* the computer's hitter: decides to swing, then how well he times and finds it */
function aiSwing() {
  const b = batter().a, K = G.PITCHES[PT.type], dl = mine() ? 0 : [-.06, 0, .05][G.S.opts.diff] || 0;
  const ox = Math.max(0, Math.abs(PT.tx) - ZONE.w), oz = Math.max(0, Math.abs(PT.tz - ZC) - ZH), out = hyp(ox, oz);
  const s2 = HF.strikes === 2;
  let sw;
  if (out <= .02) sw = .7 + (s2 ? .2 : 0) - (HF.balls === 3 && !s2 ? .3 : 0);
  else sw = .62 * Math.exp(-out / .17) * (1.45 - b.EYE / 115) * (s2 ? 1.35 : 1) * (1 + (Math.abs(K.bx) + K.bz) * .12);
  const change = HF.last ? Math.min(14, Math.abs(PT.mph - HF.last.mph)) : 6;
  const edge = hyp(PT.tx / ZONE.w, (PT.tz - ZC) / ZH);
  const st = (PT.hang ? .38 : .6) - (b.CON - 65) * .005 + change * .011 + (PT.mph - 90) * .008 - dl;
  const sd = (PT.hang ? .36 : .53) - (b.CON - 65) * .004 + edge * .09 + (Math.abs(K.bx) + Math.abs(K.bz)) * .05 - dl;
  return {swing: rnd() < clamp(sw, 0, .97), te: gauss() * Math.max(.2, st), dx: gauss() * Math.max(.16, sd), dz: gauss() * Math.max(.16, sd) - (K.bz > .5 ? .1 : 0)};
}
/* te: timing from -1 (early) to 1 (late). dx, dz: how far the bat's sweet spot is off the ball, in reaches */
function contact(b, te, dx, dz, o) {
  const off = hyp(dx, dz);
  if (Math.abs(te) > 1 || off > 1.3) return null;
  const q = clamp(1 - .7 * te * te - .5 * off * off, 0, 1);
  const pull = b.bats === 'L' ? -1 : 1;
  if (off > 1.02 || rnd() < .08 + Math.abs(te) * .1) return {foul: true, q};     // fouled off
  const ev = 63 + q * 40 + (b.a.POW - 62) * .3 * (.4 + .6 * q) + (o.power ? 7 : 0) + gauss() * 5 + (o.boost || 0);
  const la = 13 + (o.power ? 7 : 0) + dz * 27 + gauss() * (13 - q * 4);
  let ang = pull * te * 38 * (1 + Math.max(0, Math.abs(te) - .65) * 1.6) + gauss() * 9;
  if (la > 62 || la < -45) return {foul: true, q};
  return {q, ev: clamp(ev, 35, 119), la, ang};
}
/* the person's swing: where the bat was and when it came through decide everything; luck is a small wobble.
   Early pulls the ball, late pushes it the other way. Aim a touch under the ball to lift it, over it to pound it down. */
function squareUp(b, te, dx, dz, o) {
  const off = hyp(dx, dz), late = Math.abs(te);
  if (late > 1 || off > 1.22) return null;
  const q = clamp(1 - .62 * te * te - .5 * off * off, 0, 1);
  if (off > .98 || late > .9) return {foul: true, q};
  const ev = 63 + q * 40 + (b.a.POW - 62) * .3 * (.4 + .6 * q) + (o.power ? 1.5 : 0) + gauss() * 3 + (o.boost || 0);
  const la = 13.5 + (o.power ? 8 : 0) + dz * 34 + gauss() * 4.5;
  if (la > 60 || la < -45) return {foul: true, q};
  return {q, ev: clamp(ev, 35, 119), la, ang: (b.bats === 'L' ? -1 : 1) * te * 46 + dx * 6 + gauss() * 4};
}
const swingWin = () => (.1 + (batter().a.CON - 60) * .0008) * ([1.3, 1, .82][G.S.opts.diff] || 1) * (HF.power && !PT.derby ? .56 : 1) * (PT.derby ? 1 : clamp(1 - (pitcher().ovr - 60) * .006, .75, 1.08)) * (PT.derby ? 1.2 : 1);
const PERFECT = .3, GOOD = .68;      // shares of the window
const toneOf = te => Math.abs(te) < PERFECT ? '#3ddc97' : Math.abs(te) < GOOD ? '#ffd23f' : '#ff8a8a';
/* what the swing did, in words, for the readout under the plate */
function readSwing(te, dx, dz, res) {
  const off = hyp(dx, dz), a = Math.abs(te);
  const when = a < PERFECT ? 'Perfect timing' : (a > 1 ? 'Way too ' : a < GOOD ? 'A bit ' : 'Too ') + (te < 0 ? 'early' : 'late');
  const where = off < .34 ? 'dead center' : Math.abs(dz) >= Math.abs(dx) ? (off > .98 ? 'aim too ' : 'aim a little ') + (dz > 0 ? 'low' : 'high') : off > .98 ? 'aim too far off' : 'off the end';
  readout = {te, tone: toneOf(te), txt: when + ' · ' + where, ev: res && !res.foul ? Math.round(res.ev) + ' mph' : '', t: 0, dx, dz};
}
let readout = null;
function drawReadout() {
  if (!readout || readout.t > 2.6 || !G.S.opts.hint) return;
  const o = readout, line = o.txt + (o.ev ? ' · ' + o.ev : ''); ctx.font = '700 14px "Barlow Condensed", sans-serif';
  const w = Math.max(200, ctx.measureText(line).width + 4), x = W * .47 - w / 2, y = H - 48;
  ctx.save(); ctx.globalAlpha = Math.min(1, (2.6 - o.t) * 3);
  ctx.fillStyle = 'rgba(6,12,24,.86)'; rr(x - 12, y - 6, w + 24, 46, 12); ctx.fill();
  const band = (k, c) => { ctx.fillStyle = c; ctx.fillRect(x + w / 2 - w / 2.3 * k, y + 5, w / 1.15 * k, 8); };
  band(1, '#ff8a8a'); band(GOOD, '#ffd23f'); band(PERFECT, '#3ddc97');
  const mx = x + w / 2 + clamp(o.te, -1.12, 1.12) * w / 2.3;
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 2; rr(mx - 3, y, 6, 18, 3); ctx.fill(); ctx.stroke();
  ctx.font = '700 14px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(line, x + w / 2, y + 28); ctx.restore();
}
function doSwing() {
  if (!PT || phase !== 'fly' || PT.swT != null || PT.swung || !mine()) return;
  PT.swung = true; PT.swT = 0; PT.power = HF.power;
  // a user swing is judged on when it was pressed: the ring shuts a moment before the ball crosses
  const win = swingWin();
  PT.te = (PT.t - (PT.T - .06)) / win;
  G.sfx('whoosh');
  setControls();
}
function resolvePitch() {
  const b = batter();
  PT.done = true;
  let res = null, swung = false, te = 0;
  if (PT.bunt) {
    swung = true;
    const d = hyp(PT.tx - ret.x, PT.tz - ret.z);
    const good = d < .42 && rnd() < .6 + b.a.CON * .003;
    res = d > .55 ? null : good ? {ev: 24 + rnd() * 12, la: -12 + rnd() * 14, ang: (rnd() < .5 ? -1 : 1) * (12 + rnd() * 30), q: .4, bunt: true} : {foul: true, q: 0, bunt: true};
  } else if (PT.ai) {
    swung = PT.ai.swing;
    if (swung) { PT.swT = PT.swT == null ? .07 : PT.swT; te = PT.ai.te; res = contact(b, te, PT.ai.dx, PT.ai.dz, {power: false}); }
  } else if (PT.swung) {
    swung = true; te = PT.te;
    const r = reach();
    const dx = (PT.tx - ret.x) / r, dz = (PT.tz - ret.z) / r;
    res = squareUp(b, te, dx, dz, {power: PT.power, boost: PT.derby ? 5 : 0});
    readSwing(te, dx, dz, res);
  }
  if (!swung) return;             // a take is called a beat later, in case of a late press
  if (res && !res.foul) return ballInPlay(res);
  callPitch(res ? 'foul' : 'whiff', res);
}
function callPitch(kind, res) {
  phase = 'post'; PT.postT = 0;
  HF.last = {type: PT.type, mph: PT.mph};
  const d = PT.derby;
  if (kind === 'foul') {
    ball = {state: 'foul', x: PT.tx, y: 0, z: PT.tz, vx: (rnd() - .5) * 26, vy: cam.dir > 0 ? 8 : -9, vz: 13 + rnd() * 6}; G.sfx('tick');
  } else { ball = null; G.sfx('mitt'); }
  const strike = kind === 'called' || kind === 'whiff' || (kind === 'foul' && (HF.strikes < 2 || res && res.bunt));
  PT.mark = kind === 'ball' ? '#3ddc97' : '#ff5a5a'; if (mine() === false) PT.mark = kind === 'ball' ? '#ff5a5a' : '#3ddc97';
  if (d) { derbyDone(0, kind === 'foul' ? 'Foul' : kind === 'whiff' ? 'Swing and a miss' : 'Watched it go by'); return; }
  if (kind === 'ball') HF.balls++; else if (strike) HF.strikes++;
  const mph = Math.round(PT.mph) + ' mph ' + G.PITCHES[PT.type].name.toLowerCase();
  setHUD(); setControls();
  if (HF.strikes >= 3) {
    HF.outs++; HF.madeOuts++; HF.ks++; if (!mine()) GM.stats.ks++;
    offT().bi++;
    banner(kind === 'called' ? 'Strike three, looking!' : kind === 'foul' ? 'Bunted foul: strike three' : 'Strikeout!', 1.3, mine() ? 'bad' : 'good');
    if (!mine()) G.sfx('cheer');
    setHUD();
    if (R.some(r => r.going) && HF.outs < 3 && kind !== 'foul') return later(.1, () => stealPlay(true));
    return later(1.25, afterPA);
  }
  if (HF.balls >= 4) {
    banner('Walk', 1.1, mine() ? 'good' : 'bad');
    const b = batter(); offT().bi++; HF.reached++;
    const run = walkIn(b);
    if (run) addRuns(1);
    return later(1.2, afterPA);
  }
  banner(kind === 'ball' ? 'Ball' : kind === 'foul' ? 'Foul' : kind === 'called' ? 'Strike, looking' : 'Swing and a miss', .8, (kind === 'ball') === mine() ? 'good' : kind === 'foul' ? '' : 'bad');
  hint(mph);
  if (R.some(r => r.going) && kind !== 'foul') return later(.05, () => stealPlay(false));
  later(kind === 'foul' ? .95 : .8, () => newPitch());
}
function walkIn(b) {
  const o = HF.bases;
  if (!o[0]) { o[0] = b; return false; }
  if (!o[1]) { o[1] = o[0]; o[0] = b; return false; }
  if (!o[2]) { o[2] = o[1]; o[1] = o[0]; o[0] = b; return false; }
  o[2] = o[1]; o[1] = o[0]; o[0] = b; return true;
}
function addRuns(n) {
  if (!n) return;
  const k = mine() ? 'us' : 'them';
  GM.score[k] += n; HF.runs += n; if (mine()) GM.stats.runs += n;
  if (GM.mode === 'game') GM.line[k][GM.inn] = (GM.line[k][GM.inn] || 0) + n;
  setHUD();
}

/* ---------------- ball flight ---------------- */
/* works out the whole path at contact, so fielders can judge it and the ball always lands where they expect */
function flight(b) {
  const pts = []; let {x, y, z, vx, vy, vz} = b, bounce = -1, hr = -1, gone = -1; const dt = 1 / 60;
  const foulWall = (x, y) => { const ax = Math.abs(x); return y < -16.5 || (y < 74 && ax > 27 && (ax - 27) * 78 - (y + 4) * 47.5 > 0) || (y < -4 && (ax - 12) * 13 - (y + 17) * 15 > 0); };
  for (let i = 0; i < 1000; i++) {
    pts.push([x, y, z]);
    const v = hyp(vx, vy, vz);
    if (z <= .001 && Math.abs(vz) < .4) {
      const g = hyp(vx, vy); if (g < .5) break;
      const k = Math.max(0, g - 5.2 * dt) / g; vx *= k; vy *= k; z = 0; vz = 0;
    } else { vx -= DRAG * v * vx * dt; vy -= DRAG * v * vy * dt; vz -= (DRAG * v * vz + GRAV) * dt; }
    x += vx * dt; y += vy * dt; z += vz * dt;
    if (z < 0) { z = 0; if (bounce < 0) bounce = i; if (vz < -1.6) { vz = -vz * .4; vx *= .74; vy *= .74; } else vz = 0; }
    const fair = y > 0 && Math.abs(x) <= y;
    if (hr < 0 && gone < 0 && (fair ? hyp(x, y) > fenceR(Math.atan2(x, y)) : foulWall(x, y))) {
      if (fair && z > 2.9 && bounce < 0) hr = i;
      else if (!fair && z > 3) gone = i;
      else { x -= vx * dt * 2; y -= vy * dt * 2; vx *= -.3; vy *= -.3; if (bounce < 0) bounce = i; }
    }
    if (hr >= 0 && z < 4 + Math.max(0, hyp(x, y) - fenceR(Math.atan2(x, y))) * .5 && vz < 0) break;
    if (gone >= 0 && i > gone + 25) break;
  }
  return {pts, bounce, hr, gone, end: pts.length - 1, bounced: k => bounce >= 0 && k > bounce};
}
const at = (path, t) => path.pts[clamp(Math.round(t * 60), 0, path.end)];
function ballInPlay(h) {
  const b = batter(), v = h.ev * .4889, la = h.la * Math.PI / 180, a = h.ang * Math.PI / 180;
  HF.last = {type: PT.type, mph: PT.mph};
  const st = {x: PT.tx, y: .3, z: PT.tz, vx: v * Math.cos(la) * Math.sin(a), vy: v * Math.cos(la) * Math.cos(a), vz: v * Math.sin(la)};
  const path = flight(st), foul = Math.abs(h.ang) > 45;
  G.sfx(h.q > .55 ? 'crack' : 'tick'); vibrate(h.q > .7 ? 35 : 15);
  if (h.q > .75) shake = 7;
  if (foul && !PT.derby) {
    // only a catchable pop-up in foul ground is worth playing out
    const e = path.bounce >= 0 ? path.pts[path.bounce] : null;
    if (path.gone >= 0 || h.la < 25 || !e) return callPitch('foul', {foul: true});
  }
  phase = 'live'; hint(''); trail = []; fxs = fxs.slice(-1);
  LV = {t: 0, pt: 0, h, path, foul, outs: 0, runs: 0, first: true, calm: 0, q: null, cov: {}, holdT: 0, thirdForce: false, scoredAt: [], cut: .32, derby: PT.derby};
  LV.land = path.bounce > 0 && h.la > 14 ? {x: path.pts[path.bounce][0], y: path.pts[path.bounce][1], t: path.bounce / 60} : null;
  ball = {state: 'hit', x: st.x, y: st.y, z: st.z, holder: null};
  HF.contactEV = h.ev;
  if (PT.derby) { R = []; setControls(); return; }
  const r = mkRunner(b, 0); r.bat = true; r.tgt = 1; r.delay = PT.bunt ? .1 : .3; LV.bat = r; R.push(r);
  for (const x of R) { if (x.going) x.pos = Math.max(x.pos, x.start + .1); x.going = false; }
  LV.nOn = R.length;
  pickFielder(); setControls();
  if (!mine()) coachTip('fld1', 'In the field', 'Your fielder goes after the ball automatically. Drag your thumb to steer, or press <b>Dive</b> to stretch for it. Tap a base to throw there: you can tap it before the ball gets there. If you don\'t, the coach picks.', 5);
  else coachTip('dia1', 'On the bases', 'Runners take the bases they can make. Tap a base on the diamond to send your runner there: green looks safe, yellow is close, red is a gamble. Tap the base behind a runner to bring them back.', 5);
}
/* a steal: the catcher has the ball and has to throw */
function stealPlay(k) {
  if (!GM) return;
  phase = 'live'; hint(''); trail = [];
  const c = men.find(f => f.role === 'C');
  LV = {t: 0, pt: 0, h: null, path: null, steal: true, afterK: k, outs: 0, runs: 0, calm: 0, q: null, cov: {}, holdT: .12, scoredAt: [], cut: 0};
  ball = {state: 'held', holder: c, x: c.x, y: c.y, z: 1.3};
  if (!mine()) user = c;
  covers(c); setCam('field', true); setControls();
}

/* ---------------- fielding ---------------- */
const INF = ['P', 'C', '1B', '2B', '3B', 'SS'];
const fSpd = f => 6.0 + (f.p.a.SPD - 45) * .038;
const fRt = f => (f.role === 'P' ? .55 : f.role === 'C' ? .6 : INF.includes(f.role) ? .34 : .5) - (f.p.a.FLD - 60) * .003;
const arm = f => (INF.includes(f.role) ? 33 : 34) + (f.p.a.ARM - 60) * .17;
const isMe = () => !mine() && !E.auto && G.S.opts.field !== false;
function pickFielder() {
  // who can get to the ball first, and where
  let best = null;
  const n = LV.path.end, now = LV.pt;
  for (const f of men) {
    const v = fSpd(f), rt = Math.max(0, fRt(f) - LV.t) + Math.max(0, f.stun);
    for (let i = now; i <= n; i += 3) {
      const p = LV.path.pts[Math.min(i, n)]; if (p[2] > 2.5) continue;
      if (LV.path.hr >= 0 && i >= LV.path.hr) break;
      const need = rt + Math.max(0, hyp(p[0] - f.x, p[1] - f.y) - .9) / v;
      if (need <= (i - now) / 60 || i + 3 > n) { const t = Math.max(need, (i - now) / 60) + (i + 3 > n && need > (i - now) / 60 ? .1 : 0); if (!best || t < best.t - (f === LV.prim ? -.2 : 0)) best = {f, t, x: p[0], y: p[1], i}; break; }
    }
  }
  if (!best) return;
  if (LV.prim && best.f !== LV.prim && isMe() && inp.on && hyp(ball.x - LV.prim.x, ball.y - LV.prim.y) < 9) return;   // don't pull control away mid-chase
  LV.want = best; LV.wantAt = LV.t;
  LV.fly = LV.first && LV.path.bounce >= 0 && best.i <= LV.path.bounce;
  if (LV.prim !== best.f) { LV.prim = best.f; covers(best.f); }
  if (!mine() && user !== best.f) { user = best.f; setControls(); }
}
function covers(busy) {
  const right = ball.x > 0, used = new Set([busy]), g = r => men.find(f => f.role === r), c = {};
  const pick = list => { const f = list.map(g).find(f => !used.has(f)); if (f) used.add(f); return f; };
  c[4] = pick(['C', 'P']); c[1] = pick(['1B', '2B', 'P']); c[2] = pick(right ? ['SS', '2B'] : ['2B', 'SS']); c[3] = pick(['3B', 'SS', 'P']);
  LV.cov = c;
}
function moveTo(f, x, y, v, dt) {
  const dx = x - f.x, dy = y - f.y, d = hyp(dx, dy), sp = d < .12 ? 0 : Math.min(v, d * 7);
  drive(f, d ? dx / d * sp : 0, d ? dy / d * sp : 0, dt);
}
function drive(f, wx, wy, dt) {
  const k = Math.min(1, dt * 9);
  f.vx += (wx - f.vx) * k; f.vy += (wy - f.vy) * k;
  f.x += f.vx * dt; f.y += f.vy * dt; f.ph += hyp(f.vx, f.vy) * dt * 1.35;
  if (Math.abs(f.vx) > .5) f.fx = f.vx;
  // stay inside the wall
  const r = hyp(f.x, f.y), a = Math.atan2(f.x, f.y), m = fenceR(clamp(a, -Math.PI / 4, Math.PI / 4)) - .8;
  if (f.y > 0 && r > m) { f.x *= m / r; f.y *= m / r; }
}
function field(dt) {
  const holder = ball.holder;
  for (const f of men) {
    if (f.thr > 0) f.thr -= dt;
    if (f.stun > 0) { f.stun -= dt; drive(f, 0, 0, dt); if (f.stun <= 0) f.dove = false; continue; }
    if (f.dive > 0) { f.dive -= dt; f.x += f.dvx * dt; f.y += f.dvy * dt; if (f.dive <= 0 && ball.holder !== f) { f.stun = .8; f.dove = true; } continue; }
    const me = isMe() && f === user, stick = me && (inp.on || inp.kb) && hyp(inp.jx, inp.jy) > .25, v = fSpd(f);
    if (stick && (f === LV.prim || f === holder)) { drive(f, inp.jx * v * 1.08, -inp.jy * v * 1.08, dt); if (f === holder) LV.idle = 0; continue; }
    if (f === holder) { if (LV.carry) moveTo(f, ...BASE[LV.carry], v, dt); else drive(f, 0, 0, dt); continue; }
    if (f === LV.prim && ball.state === 'hit') {
      if (LV.t < fRt(f)) { drive(f, 0, 0, dt); continue; }
      const w = LV.want; moveTo(f, w.x, w.y, v, dt); continue;
    }
    const b = [1, 2, 3, 4].find(b => LV.cov[b] === f);
    if (b) { if (LV.t > .25) moveTo(f, ...BASE[b], v, dt); else drive(f, 0, 0, dt); continue; }
    // back up the play
    if (LV.t > .4 && LV.want && !INF.includes(f.role)) moveTo(f, (f.x + LV.want.x) / 2, (f.y + LV.want.y) / 2 + 4, v * .7, dt); else drive(f, 0, 0, dt);
  }
}
function dive(f) {
  if (!f || f.dive > 0 || f.stun > 0 || ball.state !== 'hit') return;
  const p = at(LV.path, LV.t + .16), dx = p[0] - f.x, dy = p[1] - f.y, d = hyp(dx, dy) || 1, v = Math.min(11, d / .2);
  f.dvx = dx / d * v; f.dvy = dy / d * v; f.dive = .34; f.vx = f.dvx * .4; f.vy = f.dvy * .4;
  puff(f.x, f.y, 8, 4, ['#3f8f3a', '#2d6a2a', '#8fcf7a']);
}
function tryCatch() {
  if (ball.state !== 'hit') return;
  for (const f of men) {
    if (f.stun > 0 || LV.t < .12 || (f.missT && LV.t - f.missT < .5)) continue;
    const d = hyp(ball.x - f.x, ball.y - f.y), rch = f.dive > 0 ? 1.9 : 1.05;
    if (d > rch || ball.z > (f.dive > 0 ? 1.7 : 2.6)) {
      // the computer's fielders lay out for balls that are just out of reach
      if (!(isMe() && f === user) && !(f.dive > 0) && !f.tried && d < 2.5 && ball.z < 1.6 && LV.t > fRt(f)) { f.tried = true; if (rnd() < .22 + (f.p.a.FLD - 50) * .008) dive(f); }
      continue;
    }
    const sp = LV.spd || 0, flyBall = !LV.path.bounced(LV.pt);
    const bad = .01 + Math.max(0, 84 - f.p.a.FLD) * .0011 + (sp > 30 && !flyBall ? .025 : 0) + (f.dive > 0 ? .22 : 0);
    if (rnd() < bad) {
      f.missT = LV.t; f.stun = .45; LV.first = false; if (!(f.dive > 0) && sp < 40) LV.err = true;
      loose((rnd() - .5) * 8, 2 + rnd() * 6, 2); say('Off the glove!', f.x, f.y, 3, '#ff8a8a'); return;
    }
    hold(f); return;
  }
}
function loose(vx, vy, vz) {
  LV.path = flight({x: ball.x, y: ball.y, z: Math.max(.1, ball.z), vx, vy, vz}); LV.pt = 0; LV.pathT = LV.t; LV.path.bounced = () => true; LV.land = null;
  ball.state = 'hit'; ball.holder = null; LV.want = null; pickFielder();
}
function hold(f) {
  const air = LV.path && LV.first && !LV.path.bounced(LV.pt) && ball.state === 'hit';
  const wasThrow = ball.state === 'throw';
  ball.state = 'held'; ball.holder = f; LV.holdT = 0; LV.idle = 0; LV.carry = null; LV.first = false; trail = [];
  G.sfx('mitt');
  if (f.dive > 0) { f.dive = 0; f.stun = .35; f.dove = true; }
  if (LV.foul && !air) return;
  if (air) {
    LV.caught = f; LV.fly = false;
    putOut(LV.bat, false);
    say(f.dove ? 'What a catch!' : 'Got it', f.x, f.y, 3.2, mine() ? '#ff8a8a' : '#3ddc97');
    if (!mine() && f.dove) G.sfx('cheer');
    for (const r of R) if (!r.out && !r.scored && !r.bat) { r.tag = r.pos > r.start + .02 || r.pos < r.start; r.tgt = r.start; r.push = false; }
  }
  if (LV.prim !== f && !wasThrow) LV.prim = f;
  if (!mine()) { user = f; }
  covers(f); setControls();
}
/* seconds until the ball could be at a base in a fielder's glove */
function ballTime(b) {
  const [bx, by] = BASE[b], cov = LV.cov[b], ce = cov ? Math.max(0, hyp(cov.x - bx, cov.y - by) - 1) / fSpd(cov) : 0;
  const from = (x, y, f, wait) => { const d = hyp(x - bx, y - by); return Math.min(Math.max(wait + .12 + d / arm(f), ce), wait * .3 + Math.max(0, d - 1) / fSpd(f)); };
  if (ball.state === 'held') return from(ball.holder.x, ball.holder.y, ball.holder, Math.max(.08, (INF.includes(ball.holder.role) ? .54 : .64) - LV.holdT));
  if (ball.state === 'throw') { const left = ball.T - ball.t; if (ball.b === b) return left; const q = BASE[ball.b]; return left + .74 + hyp(q[0] - bx, q[1] - by) / 33; }
  const w = LV.want; if (!w) return 9;
  return Math.max(0, w.t - (LV.t - LV.wantAt)) + from(w.x, w.y, w.f, INF.includes(w.f.role) ? .42 : .6);
}
const rTime = (r, b) => Math.abs(b - r.pos) * 30 / r.v + (r.cur < 3 ? .3 : 0) + Math.max(0, r.delay || 0);
function forced(r) {
  if (r.out || r.scored || LV.steal || !LV.bat || LV.bat.out || r.pos >= r.start + 1) return false;
  for (let i = 0; i < r.start; i++) if (!R.some(x => x.start === i && !x.out)) return false;
  return true;
}
function bestThrow(f) {
  const outs = HF.outs + LV.outs; let best = null;
  for (const r of R) {
    if (r.out || r.scored) continue;
    let b, force;
    if (r.tag && r.pos > r.start + .03) { b = r.start; force = true; }
    else if (r.tgt > r.pos + .03 && r.tgt >= 1) { b = Math.ceil(r.pos + .001); force = forced(r) && b === r.start + 1; if (!force && r.tgt > b) b = r.tgt; }
    else if (r.tgt < r.pos - .03) { b = r.tgt; force = false; }
    else continue;
    const m = rTime(r, b) - ballTime(b) - (force ? 0 : .12);
    if (m < (outs === 2 ? -.12 : .02)) continue;
    // with fewer than two outs go for the lead runner; a force at second can turn two
    const val = outs === 2 ? m + (force ? .3 : 0) : ({4: 5, 3: 3, 2: 3.2, 1: 2}[b] + Math.min(.6, m));
    if (!best || val > best.val) best = {b, val};
  }
  return best;
}
function throwBall(f, b) {
  const [x1, y1] = BASE[b], d = hyp(x1 - f.x, y1 - f.y);
  if (d < 1.1) { LV.q = null; return; }
  if (d < 4.5 && !(isMe() && LV.q)) { LV.carry = b; return; }
  LV.q = null; LV.carry = null; LV.holdT = 0;
  const wild = rnd() < .008 + Math.max(0, 72 - f.p.a.ARM) * .0006 + (d > 62 ? .02 : 0), cov = LV.cov[b];
  const ce = cov ? Math.max(0, hyp(cov.x - x1, cov.y - y1) - 1) / fSpd(cov) : 0;
  f.thr = .3; f.fx = x1 - f.x || 1;
  ball = {state: 'throw', holder: null, x: f.x, y: f.y, z: 1.6, x0: f.x, y0: f.y, x1, y1, b, t: 0, T: Math.max(d / arm(f), ce * .92, .16), hh: d * .045, wild};
  trail = []; G.sfx('whoosh');
  if (!mine() && cov) user = cov;
  setControls();
}
function moveBall(dt) {
  if (ball.state === 'hit') {
    LV.pt = Math.min(LV.path.end, Math.round((LV.t - (LV.pathT || 0)) * 60));
    const p = LV.path.pts[LV.pt], q = LV.path.pts[Math.max(0, LV.pt - 1)];
    LV.spd = hyp(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 60;
    [ball.x, ball.y, ball.z] = p;
    if (LV.pt === LV.path.bounce + 1) puff(ball.x, ball.y, 5, 3);
    if (LV.spd > 14) { trail.push([ball.x, ball.y, ball.z]); if (trail.length > 14) trail.shift(); } else trail.shift();
  } else if (ball.state === 'throw') {
    ball.t += dt; const u = Math.min(1, ball.t / ball.T);
    ball.x = ball.x0 + (ball.x1 - ball.x0) * u; ball.y = ball.y0 + (ball.y1 - ball.y0) * u; ball.z = 1.6 - .3 * u + ball.hh * 4 * u * (1 - u);
    trail.push([ball.x, ball.y, ball.z]); if (trail.length > 8) trail.shift();
    if (u >= 1) {
      const c = LV.cov[ball.b];
      if (!ball.wild && c && hyp(c.x - ball.x, c.y - ball.y) < 2.4) hold(c);
      else { const d = hyp(ball.x1 - ball.x0, ball.y1 - ball.y0) || 1; if (ball.wild) say('Wild throw!', ball.x, ball.y, 3, '#ff8a8a'); LV.err = LV.err || ball.wild; loose((ball.x1 - ball.x0) / d * 11, (ball.y1 - ball.y0) / d * 11, 1); }
    }
  } else if (ball.state === 'held') { ball.x = ball.holder.x; ball.y = ball.holder.y; ball.z = 1.3; }
}
function holderThinks(dt) {
  const f = ball.holder; if (!f) return;
  LV.holdT += dt;
  if (f.stun > 0) return;
  if (LV.q && LV.holdT > .2) return throwBall(f, LV.q);
  if (LV.carry) { if (hyp(f.x - BASE[LV.carry][0], f.y - BASE[LV.carry][1]) < .5) LV.carry = null; return; }
  const me = isMe();
  LV.idle = (LV.idle || 0) + dt;
  const wait = me ? (LV.steal || LV.outs ? .4 : .62) : (INF.includes(f.role) ? .56 : .64) - (f.p.a.ARM - 60) * .002;
  if (LV.idle < wait) return;
  const t = bestThrow(f);
  if (t) throwBall(f, t.b);
}

/* ---------------- baserunning ---------------- */
function putOut(r, force) {
  if (!r || r.out || r.scored) return;
  r.out = true; r.outT = 0; r.cur = 0; LV.outs++; LV.lastForce = force || r.bat && r.pos < 1;
  const [x, y] = rxy(r);
  if (!(LV.caught && r.bat)) { say('Out!', x, y, 3, mine() ? '#ff8a8a' : '#3ddc97'); puff(x, y, 10, 4); }
  if (HF.outs + LV.outs >= 3 && LV.doneAt == null) { LV.doneAt = LV.t; LV.thirdForce = LV.lastForce; }
  vibrate(20);
}
function runBases(dt) {
  const outs = HF.outs + LV.outs, over = LV.doneAt != null;
  const alive = R.filter(r => !r.out && !r.scored).sort((a, b) => b.pos - a.pos);
  const me = mine() && !E.auto;
  for (const r of alive) {
    if (over && !r.scored) { r.tgt = r.tgt; }
    const ahead = alive.filter(x => x !== r && !x.out && !x.scored && x.pos >= r.pos && x.start > r.start);
    const open = b => b === 4 || !ahead.some(x => x.tgt <= b);
    if (LV.path && LV.path.hr >= 0 && LV.homer) { r.tgt = 4; }
    else if (LV.foul) { r.tgt = r.bat ? 1 : r.start; }
    else if (r.tag) { if (Math.abs(r.pos - r.start) < .02) r.tag = false; else r.tgt = r.start; }
    else if (LV.fly && outs < 2 && !r.bat && !r.push) {
      // a ball that should be caught: stay close, or stand on the bag to tag up on a deep one
      const deep = r.start === 3 || hyp(LV.want.x, LV.want.y) > 88;
      r.tgt = r.start; r.lean = deep ? 0 : .13;
    } else if (!over) {
      r.lean = null;
      const must = forced(r) ? r.start + 1 : 0;
      if (r.tgt < must) r.tgt = must;
      const atBag = r.pos >= r.tgt - (r.start === 0 && r.tgt === 1 ? .35 : .3);
      const b = r.tgt + 1;
      if (atBag && b <= 4 && (!r.stop || r.push) && open(b)) {
        const go2 = outs === 2 && !r.bat && r.pos < r.start + .3 && LV.h && !LV.caught && LV.t < .6 && forced(r) === false && LV.want && hyp(LV.want.x, LV.want.y) > 45;
        const margin = me ? .5 : [.55, .4, .3][G.S.opts.diff] - (b === 4 && outs === 2 ? .2 : 0);
        if (r.push || go2 || rTime(r, b) + margin < ballTime(b)) { r.tgt = b; r.push = r.goal > b; r.rev = false; }
      } else if (r.push && atBag && !open(b)) r.push = false;
      // turn back if the ball is going to beat him by a lot and there's somewhere to go
      const fl = Math.floor(r.pos + .001), fr = r.pos - fl;
      if (r.tgt > r.pos && fr > .02 && fr < .5 && !forced(r) && !r.rev && !(r.goal >= r.tgt) && !LV.steal && r.pos > 1 && ballTime(r.tgt) < rTime(r, r.tgt) - .5 && fl >= r.start && !alive.some(x => x !== r && x.tgt === fl) && LV.t > .5) { r.tgt = fl; r.rev = true; }
    }
    // move
    if (r.delay > 0) { r.delay -= dt; continue; }
    const goal = r.lean ? r.start + r.lean : r.tgt, d = goal - r.pos;
    const v = LV.homer ? 9.5 : r.v;
    if (Math.abs(d) < .004 || (Math.abs(d) * 30 < r.cur * dt)) { if (d) r.pos = goal; r.cur = 0; r.slide = Math.max(0, r.slide - dt); }
    else {
      r.dir = Math.sign(d); r.cur = Math.min(v, r.cur + 20 * dt);
      r.pos += r.dir * r.cur * dt / 30; r.ph += r.cur * dt * 1.35;
      r.slide = Math.abs(r.tgt - r.pos) < .055 && r.tgt > 1 && !LV.homer && ballTime(r.tgt) < .5 ? .35 : Math.max(0, r.slide - dt);
      if (r.slide > .3 && rnd() < .3) puff(...rxy(r).slice(0, 2), 2, 2);
    }
    if (r.pos >= 3.999) { r.scored = true; r.cur = 0; LV.scoredAt.push({r, t: LV.t}); if (!LV.homer) say('Safe!', 0, 0, 3, mine() ? '#3ddc97' : '#ff8a8a'); if (mine() && !over) G.sfx('coin'); }
  }
  for (const r of R) if (r.out) r.outT += dt;
}
function checkOuts() {
  const f = ball.holder; if (!f || LV.foul) return;
  for (const r of R) {
    if (r.out || r.scored || LV.doneAt != null) continue;
    const on = Math.abs(r.pos - Math.round(r.pos)) < .03 && r.pos > .5;
    if (r.tag && Math.abs(r.pos - r.start) > .03) { const b = BASE[r.start]; if (hyp(f.x - b[0], f.y - b[1]) < 1.15) { putOut(r, true); LV.dbl = true; continue; } }
    if (forced(r)) { const b = BASE[r.start + 1]; if (hyp(f.x - b[0], f.y - b[1]) < 1.15) { putOut(r, true); if (!r.bat) LV.fc = true; continue; } }
    const [x, y] = rxy(r);
    if (!on && r.pos > .1 && hyp(f.x - x, f.y - y) < 1.05) { if (r.pos < r.start + .14 && r.pos > r.start - .01 && r.tgt === r.start) continue; putOut(r, false); if (!r.bat) LV.fc = LV.fc || LV.t < 6; }
  }
}
function stepLive(dt) {
  LV.t += dt;
  if (LV.cut > 0) { LV.cut -= dt; if (LV.cut <= 0) { setCam('field', true); trail = []; } }
  moveBall(dt);
  const Pth = LV.path;
  if (Pth && Pth.hr >= 0 && ball.state === 'hit' && !LV.homer && (LV.pathT == null) && LV.pt >= Pth.hr) {
    LV.homer = true; LV.homerT = LV.t;
    if (LV.derby) { const d = distFt(); derbyDone(d, d + ' ft'); return; }
    HF.hr++; if (mine()) GM.stats.hr++;
    const n = R.filter(r => !r.out).length;
    banner(n === 4 ? 'Grand slam!' : n > 1 ? n + '-run homer!' : 'Home run!', 2.4, mine() ? 'good' : 'bad');
    G.sfx(mine() ? 'cheer' : 'boo'); if (mine()) { celebrate(winCols()); shake = 10; vibrate(80); }
    ball.gone = true; setControls();
  }
  if (LV.derby) { if (LV.pt > Pth.bounce && Pth.bounce >= 0 && !LV.homer) { const e = Pth.pts[Pth.bounce]; derbyDone(-1, LV.foul ? 'Foul' : Math.round(hyp(e[0], e[1]) * 3) + ' ft'); } else if (Pth.gone >= 0 && LV.pt >= Pth.gone) derbyDone(-1, 'Foul'); return; }
  if (!LV.homer) {
    if (ball.state === 'hit' && LV.t - (LV.wantAt || 0) > .25) pickFielder();
    field(dt); tryCatch(); holderThinks(dt);
    if (phase !== 'live') return;
  } else for (const f of men) drive(f, 0, 0, dt);
  if (LV.foul) {
    if (LV.caught) { if ((LV.calm += dt) > .7) endLive(); }
    else if (Pth.bounced(LV.pt) || ball.state === 'held' || LV.t > 8) { const p = PT; ball = null; PT = p; R = R.filter(r => !r.bat); setCam(mine() ? 'bat' : 'pit', true); LV = null; callPitch('foul', {foul: true}); }
    return;
  }
  runBases(dt); checkOuts();
  if (LV.homer) { if (LV.t - LV.homerT > 2.6) { for (const r of R) if (!r.out && !r.scored) { r.scored = true; LV.scoredAt.push({r, t: LV.t}); } endLive(); } return; }
  const alive = R.filter(r => !r.out && !r.scored);
  const still = alive.every(r => Math.abs(r.pos - r.tgt) < .01 && !r.tag && !r.push);
  if (LV.doneAt != null) { if (LV.t - LV.doneAt > .75) endLive(); }
  else if (ball.state === 'held' && still && !LV.carry && !LV.q) { if ((LV.calm += dt) > (LV.steal ? .4 : .55)) endLive(); }
  else LV.calm = 0;
  if (LV && phase === 'live' && LV.t > 20) endLive();
}
const distFt = () => { // how far it would have gone on flat ground
  const p = LV.path.pts, e = p[LV.path.end], a = p[Math.max(0, LV.path.end - 4)]; const dz = Math.max(.05, a[2] - e[2]), k = e[2] / dz * 4 * .8; return Math.round((hyp(e[0], e[1]) + hyp(e[0] - a[0], e[1] - a[1]) / 4 * k) * 3); };
function endLive() {
  const L = LV, b = L.bat, side = mine() ? 1 : -1;
  phase = 'post'; if (PT) PT.postT = 0;
  const outs0 = HF.outs;
  HF.outs = Math.min(3, HF.outs + L.outs); HF.madeOuts += L.outs;
  let runs = L.scoredAt.filter(s => L.doneAt == null || s.t <= L.doneAt).length;
  if (HF.outs >= 3 && L.thirdForce) runs = 0;
  HF.bases = [null, null, null];
  if (HF.outs < 3) for (const r of R) if (!r.out && !r.scored) { let k = clamp(Math.round(r.tgt), 1, 3); while (k <= 3 && HF.bases[k - 1]) k++; if (k > 3) { k = 3; while (k > 0 && HF.bases[k - 1]) k--; } if (k > 0) HF.bases[k - 1] = r.p; }
  let label, tone = 0;
  if (L.steal) {
    label = L.outs ? 'Caught stealing!' : runs ? 'Stole home!' : 'Stolen base!'; tone = L.outs ? -1 : 1;
  } else {
    offT().bi++;
    const got = b.scored ? 4 : b.out ? 0 : Math.round(b.tgt), outOnBases = b.out && b.pos >= 1.02 && !L.caught;
    const isHit = (L.homer || (!b.out || outOnBases) && !L.err && !(L.fc && !outOnBases && R.some(r => r.out && r !== b && r.start < 3 && L.outs)));
    if (isHit) {
      const nB = L.homer ? 4 : outOnBases ? Math.max(1, Math.floor(b.pos)) : got;
      HF.hits++; HF.reached++; GM.stats.hits[mine() ? 'us' : 'them']++; if (nB >= 2) HF.xbh++; if (nB === 4 && !L.homer) { HF.hr++; if (mine()) GM.stats.hr++; }
      label = L.homer ? '' : ['', PT.bunt ? 'Bunt single!' : 'Single!', 'Double!', 'Triple!', 'Inside-the-park home run!'][nB]; tone = 1;
      if (L.outs) label += ' Runner out.';
      if (mine()) G.sfx('cheer');
    } else if (b.out) {
      tone = -1;
      label = L.outs >= 3 ? 'Triple play!' : L.outs === 2 ? 'Double play!' : L.caught ? (runs ? 'Sacrifice fly' : L.foul ? 'Foul out' : L.h.la < 20 ? 'Lined out' : L.want && hyp(L.want.x, L.want.y) < 50 ? 'Popped out' : 'Flied out') : runs ? 'Out at first. Run scores.' : HF.outs < 3 && R.some(r => r.start > 0 && r.tgt > r.start) ? 'Out at first' : 'Grounded out';
      if (runs) tone = 1;
      if (!mine()) G.sfx('cheer');
    } else { HF.reached++; label = L.err ? 'Error! Safe on first.' : "Fielder's choice"; tone = L.err ? 1 : -1; }
  }
  if (runs && !L.homer) label += runs > 1 ? ` ${runs} runs score!` : / scores|Sacrifice/.test(label) ? '' : ' A run scores!';
  if (runs) tone = 1;
  if (runs) addRuns(runs);
  setHUD(); setControls();
  if (label) banner(label, 1.5, tone * side > 0 ? 'good' : tone ? 'bad' : '');
  if (E.log) E.log.push({dbl: !!L.dbl, caught: !!L.caught, side: HF.side, label: label || 'HR', ev: L.h && L.h.ev, la: L.h && L.h.la, outs: HF.outs - outs0, runs, t: L.t});
  if (L.steal && !L.afterK) { if (HF.outs >= 3 || (GM.ev && eventOver())) return later(1.3, afterPA); return later(1.2, () => newPitch()); }
  later(L.homer ? .5 : 1.35, afterPA);
}
/* after a batter is done: is the inning, game or challenge over? */
function afterPA() {
  if (!GM) return;
  if (GM.mode === 'event') { const r = eventOver(); if (r) return finishEvent(r.win, r.stars, r.msg); return newBatter(.8); }
  if (!GM.top && GM.inn >= 9 && walkOff()) return finishGame();
  if (HF.outs >= 3) return endHalf();
  newBatter(.8);
}
const homeScore = () => GM.userHome ? GM.score.us : GM.score.them, awayScore = () => GM.userHome ? GM.score.them : GM.score.us;
const walkOff = () => homeScore() > awayScore();
function endHalf() {
  if (GM.top) {
    if (GM.inn >= 9 && walkOff()) return finishGame();   // the home team doesn't need to bat
    GM.top = false;
  } else {
    if (GM.inn >= 9 && homeScore() !== awayScore()) return finishGame();
    if (GM.inn >= 12) return finishGame();
    GM.top = true; GM.inn++;
  }
  startHalf();
}

/* ---------------- challenges ---------------- */
const baseCount = ev => (ev.on || []).filter(Boolean).length;
E.sideName = ev => ev.side === 'bat' ? 'Batting' : ev.side === 'pit' ? 'Pitching' : 'Derby';
E.starGoal = ev => {
  const [g, n] = (ev.goal || '').split(':');
  if (ev.side === 'derby') return `Hit ${ev.stars[2]} home runs.`;
  if (g === 'hit') return ev.pas === 1 ? 'Get an extra-base hit.' : 'Do it with your first batter.';
  if (g === 'xbh' || g === 'hr') return 'Do it with your first batter.';
  if (g === 'runs' && ev.side === 'bat') return ev.outs === 2 ? 'Do it with the first batter up.' : 'Do it without making an out.';
  if (g === 'runs') return +n ? 'Allow no runs.' : (3 - ev.outs === 1 ? 'Get the first batter you face.' : `Face ${3 - ev.outs} batters or fewer.`);
  if (g === 'k') return 'Let nobody reach base.';
  return '';
};
function eventOver() {
  const ev = GM.ev, h = HF, [g, nn] = (ev.goal || '').split(':'), n = +nn || 0;
  if (ev.side === 'derby') { if (h.left > 0) return null; const s = ev.stars, k = h.hr; return {win: k >= s[0], stars: k >= s[2] ? 3 : k >= s[1] ? 2 : 1, msg: k + (k === 1 ? ' home run' : ' home runs')}; }
  const out3 = h.outs >= 3, by = (a, b) => a <= b ? 3 : a <= b + 1 ? 2 : 1;
  if (ev.side === 'bat') {
    const spent = ev.pas ? h.pa >= ev.pas : false;
    if (g === 'hit' && h.hits) return {win: true, stars: ev.pas === 1 ? (h.xbh ? 3 : 2) : by(h.pa, 1), msg: h.xbh ? 'Extra bases!' : 'Base hit'};
    if (g === 'xbh' && h.xbh) return {win: true, stars: by(h.pa, 1), msg: 'Extra bases!'};
    if (g === 'hr' && h.hr) return {win: true, stars: by(h.pa, 1), msg: 'Gone!'};
    if (g === 'runs' && h.runs >= n) return {win: true, stars: ev.outs === 2 ? by(h.pa, 1) : by(h.madeOuts, 0), msg: h.runs + (h.runs === 1 ? ' run in' : ' runs in')};
    if (out3 || spent) return {win: false, stars: 0, msg: out3 ? 'Three outs' : 'Out of batters'};
    return null;
  }
  if (g === 'k' && h.ks >= n) return {win: true, stars: h.reached ? (h.runs ? 1 : 2) : 3, msg: h.ks + (h.ks === 1 ? ' strikeout' : ' strikeouts')};
  if (g === 'runs') {
    if (h.runs > n) return {win: false, stars: 0, msg: n ? 'Too many runs' : 'They scored'};
    if (out3) return {win: true, stars: n ? (h.runs ? 2 : 3) : by(h.pa, 3 - ev.outs), msg: 'Side retired'};
  }
  if (g === 'k' && out3) return {win: false, stars: 0, msg: h.ks + ' of ' + n + ' strikeouts'};
  return null;
}
function derbyDone(d, msg) {
  if (phase !== 'post') phase = 'post';
  if (d > 0) { HF.hr++; GM.stats.hr++; G.sfx('cheer'); if (d > 420) celebrate(winCols()); }
  HF.left--;
  banner(d > 0 ? `Home run! ${msg}` : msg, 1.5, d > 0 ? 'good' : '');
  setHUD(); setControls();
  later(1.5, () => { const r = eventOver(); if (r) finishEvent(r.win, r.stars, r.msg); else newPitch(.5); });
}

/* ---------------- results ---------------- */
const teamChip = t => `<span class="tchip" style="--c1:${t.team.c1};--c2:${t.team.c2}"><i>${t.id}</i><span>${G.esc(t.team.city)} ${G.esc(t.team.name)}<small>${t.ovr} OVR</small></span></span>`;
function lineScore() {
  const inns = []; for (let i = GM.first; i <= Math.max(9, GM.inn); i++) inns.push(i);
  const row = k => { const t = GM[k]; return `<tr><td><i style="--c1:${t.team.c1};--c2:${t.team.c2}">${t.id}</i></td>${inns.map(i => `<td>${GM.line[k][i] == null ? '·' : GM.line[k][i]}</td>`).join('')}<td class="t">${GM.score[k]}</td><td>${GM.stats.hits[k]}</td></tr>`; };
  const o = GM.userHome ? ['them', 'us'] : ['us', 'them'];
  return `<table class="lines"><thead><tr><th></th>${inns.map(i => `<th>${i}</th>`).join('')}<th>R</th><th>H</th></tr></thead><tbody>${o.map(row).join('')}</tbody></table>`;
}
const rewardList = rs => rs.length ? `<div class="rw">${rs.map(r => `<span class="rw-${r.k}">${G.rewardLabel(r)}</span>`).join('')}</div>` : '';
function finishGame() {
  const us = GM.score.us, them = GM.score.them, res = us > them ? 'W' : us < them ? 'L' : 'T', cfg = GM.cfg;
  phase = 'modal';
  const out = cfg.onEnd ? cfg.onEnd({us, them, res, hr: GM.stats.hr, ks: GM.stats.ks}) : null;
  if (res === 'W') celebrate(winCols());
  modal(`<h2 class="${res === 'W' ? 'win' : res === 'L' ? 'loss' : ''}">${res === 'W' ? 'Victory' : res === 'L' ? 'Defeat' : 'Tie game'}</h2>${lineScore()}${rewardList(out && out.rewards || [])}`, [{t: 'Continue', cls: 'go', f: () => exitGame(out)}]);
  G.sfx(res === 'W' ? 'cheer' : 'whistle');
}
function finishEvent(win, stars, msg) {
  phase = 'modal';
  const ev = GM.ev, out = GM.cfg.onEnd ? GM.cfg.onEnd({win, stars: win ? stars || 1 : 0}) : null;
  if (win) celebrate(winCols());
  const btns = out && out.next ? [{t: out.leave || 'Leave', cls: 'alt', f: () => exitGame(out)}, {t: out.next.label || 'Next', cls: 'go', f: () => E.startEvent(out.next.ev, out.next.onEnd)}]
    : ev.noRetry ? [{t: 'Done', cls: 'go', f: () => exitGame(out)}]
    : [{t: 'Retry', cls: 'alt', f: () => E.startEvent(ev, GM.cfg.onEnd)}, {t: win && ev.winBtn ? ev.winBtn : 'Done', cls: 'go', f: () => exitGame(out)}];
  modal(`<h2 class="${win ? 'win' : 'loss'}">${G.esc(win ? ev.winTitle || 'Challenge complete' : ev.loseTitle || 'Challenge failed')}</h2><p class="big">${G.esc(msg || '')}</p>
    ${win ? `<div class="stars">${[1, 2, 3].map(i => `<i class="${i <= stars ? 'on' : ''}"></i>`).join('')}</div>` : ''}${rewardList(out && out.rewards || [])}${out && out.note ? `<p class="muted">${out.note}</p>` : ''}`, btns);
  G.sfx(win ? 'cheer' : 'whistle');
}
function exitGame(out) {
  hideModal(); hideTip(); confetti = []; parts = []; fxs = []; shake = 0; timers.length = 0;
  GM = HF = PT = LV = ball = user = readout = null; men = []; R = []; phase = 'idle';
  $('game').hidden = true;
  G.onGameExit && G.onGameExit(out);
}
E.quit = () => {
  if (!GM) return;
  timers.length = 0;
  if (GM.mode === 'game') { GM.score.them = Math.max(GM.score.them, GM.score.us + 1); return finishGame(); }   // a forfeit is a loss
  const ev = GM.ev; exitGame(null); if (ev && ev.onQuit) ev.onQuit();
};

/* ---------------- bullpen ---------------- */
const nextArms = () => ['SP', 'RP', 'CL'].filter(s => !GM.us.used[s]);
function bullpen(back) {
  const t = GM.us, prev = phase; phase = 'modal';
  const done = back || (() => { phase = prev; newPitch(.4); });
  modal(`<h2>Bullpen</h2><p class="muted">A pitcher who leaves the game can't come back in.</p><div class="pens">${['SP', 'RP', 'CL'].map(s => { const p = t.slots[s], on = t.pit === s, ok = !t.used[s];
    return `<button class="row" data-pen="${s}" ${ok ? '' : 'disabled'}><span class="slotlbl">${s}</span><div class="grow"><h3>${G.esc(p.name)} · ${p.ovr}</h3><p>${p.mix.map(k => G.PITCHES[k].name).join(', ')}</p></div><span class="pill ${ok ? 'hot' : ''}">${on ? Math.round(t.energy[s]) + '% energy' : ok ? 'Bring in' : 'Done'}</span></button>`; }).join('')}</div>`, [{t: 'Back', cls: 'alt', f: done}]);
  $('gameModal').querySelectorAll('[data-pen]').forEach(b => b.onclick = () => { const s = b.dataset.pen; t.pit = s; t.used[s] = 1; G.sfx('coin'); hideModal(); for (const f of men) if (f.role === 'P') f.p = t.slots[s]; HF.last = null; banner(`Now pitching: ${t.slots[s].name}`, 1.4); done(); });
}

/* ---------------- HUD & controls ---------------- */
function setHUD() {
  if (!GM || !HF) return;
  const chip = (t, n, right) => { const i = `<i style="background:${t.team.c1};color:${t.team.c2}">${t.id}</i>`; return right ? `<b>${n}</b>${i}` : `${i}<b>${n}</b>`; };
  const ev = GM.ev, derby = ev && ev.side === 'derby';
  $('sbUs').innerHTML = chip(GM.us, derby ? HF.hr : GM.score.us); $('sbThem').innerHTML = derby ? '' : chip(GM.them, GM.score.them, true);
  $('sbMid').textContent = derby ? 'HOMERS' : (GM.top ? '▲ ' : '▼ ') + nth(GM.inn);
  const c = $('sbClock'); c.hidden = false; c.textContent = derby ? HF.left + ' left' : HF.outs + (HF.outs === 1 ? ' out' : ' outs');
  if (derby) { $('sbDia').innerHTML = ''; $('sbSit').textContent = `Goal ${ev.stars[0]} · ★★★ ${ev.stars[2]}`; $('sbPoss').textContent = batter().name; return; }
  const on = HF.bases, sq = (x, y, k) => `<path d="M${x} ${y - 5}l5 5-5 5-5-5z" fill="${on[k] ? '#ffd23f' : 'rgba(255,255,255,.16)'}" stroke="rgba(255,255,255,.7)" stroke-width="1"/>`;
  $('sbDia').innerHTML = `<svg viewBox="0 0 34 24">${sq(17, 7, 1)}${sq(8, 16, 2)}${sq(26, 16, 0)}</svg>`;
  $('sbSit').innerHTML = `<b>${HF.balls}-${HF.strikes}</b>`;
  const b = batter(), p = pitcher();
  if (mine()) $('sbPoss').textContent = `${lastName(b)} · CON ${b.a.CON} POW ${b.a.POW}`;
  else { const e = Math.round(energy()); $('sbPoss').innerHTML = `${G.esc(lastName(p))} <span class="enr ${e < 25 ? 'low' : e < 50 ? 'mid' : ''}" style="padding:0" title="Energy"><em style="width:${e}%"></em></span> vs ${G.esc(lastName(b))}`; }
}
let ctrlKey = '';
function setControls() {
  const el = $('ctrl'); if (!GM || !HF) { el.innerHTML = ''; ctrlKey = ''; return; }
  const derby = GM.ev && GM.ev.side === 'derby', me = !E.auto;
  const canSteal = mine() && !derby && ((HF.bases[0] && !HF.bases[1]) || (HF.bases[1] && !HF.bases[2]));
  let k = phase + ':' + HF.side;
  if (mine()) k += phase === 'live' ? ':run' + (LV.derby || LV.homer || LV.foul) : ':' + [HF.power, HF.bunt, HF.steal, canSteal, HF.bases.map(x => x ? 1 : 0).join(''), PT && PT.swung, PT && PT.bunt].join();
  else k += phase === 'live' ? ':fld:' + (ball && ball.state) + ':' + (LV.homer || LV.foul) + ':' + LV.q : ':' + [aim.type, GM.us.pit, PT && PT.relE != null].join();
  if (!me) k = 'auto';
  if (k === ctrlKey) return;
  ctrlKey = k;
  let h = '';
  const B = (a, t, c, x) => `<button class="cb ${c || ''}" data-a="${a}" ${x || ''}>${t}</button>`;
  if (!me) h = '';
  else if (mine()) {
    if (phase === 'pre' || phase === 'wind' || phase === 'fly') {
      const pre = phase === 'pre';
      const row = (!derby && pre ? B('bunt', 'Bunt', 'small ' + (HF.bunt ? 'on' : '')) : '');
      h = (!derby && HF.bases.some(Boolean) ? `<div class="crow">${diaHTML(pre && canSteal ? 'TAP TO<br>STEAL' : '')}<div class="ccol end">` : '<div class="ccol end">') + `<div class="crow">${row}${phase !== 'fly' || HF.power ? B('power', 'Power', 'small pow ' + (HF.power ? 'on' : '')) : ''}</div>` + (PT && PT.bunt ? '' : B('swing', 'Swing', 'big snap', PT && PT.swung ? 'disabled' : '')) + '</div>' + (!derby && HF.bases.some(Boolean) ? '</div>' : '');
    } else if (phase === 'live' && !LV.derby && !LV.homer && !LV.foul) h = `<div class="crow"><div class="ccol">${B('send', 'Send all', 'small go1')}${B('hold', 'Hold', 'small')}</div>${diaHTML()}</div>`;
  } else if (phase === 'pre') {
    const p = pitcher();
    h = `<div class="crow"><div class="pcol">${p.mix.map(t => `<button class="pt ${aim.type === t ? 'on' : ''} ${aim.sug === t ? 'sug' : ''}" data-a="p_${t}" style="--pc:${G.PITCHES[t].c}"><i></i>${G.PITCHES[t].name}<small>${Math.round(mphOf(p, t))}</small></button>`).join('')}</div>
      <div class="ccol">${nextArms().length ? B('pen', 'Bullpen', 'small') : ''}${B('pitch', 'Pitch', 'big snap')}</div></div>`;
  } else if (phase === 'wind') h = B('rel', 'Release', 'big snap', PT.relE != null ? 'disabled' : '');
  else if (phase === 'live' && isMe() && !LV.homer && !LV.foul) {
    const q = LV.q;
    h = `<div class="crow">${ball.state === 'hit' ? B('dive', 'Dive', 'mv a') : ''}<div class="dia">${[[2, '2B'], [3, '3B'], [1, '1B'], [4, 'Home']].map(([b, n]) => B('t' + b, n, 'b' + b + (q === b ? ' on' : ''))).join('')}</div></div>`;
  }
  el.innerHTML = h;
  el.querySelectorAll('[data-a]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 160); act(b.dataset.a); }));
}
function act(a) {
  if (!GM || !HF || E.auto) return;
  if (a === 'swing') { if (phase === 'fly') doSwing(); return; }
  if (a === 'power' && mine() && !(PT && PT.swung)) { HF.power = !HF.power; if (HF.power && phase === 'pre') HF.bunt = false; G.sfx('tap'); }
  if (phase === 'pre' && mine()) {
    if (/^g[23]$/.test(a)) { pickSteal(+a[1]); G.sfx('tap'); }
    if (a === 'bunt') { HF.bunt = !HF.bunt; if (HF.bunt) HF.power = false; HF.wait = Math.max(HF.wait, .35); G.sfx('tap'); }
    if (a === 'steal') {
      HF.steal = !HF.steal; HF.wait = Math.max(HF.wait, .35); G.sfx('tap');
      // the lead runner with an open base goes; anyone right behind him can follow
      for (const r of R) r.want = HF.steal && r.start < 3 && (!HF.bases[r.start] || (r.start === 1 && !HF.bases[2]));
    }
  }
  if (phase === 'pre' && !mine()) {
    if (a.startsWith('p_')) { aim.type = a.slice(2); G.sfx('tap'); }
    if (a === 'pitch') return startWind();
    if (a === 'pen') return bullpen();
  }
  if (a === 'rel') release();
  if (phase === 'live' && LV) {
    if (mine()) {
      const go = R.filter(r => !r.out && !r.scored);
      if (/^g[1-4]$/.test(a)) { sendTo(+a[1]); G.sfx('tap'); }
      if (a === 'send') { for (const r of go) { r.push = true; r.stop = false; r.goal = Math.min(4, r.tgt + 1); } G.sfx('tap'); }
      if (a === 'hold') { for (const r of go) { r.push = false; r.goal = 0; r.stop = true; const fl = Math.floor(r.pos + .001); if (!forced(r) && r.tgt > r.pos && r.pos - fl < .5 && fl >= Math.max(1, r.start) && !go.some(x => x !== r && x.tgt === fl)) r.tgt = fl; } G.sfx('tap'); }
    } else if (isMe()) {
      if (a === 'dive' && user === LV.prim) dive(user);
      if (/^t[1-4]$/.test(a)) { LV.q = +a[1]; LV.carry = null; G.sfx('tap'); }
    }
  }
  setControls();
}
/* the runner a tap on base b is about: one who just left it (go back), or else the nearest one behind it */
const onBases = () => R.filter(r => !r.out && !r.scored);
function runnerFor(b) {
  const go = onBases(), back = go.find(r => b < 4 && r.pos > b + .03 && r.pos < b + .6 && r.tgt > b && !forced(r) && b >= r.start && !go.some(x => x !== r && x.tgt === b));
  if (back) return {r: back, back: true};
  const r = go.filter(r => r.pos < b - .02).sort((x, y) => y.pos - x.pos)[0];
  return r ? {r} : null;
}
function sendTo(b) {
  const c = runnerFor(b); if (!c || LV.doneAt != null) return;
  const r = c.r; r.stop = true;        // goes to that base and waits there
  if (c.back) { r.tgt = b; r.push = false; r.goal = 0; r.stop = true; return; }
  const on = onBases().find(x => x !== r && x.tgt === b && b < 4);        // someone's already there: move them up too
  if (on) { on.push = true; on.stop = true; on.goal = b + 1; }
  r.goal = b; r.push = r.tgt < b;
}
function pickSteal(b) {
  const at = n => R.find(r => r.start === n), r = at(b - 1); if (!r || b > 3) return;
  if (r.want) { r.want = false; if (b === 3 && at(1)) at(1).want = at(1).want && !at(2); }
  else {
    const on = at(b);
    if (on && !on.want) { if (b === 3 || at(3)) return; on.want = true; }
    r.want = true;
  }
  HF.steal = R.some(x => x.want); HF.wait = Math.max(HF.wait, .35);
}
/* the little diamond: bases light up by how safe the run looks, dots are your runners, the white dot is the ball */
function drawDia() {
  const el = document.querySelector('#ctrl .rdia'); if (!el) return;
  const live = phase === 'live' && LV, k = 54 / 21.21, at = (x, y) => `translate(${clamp(78 + x * k, 4, 152).toFixed(1)}px,${clamp(132 - y * k, 4, 152).toFixed(1)}px)`;
  for (const n of el.querySelectorAll('[data-b]')) {
    const b = +n.dataset.b; let c = '';
    if (live) {
      const t = runnerFor(b), r = t && t.r;
      if (onBases().some(x => x.tgt === b && Math.abs(x.pos - b) > .03)) c += ' tgt';
      if (r && t.back) c += ' risk';
      else if (r && LV.doneAt == null && r.pos >= b - 1.35) { const m = ballTime(b) - rTime(r, b), air = LV.fly && !LV.caught && HF.outs + LV.outs < 2; c += m < -.05 ? ' bad' : m < .45 || air ? ' risk' : ' ok'; }
    } else if (phase === 'pre' && b < 4) { const r = R.find(x => x.start === b - 1); if (r) c += r.want ? ' tgt ok' : ''; }
    c = 'rb rb' + b + c; if (n.className !== c) n.className = c;
  }
  const rs = onBases(), dots = el.querySelectorAll('.rd');
  dots.forEach((d, i) => { const r = rs[i]; d.hidden = !r; if (r) { const [x, y] = rxy(r); d.style.transform = at(x, y); d.classList.toggle('go', Math.abs(r.tgt - r.pos) > .03 && r.cur > .5); } });
  const bd = el.querySelector('.bd'); bd.hidden = !(live && ball && ball.state !== 'pitch'); if (!bd.hidden) { const o = ball.holder || ball; bd.style.transform = at(o.x, o.y); }
}
const diaHTML = note => `<div class="rdia"><svg viewBox="0 0 156 156"><path d="M78 132L132 78 78 24 24 78z"/></svg>${note ? `<small>${note}</small>` : ''}${[1, 2, 3, 4].map(b => `<button class="rb rb${b}" data-b="${b}" data-a="g${b}" aria-label="${['', 'First', 'Second', 'Third', 'Home'][b]}"><i></i><b>${b === 4 ? 'H' : b}</b></button>`).join('')}${'<span class="rd" hidden></span>'.repeat(4)}<span class="bd" hidden></span></div>`;
function release() {
  if (phase !== 'wind' || mine() || PT.relE != null || PT.wt < .15) return;
  PT.relE = Math.abs(PT.wt - METER);
  G.sfx(PT.relE < .05 ? 'coin' : 'tap'); setControls();
}

/* ---------------- shared screens ---------------- */
function coachTip(key, title, text, autoHide) {
  if (E.auto || !G.S.opts.hint) return;
  const seen = G.S.seen || (G.S.seen = {});
  if (seen[key]) return;
  seen[key] = 1; G.save();
  const el = $('coachTip');
  el.innerHTML = `<i>💡</i><div><b>${title}</b><p>${text}</p></div><button>Got it</button>`;
  el.hidden = false;
  el.querySelector('button').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); hideTip(); if (HF) HF.wait = Math.max(HF.wait, .6); });
  clearTimeout(coachTip.t);
  if (autoHide) coachTip.t = setTimeout(hideTip, autoHide * 1000);
}
function hideTip() { clearTimeout(coachTip.t); const el = $('coachTip'); if (el) el.hidden = true; }
let bannerT = 0;
function banner(txt, dur, tone) { const b = $('banner'); b.textContent = txt; b.className = 'show ' + (tone || ''); clearTimeout(bannerT); bannerT = setTimeout(() => { b.className = ''; }, (dur || 1.5) * 1000); }
function hint(txt) { const h = $('hintBar'); h.textContent = txt; h.hidden = !txt || !G.S.opts.hint; }
const timers = [];
function later(sec, f) { timers.push({t: sec, f}); }
function modal(html, btns) {
  hideTip();
  const m = $('gameModal');
  m.innerHTML = `<div class="gm-card">${html}<div class="gm-btns">${btns.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.t}</button>`).join('')}</div></div>`;
  m.hidden = false;
  m.querySelectorAll('[data-i]').forEach(el => el.onclick = () => { G.sfx('tap'); hideModal(); btns[+el.dataset.i].f(); });
  ctrlKey = ''; $('ctrl').innerHTML = ''; hint('');
}
function hideModal() { $('gameModal').hidden = true; }
function showGameUI() {
  $('game').hidden = false;
  hideModal(); hideTip(); confetti = []; parts = []; fxs = []; hint('');
  $('banner').className = ''; ctrlKey = ''; $('ctrl').innerHTML = ''; timers.length = 0;
  ['sbUs', 'sbThem', 'sbMid', 'sbDia', 'sbSit', 'sbPoss'].forEach(i => { $(i).innerHTML = ''; }); $('sbClock').hidden = true;
  resize();
}
function vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }

/* ---------------- input ---------------- */
const lim = o => { o.x = clamp(o.x, -.85, .85); o.z = clamp(o.z, .15, 1.75); };
function nudge(dx, dy) {     // screen pixels to a spot over the plate
  const s = P(0, 0, 1).s, o = mine() ? ret : aim;
  o.x += dx / s * cam.dir; o.z -= dy / s; lim(o);
}
const canAim = () => mine() ? ['pre', 'wind', 'fly'].includes(phase) : phase === 'pre';
function bindInput() {
  const g = $('field'), stick = $('stick'), knob = $('stickKnob'), RAD = 56;
  g.addEventListener('pointerdown', e => {
    if (!GM || inp.id != null) return;
    if (phase === 'wind' && !mine()) return release();
    inp.id = e.pointerId; inp.on = true; inp.ox = inp.lx = inp.sx = e.offsetX; inp.oy = inp.ly = inp.sy = e.offsetY; inp.jx = inp.jy = 0;
    if (HF && mine() && canAim()) {      // tap in or near the box to put the bat right there
      const o = P(0, 0, ZC), x = (e.offsetX - o.x) / o.s * cam.dir, z = ZC - (e.offsetY - o.y) / o.s;
      if (Math.abs(x) < ZONE.w + .22 && Math.abs(z - ZC) < ZH + .22) { ret.x = x; ret.z = z; lim(ret); inp.aimed = true; }
    }
    try { g.setPointerCapture(e.pointerId); } catch (er) {}
    if (phase === 'live' && isMe()) { stick.style.left = (e.offsetX - RAD) + 'px'; stick.style.top = (e.offsetY - RAD) + 'px'; stick.hidden = false; knob.style.transform = 'translate(0px,0px)'; }
  });
  g.addEventListener('pointermove', e => {
    if (e.pointerId !== inp.id) return;
    if (HF && canAim()) { nudge((e.offsetX - inp.lx) * 1.1, (e.offsetY - inp.ly) * 1.1); if (hyp(e.offsetX - inp.sx, e.offsetY - inp.sy) > 8) inp.aimed = true; inp.lx = e.offsetX; inp.ly = e.offsetY; inp.ox = e.offsetX; inp.oy = e.offsetY; return; }
    let dx = e.offsetX - inp.ox, dy = e.offsetY - inp.oy; const l = hyp(dx, dy);
    if (l > RAD) { dx = dx / l * RAD; dy = dy / l * RAD; }
    inp.jx = dx / RAD; inp.jy = dy / RAD; knob.style.transform = `translate(${dx}px,${dy}px)`;
  });
  const up = e => { if (e.pointerId !== inp.id) return; inp.id = null; inp.on = false; inp.jx = inp.jy = 0; stick.hidden = true; };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
  window.addEventListener('keydown', e => {
    if (!GM || !HF) return;
    const k = e.key.toLowerCase(); if (e.repeat) return; keys[k] = true;
    if (!$('gameModal').hidden) return;
    if (k === ' ') { e.preventDefault(); if (mine()) act('swing'); else if (phase === 'pre') act('pitch'); else act('rel'); }
    if (k === 'j') act(phase === 'live' ? 'dive' : 'power');
    if (k === 'b') act('bunt');
    if (k === 'k') act('steal');
    if (k === 'e') act('send');
    if (k === 'q') act('hold');
    if (/^[1-4]$/.test(k)) { if (phase === 'live') act('t' + k); else if (!mine() && phase === 'pre') { const t = pitcher().mix[+k - 1]; if (t) act('p_' + t); } }
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  $('pauseBtn').onclick = () => {
    if (!GM || phase === 'modal') return;
    const prev = phase, game = GM.mode === 'game'; phase = 'modal';
    const resume = () => { phase = prev; ctrlKey = ''; setControls(); };
    const paused = () => modal(`<h2>Paused</h2>${game ? lineScore() : `<p>${G.esc(GM.ev.desc)}</p>`}<p class="muted">${game ? 'Leaving now forfeits the game.' : 'Leaving ends this challenge.'}</p>`,
      [{t: 'How to play', cls: 'alt', f: () => modal(G.helpHTML(), [{t: 'Back', cls: 'go', f: paused}])},
       {t: game ? 'Forfeit' : 'Quit', cls: 'alt', f: () => modal(`<h2>${game ? 'Forfeit this game?' : 'Quit this challenge?'}</h2><p>${game ? (GM.cfg.quitText || 'It counts as a loss in your season.') : GM.ev.quitText || 'You can try it again any time.'}</p>`,
         [{t: 'Stay', cls: 'alt', f: paused}, {t: game ? 'Forfeit' : 'Quit', cls: 'go danger', f: () => E.quit()}])},
       {t: 'Resume', cls: 'go', f: resume}]);
    paused();
  };
}
function keyStick(dt) {
  let x = 0, y = 0;
  if (keys.arrowleft || keys.a) x--; if (keys.arrowright || keys.d) x++;
  if (keys.arrowup || keys.w) y--; if (keys.arrowdown || keys.s) y++;
  if (x || y) {
    const l = hyp(x, y);
    if (HF && canAim()) { const s = P(0, 0, 1).s; nudge(x / l * s * 1.5 * dt, y / l * s * 1.5 * dt); inp.aimed = true; }
    else { inp.jx = x / l; inp.jy = y / l; inp.kb = true; }
  } else if (inp.kb) { inp.jx = inp.jy = 0; inp.kb = false; }
}

/* ---------------- main loop ---------------- */
let last = 0, acc = 0;
function loop(ts) {
  requestAnimationFrame(loop);
  if (!GM || E.frozen) { last = ts; return; }
  const dt = Math.min(.1, (ts - last) / 1000 || 0);
  last = ts; acc += dt;
  if (inp.id == null) keyStick(dt);
  let n = 0;
  while (acc >= 1 / 60 && n < 6) { tick(1 / 60); acc -= 1 / 60; n++; }
  if (n >= 6) acc = 0;
  if (GM) render();
  const gv = phase === 'live' && !inp.on && isMe() && G.S.opts.hint && LV && !LV.homer && ball && ball.state === 'hit';
  if ($('stickGhost').hidden === gv) $('stickGhost').hidden = !gv;
}
E.simulate = sec => { for (let i = 0; i < sec * 60 && GM; i++) tick(1 / 60); };
E.draw = () => render();
function tick(dt) {
  T0 += dt;
  if (phase !== 'modal') for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].f; timers.splice(i, 1); f(); if (!GM) return; } }
  fxStep(dt); if (readout) readout.t += dt;
  if (!HF || phase === 'modal') return;
  if (PT && PT.swT != null) PT.swT += dt;
  if (phase === 'pre') {
    if (mine() || E.auto) { if ($('coachTip').hidden) HF.wait -= dt; if (HF.wait <= 0) startWind(); }
  } else if (phase === 'wind') {
    PT.wt += dt; stealers(dt);
    if (PT.wt >= WIND) releasePitch();
  } else if (phase === 'fly') {
    PT.t += dt; stealers(dt);
    if (mine() && !E.auto || E.human && mine()) followBall(dt);
    if (PT.ai && PT.ai.swing && PT.swT == null && PT.t > PT.T - .07) PT.swT = 0;
    if (PT.press != null && PT.t >= PT.press) { PT.press = null; if (E.humanAim && !PT.derby) { ret.x = PT.tx + gauss() * E.humanAim; ret.z = PT.tz + gauss() * E.humanAim; } doSwing(); }
    if (PT.t >= PT.T && !PT.done) resolvePitch();
    else if (PT.done && PT.t >= PT.T + .1 && phase === 'fly') {
      if (PT.swung) callPitch('whiff'); else callPitch(inZone(PT.tx, PT.tz) ? 'called' : 'ball');
    }
  } else if (phase === 'post') {
    if (PT) PT.postT = (PT.postT || 0) + dt;
    if (ball && ball.state === 'foul') { ball.vz -= GRAV * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt; }
    for (const f of men) drive(f, 0, 0, dt);
  } else if (phase === 'live') {
    stepLive(dt);
    if (LV && phase === 'live') setControls();
  }
  if (cam.mode === 'field' && ball && LV) {
    // ease toward the play, keeping the bases in view when runners are moving
    const k = Math.min(1, dt * 2.6), ty = Math.max(clamp(ball.y * .55, 0, 62) - 38, ball.y - 68), tx = clamp(ball.x * .5, -34, 34);
    cam.y += (ty - cam.y) * k; cam.x += (tx - cam.x) * k;
  }
}
function stealers(dt) {
  for (const r of R) if (r.going && r.pos < r.tgt) {
    if (phase === 'wind' && PT.wt < .55) continue;
    r.cur = Math.min(r.v, r.cur + 14 * dt); r.pos = Math.min(r.tgt, r.pos + r.cur * dt / 30); r.ph += r.cur * dt * 1.35;
  }
}
/* aim help carries the bat part of the way to the pitch. The rest is yours, and touching the aim takes over completely */
function followBall(dt) {
  if (PT.swung || PT.t < PT.T * .15) return;
  if (inp.aimed) { PT.own = true; return; }
  if (PT.own) return;
  const left = PT.derby || PT.bunt ? .12 : [1, .42, .14][G.S.opts.aim == null ? 1 : G.S.opts.aim];
  if (left === 1) return;
  if (PT.ax == null) { PT.ax = clamp(PT.tx + (ret.x - PT.tx) * left, -ZONE.w - .15, ZONE.w + .15); PT.az = clamp(PT.tz + (ret.z - PT.tz) * left, ZONE.lo - .15, ZONE.hi + .15); }
  const m = 1 - Math.exp(-(6 + (batter().a.EYE - 60) * .04) * dt);
  ret.x += (PT.ax - ret.x) * m; ret.z += (PT.az - ret.z) * m;
}
E.pause = () => { const b = $('pauseBtn'); if (b && b.onclick && GM && phase !== 'modal') b.onclick(); };

/* test hooks */
E.debug = () => ({P, W, H, phase, GM, HF, PT, LV, R, men, ball, cam, user, ret, aim});
E.act = act;
}
