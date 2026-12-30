/* Fourth & Glory: on-field game engine (canvas) */
{
const G = window.G;
const FW = 53.333, CX = FW / 2, HASH_L = 23.58, HASH_R = 29.75;
const BADGE = ['#ff5a36', '#ffd23f', '#3ddc97', '#4cc9f0', '#f78ad1'];
const E = G.E = {};
const hyp = Math.hypot;
const $ = id => document.getElementById(id);

let cv, ctx, W = 0, H = 0, DPR = 1;
const cam = {x: CX, y: 30, dir: 1, D: 28, f: 300, K: 9000, hz: 0, cx: 0, vis: 30, tvis: 30, ty: 30, tx: CX};
let GM = null;        // the whole game or event session
let D = null;         // current drive
let PL = null;        // current play
let players = [];
let ball = null;
let user = null;      // player the person controls
let phase = 'idle';   // idle | call | pre | live | post | kick | kickfly | modal
let kick = null;
let fxs = [];
let crowd = null;
const inp = {jx: 0, jy: 0, on: false, idle: 9, id: null, ox: 0, oy: 0};
const keys = {};
E.auto = false;       // test autopilot: AI plays the person's side

/* ---------------- teams ---------------- */
const numFor = (pos, r) => ({QB: 1 + r() * 18, HB: 20 + r() * 15, WR: 10 + r() * 9, TE: 80 + r() * 9, OL: 60 + r() * 19, DE: 90 + r() * 9, DT: 90 + r() * 9, LB: 40 + r() * 18, CB: 20 + r() * 19, S: 20 + r() * 19, K: 1 + r() * 9}[pos] | 0);
function buildTeam(teamId, isUser, ovr, ally) {
  const team = G.team(teamId);
  const t = {id: teamId, team, user: isUser, slots: {}, ovr};
  const r = G.rng((teamId.charCodeAt(0) * 131 + teamId.charCodeAt(2) * 7 + (ovr | 0) * 17) >>> 0);
  const diffOff = ally ? 0 : [-6, 0, 4][G.S.opts.diff] || 0;
  for (const sl of G.SLOTS) {
    if (isUser) {
      const c = G.slotCard(sl.s);
      t.slots[sl.s] = c ? {a: c.a, num: c.num, ovr: c.ovr, name: c.name} : {a: G.makeAttrs(sl.p, 40, r), num: numFor(sl.p, r), ovr: 40, name: 'Backup'};
    } else {
      const o = G.clamp(Math.round(ovr + diffOff + (r() - 0.5) * 8), 40, 99);
      t.slots[sl.s] = {a: G.makeAttrs(sl.p, o, r), num: numFor(sl.p, r), ovr: o, name: ''};
    }
  }
  if (isUser) {
    const R = G.ratings(); t.ovr = R.ovr;
  }
  return t;
}

/* ---------------- camera & projection ---------------- */
function resize() {
  const r = cv.getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(200, r.width); H = Math.max(200, r.height);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  crowd = null; vig = null; grassPat = null;
}
const portrait = () => W < H * 0.95;
function camSolve() {
  const pt = portrait();
  const yF = H * (pt ? 0.66 : 0.72);
  const D0 = pt ? 24 : 32;
  const ratio = pt ? 1.0 : 0.72;
  const hs = W / cam.vis;
  cam.D = D0;
  cam.f = hs * D0;
  cam.K = ratio * hs * D0 * D0;
  cam.hz = yF - ratio * hs * D0;
  cam.cx = W / 2;
}
function P(x, y, z) {
  const dz = (y - cam.y) * cam.dir + cam.D;
  if (dz < 0.8) return null;
  const s = cam.f / dz;
  return {x: cam.cx + (x - cam.x) * cam.dir * s, y: cam.hz + cam.K / dz - (z || 0) * s, s, dz};
}
const visRange = () => {
  // world y range in front of the camera
  const nearY = cam.y - cam.dir * (cam.D - 1);
  const farY = cam.y + cam.dir * 260;
  return cam.dir > 0 ? [nearY, farY] : [farY, nearY];
};
function unproj(sx, sy) {
  const dz = cam.K / (sy - cam.hz);
  if (!(dz > 0)) return null;
  const s = cam.f / dz;
  return {x: cam.x + (sx - cam.cx) / s * cam.dir, y: cam.y + (dz - cam.D) * cam.dir};
}

/* ---------------- drawing the stadium ---------------- */
const STARS = Array.from({length: 80}, (_, i) => { const r = G.rng(900 + i * 13); return {x: r(), y: r() * 0.6, a: 0.2 + r() * 0.6, s: r() < 0.12 ? 2 : 1}; });
const SKIN = ['#5c3a1e', '#8d5524', '#a0673a', '#c68642', '#e0ac69', '#f1c27d'];
const REDUCED = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
let grassPat = null, vig = null, shake = 0, parts = [], confetti = [];
const SHIELD = new Path2D('M0 -21l16 5v14c0 11-7 18-16 23C-9 16-16 9-16-2v-14z');
function poly(pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
}
function quad(x0, y0, x1, y1, color) {
  const [a, b] = visRange();
  const ya = Math.max(Math.min(y0, y1), a), yb = Math.min(Math.max(y0, y1), b);
  if (yb <= ya) return;
  const p1 = P(x0, ya), p2 = P(x1, ya), p3 = P(x1, yb), p4 = P(x0, yb);
  if (!p1 || !p2 || !p3 || !p4) return;
  poly([p1, p2, p3, p4], color);
}
/* a band of a side stand: bottom edge at x = xb, top edge at x = xt */
function band(xb, xt, y0, y1, z0, z1, fill) {
  const [a, b] = visRange();
  const ya = Math.max(y0, a), yb = Math.min(y1, b);
  if (yb <= ya) return;
  const p1 = P(xb, ya, z0), p2 = P(xb, yb, z0), p3 = P(xt, yb, z1), p4 = P(xt, ya, z1);
  if (!p1 || !p2 || !p3 || !p4) return;
  poly([p1, p2, p3, p4], fill);
}
/* a band of the far end stand: bottom edge at y = yb, top edge at y = yt */
function endBand(yb, yt, x0, x1, z0, z1, fill) {
  const p1 = P(x0, yb, z0), p2 = P(x1, yb, z0), p3 = P(x1, yt, z1), p4 = P(x0, yt, z1);
  if (!p1 || !p2 || !p3 || !p4) return;
  poly([p1, p2, p3, p4], fill);
}
function crowdPat(k) {
  if (!crowd) crowd = {};
  if (crowd[k]) return crowd[k];
  const c = document.createElement('canvas');
  c.width = 120; c.height = 72;
  const g = c.getContext('2d');
  g.fillStyle = k ? '#10161f' : '#18202c'; g.fillRect(0, 0, 120, 72);
  const cols = ['#c94b3b', '#e8e2d0', '#3d6fb6', '#e0b13c', '#2e3440', '#8a96a6', '#d36f2d', '#f4f4f4', '#2f8f6a', '#7b4bb3', '#0f8b8d', '#b3202a'];
  const r = G.rng(44 + k * 7);
  for (let y = 2; y < 72; y += 6) for (let x = ((y - 2) / 6 % 2) * 3; x < 120; x += 6) {
    if (r() < 0.06) continue;
    g.globalAlpha = (k ? 0.5 : 0.75) + r() * 0.25;
    g.fillStyle = cols[(r() * cols.length) | 0];
    g.fillRect(x + 0.4, y + 2.4, 3.6, 3.2);
    g.fillStyle = SKIN[(r() * SKIN.length) | 0];
    g.beginPath(); g.arc(x + 2.2, y + 1.3, 1.4, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(0,0,0,0.28)';
  for (let y = 0; y < 72; y += 6) g.fillRect(0, y, 120, 0.8);
  g.fillStyle = '#fff';
  for (let i = 0; i < 5; i++) g.fillRect((r() * 120) | 0, (r() * 72) | 0, 1.4, 1.4);
  crowd[k] = ctx.createPattern(c, 'repeat');
  return crowd[k];
}
function grassP() {
  if (grassPat) return grassPat;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = G.rng(7);
  for (let i = 0; i < 1100; i++) {
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(0,35,0,0.14)';
    g.fillRect(r() * 128, r() * 128, 1, 1 + r() * 2.6);
  }
  grassPat = ctx.createPattern(c, 'repeat');
  return grassPat;
}
function groundText(txt, x, y, sizeYd, rot, color, stroke, upright) {
  const p = P(x, y);
  if (!p || p.dz > 150) return;
  const vs = cam.K / (p.dz * p.dz);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(p.s / 50, vs / 50);
  ctx.rotate(rot + (cam.dir < 0 && !upright ? Math.PI : 0));
  ctx.font = '800 ' + (sizeYd * 50) + 'px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineWidth = 14; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(txt, 0, 0); }
  ctx.fillStyle = color;
  ctx.fillText(txt, 0, 0);
  ctx.restore();
}
function lightTower(x, y, z0) {
  const b = P(x, y, z0), t = P(x, y, z0 + 4);
  if (!b || !t || t.y < -80 || t.x < -120 || t.x > W + 120) return;
  ctx.strokeStyle = '#1d2530'; ctx.lineWidth = Math.max(1.2, b.s * 0.45);
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(t.x, t.y); ctx.stroke();
  const q = [P(x - 3.2, y, z0 + 4), P(x + 3.2, y, z0 + 4), P(x + 3.2, y, z0 + 7), P(x - 3.2, y, z0 + 7)];
  if (q.some(v => !v)) return;
  poly(q, '#3a4250');
  // lamps
  ctx.fillStyle = '#fffbe8';
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const l = P(x - 2.4 + i * 1.6, y, z0 + 4.8 + j * 1.4);
    if (l) { const r = Math.max(1, l.s * 0.5); ctx.fillRect(l.x - r, l.y - r, r * 2, r * 2); }
  }
  const c = P(x, y, z0 + 5.5);
  const R = Math.max(50, c.s * 22);
  const gr = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, R);
  gr.addColorStop(0, 'rgba(255,246,220,0.5)'); gr.addColorStop(0.2, 'rgba(255,240,200,0.16)'); gr.addColorStop(1, 'rgba(255,236,190,0)');
  ctx.fillStyle = gr; ctx.fillRect(c.x - R, c.y - R, R * 2, R * 2);
}
function stadium(home, away) {
  const lo = crowdPat(0), up = crowdPat(1);
  for (const sd of [-1, 1]) {
    const x0 = sd < 0 ? -10 : FW + 10;
    const t = sd < 0 ? home : away;
    band(x0, x0, -60, 180, 0, 1.3, t.c1);
    band(x0, x0, -60, 180, 1.3, 1.55, 'rgba(255,255,255,0.8)');
    band(x0, x0 + 9 * sd, -60, 180, 1.55, 9.5, lo);
    band(x0 + 9 * sd, x0 + 10 * sd, -60, 180, 9.5, 10.6, '#0e131b');
    band(x0 + 10 * sd, x0 + 10 * sd, -60, 180, 10.6, 12, t.c1);
    band(x0 + 10 * sd, x0 + 10 * sd, -60, 180, 11.1, 11.45, 'rgba(255,255,255,0.75)');
    band(x0 + 10 * sd, x0 + 21 * sd, -60, 180, 12, 24, up);
    band(x0 + 21 * sd, x0 + 21 * sd, -60, 180, 24, 25.6, '#0a0e14');
  }
  const ye = cam.dir > 0 ? 128 : -8, d = cam.dir;
  endBand(ye, ye, -40, FW + 40, 0, 1.3, '#20262f');
  endBand(ye, ye + 9 * d, -40, FW + 40, 1.3, 9.5, lo);
  endBand(ye + 9 * d, ye + 10 * d, -40, FW + 40, 9.5, 10.6, '#0e131b');
  endBand(ye + 10 * d, ye + 10 * d, -40, FW + 40, 10.6, 12, '#1b2433');
  endBand(ye + 10 * d, ye + 21 * d, -40, FW + 40, 12, 24, up);
  endBand(ye + 21 * d, ye + 21 * d, -40, FW + 40, 24, 25.6, '#0a0e14');
  // big screen on the far end
  const sc = [P(CX - 9, ye + 21 * d, 25.6), P(CX + 9, ye + 21 * d, 25.6), P(CX + 9, ye + 21 * d, 33), P(CX - 9, ye + 21 * d, 33)];
  if (!sc.some(v => !v)) {
    poly(sc, '#0a0e14');
    const ins = [P(CX - 8.3, ye + 21 * d, 26.3), P(CX + 8.3, ye + 21 * d, 26.3), P(CX + 8.3, ye + 21 * d, 32.3), P(CX - 8.3, ye + 21 * d, 32.3)];
    poly(ins, '#173a5c');
    const m = P(CX, ye + 21 * d, 29.3);
    if (m && GM) {
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '800 ' + Math.max(8, Math.round(m.s * 3)) + 'px "Barlow Condensed", sans-serif';
      ctx.fillText(`${GM.us.id} ${GM.score.us}  ·  ${GM.score.them} ${GM.them.id}`, m.x, m.y);
    }
  }
  for (const yy of [-20, 25, 70, 115, 160]) { lightTower(-31.5, yy, 25.6); lightTower(FW + 31.5, yy, 25.6); }
  lightTower(-14, ye + 21 * d, 25.6); lightTower(FW + 14, ye + 21 * d, 25.6);
}
function pylon(x, y) {
  const q = [P(x - 0.18, y, 0), P(x + 0.18, y, 0), P(x + 0.18, y, 0.62), P(x - 0.18, y, 0.62)];
  if (q.some(v => !v) || q[0].dz > 90) return;
  poly(q, '#ff6a1a');
}
function chainPole(y, label, color) {
  const b = P(-1.6, y, 0), t = P(-1.6, y, 2.4);
  if (!b || !t || b.dz > 110) return;
  ctx.strokeStyle = '#e9e9e9'; ctx.lineWidth = Math.max(1, b.s * 0.12);
  ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(t.x, t.y); ctx.stroke();
  const w = Math.max(10, t.s * 0.9), h = Math.max(8, t.s * 0.7);
  ctx.fillStyle = color; ctx.fillRect(t.x - w / 2, t.y - h, w, h);
  ctx.fillStyle = '#111'; ctx.font = '800 ' + Math.round(h * 0.85) + 'px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, t.x, t.y - h / 2 + 0.5);
}
function benches(home, away) {
  for (const [x0, t, white] of [[-6.2, home, false], [FW + 6.2, away, true]]) {
    for (let i = 0; i < 16; i++) {
      const y = 36 + i * 3.1 + (i % 3) * 0.4;
      const x = x0 + (i % 2 ? 0.9 : -0.6) * (x0 < 0 ? 1 : -1);
      const p = P(x, y); if (!p || p.dz > 95 || p.y < 0) continue;
      const s = p.s;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(p.x, p.y, s * 0.45, s * 0.15, 0, 0, 7); ctx.fill();
      ctx.fillStyle = white ? '#f1f0ea' : t.c1; ctx.fillRect(p.x - s * 0.35, p.y - s * 1.55, s * 0.7, s * 0.8);
      ctx.fillStyle = white ? t.c1 : '#e9e6dc'; ctx.fillRect(p.x - s * 0.3, p.y - s * 0.8, s * 0.6, s * 0.75);
      ctx.fillStyle = t.c1; ctx.beginPath(); ctx.arc(p.x, p.y - s * 1.8, s * 0.24, 0, 7); ctx.fill();
    }
  }
}
function endZone(y0, y1, t) {
  quad(0, y0, FW, y1, t.c1);
  const c = [P(0, y0), P(FW, y0), P(FW, y1), P(0, y1)];
  if (c.some(v => !v)) return;
  ctx.save();
  ctx.beginPath(); ctx.moveTo(c[0].x, c[0].y); for (const v of c.slice(1)) ctx.lineTo(v.x, v.y); ctx.closePath(); ctx.clip();
  for (let x = -12; x < FW + 2; x += 2.6) {
    const q = [P(x, y0), P(x + 1.1, y0), P(x + 11.1, y1), P(x + 10, y1)];
    if (!q.some(v => !v)) poly(q, 'rgba(0,0,0,0.1)');
  }
  ctx.restore();
  groundText(t.name.toUpperCase(), CX, (y0 + y1) / 2, 4.4, 0, t.c2, 'rgba(0,0,0,0.35)', true);
}
function drawField() {
  const us = GM.us.team, th = GM.them.team;
  const offT = D && D.side === 'def' ? th : us;
  const defT = D && D.side === 'def' ? us : th;
  // night sky
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(80, cam.hz + 20));
  sky.addColorStop(0, '#050b18'); sky.addColorStop(0.65, '#122544'); sky.addColorStop(1, '#2c4a76');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  for (const st of STARS) { ctx.globalAlpha = st.a; ctx.fillRect(st.x * W, st.y * H * 0.6, st.s, st.s); }
  ctx.globalAlpha = 1;
  quad(-90, -90, FW + 90, 210, '#0c1a10');
  stadium(us, th);
  // sideline apron and team areas
  quad(-10, -12, FW + 10, 132, '#2a6a2c');
  quad(-8.6, 33, -3.4, 87, '#235b26'); quad(FW + 3.4, 33, FW + 8.6, 87, '#235b26');
  quad(-3.4, 33, -3.25, 87, 'rgba(255,214,0,0.8)'); quad(FW + 3.25, 33, FW + 3.4, 87, 'rgba(255,214,0,0.8)');
  // turf: mowed checkerboard
  const C = [['#3b8b37', '#3f9039'], ['#469e41', '#4aa345']];
  for (let i = 0; i < 20; i++) { const y = 10 + i * 5; for (let k = 0; k < 6; k++) quad(k * FW / 6, y, (k + 1) * FW / 6, y + 5, C[i % 2][k % 2]); }
  ctx.globalAlpha = 0.65; quad(-10, -12, FW + 10, 132, grassP()); ctx.globalAlpha = 1;
  endZone(0, 10, offT);
  endZone(110, 120, defT);
  // midfield logo
  const mp = P(CX, 60);
  if (mp && mp.dz < 160) {
    const vs = cam.K / (mp.dz * mp.dz);
    ctx.save(); ctx.translate(mp.x, mp.y); ctx.scale(mp.s * 0.17, vs * 0.17);
    ctx.globalAlpha = 0.62;
    ctx.fillStyle = us.c1; ctx.fill(SHIELD);
    ctx.lineWidth = 2.2; ctx.strokeStyle = us.c2; ctx.stroke(SHIELD);
    ctx.restore();
    groundText(GM.us.id, CX, 60.4, 1.5, 0, us.c2, null, true);
    ctx.globalAlpha = 1;
  }
  // paint
  const white = 'rgba(255,255,255,0.93)';
  quad(-0.45, 0, 0, 120, white); quad(FW, 0, FW + 0.45, 120, white);
  quad(0, -0.25, FW, 0, white); quad(0, 120, FW, 120.25, white);
  quad(0, 9.85, FW, 10.15, white); quad(0, 109.85, FW, 110.15, white);
  for (let y = 15; y <= 105; y += 5) quad(0, y - 0.1, FW, y + 0.1, white);
  for (let y = 11; y < 110; y++) {
    if (y % 5 === 0) continue;
    const p = P(CX, y); if (!p || p.dz > 75) continue;
    quad(0.3, y - 0.06, 1.0, y + 0.06, white); quad(FW - 1.0, y - 0.06, FW - 0.3, y + 0.06, white);
    quad(HASH_L - 0.35, y - 0.06, HASH_L + 0.35, y + 0.06, white); quad(HASH_R - 0.35, y - 0.06, HASH_R + 0.35, y + 0.06, white);
  }
  for (let y = 20; y <= 100; y += 10) {
    const n = String(y <= 60 ? y - 10 : 110 - y);
    groundText(n, 8.6, y, 2.1, Math.PI / 2, white);
    groundText(n, FW - 8.6, y, 2.1, -Math.PI / 2, white);
  }
  for (const py of [0, 10, 110, 120]) { pylon(-0.15, py); pylon(FW + 0.15, py); }
  benches(us, th);
  if (D && PL && phase !== 'kick' && phase !== 'kickfly' && !D.ret) {
    chainPole(D.los, String(Math.min(4, D.down)), '#ffb020');
    if (!D.goal && D.firstY < 110) chainPole(D.firstY, '', '#ff6a1a');
  }
  for (const gy of [0, 120]) goalPost(gy);
}
function goalPost(gy) {
  const base = P(CX, gy, 0), bar = P(CX, gy, 3.33);
  if (!base || !bar) return;
  const l = P(CX - 3.08, gy, 3.33), r = P(CX + 3.08, gy, 3.33), lt = P(CX - 3.08, gy, 11.5), rt = P(CX + 3.08, gy, 11.5);
  if (!l || !r || !lt || !rt) return;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2b5fa8'; ctx.lineWidth = Math.max(2.5, base.s * 0.5);
  const pad = P(CX, gy, 1.8);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(pad.x, pad.y); ctx.stroke();
  ctx.strokeStyle = '#e8c33a'; ctx.lineWidth = Math.max(1.6, base.s * 0.24);
  ctx.beginPath(); ctx.moveTo(pad.x, pad.y); ctx.lineTo(bar.x, bar.y); ctx.stroke();
  ctx.lineWidth = Math.max(1.3, base.s * 0.17);
  ctx.beginPath(); ctx.moveTo(lt.x, lt.y); ctx.lineTo(l.x, l.y); ctx.lineTo(r.x, r.y); ctx.lineTo(rt.x, rt.y); ctx.stroke();
  ctx.strokeStyle = '#fff3a8'; ctx.lineWidth = Math.max(0.6, base.s * 0.06);
  ctx.beginPath(); ctx.moveTo(lt.x - 1, lt.y); ctx.lineTo(l.x - 1, l.y); ctx.stroke();
  const fl = P(CX - 3.08, gy, 12.3), fr = P(CX + 3.08, gy, 12.3);
  if (fl && fr) { ctx.fillStyle = '#ff6a1a'; const w = Math.max(2, base.s * 0.3); ctx.fillRect(fl.x - w / 2, fl.y, w, lt.y - fl.y); ctx.fillRect(fr.x - w / 2, fr.y, w, rt.y - fr.y); }
}

/* ---------------- drawing players ---------------- */
function teamLook(side) {
  const offIsUs = !D || D.side !== 'def';
  const isUs = side === 'O' ? offIsUs : !offIsUs;
  const t = isUs ? GM.us.team : GM.them.team;
  return isUs ? {jersey: t.c1, num: t.c2, numO: 'rgba(0,0,0,0.35)', pants: '#ecebe4', helm: t.c1, stripe: t.c2, sock: t.c1, glove: '#f3f3f3'}
              : {jersey: '#f4f3ee', num: t.c1, numO: t.c2, pants: t.c1, helm: t.c1, stripe: t.c2, sock: '#f4f3ee', glove: t.c1};
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
const DL_ROLES = ['LE', 'DT1', 'DT2', 'RE'];
function drawPlayer(p, look) {
  const pr = P(p.x, p.y);
  if (!pr || pr.y < -90 || pr.y > H + 110 || pr.x < -90 || pr.x > W + 90) return;
  const s = pr.s, X = pr.x, Y = pr.y;
  if (s < 5) {
    ctx.fillStyle = look.jersey; ctx.fillRect(X - s * 0.45, Y - s * 1.7, s * 0.9, s * 0.9);
    ctx.fillStyle = look.pants; ctx.fillRect(X - s * 0.35, Y - s * 0.85, s * 0.7, s * 0.85);
    ctx.fillStyle = look.helm; ctx.fillRect(X - s * 0.25, Y - s * 2.15, s * 0.5, s * 0.45);
    return;
  }
  const skin = SKIN[(p.num * 7 + p.role.length) % SKIN.length];
  if (p.down) {
    const vs = cam.K / (pr.dz * pr.dz), k = vs / s;
    ctx.save(); ctx.translate(X, Y - s * 0.12);
    ctx.rotate((p.num % 2 ? 1 : -1) * 0.22); ctx.scale(1, Math.max(0.45, k * 1.6));
    ctx.strokeStyle = 'rgba(8,12,10,0.5)'; ctx.lineWidth = Math.max(1, s * 0.05);
    ctx.fillStyle = look.sock; rrect(s * 0.75, -s * 0.2, s * 0.45, s * 0.34, s * 0.1); ctx.fill();
    ctx.fillStyle = look.pants; rrect(s * 0.15, -s * 0.26, s * 0.7, s * 0.46, s * 0.15); ctx.fill(); ctx.stroke();
    ctx.fillStyle = look.jersey; rrect(-s * 0.72, -s * 0.34, s * 0.95, s * 0.6, s * 0.22); ctx.fill(); ctx.stroke();
    ctx.fillStyle = look.helm; ctx.beginPath(); ctx.arc(-s * 0.9, -s * 0.05, s * 0.26, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-s * 0.97, -s * 0.13, s * 0.09, 0, 7); ctx.fill();
    ctx.restore();
    return;
  }
  const front = p.fy * cam.dir < -0.15;
  const lat = G.clamp(p.fx * cam.dir, -1, 1);
  const mv = hyp(p.vx, p.vy);
  const run = mv > 0.6 ? Math.sin(p.phase) : 0;
  const engaged = !!p.eng || (p.blk && p.blk.eng === p);
  const crouch = phase === 'pre' && (isOL(p) || DL_ROLES.includes(p.role)) ? 1 : engaged ? 0.55 : 0;
  const hasBall = ball && ball.state === 'held' && ball.holder === p;
  const armsUp = (ball && ball.state === 'air' && ball.t / ball.T > 0.6 && (ball.target === p || (p.side === 'D' && hyp(ball.tx - p.x, ball.ty - p.y) < 2.6))) || p.swat > 0;
  const throwing = p.role === 'QB' && PL && PL.thrown && PL.tSinceThrow < 0.45;
  const lean = G.clamp((p.vx * cam.dir) / 10, -0.22, 0.22);
  const ol = 'rgba(8,12,10,0.55)', lw = Math.max(1, s * 0.05);
  ctx.save();
  ctx.translate(X, Y);
  if (p.fallA) ctx.rotate(p.fallA);
  if (crouch) ctx.scale(1, 1 - 0.17 * crouch);
  ctx.translate(0, -Math.abs(run) * s * 0.05);
  // legs
  const stride = run * s * 0.07 * Math.abs(lat);
  for (const [sd, lift, so] of [[-1, Math.max(0, run) * s * 0.2, stride], [1, Math.max(0, -run) * s * 0.2, -stride]]) {
    const lx = sd * s * 0.15 + so;
    ctx.fillStyle = look.sock; rrect(lx - s * 0.085, -s * 0.52 - lift * 0.3, s * 0.17, s * 0.47 - lift * 0.6, s * 0.06); ctx.fill();
    ctx.fillStyle = '#121212'; rrect(lx - s * 0.11, -s * 0.09 - lift, s * 0.22, s * 0.1, s * 0.04); ctx.fill();
    ctx.fillStyle = look.pants; rrect(lx - s * 0.125, -s * 1.0, s * 0.25, s * 0.54 - lift * 0.3, s * 0.08); ctx.fill();
    ctx.fillStyle = look.stripe; ctx.fillRect(lx + sd * s * 0.08 - s * 0.02, -s * 0.97, s * 0.04, s * 0.45);
  }
  ctx.transform(1, 0, -lean, 1, 0, 0);
  // arms (drawn behind the torso)
  const sw = run * s * 0.1;
  const arm = (sd, hx, hy) => {
    const sx0 = sd * s * 0.42, sy0 = -s * 1.55;
    const ex = (sx0 + hx) / 2 + sd * s * 0.07, ey = (sy0 + hy) / 2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = look.jersey; ctx.lineWidth = s * 0.21;
    ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = skin; ctx.lineWidth = s * 0.15;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = look.glove; ctx.beginPath(); ctx.arc(hx, hy, s * 0.095, 0, 7); ctx.fill();
  };
  let L = [-s * 0.52, -s * 0.98 + sw], R = [s * 0.52, -s * 0.98 - sw];
  if (crouch >= 0.5 && !hasBall) { L = [-s * 0.3, -s * 1.22]; R = [s * 0.3, -s * 1.22]; }
  if (armsUp) { L = [-s * 0.32, -s * 2.4]; R = [s * 0.32, -s * 2.4]; }
  if (throwing) R = [s * 0.45, -s * 2.35];
  arm(-1, L[0], L[1]);
  if (!hasBall) arm(1, R[0], R[1]);
  // torso and shoulder pads
  ctx.fillStyle = look.jersey; ctx.strokeStyle = ol; ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, -s * 0.92); ctx.lineTo(s * 0.3, -s * 0.92); ctx.lineTo(s * 0.4, -s * 1.46); ctx.lineTo(-s * 0.4, -s * 1.46);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  rrect(-s * 0.53, -s * 1.74, s * 1.06, s * 0.36, s * 0.16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.beginPath(); ctx.moveTo(s * 0.06, -s * 0.92); ctx.lineTo(s * 0.3, -s * 0.92); ctx.lineTo(s * 0.4, -s * 1.46); ctx.lineTo(s * 0.1, -s * 1.46); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; rrect(-s * 0.46, -s * 1.72, s * 0.5, s * 0.1, s * 0.05); ctx.fill();
  ctx.fillStyle = look.stripe;
  ctx.fillRect(-s * 0.53, -s * 1.5, s * 0.15, s * 0.055); ctx.fillRect(s * 0.38, -s * 1.5, s * 0.15, s * 0.055);
  if (s > 9) {
    ctx.font = '800 ' + Math.round(s * 0.46) + 'px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(1.2, s * 0.07); ctx.strokeStyle = look.numO; ctx.lineJoin = 'round';
    ctx.strokeText(p.num, 0, -s * 1.2);
    ctx.fillStyle = look.num; ctx.fillText(p.num, 0, -s * 1.2);
  }
  if (front) { ctx.fillStyle = look.stripe; ctx.beginPath(); ctx.moveTo(-s * 0.13, -s * 1.74); ctx.lineTo(0, -s * 1.6); ctx.lineTo(s * 0.13, -s * 1.74); ctx.closePath(); ctx.fill(); }
  // neck and helmet
  ctx.fillStyle = skin; ctx.fillRect(-s * 0.09, -s * 1.8, s * 0.18, s * 0.1);
  const hy = -s * 1.98, hr = s * 0.265;
  ctx.fillStyle = look.helm; ctx.strokeStyle = ol;
  ctx.beginPath(); ctx.ellipse(0, hy, hr, hr * 1.04, 0, 0, 7); ctx.fill(); ctx.stroke();
  if (front) {
    ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(0, hy + hr * 0.3, hr * 0.6, hr * 0.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-hr * 0.5, hy + hr * 0.05, hr, hr * 0.18);
    ctx.strokeStyle = '#d7dadf'; ctx.lineWidth = Math.max(1, s * 0.045);
    ctx.beginPath();
    ctx.moveTo(-hr * 0.7, hy + hr * 0.35); ctx.lineTo(hr * 0.7, hy + hr * 0.35);
    ctx.moveTo(-hr * 0.55, hy + hr * 0.68); ctx.lineTo(hr * 0.55, hy + hr * 0.68);
    ctx.moveTo(0, hy + hr * 0.2); ctx.lineTo(0, hy + hr * 0.82);
    ctx.stroke();
  } else {
    ctx.fillStyle = look.stripe; ctx.fillRect(-hr * 0.15, hy - hr * 1.02, hr * 0.3, hr * 1.85);
  }
  if (Math.abs(lat) > 0.55) { ctx.fillStyle = look.stripe; ctx.beginPath(); ctx.arc(lat > 0 ? hr * 0.42 : -hr * 0.42, hy - hr * 0.05, hr * 0.24, 0, 7); ctx.fill(); }
  ctx.fillStyle = 'rgba(255,255,255,0.38)';
  ctx.beginPath(); ctx.ellipse(-hr * 0.38, hy - hr * 0.48, hr * 0.32, hr * 0.17, -0.6, 0, 7); ctx.fill();
  if (hasBall) {
    ctx.save(); ctx.translate(s * 0.28, -s * 1.22); ctx.rotate(0.6);
    ctx.fillStyle = '#7a4320'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.22, s * 0.13, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(0.8, s * 0.025);
    ctx.beginPath(); ctx.moveTo(-s * 0.08, 0); ctx.lineTo(s * 0.08, 0); ctx.stroke();
    ctx.restore();
    arm(1, s * 0.36, -s * 1.12);
  }
  ctx.restore();
}
function drawShadow(x, y, rx) {
  const p = P(x, y); if (!p) return;
  const vs = cam.K / (p.dz * p.dz);
  ctx.beginPath(); ctx.ellipse(p.x + p.s * 0.14, p.y + vs * 0.06, p.s * rx, vs * rx * 0.7, 0, 0, 7); ctx.fill();
}
function drawGroundLine(y, color, w) { quad(0, y - w, FW, y + w, color); }
function drawRing(p, color, t) {
  const pr = P(p.x, p.y); if (!pr) return;
  const vs = cam.K / (pr.dz * pr.dz);
  const k = 0.8 + Math.sin(t * 6) * 0.07;
  ctx.fillStyle = color; ctx.globalAlpha = 0.22;
  ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.s * k, vs * k, 0, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, pr.s * 0.12);
  ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.s * k, vs * k, 0, 0, 7); ctx.stroke();
  const hp = P(p.x, p.y, 2.9); if (!hp) return;
  const a = Math.max(7, pr.s * 0.32), bob = Math.sin(t * 5) * 3;
  ctx.fillStyle = color; ctx.strokeStyle = '#0b1a12'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(hp.x - a, hp.y - a * 1.1 + bob); ctx.lineTo(hp.x + a, hp.y - a * 1.1 + bob); ctx.lineTo(hp.x, hp.y + bob); ctx.closePath(); ctx.fill(); ctx.stroke();
}
const OPEN_COL = {open: '#3ddc97', mid: '#ffd23f', cov: '#ff5a5a', pre: '#f2f5ef'};
let openKey = '';
function syncOpen() {
  const k = PL && PL.open && phase === 'live' ? PL.open.join() : '';
  if (k === openKey) return;
  openKey = k;
  if (!k) return;
  document.querySelectorAll('#ctrl .rc').forEach((b, i) => { b.style.setProperty('--bc', OPEN_COL[PL.open[i]] || OPEN_COL.pre); });
}
function drawBadge(p, i, o) {
  const hp = P(p.x, p.y, 2.95); if (!hp) return null;
  const r = Math.max(14, Math.min(22, hp.s * 0.55));
  const y = hp.y - r;
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(hp.x + 1.5, y + 2.5, r, 0, 7); ctx.fill();
  ctx.fillStyle = OPEN_COL[o] || OPEN_COL.pre; ctx.beginPath(); ctx.arc(hp.x, y, r, 0, 7); ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#0b1a12'; ctx.stroke();
  ctx.fillStyle = '#0b1a12'; ctx.font = '800 ' + Math.round(r * 1.15) + 'px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), hp.x, y + 1);
  if (o === 'open') {
    ctx.font = '800 13px "Barlow Condensed", sans-serif'; ctx.fillStyle = '#3ddc97';
    ctx.strokeStyle = '#0b1a12'; ctx.lineWidth = 3; ctx.strokeText('OPEN', hp.x, y - r - 8); ctx.fillText('OPEN', hp.x, y - r - 8);
  }
  return {x: hp.x, y, r};
}
function drawBall() {
  if (!ball || ball.state === 'held' || ball.state === 'none') return;
  if (ball.trail && ball.trail.length > 1 && (ball.state === 'air' || ball.state === 'kick')) {
    for (let i = 1; i < ball.trail.length; i++) {
      const a = P(ball.trail[i - 1].x, ball.trail[i - 1].y, ball.trail[i - 1].z), b = P(ball.trail[i].x, ball.trail[i].y, ball.trail[i].z);
      if (!a || !b) continue;
      ctx.strokeStyle = 'rgba(255,255,255,' + (i / ball.trail.length * 0.5).toFixed(2) + ')';
      ctx.lineWidth = Math.max(1, b.s * 0.12 * i / ball.trail.length); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; drawShadow(ball.x, ball.y, 0.22);
  const p = P(ball.x, ball.y, ball.z); if (!p) return;
  const r = Math.max(3.5, p.s * 0.2);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ball.spin || 0);
  ctx.fillStyle = '#7a4320'; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.5, r, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.ellipse(-r * 0.3, -r * 0.35, r * 0.7, r * 0.3, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, r * 0.18);
  ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.lineTo(r * 0.5, 0); ctx.stroke();
  ctx.restore();
}
function drawRoutes() {
  if (!PL || phase !== 'pre' || D.side !== 'off') return;
  ctx.setLineDash([9, 6]);
  ctx.lineCap = 'round';
  for (const p of players) {
    if (p.side !== 'O') continue;
    let pts = null, col = 'rgba(255,255,255,0.9)';
    if (p.wps) pts = [[p.x, p.y], ...p.wps];
    else if (PL.off.type === 'run' && p === PL.runner) { pts = [[p.x, p.y], [PL.holeX, PL.los - 1], [PL.holeX, PL.los + 6]]; col = '#ff9a5f'; }
    if (!pts) continue;
    const proj = pts.map(([x, y]) => P(x, Math.min(y, PL.los + 28))).filter(Boolean);
    if (proj.length < 2) continue;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 6;
    ctx.beginPath(); proj.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath(); proj.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();
    // arrow head
    const a = proj[proj.length - 2], b = proj[proj.length - 1];
    const an = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.setLineDash([]);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(b.x + Math.cos(an) * 9, b.y + Math.sin(an) * 9);
    ctx.lineTo(b.x + Math.cos(an + 2.5) * 9, b.y + Math.sin(an + 2.5) * 9); ctx.lineTo(b.x + Math.cos(an - 2.5) * 9, b.y + Math.sin(an - 2.5) * 9); ctx.closePath(); ctx.fill();
    ctx.setLineDash([9, 6]);
  }
  ctx.setLineDash([]);
}
/* particles: turf spray in the world, confetti on the screen */
function turf(x, y, n, spd) {
  if (REDUCED) return;
  const cols = ['#3f8f3a', '#2d6a2a', '#6b4a2a', '#8fcf7a'];
  for (let i = 0; i < n; i++) parts.push({x, y, z: 0.2, vx: (Math.random() - 0.5) * spd, vy: (Math.random() - 0.5) * spd, vz: 2 + Math.random() * 3.5, t: 0, life: 0.5 + Math.random() * 0.4, c: cols[i % 4], sz: 0.09 + Math.random() * 0.09});
}
function celebrate(cols) {
  if (REDUCED) return;
  for (let i = 0; i < 160; i++) confetti.push({x: Math.random() * W, y: -20 - Math.random() * H * 0.4, vx: (Math.random() - 0.5) * 70, vy: 90 + Math.random() * 130, r: Math.random() * 6, vr: (Math.random() - 0.5) * 9, c: cols[i % cols.length], t: 0, life: 2.4 + Math.random() * 1.2});
}
function fxStep(dt) {
  for (const q of parts) { q.t += dt; q.vz -= 14 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z = Math.max(0, q.z + q.vz * dt); }
  parts = parts.filter(q => q.t < q.life);
  for (const c of confetti) { c.t += dt; c.x += (c.vx + Math.sin(c.t * 4 + c.r) * 30) * dt; c.y += c.vy * dt; c.r += c.vr * dt; }
  confetti = confetti.filter(c => c.t < c.life && c.y < H + 20);
  shake *= Math.pow(0.02, dt);
  if (shake < 0.2) shake = 0;
}
function drawFx() {
  for (const q of parts) {
    const p = P(q.x, q.y, q.z); if (!p) continue;
    const sz = Math.max(1.5, p.s * q.sz);
    ctx.globalAlpha = 1 - q.t / q.life; ctx.fillStyle = q.c; ctx.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
  }
  ctx.globalAlpha = 1;
}
function drawConfetti() {
  for (const c of confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
    ctx.globalAlpha = Math.min(1, (c.life - c.t) * 2);
    ctx.fillStyle = c.c; ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
function vignette() {
  if (!vig) {
    vig = ctx.createRadialGradient(W / 2, H * 0.58, Math.min(W, H) * 0.32, W / 2, H * 0.58, Math.hypot(W, H) * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,6,12,0.45)');
  }
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
}

function render(t) {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  camSolve();
  drawField();
  if (D && phase !== 'kick' && phase !== 'kickfly' && !D.ret) {
    drawGroundLine(D.los, 'rgba(80,170,255,0.95)', 0.14);
    if (D.firstY < 110 && !D.goal) drawGroundLine(D.firstY, 'rgba(255,214,0,0.95)', 0.14);
  }
  drawRoutes();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  for (const p of players) drawShadow(p.x, p.y, p.down ? 0.75 : 0.5);
  if (user && (phase === 'live' || phase === 'pre') && !user.down) drawRing(user, user.side === 'O' ? '#ffd23f' : '#4cc9f0', t);
  const order = players.slice().sort((a, b) => ((b.y - cam.y) * cam.dir) - ((a.y - cam.y) * cam.dir));
  const lk = {O: teamLook('O'), D: teamLook('D')};
  for (const p of order) drawPlayer(p, lk[p.side]);
  drawFx();
  drawBall();
  vignette();
  E.badgeHits = [];
  if (PL && phase === 'live' && canThrow() && userIsQB()) PL.elig.forEach((p, i) => { const b = drawBadge(p, i, PL.open ? PL.open[i] : 'pre'); if (b) E.badgeHits.push({...b, p}); });
  if (PL && phase === 'pre' && D.side === 'off') PL.elig.forEach((p, i) => drawBadge(p, i, 'pre'));
  if (phase === 'kick' || phase === 'kickfly') drawKickUI(t);
  for (const f of fxs) {
    const p = P(f.x, f.y, f.z + f.t * 1.5); if (!p) continue;
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    ctx.font = '800 ' + Math.round(Math.max(15, p.s * 0.8)) + 'px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineJoin = 'round'; ctx.strokeText(f.txt, p.x, p.y);
    ctx.fillStyle = f.c; ctx.fillText(f.txt, p.x, p.y);
    ctx.globalAlpha = 1;
  }
  drawConfetti();
}
const floatText = (txt, x, y, c) => { if (E.trace) E.trace.push(txt); fxs.push({txt, x, y, z: 2.6, t: 0, life: 1.1, c: c || '#fff'}); };

/* ---------------- players ---------------- */
function mk(side, role, info, x, y) {
  const a = info.a;
  return {side, role, a, num: info.num, x, y, x0: x, y0: y, vx: 0, vy: 0, dx: 0, dy: 0, fx: 0, fy: side === 'O' ? 1 : -1,
    spd: 4.4 + G.clamp(a.SPD - 40, 0, 59) / 59 * 4.4, acc: 11 + a.AGI * 0.1,
    stun: 0, down: false, eng: null, engMul: 1, helpers: 0, blk: null, immune: 0, immuneTo: null, cool: 0,
    phase: Math.random() * 6, wps: null, wp: 0, stopEnd: false, assign: '', man: null, zone: null,
    mv: null, mvCool: 0, react: 0, smp: null, look: null};
}
const isOL = p => p.role === 'LT' || p.role === 'LG' || p.role === 'C' || p.role === 'RG' || p.role === 'RT';
const offs = () => players.filter(p => p.side === 'O');
const defs = () => players.filter(p => p.side === 'D');
const byRole = r => players.find(p => p.role === r);
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
function goTo(p, x, y, mul, arrive) {
  const dx = x - p.x, dy = y - p.y, d = hyp(dx, dy);
  if (d < 0.05) { p.dx = p.dy = 0; return; }
  const m = (mul == null ? 1 : mul) * Math.min(1, d / (arrive || 1.0));
  p.dx = dx / d * m; p.dy = dy / d * m;
}
function integrate(p, dt) {
  let sp = p.spd;
  if (ball && ball.holder === p) sp *= 0.94 * 0.85;   // ball carriers run at 85% of the old 0.94
  if (p.mv && p.mv.k === 'spin') sp *= 0.82;
  if (p.mv && p.mv.k === 'truck') sp *= 0.92;
  if (p.slow > 0) { sp *= 0.55; p.slow -= dt; }
  if (p.pur) { sp *= 1.05; p.pur = 0; }
  if (p.burst > 0) { sp *= 1.25; p.burst -= dt; }
  let tx = p.dx * sp, ty = p.dy * sp;
  if (p.stun > 0) { tx = 0; ty = 0; }
  if (p.eng) { tx *= p.engMul; ty *= p.engMul; }
  if (p.blkLock) { tx = 0; ty = 0; }
  const ax = tx - p.vx, ay = ty - p.vy, al = hyp(ax, ay), ma = p.acc * dt * (p.stun > 0 ? 1.6 : 1);
  if (al > ma) { p.vx += ax / al * ma; p.vy += ay / al * ma; } else { p.vx = tx; p.vy = ty; }
  p.x += p.vx * dt; p.y += p.vy * dt;
  const v = hyp(p.vx, p.vy);
  p.phase += v * dt * 2.6;
  // facing
  let lx = 0, ly = 0;
  if (p.look) { lx = p.look.x - p.x; ly = p.look.y - p.y; }
  else if (v > 0.5) { lx = p.vx; ly = p.vy; }
  const ll = hyp(lx, ly);
  if (ll > 0.01) { p.fx = lx / ll; p.fy = ly / ll; }
}

/* ---------------- drive / game flow ---------------- */
E.init = canvas => {
  cv = canvas; ctx = cv.getContext('2d');
  resize();
  new ResizeObserver(resize).observe(cv);
  bindInput();
  requestAnimationFrame(loop);
};
E.running = () => !!GM;

E.startGame = cfg => {
  // cfg: {oppId, oppOvr, label, onEnd}
  const segN = {short: 2, std: 3, long: 4}[cfg.len || G.S.opts.len] || 3;
  const segs = [];
  const youFirst = Math.random() < 0.5;
  for (let i = 0; i < segN; i++) { if (youFirst) segs.push('off', 'def'); else segs.push('def', 'off'); }
  GM = {mode: 'game', cfg, us: E.testEq ? buildTeam(G.S.team, false, cfg.oppOvr) : buildTeam(G.S.team, true), them: buildTeam(cfg.oppId, false, cfg.oppOvr),
        segs, seg: -1, score: {us: 0, them: 0}, log: [], ot: 0, label: cfg.label, stats: {tds: 0}};
  showGameUI();
  coinToss(youFirst);
};
E.startEvent = (ev, onEnd) => {
  const oppId = ev.oppId || G.TEAMS.filter(t => t.id !== G.S.team)[(ev.id.charCodeAt(1) + ev.id.length) % 11].id;
  // ev.us: play as another team (story mode); ev.star: put one player (the career player) in his slot
  const us = ev.us ? buildTeam(ev.us.id, false, ev.us.ovr, true) : buildTeam(G.S.team, true);
  us.user = true;
  if (ev.star) { const c = ev.star.card; us.slots[ev.star.slot] = {a: c.a, num: c.num, ovr: c.ovr, name: c.name}; }
  GM = {mode: 'event', ev, cfg: {onEnd}, us, them: buildTeam(oppId, false, ev.opp),
        score: {us: 0, them: 0}, log: [], label: ev.name, stats: {tds: 0}};
  showGameUI();
  if (ev.side === 'kick') {
    D = {side: 'off', los: 127 - ev.dist, down: 4, togo: 10, firstY: 200, plays: 0, clock: null, stat: newStat(), bx: CX};
    startKick(ev.dist, (made, margin) => finishEvent(made, made ? (margin < 1.5 ? 3 : margin < 2.4 ? 2 : 1) : 0, made ? 'Field goal good' : 'Missed'));
    return;
  }
  beginDrive({side: ev.side, on: ev.on, down: ev.down, togo: ev.togo, clock: ev.clock || null, plays: ev.plays || null});
};
function coinToss(youFirst) {
  phase = 'modal';
  D = null; players = []; ball = null;
  cam.y = 60; cam.x = CX; cam.dir = 1; cam.vis = 40;
  modal(`<h2>${G.esc(GM.label)}</h2>
    <div class="vs">${teamChip(GM.us)}<b>vs</b>${teamChip(GM.them)}</div>
    <p>You play the key drives of this game: ${GM.segs.length / 2} on offense and ${GM.segs.length / 2} on defense. The rest is simulated.</p>
    <p class="toss">${youFirst ? 'You won the toss. You receive the opening kickoff.' : 'They won the toss. Your defense takes the field first.'}</p>
    ${portrait() ? '<p class="muted">Tip: turn your phone sideways for a wider view of the field.</p>' : ''}`,
    [{t: 'Kick off', cls: 'go', f: nextSegment}]);
  GM.pendingRet = youFirst ? {type: 'ko'} : null;
}
function teamChip(t) {
  return `<span class="tchip" style="--c1:${t.team.c1};--c2:${t.team.c2}"><i>${t.id}</i><span>${G.esc(t.team.city)} ${G.esc(t.team.name)}<small>${t.ovr} OVR</small></span></span>`;
}
function nextSegment() {
  GM.seg++;
  if (GM.seg >= GM.segs.length) {
    if (GM.score.us === GM.score.them && GM.ot < 1) {
      GM.ot++;
      GM.segs.push('off', 'def');
      banner('Overtime', 1.6);
    } else return finishGame();
  }
  const side = GM.segs[GM.seg];
  const r = Math.random;
  const inOT = GM.ot > 0 && GM.seg >= GM.segs.length - 2;
  const st = GM.nextStart; GM.nextStart = null;
  const pr = GM.pendingRet; GM.pendingRet = null;
  if (side === 'off' && pr && !st && !inOT && G.S.opts.returns !== false) return startReturn(pr);
  if (side === 'off') beginDrive({side: 'off', on: st ? st.on : inOT ? 50 : 25 + Math.round(r() * 20), down: 1, togo: 10});
  else beginDrive({side: 'def', on: st ? st.on : inOT ? 50 : 45 + Math.round(r() * 20), down: 1, togo: 10});
}
const newStat = () => ({maxGain: -99, maxPass: -99, maxRun: -99, firsts: 0, td: false, fg: false, ints: 0});
function beginDrive(c) {
  const los = c.side === 'off' ? 10 + c.on : 110 - c.on;
  D = {side: c.side, los, down: c.down || 1, togo: Math.min(c.togo || 10, 110 - los), firstY: 0, plays: 0, maxPlays: c.plays, clock: c.clock,
       bx: CX, stat: newStat(), lastDef: null, start: c.on, los0: los};
  D.firstY = los + D.togo;
  D.goal = D.firstY >= 110;
  if (D.goal) D.firstY = 110;
  cam.dir = D.side === 'off' ? 1 : -1;
  setHUD();
  openCall();
}
function quarter() {
  if (GM.mode !== 'game') return '';
  const reg = GM.segs.length - (GM.ot ? 2 : 0);
  if (GM.ot && GM.seg >= reg) return 'OT';
  const q = Math.min(4, Math.floor(Math.max(0, GM.seg) * 4 / Math.max(reg, 1)) + 1);
  return 'Q' + q;
}

/* ---------------- play calling ---------------- */
function openCall() {
  phase = 'call';
  // show a neutral formation behind the sheet
  if (D.side === 'off') {
    if (D.down === 4 && GM.mode === 'game') {
      // the person chooses in the sheet
    }
    setupPlay(G.OFF_PLAYS[0], aiDefPlay(), false, true);
  } else {
    // AI offense 4th-down decision
    if (D.down === 4) {
      const fgDist = 110 - D.los + 17;
      if (D.togo <= 2 && D.los >= 55 || (GM.mode === 'event' && (GM.ev.goal === 'notd' || (GM.ev.goal === 'nopts' && fgDist > 50)))) {
        // go for it
      } else if (fgDist <= 54) {
        const k = GM.them.slots.K.a;
        const pr = G.clamp(1.08 - (fgDist - 20) * 0.017 + (k.KAC - 70) * 0.004, 0.2, 0.98);
        const good = Math.random() < pr;
        phase = 'post';
        banner(good ? `${fgDist}-yard field goal is good` : `${fgDist}-yard field goal is no good`, 2.2, good ? 'bad' : 'good');
        later(2.3, () => endDrive(good ? 'fg' : 'fgmiss'));
        setupPlay(G.OFF_PLAYS[0], G.DEF_PLAYS[0], false, true);
        return;
      } else {
        phase = 'post';
        banner('They punt it away', 2, 'good');
        later(2.1, () => endDrive('punt'));
        setupPlay(G.OFF_PLAYS[0], G.DEF_PLAYS[0], false, true);
        return;
      }
    }
    setupPlay(aiOffPlay(), G.DEF_PLAYS[0], false, true);
  }
  showCallSheet();
}
function aiOffPlay() {
  const r = Math.random();
  const ev = GM.mode === 'event' ? GM.ev : null;
  let run = D.togo <= 2 ? 0.62 : D.down === 3 && D.togo >= 6 ? 0.12 : D.togo >= 12 ? 0.2 : 0.45;
  if (D.clock != null && D.clock < 40) run = 0.1;
  if (ev && ev.goal === 'nofirst') run = 0.4;
  const pool = G.OFF_PLAYS.filter(p => (r < run ? p.type === 'run' : p.type === 'pass') && (!p.sneak || D.togo <= 1));
  return pool[Math.floor(Math.random() * pool.length)];
}
function aiDefPlay() {
  const r = Math.random();
  const goal = D.los >= 103;
  if (goal && r < 0.45) return G.DEF_PLAYS.find(p => p.id === 'goal');
  const pool = G.DEF_PLAYS.filter(p => p.id !== 'goal');
  const blitzy = D.down === 3 && D.togo >= 5 ? 0.35 : 0.2;
  if (Math.random() < blitzy) { const b = pool.filter(p => p.kind === 'Blitz'); return b[Math.floor(Math.random() * b.length)]; }
  const z = pool.filter(p => p.kind !== 'Blitz');
  return z[Math.floor(Math.random() * z.length)];
}
function coachPick(off) {
  const g = GM.mode === 'event' ? GM.ev : null;
  if (off) {
    const run = g && g.runOnly ? true : g && g.passOnly ? false : null;
    const togo = D.togo, down = D.down, red = D.los >= 95;
    let id;
    const k = D.plays + down;
    if (run === true || (run === null && togo <= 1)) id = ['izone', 'power', 'draw'][k % 3];
    else if (run === null && togo <= 3) id = ['izone', 'mesh', 'slants'][k % 3];
    else if (red) id = ['fades', 'slants', 'mesh'][k % 3];
    else if (togo >= 12) id = ['verts', 'deep', 'wheel'][k % 3];
    else if (down >= 3) id = ['mesh', 'slants', 'wheel'][k % 3];
    else if (run === false) id = ['slants', 'mesh', 'wheel', 'verts', 'curlfl'][k % 5];
    else id = ['izone', 'slants', 'mesh', 'draw', 'verts', 'wheel'][k % 6];
    const pl = G.OFF_PLAYS.find(p => p.id === id);
    if (run === true && pl.type !== 'run') return G.OFF_PLAYS.find(p => p.id === 'izone');
    return pl;
  }
  const togo = D.togo, down = D.down;
  let id;
  if (D.los >= 103 && togo <= 3) id = 'goal';
  else if (togo <= 2) id = ['fire', 'c1'][(D.plays + down) % 2];
  else if (togo >= 10 || (down >= 3 && togo >= 7)) id = ['c4', 'c3', 'c2'][(D.plays + down) % 3];
  else id = ['c3', 'c2', 'c1', 'fire'][(D.plays + down) % 4];
  return G.DEF_PLAYS.find(p => p.id === id);
}
function showCallSheet() {
  const el = $('callSheet');
  const ev = GM.mode === 'event' ? GM.ev : null;
  let tab = E.callTab || 'pass';
  const off = D.side === 'off';
  const fgDist = 110 - D.los + 17;
  const fourth = off && D.down === 4 && !ev;
  const lastOff = GM.mode === 'game' && !GM.segs.slice(GM.seg + 1).includes('off');
  const fgNow = off && !ev && !fourth && !D.tryPlay && lastOff && fgDist <= 55;
  if (ev && ev.runOnly) tab = 'run';
  if (ev && ev.passOnly) tab = 'pass';
  const draw = () => {
    let plays;
    if (off) plays = G.OFF_PLAYS.filter(p => p.type === tab && (!p.sneak || D.togo <= 3 || tab === 'run'));
    else plays = G.DEF_PLAYS;
    const tabs = off ? [['run', 'Run'], ['pass', 'Pass']].filter(([k]) => !(ev && ((ev.runOnly && k === 'pass') || (ev.passOnly && k === 'run')))) : [];
    const cp = coachPick(off);
    const lastId = off ? E.lastOff : E.lastDefCall;
    const lastP = lastId && (off ? G.OFF_PLAYS : G.DEF_PLAYS).find(p => p.id === lastId);
    const lastOk = lastP && (!off || !ev || !((ev.runOnly && lastP.type !== 'run') || (ev.passOnly && lastP.type !== 'pass')));
    el.innerHTML = `
      <div class="cs-head">
        <div><b>${off ? 'Offense' : 'Defense'}</b><span>${situation()}</span>${ev && !D.tryPlay && E.starGoal(ev) ? `<small class="cs-star">★★★ ${G.esc(E.starGoal(ev))}</small>` : ''}</div>
        ${off ? `<div class="tabs">${tabs.map(([k, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>` : `<div class="cs-tip">Pick a coverage</div>`}
      </div>
      ${fourth ? `<div class="fourth">
        ${fgDist <= 63 ? `<button class="sp" data-sp="fg"><b>Field goal</b><span>${fgDist} yards</span></button>` : ''}
        <button class="sp" data-sp="punt"><b>Punt</b><span>End the drive</span></button>
        <span>or go for it:</span></div>` : fgNow ? `<div class="fourth">
        <button class="sp" data-sp="fg"><b>Field goal</b><span>${fgDist} yards, kick it now</span></button>
        <span>Last drive: kick on any down, or run a play:</span></div>` : ''}
      ${G.S.opts.hint && !(G.S.seen && G.S.seen.call) && !E.auto ? `<div class="cs-tipbox"><span>💡 Not sure what to call? Tap <b>Coach suggests</b>. The gold star marks the coach's pick.</span><button data-tipok>Got it</button></div>` : ''}
      <div class="quick">
        <button class="qk coach" data-id="${cp.id}"><i>★</i><span><small>Coach suggests</small><b>${G.esc(cp.name)}</b></span></button>
        ${lastOk ? `<button class="qk" data-id="${lastP.id}"><i>↻</i><span><small>Repeat last</small><b>${G.esc(lastP.name)}</b></span></button>` : ''}
      </div>
      <div class="plays">${plays.map(p => `<button class="play ${p.id === cp.id ? 'sug' : ''}" data-id="${p.id}">${off ? offDiagram(p) : defDiagram(p)}<b>${G.esc(p.name)}</b><span>${off ? (p.type === 'run' ? G.FORMS[p.form].name : G.FORMS[p.form].name + ' · ' + (p.pa ? 'play action' : 'pass')) : p.kind}</span></button>`).join('')}</div>`;
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = E.callTab = b.dataset.tab; draw(); });
    const tk = el.querySelector('[data-tipok]');
    if (tk) tk.onclick = () => { (G.S.seen || (G.S.seen = {})).call = 1; G.save(); draw(); };
    el.querySelectorAll('[data-id]').forEach(b => b.onclick = () => {
      el.hidden = true;
      G.sfx && G.sfx('tap');
      if (G.S.seen && !E.auto) G.S.seen.call = 1;
      if (off) { E.lastOff = b.dataset.id; setupPlay(G.OFF_PLAYS.find(p => p.id === b.dataset.id), aiDefPlay(), false, false); }
      else { E.lastDefCall = b.dataset.id; setupPlay(PL.off, G.DEF_PLAYS.find(p => p.id === b.dataset.id), PL.flip, false); }
      phase = 'pre';
      setControls();
    });
    el.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => {
      el.hidden = true;
      if (b.dataset.sp === 'punt') { phase = 'post'; banner('Punt. Drive over.', 1.6); later(1.7, () => endDrive('punt')); }
      else startKick(fgDist, made => endDrive(made ? 'fg' : 'fgmiss'));
    });
  };
  draw();
  el.hidden = false;
  setControls();
}
function situation() {
  if (D.ret) return D.ret === 'punt' ? 'Punt return' : 'Kickoff return';
  if (D.tryPlay) return 'Two-point try · ' + spotName(D.los);
  const ord = ['1st', '2nd', '3rd', '4th'][D.down - 1] || '4th';
  const togo = D.goal ? 'goal' : D.togo < 1 ? 'inches' : Math.round(D.togo);
  return `${ord} & ${togo} · ${spotName(D.los)}`;
}
function spotName(y) {
  // from the perspective of the person's team
  const offYd = Math.round(y - 10);
  if (offYd === 50) return 'midfield';
  if (D.side === 'off') return offYd < 50 ? 'own ' + offYd : 'opp ' + (100 - offYd);
  return offYd < 50 ? 'their ' + offYd : 'your ' + (100 - offYd);
}
function offDiagram(p) {
  const F = G.FORMS[p.form];
  const pos = {...F, LT: [-2.7, -0.9], LG: [-1.35, -0.9], C: [0, -0.9], RG: [1.35, -0.9], RT: [2.7, -0.9]};
  const X = x => x.toFixed(1), Y = y => (-y).toFixed(1);
  let s = `<svg viewBox="-23 -27 46 36" aria-hidden="true"><line x1="-23" x2="23" y1="0" y2="0" class="los"/>`;
  for (const k in pos) {
    if (k === 'name') continue;
    const [x, y] = pos[k];
    const r = p.routes && p.routes[k] ? G.ROUTES[p.routes[k]] : null;
    if (r) {
      const sign = x < -0.3 ? 1 : x > 0.3 ? -1 : -1;
      const pts = [[x, y], ...r.pts.map(([i, u]) => [G.clamp(x + i * sign, -22, 22), Math.min(y + u, 24)])];
      s += `<polyline class="rt" points="${pts.map(([a, b]) => X(a) + ',' + Y(b)).join(' ')}"/>`;
    }
    if (p.type === 'run' && k === (p.sneak ? 'QB' : 'HB')) {
      s += `<polyline class="rn" points="${X(x)},${Y(y)} ${X(p.hole)},${Y(-0.5)} ${X(p.hole)},${Y(7)}"/>`;
    }
    s += `<circle cx="${X(x)}" cy="${Y(y)}" r="1.2" class="${isOLk(k) ? 'ol' : 'sk'}"/>`;
  }
  return s + '</svg>';
}
const isOLk = k => ['LT', 'LG', 'C', 'RG', 'RT'].includes(k);
function defDiagram(p) {
  let s = `<svg viewBox="-23 -9 46 36" aria-hidden="true"><line x1="-23" x2="23" y1="0" y2="0" class="los"/>`;
  const Y = y => (-y).toFixed(1);
  // drawn with the offense at the bottom
  const base = {LE: [-3.7, 1.2], DT1: [-1.2, 1.2], DT2: [1.2, 1.2], RE: [3.7, 1.2], LOLB: [-4.6, 4.8], MLB: [0, 5], ROLB: [4.6, 4.8], CB1: [-17, 5], CB2: [17, 5], FS: [-8, 13], SS: [8, 12]};
  const yy = y => (8 - y).toFixed(1);
  void Y;
  for (const k in base) {
    const [x, y] = base[k];
    const a = p.a[k] || 'rush';
    if (G.ZONES[a]) {
      const [zx, zy] = G.ZONES[a];
      const deep = zy >= 15;
      s += `<ellipse cx="${zx}" cy="${yy(zy)}" rx="${deep ? 6 : 4.5}" ry="${deep ? 3.4 : 2.6}" class="${deep ? 'zd' : 'zu'}"/><line x1="${x}" y1="${yy(y)}" x2="${zx}" y2="${yy(zy)}" class="za"/>`;
    } else if (a === 'blitz' || a === 'rush') s += `<line x1="${x}" y1="${yy(y)}" x2="${x * 0.4}" y2="${yy(-2.5)}" class="bz"/>`;
    else if (a.startsWith('man')) s += `<line x1="${x}" y1="${yy(y)}" x2="${x * 0.92}" y2="${yy(0.2)}" class="mn"/>`;
    s += `<text x="${x}" y="${yy(y)}" class="dx">×</text>`;
  }
  return s + '</svg>';
}

/* ---------------- play setup ---------------- */
function setupPlay(off, def, flip, preview) {
  const offT = D.side === 'off' ? GM.us : GM.them;
  const defT = D.side === 'off' ? GM.them : GM.us;
  players = [];
  fxs = [];
  const bx = D.bx, los = D.los;
  const fl = flip ? -1 : 1;
  const F = G.FORMS[off.form];
  const clampX = x => G.clamp(x, 1.2, FW - 1.2);
  const clampY = y => Math.max(0.6, y);
  const O = {};
  for (const k of ['LT', 'LG', 'C', 'RG', 'RT']) O[k] = mk('O', k, offT.slots[k], bx + G.OL_X[k], clampY(los - (k === 'C' ? 0.75 : 0.95)));
  for (const k of ['QB', 'HB', 'WR1', 'WR2', 'WR3', 'TE']) { const [dx, dy] = F[k]; O[k] = mk('O', k, offT.slots[k], clampX(bx + dx * fl), clampY(los + dy)); }
  const wrs = ['WR1', 'WR2', 'WR3'].map(k => O[k]).filter(p => !(off.form === 'iform' && p.role === 'WR3')).sort((a, b) => a.x - b.x);
  const L = wrs[0], R = wrs[wrs.length - 1];
  const S = wrs.length === 3 ? wrs[1] : O.TE;
  const tight = def.tight || los > 102;
  const deepCap = y => Math.min(y, 119.3);
  const Dd = {};
  const dl = {LE: -3.7, DT1: -1.2, DT2: 1.2, RE: 3.7};
  for (const k in dl) Dd[k] = mk('D', k, defT.slots[k], bx + dl[k], los + 1.15);
  const lbY = los + (tight ? 3 : 4.8);
  Dd.LOLB = mk('D', 'LOLB', defT.slots.LOLB, bx - 4.6, deepCap(lbY));
  Dd.MLB = mk('D', 'MLB', defT.slots.MLB, bx, deepCap(lbY + 0.3));
  Dd.ROLB = mk('D', 'ROLB', defT.slots.ROLB, bx + 4.6, deepCap(lbY));
  const isMan = a => a && a.startsWith('man');
  Dd.CB1 = mk('D', 'CB1', defT.slots.CB1, clampX(L.x + 0.6), deepCap(los + (isMan(def.a.CB1) ? 2.2 : tight ? 3 : 6)));
  Dd.CB2 = mk('D', 'CB2', defT.slots.CB2, clampX(R.x - 0.6), deepCap(los + (isMan(def.a.CB2) ? 2.2 : tight ? 3 : 6)));
  const twoHigh = def.a.FS === 'halfL' || def.a.FS === 'qML';
  Dd.FS = mk('D', 'FS', defT.slots.FS, twoHigh ? bx - 10 : isMan(def.a.FS) ? S.x : bx, deepCap(los + (tight ? 6 : twoHigh ? 14 : isMan(def.a.FS) ? 6 : 15)));
  Dd.SS = mk('D', 'SS', defT.slots.SS, twoHigh ? bx + 10 : isMan(def.a.SS) ? (def.a.SS === 'man:S' ? S.x : O.TE.x) : bx + 8, deepCap(los + (tight ? 5 : twoHigh ? 14 : 8)));
  for (const k in Dd) Dd[k].x = clampX(Dd[k].x);
  const mans = {L, R, S, TE: O.TE, HB: O.HB};
  for (const k in Dd) {
    const p = Dd[k];
    const a = def.a[k] || 'rush';
    p.assign = a;
    if (isMan(a)) { p.man = mans[a.slice(4)] || null; if (!p.man) p.assign = 'zone', p.zone = 'mid'; else if (k === 'SS' || k === 'FS' || k.includes('LB')) { p.x = clampX(p.man.x + (p.man.x < bx ? 0.8 : -0.8)); p.y = deepCap(los + 4.5); } }
    else if (G.ZONES[a]) { p.zone = a; p.assign = 'zone'; }
    p.x0 = p.x; p.y0 = p.y;
  }
  players = [...Object.values(O), ...Object.values(Dd)];
  // routes
  const elig = [];
  for (const k of ['WR1', 'WR2', 'WR3', 'TE', 'HB']) {
    const p = O[k];
    const rn = off.type === 'pass' ? off.routes[k] : null;
    const R2 = rn ? G.ROUTES[rn] : null;
    if (!R2) continue;
    const sign = p.x < bx - 0.3 ? 1 : p.x > bx + 0.3 ? -1 : -fl;
    p.wps = R2.pts.map(([i, u]) => [clampX(p.x + i * sign), Math.min(119.4, p.y + u)]);
    p.stopEnd = !!R2.stop; p.route = rn;
    elig.push(p);
  }
  elig.sort((a, b) => a.x - b.x);
  PL = {off, def, flip, los, bx, t: 0, elig, thrown: false, isRun: off.type === 'run', handed: false, runner: off.sneak ? O.QB : O.HB,
        holeX: clampX(bx + (off.hole || 0) * fl), dropDepth: off.form === 'gun' || off.form === 'trips' ? (off.drop >= 5 ? 2.5 : 1.6) : (off.drop >= 5 ? 6 : 4.5),
        readT: 1.35 + Math.random() * 0.7, preview, O, Dd, rushers: [], pa: !!off.pa, firstY: D.firstY, maxY: los};
  ball = {state: 'held', holder: O.C, x: bx, y: los, z: 0.3};
  // who the person controls
  if (D.side === 'off') user = off.sneak ? O.QB : off.type === 'run' ? O.QB : O.QB;
  else user = Dd[GM.ev && GM.ev.star && Dd[GM.ev.star.slot] ? GM.ev.star.slot : E.lastDef && Dd[E.lastDef] ? E.lastDef : 'MLB'];
  // camera
  cam.dir = D.side === 'off' ? 1 : -1;
  cam.vis = cam.tvis = visFor('pre');
  cam.y = cam.ty = camFocusY();
  cam.x = cam.tx = CX + (bx - CX) * 0.5;
  setHUD();
}
function visFor(k) {
  const pt = portrait();
  if (k === 'pre' || k === 'pocket') return pt ? 36 : 50;
  if (k === 'kick') return pt ? 30 : 44;
  return pt ? 27 : 40;
}
function camFocusY() {
  if (!PL) return D ? D.los : 60;
  if (PL.ret && !carrier()) { const kr = PL.ret.kr; return phase === 'pre' ? kr.y + 12 : Math.max(kr.y + 1, Math.min(kr.y + 3.5, ball.y)); }
  const o = cam.dir;
  if (phase === 'pre' || phase === 'call' || !ball) return D.side === 'off' ? PL.los + 4 : PL.los + 9;
  let y = ball.y;
  if (ball.state === 'air') y = ball.y + (ball.ty - ball.y) * 0.25;
  if (ball.state === 'held' && ball.holder && ball.holder.role === 'QB' && !PL.isRun && ball.holder.y < PL.los) return D.side === 'off' ? PL.los + 5 : PL.los + 7;
  void o;
  return D.side === 'off' ? y + 3 : y + 6;
}

/* ---------------- snapping & per-play logic ---------------- */
function snap() {
  if (phase !== 'pre') return;
  if (PL.ret) return retSnap();
  hideTip();
  phase = 'live';
  PL.t = 0;
  G.sfx && G.sfx('snap');
  const O = PL.O;
  ball.holder = O.QB; ball.state = 'held';
  // pass protection / run blocking assignments
  const rushers = defs().filter(p => ['LE', 'DT1', 'DT2', 'RE'].includes(p.role) || p.assign === 'blitz');
  PL.rushers = rushers;
  const ol = offs().filter(isOL).sort((a, b) => a.x - b.x);
  const blockers = ol.slice();
  for (const k of ['TE', 'HB', 'WR3']) { const p = O[k]; if (!p.wps && !(PL.isRun && p === PL.runner)) blockers.push(p); }
  if (PL.isRun) {
    const targets = defs().filter(p => ['LE', 'DT1', 'DT2', 'RE', 'LOLB', 'MLB', 'ROLB'].includes(p.role) || p.assign === 'blitz');
    assignBlocks(blockers, targets);
    for (const k of ['WR1', 'WR2', 'WR3']) {
      const p = O[k]; if (p.blk || (PL.isRun && p === PL.runner)) continue;
      let best = null, bd = 12;
      for (const d of defs()) { const dd = dist(p, d); if (dd < bd && !players.some(q => q.blk === d && q !== p)) { bd = dd; best = d; } }
      p.blk = best; p.stalk = true;
    }
  } else {
    assignBlocks(blockers, rushers.slice().sort((a, b) => a.x - b.x));
  }
  if (PL.off.toss) {
    ball.state = 'pitch'; ball.holder = null; ball.from = {x: O.QB.x, y: O.QB.y}; ball.t = 0; ball.T = 0.45; ball.target = PL.runner; ball.x = O.QB.x; ball.y = O.QB.y; ball.z = 1.2;
  }
  setControls();
}
function assignBlocks(blockers, targets) {
  const taken = new Map();
  for (const b of blockers) b.blk = null;
  const left = targets.slice();
  for (const b of blockers) {
    let best = null, bd = 99;
    for (const t of left) { const d = Math.abs(t.x - b.x) + Math.abs(t.y - b.y) * 0.6; if (d < bd) { bd = d; best = t; } }
    if (best) { b.blk = best; taken.set(best, 1); left.splice(left.indexOf(best), 1); }
  }
  // leftover blockers help on the nearest target
  for (const b of blockers) if (!b.blk) {
    let best = null, bd = 99;
    for (const t of targets) { const d = dist(b, t); if (d < bd) { bd = d; best = t; } }
    b.blk = best;
  }
}
const carrier = () => (ball && ball.state === 'held') ? ball.holder : null;
const qbPocket = () => { const c = carrier(); return c && c.role === 'QB' && !PL.isRun && !PL.thrown && c.y <= PL.los + 0.3 && !PL.qbRun; };
const canThrow = () => qbPocket();
const userIsQB = () => user && user.role === 'QB' && user.side === 'O';
const userControls = () => !E.auto && user && (phase === 'live');

function step(dt) {
  if (phase !== 'live') return;
  PL.t += dt;
  if (D.clock != null) D.clock = Math.max(0, D.clock - dt);
  const c = carrier();
  // the person's input
  if (userControls()) {
    const mag = hyp(inp.jx, inp.jy);
    if (mag > 0.15) inp.idle = 0; else inp.idle += dt;
  }
  for (const p of players) {
    p.look = null;
    if (p.cool > 0) p.cool -= dt;
    if (p.immune > 0) p.immune -= dt;
    if (p.mvCool > 0) p.mvCool -= dt;
    if (p.actCool > 0) p.actCool -= dt;
    if (p.ripCool > 0) p.ripCool -= dt;
    if (p.pick > 0) p.pick -= dt;
    if (p.hitT > 0) { p.hitT -= dt; if (p.hitT <= 0 && p.hitWhiff) { p.hitWhiff = false; if (p.stun <= 0) { p.stun = 1.1; p.down = true; floatText('Whiffed', p.x, p.y, '#ffd23f'); } } }
    if (p.mv) { p.mv.t -= dt; if (p.mv.t <= 0) p.mv = null; }
    if (p.stun > 0) { p.stun -= dt; p.dx = p.dy = 0; if (p.stun <= 0) p.down = false; continue; }
    if (p === user && userControls() && aimFor(p)) continue;
    if (p === user && userControls() && !(PL.ret && carrier() !== p) && driveByStick(p)) continue;
    if (p.side === 'O') thinkO(p, dt); else thinkD(p, dt);
  }
  blocks(dt);
  for (const p of players) integrate(p, dt);
  for (const p of players) if (p.eng && p.eng.stun <= 0) {
    const b = p.eng;
    const prot = (carrier() || PL.O.QB);
    const ux = prot.x - p.x, uy = prot.y - p.y, ul = hyp(ux, uy) || 1;
    const tx = p.x + ux / ul * 0.85, ty = p.y + uy / ul * 0.85;
    b.x += (tx - b.x) * Math.min(1, dt * 10); b.y += (ty - b.y) * Math.min(1, dt * 10);
    b.vx = p.vx; b.vy = p.vy; b.look = p;
  }
  separate();
  updateBall(dt);
  if (phase !== 'live') return;
  contacts(dt);
  if (phase !== 'live') return;
  const cc = carrier();
  if (cc) {
    PL.maxY = Math.max(PL.maxY, cc.y);
    if (cc.x < 0 || cc.x > FW) return endPlay('oob', cc.y);
    if (cc.y >= 110 && cc.role !== 'QB' || cc.y >= 110 && (PL.isRun || PL.qbRun || PL.thrown || cc.y > PL.los + 1)) return endPlay('td', 110);
    if (cc.y > 119.9) return endPlay('td', 110);
    if (cc.role === 'QB' && !PL.isRun && !PL.thrown && cc.y > PL.los + 0.3) PL.qbRun = true;
  }
  if (PL.t > (PL.ret ? 40 : 14)) endPlay('tackle', cc ? cc.y : PL.los);
  if (canThrow()) PL.open = PL.elig.map(r => { const o = openness(r); return o >= 3 ? 'open' : o >= 1.8 ? 'mid' : 'cov'; });
  else PL.open = null;
}
function driveByStick(p) {
  const mag = hyp(inp.jx, inp.jy);
  const c = carrier();
  const isCarrier = c === p;
  if (mag < 0.15) {
    if (isCarrier && p.role !== 'QB') return false;      // AI keeps running for you
    if (isCarrier && p.role === 'QB') return false;     // auto drop-back
    if (p.side === 'D' && inp.idle > 0.6) return false; // AI helps your defender
    if (p.side === 'D') { p.dx *= 0.9; p.dy *= 0.9; return true; }
    return false;
  }
  // screen to world
  const wx = inp.jx * cam.dir, wy = -inp.jy * cam.dir;
  const m = Math.min(1, mag * 1.25);
  p.dx = wx / mag * m; p.dy = wy / mag * m;
  if (p.side === 'D' && c) p.look = c;
  return true;
}

/* offense AI */
function thinkO(p, dt) {
  const c = carrier();
  if (p === c) return aiCarrier(p, dt);
  if (PL.ret) return retThinkO(p, dt);
  if (p.role === 'QB') {
    if (PL.isRun && !PL.handed) {
      if (PL.off.draw) { goTo(p, p.x0, PL.los - PL.dropDepth - 1, 0.7); return; }
      const hx = PL.runner.x, hy = PL.runner.y;
      goTo(p, p.x0 + (PL.holeX - p.x0) * 0.15, PL.los - 2.6, 0.8, 0.5);
      p.look = {x: hx, y: hy};
      return;
    }
    if (ball.state === 'air' || PL.thrown) { p.dx *= 0.9; p.dy *= 0.9; return; }
    p.dx = p.dy = 0;
    return;
  }
  if (PL.isRun && p === PL.runner && !PL.handed) {
    if (PL.off.draw && PL.t < 1.0) { p.dx = p.dy = 0; return; }
    if (PL.off.toss) { goTo(p, PL.holeX, PL.los - 0.5, 1); return; }
    const qb = PL.O.QB;
    goTo(p, qb.x + (PL.holeX - qb.x) * 0.2, qb.y + 0.2, 0.9, 0.3);
    if (dist(p, qb) < 1.1 || PL.t > 1.3) handoff();
    return;
  }
  if (ball.state === 'air' && ball.target === p) { goTo(p, ball.tx, ball.ty, 1, 0.3); p.look = {x: ball.x, y: ball.y}; return; }
  // blocking duty
  if (p.blk && (!c || c.role === 'QB' || PL.isRun || isOL(p) || !p.wps)) { blockAI(p, dt); return; }
  if (c && c.side === 'O' && c !== PL.O.QB) {
    // after a catch: escort the runner
    let best = null, bd = 9;
    for (const d of defs()) {
      if (d.stun > 0 || d.eng) continue;
      const dd = dist(d, c);
      if (dd < 10 && dist(p, d) < bd && d.y > c.y - 3) { bd = dist(p, d); best = d; }
    }
    if (best) { p.blk = best; blockAI(p, dt); } else goTo(p, c.x + (p.x - c.x) * 0.5, c.y + 6, 0.8);
    return;
  }
  if (p.wps) return runRoute(p, dt);
  p.dx = p.dy = 0;
}
function runRoute(p) {
  if (p.wp >= p.wps.length) {
    if (p.stopEnd) {
      // settle and face the QB
      const qb = PL.O.QB;
      p.dx *= 0.8; p.dy *= 0.8; p.look = qb;
      return;
    }
    const last = p.wps[p.wps.length - 1], prev = p.wps.length > 1 ? p.wps[p.wps.length - 2] : [p.x0, p.y0];
    const dx = last[0] - prev[0], dy = last[1] - prev[1], l = hyp(dx, dy) || 1;
    p.dx = dx / l; p.dy = dy / l;
    if (p.y > 118 || p.x < 1 || p.x > FW - 1) { p.dx = 0; p.dy = 0; }
    return;
  }
  const [x, y] = p.wps[p.wp];
  const rte = p.a.RTE || 60;
  goTo(p, x, y, 1, 0.2);
  if (hyp(x - p.x, y - p.y) < 0.6 + (99 - rte) * 0.006) p.wp++;
}
function autoSwitch() {
  if (D.side !== 'def' || E.auto || !user) return;
  const c = carrier(); if (!c) return;
  let best = null, bd = 99;
  for (const d of defs()) { if (d.stun > 0 || d.eng) continue; const dd = dist(d, c); if (dd < bd) { bd = dd; best = d; } }
  if (best && best !== user && dist(user, c) > bd + 4) { user = best; floatText('Switched', best.x, best.y, '#4cc9f0'); }
}
function handoff() {
  PL.handed = true;
  ball.holder = PL.runner; ball.state = 'held';
  if (D.side === 'off') user = PL.runner; else autoSwitch();
  setControls();
}
function blockAI(p, dt) {
  const t = p.blk;
  if (!t || t.stun > 0) { p.blk = null; p.dx *= 0.8; p.dy *= 0.8; return; }
  if (t.immune > 0 && t.immuneTo === p) { goTo(p, t.x, t.y, 0.9, 0.3); p.look = t; return; }
  if (t.eng === p) { p.dx = p.dy = 0; return; }
  const prot = carrier() || PL.O.QB;
  const ux = prot.x - t.x, uy = prot.y - t.y, ul = hyp(ux, uy) || 1;
  const k = p.stalk ? 1.2 : 0.9;
  goTo(p, t.x + ux / ul * k, t.y + uy / ul * k, 1, 0.4);
  p.look = t;
}
function aiCarrier(p, dt) {
  if (p.role === 'QB' && !PL.isRun && !PL.thrown && !PL.qbRun) return aiQB(p, dt);
  const isUs = p.side === 'O' && D.side === 'off';
  // candidate headings
  let best = null, bs = -1e9;
  const ds = defs().filter(d => d.stun <= 0);
  for (let a = -80; a <= 80; a += 20) {
    const r = a * Math.PI / 180;
    const hx = Math.sin(r), hy = Math.cos(r);
    const qx = p.x + hx * 3.5, qy = p.y + hy * 3.5;
    let danger = 0;
    for (const d of ds) {
      const dd = hyp(d.x - qx, d.y - qy);
      if (dd < 9) danger += (d.eng ? 0.35 : 1) / Math.pow(dd + 0.4, 1.4);
    }
    let sc = hy * 1.0 - danger * 3.2;
    if (qx < 1.5 || qx > FW - 1.5) sc -= 2;
    if (PL.isRun && !PL.pastLos && p.y < PL.los + 1) sc -= Math.abs(qx - PL.holeX) * 0.07;
    if (sc > bs) { bs = sc; best = [hx, hy]; }
  }
  if (p.y > PL.los + 1.5) PL.pastLos = true;
  p.dx = p.dx * 0.75 + best[0] * 0.25; p.dy = p.dy * 0.75 + best[1] * 0.25;
  const l = hyp(p.dx, p.dy) || 1; p.dx /= l; p.dy /= l;
  // AI moves (only when the computer runs the ball)
  if (!isUs || E.auto) {
    const near = ds.find(d => !d.eng && dist(d, p) < 1.7 && (d.y - p.y) > -0.5);
    if (near && p.mvCool <= 0) {
      if (Math.random() < 0.2 + p.a.AGI / 450) doMove(p, Math.random() < 0.5 ? 'juke' : p.a.STR > 70 && Math.random() < 0.5 ? 'truck' : 'spin', near.x > p.x ? -1 : 1);
      else p.mvCool = 1.1;
    }
  }
}
function aiQB(p, dt) {
  const t = PL.t;
  const dropT = PL.off.drop >= 5 ? 1.0 : 0.55;
  const press = nearestDefDist(p);
  if (t < dropT) { goTo(p, p.x0, PL.los - PL.dropDepth, 1, 0.5); return; }
  // step up / slide away from pressure
  const rush = nearestDef(p);
  if (rush && press < 3) goTo(p, p.x + (p.x - rush.x) * 0.6, p.y + 0.4, 0.5); else { p.dx *= 0.85; p.dy *= 0.85; }
  if (D.side === 'off' && !E.auto) return; // the person throws
  if (t < PL.readT) return;
  let best = null, bs = -9;
  for (const r of PL.elig) {
    if (r.stun > 0) continue;
    const o = openness(r);
    const depth = r.y - PL.los;
    let sc = o + (r.y >= D.firstY ? 1.0 : 0) + Math.min(depth, 25) * 0.05 - (dist(r, p) > 35 ? 2 : 0);
    if (r.wp < 1 && !r.stopEnd && depth < 3) sc -= 1;
    if (D.clock != null && D.clock < 30 && depth < 5) sc -= 1;
    if (sc > bs) { bs = sc; best = r; }
  }
  const diff = GM.mode === 'game' ? G.S.opts.diff : 1;
  const thresh = (t < 2.0 ? 3.0 : t < 2.9 ? 2.2 : 1.5) - diff * 0.15;
  if (best && (bs > thresh || (press < 2.2 && bs > 1.2))) return throwTo(best);
  if (t > 4.0 || (press < 1.6 && Math.random() < dt * 1.2)) {
    if (best && bs > 0.9) return throwTo(best);
    PL.qbRun = true;
  }
}
function openness(r) {
  let m = 9;
  const rx = r.x + r.vx * 0.35, ry = r.y + r.vy * 0.35;
  for (const d of defs()) {
    if (d.stun > 0 || d.eng) continue;
    m = Math.min(m, hyp(d.x + d.vx * 0.35 - rx, d.y + d.vy * 0.35 - ry));
  }
  return m;
}
function nearestDef(p) { let b = null, bd = 99; for (const d of defs()) { if (d.stun > 0 || d.eng) continue; const dd = dist(d, p); if (dd < bd) { bd = dd; b = d; } } return b; }
function nearestDefDist(p) { const d = nearestDef(p); return d ? dist(d, p) : 99; }

/* defense AI */
function thinkD(p, dt) {
  if (PL.ret) return retThinkD(p, dt);
  const c = carrier();
  const qb = PL.O.QB;
  const runRead = PL.isRun && (PL.handed || PL.off.toss) && PL.t > 0.25 + (99 - p.a.AWR) * 0.006;
  const chase = c && (c !== qb || PL.qbRun || (PL.isRun && PL.off.sneak));
  if (p.eng) { // engaged: keep pushing toward the target
    const tg = chase ? c : qb;
    goTo(p, tg.x, tg.y, 1, 0.1);
    return;
  }
  if (chase && (runRead || !PL.isRun || PL.t > 0.9 || p.assign === 'rush' || p.assign === 'blitz' || dist(p, c) < 5)) return pursue(p, c);
  if (ball.state === 'air') {
    const reactT = 0.18 + (99 - p.a.AWR) * 0.006;
    const dl = hyp(ball.tx - p.x, ball.ty - p.y);
    if (PL.tSinceThrow > reactT && dl < 13) {
      const tl = Math.max(0.05, ball.T - ball.t);
      goTo(p, ball.tx, ball.ty, 1, 0.2);
      p.look = ball;
      if (dl / tl > p.spd * 1.3) { /* can't get there; still try */ }
      return;
    }
  }
  if (PL.isRun && !PL.handed && (p.assign === 'rush' || p.assign === 'blitz')) return pursue(p, PL.runner);
  const a = p.assign;
  if (a === 'rush' || a === 'blitz') {
    const tg = c || qb;
    let tx = tg.x, ty = tg.y;
    if (p.role === 'LE') tx -= 1.2; if (p.role === 'RE') tx += 1.2;
    goTo(p, tx, ty, 1, 0.1);
    p.look = tg;
    return;
  }
  if (a === 'spy') { goTo(p, qb.x, PL.los + 5, 0.7); p.look = qb; return; }
  if (p.man) return manCover(p, p.man, dt);
  if (p.zone) return zoneCover(p, dt);
  p.dx = p.dy = 0;
}
function pursue(p, c) {
  const d = dist(p, c);
  const lead = G.clamp(d / p.spd, 0, 1.1) * 0.85;
  let tx = c.x + c.vx * lead, ty = c.y + c.vy * lead;
  // take an angle toward the goal line the runner is attacking
  if (p.y < c.y - 1) ty += 0.5;
  goTo(p, tx, ty, 1, 0.05);
  p.look = c;
  p.pur = 1;
}
function manCover(p, r, dt) {
  p.react -= dt;
  if (!p.smp || p.react <= 0) {
    p.smp = {x: r.x, y: r.y, vx: r.vx, vy: r.vy};
    p.react = 0.07 + (99 - Math.max(p.a.COV, 40)) * 0.004;
  }
  const s = p.smp;
  const cushion = p.role === 'CB1' || p.role === 'CB2' ? 1.0 : 0.8;
  const tx = s.x + s.vx * 0.35 + (r.x < PL.bx ? 0.3 : -0.3), ty = s.y + s.vy * 0.35 + cushion;
  goTo(p, tx, Math.min(ty, 119.5), 1, 0.4);
  p.look = PL.O.QB;
}
function zoneCover(p, dt) {
  const z = G.ZONES[p.zone];
  const ax = G.clamp(PL.bx + z[0], 1.5, FW - 1.5);
  let ay = Math.min(PL.los + z[1], 119.4);
  const deep = z[1] >= 15;
  // find a threat
  let thr = null, td = deep ? 11 : 8;
  for (const r of PL.elig) {
    if (deep && r.y < PL.los + 9) continue;
    const dd = hyp(r.x - ax, (r.y - ay) * (deep ? 0.6 : 1));
    if (dd < td) { td = dd; thr = r; }
  }
  if (deep) for (const r of PL.elig) if (r.y > ay - 3 && Math.abs(r.x - ax) < 10) ay = Math.min(119.4, Math.max(ay, r.y + 2.5));
  let tx = ax, ty = ay;
  if (thr) {
    const k = 0.55 + p.a.COV * 0.003;
    tx = ax + (thr.x + thr.vx * 0.3 - ax) * k;
    ty = ay + (thr.y + thr.vy * 0.3 + (deep ? 2 : 0.8) - ay) * k;
  }
  goTo(p, tx, Math.min(ty, 119.5), PL.t < 0.8 ? 0.85 : 1, 0.6);
  p.look = PL.O.QB;
}

/* blocking engine */
function blocks(dt) {
  const pass = !PL.isRun;
  for (const b of offs()) {
    const t = b.blk;
    if (!t || b.stun > 0 || t.stun > 0) continue;
    if (t.immune > 0 && t.immuneTo === b) continue;
    if (t.eng === b) continue;
    const d = dist(b, t);
    if (d < 1.15) {
      if (!t.eng) { t.eng = b; t.helpers = 0; G.sfx && Math.random() < 0.3 && G.sfx('thud'); }
      else if (t.eng !== b) t.helpers = 1;
    }
  }
  for (const d of defs()) {
    const b = d.eng;
    if (!b) continue;
    if (b.stun > 0 || b.blk !== d) { d.eng = null; d.helpers = 0; continue; }
    const rush = pass && !carrier()?.side === 'O' ? Math.max(d.a.PRS, d.a.BSH) : (pass ? Math.max(d.a.PRS, d.a.BSH) : d.a.BSH);
    const edge = rush - b.a.BLK;
    const field = !isOL(b) && b.role !== 'TE' && !PL.ret;
    d.engMul = G.clamp(0.06 + edge * 0.003, 0.02, 0.2) * (d.helpers ? 0.5 : 1) + (field ? 0.25 : 0);
    let rate = G.clamp(0.07 + edge * 0.004, 0.02, 0.35) * (d.helpers ? 0.35 : 1) * (field ? 4 : 1);
    if (pass && carrier() && carrier().role === 'QB' && PL.t > 3) rate *= 1.5;
    if (!pass) rate *= PL.ret ? 0.8 : GM.mode === 'game' && D.side === 'off' ? 1.15 : 0.85;
    // ball carrier nearby: defenders fight harder to get off
    const c = carrier();
    if (c && c.role !== 'QB' && dist(d, c) < 2.5) rate *= 1.8;
    if (Math.random() < rate * dt) {
      d.eng = null; d.immune = 0.9; d.immuneTo = b; d.helpers = 0;
      b.stun = 0.25; if (field) b.blk = null;
    }
  }
}
function separate() {
  for (let i = 0; i < players.length; i++) {
    const a = players[i];
    if (a.down) continue;
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j];
      if (b.down || a.eng === b || b.eng === a) continue;
      const c = carrier();
      if ((a === c || b === c) && a.side !== b.side) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy);
      if (d > 0.01 && d < 0.75) {
        const push = (0.75 - d) * 0.5;
        a.x -= dx / d * push; a.y -= dy / d * push; b.x += dx / d * push; b.y += dy / d * push;
      }
    }
  }
}

/* moves */
function doMove(p, k, side) {
  if (p.mvCool > 0) return;
  p.mv = {k, t: k === 'spin' ? 0.5 : k === 'juke' ? 0.38 : 0.6};
  p.mvCool = k === 'spin' ? 1.0 : k === 'truck' ? 1.5 : 0.85;
  if (k === 'juke') {
    const s = side || (inp.jx * cam.dir > 0 ? 1 : inp.jx * cam.dir < 0 ? -1 : (Math.random() < 0.5 ? 1 : -1));
    p.vx = s * (5 + p.a.AGI * 0.04); p.vy *= 0.6;
  }
  if (k === 'spin') { p.spinFx = 0.5; }
  floatText(k === 'juke' ? 'Juke' : k === 'spin' ? 'Spin' : 'Truck', p.x, p.y, '#ffd23f');
  G.sfx && G.sfx('whoosh');
}

/* passing */
function throwTo(r) {
  const qb = PL.O.QB;
  if (!canThrow()) return;
  PL.thrown = true; PL.tSinceThrow = 0;
  const a = qb.a;
  const speed = 16 + a.THP / 99 * 10;
  let tx = r.x, ty = r.y, T = 0.5;
  for (let i = 0; i < 3; i++) {
    const d = hyp(tx - qb.x, ty - qb.y);
    T = d / speed + 0.12 + d * 0.006;
    const settle = r.wp >= (r.wps ? r.wps.length : 0) && r.stopEnd;
    tx = r.x + (settle ? 0 : r.vx * T); ty = r.y + (settle ? -0.4 : r.vy * T);
  }
  const d = hyp(tx - qb.x, ty - qb.y);
  const press = nearestDefDist(qb) < 1.8 ? 1 : 0;
  const run = hyp(qb.vx, qb.vy) / 8;
  const err = (1 - a.ACC / 108) * d * 0.075 + press * 0.9 + run * 0.6;
  const ang = Math.random() * Math.PI * 2, mag = err * Math.sqrt(Math.random());
  tx += Math.cos(ang) * mag; ty += Math.sin(ang) * mag;
  ty = Math.min(ty, 121);
  ball.state = 'air'; ball.holder = null; ball.target = r; ball.batTry = false;
  ball.from = {x: qb.x, y: qb.y}; ball.tx = tx; ball.ty = ty; ball.t = 0; ball.T = T;
  ball.apex = 1.0 + d * 0.085; ball.x = qb.x; ball.y = qb.y; ball.z = 2; ball.trail = [];
  G.sfx && G.sfx('throw');
  setControls();
}
function pushTrail() {
  const tr = ball.trail || (ball.trail = []);
  tr.push({x: ball.x, y: ball.y, z: ball.z});
  if (tr.length > 12) tr.shift();
}
function updateBall(dt) {
  if (!ball) return;
  if (PL && PL.ret && ball.state !== 'held' && ball.state !== 'loose') return retBall(dt);
  if (ball.state === 'held' && ball.holder) { ball.x = ball.holder.x; ball.y = ball.holder.y; ball.z = 1.1; return; }
  if (ball.state === 'pitch') {
    ball.t += dt;
    const r = ball.target, k = Math.min(1, ball.t / ball.T);
    ball.x = ball.from.x + (r.x - ball.from.x) * k; ball.y = ball.from.y + (r.y - ball.from.y) * k; ball.z = 1.2 + Math.sin(k * Math.PI) * 0.8;
    if (k >= 1) { ball.state = 'held'; ball.holder = r; PL.handed = true; if (D.side === 'off') user = r; else autoSwitch(); setControls(); }
    return;
  }
  if (ball.state === 'air') {
    ball.t += dt; PL.tSinceThrow += dt;
    if (!ball.batTry && ball.t < 0.22 && user && user.side === 'D' && user.swat > 0 && user.stun <= 0 && DGROUP(user.role) === 'dl' && hyp(user.x - ball.from.x, user.y - ball.from.y) < 2.6) {
      ball.batTry = true;
      if (Math.random() < G.clamp(0.55 + (user.a.PRS - 70) * 0.005, 0.35, 0.8)) {
        floatText('Batted down', user.x, user.y, '#4cc9f0'); G.sfx && G.sfx('thud');
        return endPlay('inc', PL.los, 'Batted at the line');
      }
    }
    const k = Math.min(1, ball.t / ball.T);
    ball.x = ball.from.x + (ball.tx - ball.from.x) * k;
    ball.y = ball.from.y + (ball.ty - ball.from.y) * k;
    ball.z = 2 + (1.3 - 2) * k + 4 * ball.apex * k * (1 - k);
    ball.spin = (ball.spin || 0) + dt * 2;
    pushTrail();
    if (k >= 1) resolveCatch();
  }
  if (ball.state === 'loose') {
    ball.t += dt;
    ball.z = Math.max(0, ball.z - dt * 6);
  }
}
function resolveCatch() {
  const bx = ball.tx, by = ball.ty;
  const oob = bx < 0 || bx > FW || by > 120;
  const ug = user && user.side === 'D' && user.stun <= 0 ? user : null;
  // Pick: the defensive back jumps the route
  if (ug && ug.pick > 0 && !oob) {
    const du = hyp(ug.x - bx, ug.y - by);
    if (du < 3.0) {
      ug.pick = 0;
      const tr = ball.target && !ball.target.down ? hyp(ball.target.x - bx, ball.target.y - by) : 3;
      const pPick = G.clamp(0.34 + ug.a.CTH * 0.004 + ug.a.COV * 0.002 - du * 0.13 - Math.max(0, 1.2 - tr) * 0.12, 0.1, 0.85);
      if (Math.random() < pPick) {
        ug.look = null; PL.int = ug;
        floatText('Picked off!', ug.x, ug.y, '#4cc9f0'); shake = 4;
        G.sfx && G.sfx('cheer');
        return endPlay('int', PL.los, 'Picked off');
      }
      ug.stun = 0.7; ug.down = Math.random() < 0.5;
      floatText('Missed it', ug.x, ug.y, '#ffd23f');
    }
  }
  let rec = null, rd = 1.7, df = null, dd = 1.7;
  for (const p of players) {
    if (p.stun > 0 || p.down) continue;
    const d = hyp(p.x - bx, p.y - by);
    if (p.side === 'O' && p.role !== 'QB' && !isOL(p) && d < rd) { rd = d; rec = p; }
    if (p.side === 'D' && !p.eng && d < dd) { dd = d; df = p; }
  }
  let swat = 0;
  if (df && df === user && user.swat > 0) swat = 1;
  if (user && user.side === 'D' && user.swat > 0 && user.stun <= 0 && hyp(user.x - bx, user.y - by) < 2.3) { df = user; dd = Math.min(dd, hyp(user.x - bx, user.y - by)); swat = 1; }
  // Big Hit as the ball arrives can jar it loose
  let jar = null;
  if (ug && ug.stun <= 0 && ug.hitT > 0 && rec && (dist(ug, rec) < 2.2 || (rec === ball.target && ug.hitMin < 1.6))) { jar = ug; ug.hitWhiff = false; ug.hitT = 0; }
  if (oob) { if (rec) floatText('Out of bounds', bx, by); return endPlay('inc', PL.los, 'Incomplete'); }
  if (!rec && !df) return endPlay('inc', PL.los, 'Incomplete');
  let pCatch = rec ? G.clamp(0.66 + rec.a.CTH * 0.004 - rd * 0.12, 0.2, 0.97) : 0;
  let pInt = 0;
  if (df) {
    const contest = G.clamp((1.7 - dd) / 1.7, 0, 1) * (0.4 + df.a.COV * 0.004) + swat * 0.3;
    pCatch *= (1 - Math.min(0.85, contest * 0.65));
    if (!rec || dd < rd - 0.25) pInt = G.clamp(0.1 + df.a.CTH * 0.0045 - dd * 0.1, 0.04, 0.6) * (swat ? 0.55 : 1);
    else pInt = contest * 0.06;
  }
  if (jar) pCatch *= G.clamp(0.55 - (jar.a.STR - rec.a.CTH) * 0.004, 0.25, 0.7);
  const r1 = Math.random();
  if (r1 < pInt) {
    df.look = null;
    PL.int = df;
    G.sfx && G.sfx(D.side === 'off' ? 'boo' : 'cheer');
    return endPlay('int', PL.los, 'Intercepted');
  }
  if (rec && Math.random() < pCatch) {
    ball.state = 'held'; ball.holder = rec;
    PL.caught = true; PL.catchY = rec.y; PL.catchAt = PL.t;
    rec.wps = null;
    if (D.side === 'off') user = rec; else autoSwitch();
    G.sfx && G.sfx('catch');
    if (rec.y >= 110) return endPlay('td', 110);
    floatText('Catch', rec.x, rec.y, '#fff');
    setControls();
    return;
  }
  if (jar) {
    rec.stun = 1.4; rec.down = true; jar.stun = 0.8; jar.down = Math.random() < 0.5;
    shake = 7; vibrate(30); turf(rec.x, rec.y, 16, 5);
    floatText('Jarred loose', rec.x, rec.y, '#ff8a5b'); G.sfx && G.sfx('hit');
    return endPlay('inc', PL.los, 'Big hit, jarred loose');
  }
  endPlay('inc', PL.los, df && dd < 1.4 ? (swat ? 'Swatted away' : 'Broken up') : 'Incomplete');
}

/* contact & tackling */
function contacts(dt) {
  const c = carrier();
  if (!c) return;
  if (PL.isRun && !PL.handed && c.role === 'QB' && !PL.off.sneak) {
    // defenders can blow up the mesh
  }
  const nearby = defs().filter(d => d.stun <= 0 && dist(d, c) < 1.6).length;
  for (const d of defs()) {
    if (d.stun > 0 || d.cool > 0) continue;
    const dd = dist(d, c);
    const hit = d.hitT > 0 && d === user;
    const reach = d.dive > 0 ? 2.1 : hit ? 1.9 : 1.05;
    if (dd > reach) continue;
    if (d.eng && dd > 0.6) continue;
    d.cool = 0.5;
    const ca = c.a;
    let p = 0.68 + (d.a.TAK - ca.BTK) * 0.01;
    if (c.role === 'QB' && !PL.qbRun && !PL.isRun) p += 0.2;
    if (c.mv && c.mv.k === 'juke') p -= 0.36 * (0.5 + ca.AGI / 200);
    if (c.mv && c.mv.k === 'spin') p -= 0.32 * (0.5 + ca.AGI / 200);
    // Truck pays off mainly when the runner is clearly stronger than the tackler
    if (c.mv && c.mv.k === 'truck') p -= 0.16 * G.clamp((ca.STR - d.a.STR + 12) / 32, 0.1, 1);
    if (d.eng) p -= 0.25;
    if (d.dive > 0) p += 0.12;
    if (PL.ret) p -= PL.ret.type === 'punt' ? 0.18 : 0.12;
    if (hit) {
      // a committed hit: jukes and spins fool him less, and he counts as close even at full reach
      p += 0.12 + (d.a.STR - ca.STR) * 0.004; d.hitWhiff = false; d.hitT = 0;
      if (c.mv && c.mv.k !== 'truck') p += (c.mv.k === 'juke' ? 0.18 : 0.16) * (0.5 + ca.AGI / 200);
      if (nearby === 0) p += 0.14;
    }
    p += (nearby - 1) * 0.14;
    const diffAI = GM.mode === 'game' && c.side === 'O' && D.side === 'off' ? [-0.05, 0.05, 0.09][G.S.opts.diff] : 0;
    p += diffAI;
    p = G.clamp(p, 0.08, 0.97);
    if (Math.random() < p) {
      c.stun = 9; c.down = true; d.stun = 1.2; d.down = Math.random() < 0.5;
      G.sfx && G.sfx('hit');
      const big = hyp(c.vx, c.vy) + hyp(d.vx, d.vy) > 11 || d.dive > 0;
      turf(c.x, c.y, big ? 18 : 10, big ? 5 : 3.5);
      if (big) { shake = 7; floatText('Big hit', c.x, c.y, '#ff8a5b'); }
      vibrate(30);
      // a Big Hit right as the receiver catches it knocks the ball out
      if (hit && PL.caught && c === ball.holder && PL.t - (PL.catchAt || 0) < 0.45 && Math.random() < 0.55) {
        floatText('Jarred loose', c.x, c.y, '#ff8a5b');
        return endPlay('inc', PL.los, 'Big hit, jarred loose');
      }
      if (hit && Math.random() < G.clamp(0.22 + (d.a.STR - ca.BTK) * 0.004, 0.1, 0.4)) {
        shake = 9; floatText('Fumble!', c.x, c.y, '#ff5a5a');
        if (Math.random() < 0.7) { PL.int = d; G.sfx && G.sfx('cheer'); return endPlay('int', c.y, 'Fumble! Your defense recovers'); }
        floatText('They recover', c.x, c.y + 1, '#ffd23f');
      }
      const sack = c.role === 'QB' && !PL.isRun && !PL.thrown && !PL.qbRun;
      const fwd = c.vy > 0 ? Math.min(0.8, c.vy * 0.12) : 0;
      return endPlay(sack ? 'sack' : 'tackle', Math.max(c.y + fwd, PL.isRun || PL.caught || PL.qbRun ? c.y : -99), sack ? 'Sacked' : null, d);
    }
    // broken tackle
    d.stun = hit ? 1.6 : d.dive > 0 ? 1.3 : 0.6; d.down = hit || d.dive > 0 || Math.random() < 0.4;
    if (hit) floatText('Bounced off', d.x, d.y, '#ffd23f');
    c.slow = c.mv && c.mv.k === 'truck' ? 0.45 : 0.18;
    floatText('Broken tackle', c.x, c.y, '#ffd23f');
    turf(c.x, c.y, 8, 3);
    G.sfx && G.sfx('whoosh');
  }
}

/* ---------------- end of play ---------------- */
function endPlay(kind, spotY, label, tackler) {
  if (phase !== 'live') return;
  phase = 'post';
  ball.state = ball.state === 'air' ? 'loose' : ball.state;
  for (const p of players) if (p !== carrier()) { p.dx *= 0.3; p.dy *= 0.3; }
  D.plays++;
  const st = D.stat;
  const los = D.los;
  let msg = label || '', tone = '';
  let gain = 0;
  let over = null;
  G.sfx && G.sfx('whistle');
  if (PL.ret) return endReturn(kind, spotY);
  if (D.tryPlay) {
    const good = kind === 'td', mine = D.side === 'off';
    D.tryPlay = false;
    banner(good ? 'Two-point try is good' : 'Two-point try fails', 1.8, good === mine ? 'good' : 'bad');
    if (good && mine) celebrate([GM.us.team.c1, GM.us.team.c2, '#ffffff', '#ffd23f']);
    G.sfx && G.sfx(good === mine ? 'cheer' : 'boo');
    setHUD(); setControls();
    later(1.9, () => endDrive('td', {pts: good ? 2 : 0, text: good ? ', two-point try good' : ', two-point try failed'}));
    return;
  }
  if (kind === 'td') {
    gain = 110 - los; st.td = true; over = 'td';
    msg = 'Touchdown'; tone = D.side === 'off' ? 'good' : 'bad';
    if (D.side === 'off') { celebrate([GM.us.team.c1, GM.us.team.c2, '#ffffff', '#ffd23f']); shake = 4; }
    G.sfx && G.sfx(D.side === 'off' ? 'cheer' : 'boo');
  } else if (kind === 'int') {
    over = 'int'; st.ints++; tone = D.side === 'off' ? 'bad' : 'good';
  } else if (kind === 'inc') {
    tone = D.side === 'off' ? 'meh' : 'good';
  } else {
    const spot = G.clamp(spotY, 0.5, 110);
    gain = spot - los;
    if (spot <= 10) { over = 'safety'; msg = 'Safety'; tone = D.side === 'off' ? 'bad' : 'good'; }
    else {
      if (!msg) msg = kind === 'oob' ? (gain >= 0 ? 'Out of bounds, +' + Math.round(gain) : 'Out of bounds, ' + Math.round(gain)) : gain >= 0.5 ? 'Gain of ' + Math.round(gain) : gain <= -0.5 ? 'Loss of ' + Math.round(-gain) : 'No gain';
      if (kind === 'sack') msg = 'Sacked, loss of ' + Math.max(1, Math.round(-gain));
      D.los = spot;
    }
  }
  if (kind !== 'int' && kind !== 'inc') {
    st.maxGain = Math.max(st.maxGain, gain);
    if (PL.caught) st.maxPass = Math.max(st.maxPass, gain);
    if (PL.isRun) st.maxRun = Math.max(st.maxRun, gain);
  }
  if (!over && kind !== 'inc') {
    if (D.los >= D.firstY) {
      st.firsts++;
      D.down = 1; D.togo = Math.min(10, 110 - D.los); D.firstY = D.los + D.togo; D.goal = D.firstY >= 110;
      msg += ' · First down'; tone = tone || (D.side === 'off' ? 'good' : 'bad');
    } else { D.down++; D.togo = D.firstY - D.los; }
  } else if (kind === 'inc') { D.down++; }
  if (!over && D.down > 4) { over = 'downs'; msg += ' · Turnover on downs'; tone = D.side === 'off' ? 'bad' : 'good'; }
  // clock runoff for clocked drives
  if (D.clock != null && kind === 'tackle' || D.clock != null && kind === 'sack') D.clock = Math.max(0, D.clock - 6);
  if (!over && D.clock != null && D.clock <= 0) over = 'clock';
  if (!over && D.maxPlays && D.plays >= D.maxPlays) over = 'plays';
  // stats for the season
  if (kind === 'td' && D.side === 'off') GM.stats.tds++;
  (E.log = E.log || []).push({side: D.side, kind, gain: Math.round(gain), type: PL.off.type, off: PL.off.id, def: PL.def.id, caught: !!PL.caught, t: +PL.t.toFixed(1)});
  banner(msg || kind, 1.7, tone);
  setHUD(); setControls();
  // event goals can end the drive early
  const evRes = GM.mode === 'event' ? eventCheck(over) : null;
  later(1.8, () => {
    if (evRes) return finishEvent(evRes.win, evRes.stars, evRes.msg);
    if (over) return endDrive(over);
    openCall();
  });
}
/* challenge stars: every 3-star target is reachable, and the challenge card says what it is */
const parPlays = ev => Math.max(2, Math.round((100 - ev.on) / 15));
// timed drives: about 10 yards and 12 seconds a play is a 3-star pace
const clockStars = ev => {
  const plays = Math.ceil((100 - ev.on) / 10);
  const three = Math.round(G.clamp(ev.clock - plays * 12, ev.clock * 0.12, ev.stars ? ev.stars[2] : ev.clock));
  return [0, Math.round(three / 2), three];
};
const bigPlay = (n, k) => Math.ceil(n * k);
const fmtClk = s => Math.floor(s / 60) + ':' + String(Math.round(s) % 60).padStart(2, '0');
E.starGoal = ev => {
  const g = ev.goal || '';
  if (ev.side === 'kick') return 'Split the uprights near the middle.';
  if (g === 'td') return ev.clock ? `Score with ${fmtClk(clockStars(ev)[2])} or more left.` : `Score in ${parPlays(ev)} plays or fewer.`;
  if (g === 'first') return `Gain ${(ev.togo || 10) + 6}+ yards on the conversion, or score.`;
  if (g.startsWith('yards:') || g.startsWith('pass:')) return `Gain ${bigPlay(+g.split(':')[1], 1.3)}+ yards on one ${g.startsWith('pass') ? 'catch' : ev.runOnly ? 'carry' : 'play'}.`;
  if (g === 'nofirst') return 'Allow 4 yards or fewer in all, or force a turnover.';
  if (g === 'notd' || g === 'nopts') return 'Stop them on downs or force a turnover.';
  return '';
};
function eventCheck(over) {
  const ev = GM.ev, st = D.stat, g = ev.goal;
  if (ev.side === 'off') {
    if (g === 'td') {
      if (st.td) {
        let s;
        if (ev.clock) { const cs = clockStars(ev); s = D.clock >= cs[2] ? 3 : D.clock >= cs[1] ? 2 : 1; }
        else { const par = parPlays(ev); s = D.plays <= par ? 3 : D.plays <= par + 2 ? 2 : 1; }
        return {win: true, stars: s, msg: 'Touchdown'};
      }
      if (over) return {win: false, msg: overMsg(over)}; return null;
    }
    if (g === 'first') { const tg = ev.togo || 10; if (st.firsts > 0 || st.td) return {win: true, stars: st.td || st.maxGain >= tg + 6 ? 3 : st.maxGain >= tg + 2 ? 2 : 1, msg: 'Converted'}; if (over || D.down > ev.down + (ev.down >= 3 ? 1 : 3)) return {win: false, msg: 'Short of the sticks'}; return null; }
    if (g.startsWith('yards:') || g.startsWith('pass:')) {
      const n = +g.split(':')[1];
      const v = g.startsWith('pass') ? st.maxPass : st.maxGain;
      if (v >= n) return {win: true, stars: v >= bigPlay(n, 1.3) ? 3 : v >= bigPlay(n, 1.15) ? 2 : 1, msg: 'Goal reached'};
      if (over) return {win: false, msg: overMsg(over)};
      return null;
    }
  } else {
    if (g === 'nofirst') { if (st.firsts > 0 || st.td) return {win: false, msg: 'They moved the chains'}; if (over) { const tot = D.los - (D.los0 || D.los); return {win: true, stars: over === 'int' || tot <= 4 ? 3 : tot <= 7 ? 2 : 1, msg: 'Held'}; } return null; }
    if (g === 'notd') { if (st.td) return {win: false, msg: 'They scored'}; if (over) return {win: true, stars: over === 'int' || over === 'downs' ? 3 : 2, msg: 'Stand made'}; return null; }
    if (g === 'nopts') { if (st.td) return {win: false, msg: 'They scored'}; if (over) return {win: true, stars: over === 'int' || over === 'downs' ? 3 : 2, msg: 'Stopped'}; return null; }
  }
  return over ? {win: false, msg: overMsg(over)} : null;
}
const overMsg = o => ({int: 'Intercepted', downs: 'Turnover on downs', clock: 'Out of time', plays: 'Out of plays', safety: 'Safety', punt: 'Punted', fgmiss: 'Missed field goal', fg: 'Settled for a field goal'})[o] || 'Drive over';

function endDrive(res, tryRes) {
  // res: td | fg | fgmiss | punt | int | downs | safety | clock | plays
  if (GM.mode === 'event') {
    const e = eventCheck(res === 'fg' ? 'fg' : res) || {win: false, msg: overMsg(res)};
    if (GM.ev.side === 'def' && res === 'fg') { const ok = GM.ev.goal === 'notd'; return finishEvent(ok, ok ? 1 : 0, ok ? 'Held them to a field goal' : 'They kicked a field goal'); }
    return finishEvent(e.win, e.stars, e.msg);
  }
  const off = D.side === 'off';
  if (res === 'td' && !tryRes) return conversion(off);
  let pts = 0, text = '', shown = 0;
  if (res === 'td') { pts = tryRes.pts; shown = 6 + tryRes.pts; text = (D.retTD || 'Touchdown') + tryRes.text; }
  else if (res === 'fg') { pts = 3; shown = 3; text = 'Field goal'; }
  else if (res === 'safety') { text = 'Safety'; if (off) GM.score.them += 2; else GM.score.us += 2; }
  else text = overMsg(res);
  if (off) GM.score.us += pts; else GM.score.them += pts;
  GM.log.push({side: D.side, res, pts: shown || (res === 'safety' ? 2 : 0)});
  (E.drives = E.drives || []).push({side: D.side, res, start: D.start, plays: D.plays});
  setHUD();
  phase = 'modal';
  const ko = res === 'td' || res === 'fg' ? kickoff(off) : null;
  GM.pendingRet = off ? null : res === 'punt' ? {type: 'punt', los: D.los} : (res === 'td' || res === 'fg') && !ko ? {type: 'ko'} : null;
  const last = GM.seg >= GM.segs.length - 1 && !(GM.score.us === GM.score.them && GM.ot < 1);
  const nextSide = GM.segs[GM.seg + 1];
  const head = `<div class="drv ${shown ? (off ? 'good' : 'bad') : (off ? 'meh' : 'good')}">${off ? 'Your drive' : 'Their drive'}: <b>${G.esc(text)}</b>${shown ? ` (+${shown})` : ''}</div>
    ${scoreLine()}`;
  if (ko && ko.user) {
    modal(`${head}<p class="muted">${ko.last ? 'You still trail and time is running out. An onside kick is your last chance to get the ball back.' : 'Kick off: kick it deep, or try an onside kick to get the ball right back. If they recover it, they start with great field position.'}</p>`,
      ko.last ? [{t: 'Kick deep, end game', cls: 'alt', f: nextSegment}, {t: 'Onside kick', cls: 'go', f: onsideKick}]
        : [{t: 'Onside kick', cls: 'alt', f: onsideKick}, {t: 'Kick deep', cls: 'go', f: nextSegment}]);
    return;
  }
  const after = GM.seg >= GM.segs.length - 1 && !(GM.score.us === GM.score.them && GM.ot < 1);
  const nside = GM.segs[GM.seg + 1];
  modal(`${head}${ko && ko.msg ? `<p class="ko ${ko.rec ? 'bad' : 'good'}">${ko.msg}</p>` : ''}
    <p class="muted">${after ? 'That was the last drive you play.' : !nside ? 'Tied! Overtime is next: one drive each, your offense first.' : `Next: ${nside === 'off' ? 'your offense takes the field' : 'your defense takes the field'}.`}</p>`,
    [{t: after ? 'Final score' : 'Continue', cls: 'go', f: nextSegment}]);
}

/* ---------------- kickoff and punt returns ---------------- */
// You return every kickoff and punt the other team sends your way. Your team runs toward +y.
const RET_KR = ['WR1', 'WR2', 'WR3', 'HB', 'CB1', 'CB2'];
function startReturn(pr) {
  const r = Math.random, isPunt = pr.type === 'punt';
  const us = GM.us, th = GM.them;
  const krKey = RET_KR.slice().sort((a, b) => us.slots[b].a.SPD - us.slots[a].a.SPD)[0];
  let fromY, landY, T, losU = 0;
  if (isPunt) {
    losU = 120 - pr.los;                    // their line of scrimmage, seen from your side
    const len = 38 + (th.slots.K.a.KPW - 70) * 0.15 + (r() * 2 - 1) * 6;
    fromY = losU + 13;
    landY = G.clamp(losU - len, 11 + r() * 5, 100);
    T = 4.2 + r() * 0.6;
  } else {
    fromY = 75; landY = 2 + r() * 15; T = 3.6 + r() * 0.5;
  }
  const landX = G.clamp(CX + (r() * 2 - 1) * (isPunt ? 9 : 7), 6, FW - 6);
  D = {side: 'off', los: landY, down: 1, togo: 10, firstY: 200, plays: 0, maxPlays: null, clock: null, bx: CX, stat: newStat(), lastDef: null, start: 0, goal: false, ret: pr.type};
  players = []; fxs = [];
  const kr = mk('O', isPunt ? 'PR' : 'KR', us.slots[krKey], G.clamp(landX + (r() * 2 - 1) * 4, 4, FW - 4), isPunt ? landY - 3 : 6);
  const blkKeys = ['LOLB', 'MLB', 'ROLB', 'TE', 'SS', 'FS', 'HB', 'WR3', 'CB2', 'LE', 'RE', 'WR2'].filter(k => k !== krKey).slice(0, 10);
  const covKeys = ['LOLB', 'MLB', 'ROLB', 'SS', 'FS', 'CB1', 'CB2', 'TE', 'HB', 'WR3'];
  const blockers = [], cover = [];
  const cx = x => G.clamp(x, 1.5, FW - 1.5);
  if (!isPunt) {
    const spots = [[-18, 63, 30], [-9, 63, 30], [0, 63, 30], [9, 63, 30], [18, 63, 30], [-11, 45, 20], [0, 45, 20], [11, 45, 20], [-5, 25, 10], [5, 25, 10]];
    spots.forEach(([x, y, d], i) => { const p = mk('O', 'B' + i, us.slots[blkKeys[i]], cx(CX + x), y); p.setX = cx(landX + x * 0.7); p.setY = landY + d; blockers.push(p); });
    [-22, -17.5, -13, -8.5, -4, 4, 8.5, 13, 17.5, 22].forEach((x, i) => { const p = mk('D', 'C' + i, th.slots[covKeys[i]], cx(CX + x), fromY + 1); p.lane = x; cover.push(p); });
    const k = mk('D', 'K', th.slots.K, CX - 1.5, fromY + 5); k.lane = 0; cover.push(k);
  } else {
    // coverage: seven on the line, two gunners split wide, a protector and the punter
    const line = [-6, -4, -2, 0, 2, 4, 6].map((x, i) => { const p = mk('D', 'C' + i, th.slots[covKeys[i]], cx(CX + x), losU + 0.9); p.lane = x * 1.6; cover.push(p); return p; });
    const gun = [4, FW - 4].map((x, i) => { const p = mk('D', 'G' + i, th.slots[covKeys[7 + i]], x, losU + 0.9); p.lane = x - CX; cover.push(p); return p; });
    const pp = mk('D', 'C7', th.slots.WR3, CX, losU + 6); pp.lane = 0; cover.push(pp);
    const k = mk('D', 'K', th.slots.K, CX, fromY); k.lane = 0; cover.push(k);
    // return team: six take the line, two jam the gunners, two set up the wall
    [-5, -3, -1, 1, 3, 5].forEach((x, i) => { const p = mk('O', 'B' + i, us.slots[blkKeys[i]], cx(CX + x), losU - 1.1); p.blk = line[i + (i >= 3 ? 1 : 0)]; p.setX = cx(landX + x * 1.8); p.setY = landY + 9; blockers.push(p); });
    gun.forEach((g, i) => { const p = mk('O', 'B' + (6 + i), us.slots[blkKeys[6 + i]], g.x, losU - 1.1); p.blk = g; p.setX = cx(landX + (i ? 8 : -8)); p.setY = landY + 10; blockers.push(p); });
    [-8, 8].forEach((x, i) => { const p = mk('O', 'B' + (8 + i), us.slots[blkKeys[8 + i]], cx(CX + x), losU - 12); p.setX = cx(landX + x * 0.6); p.setY = landY + 5; blockers.push(p); });
  }
  players = [kr, ...blockers, ...cover];
  for (const p of players) { p.x0 = p.x; p.y0 = p.y; }
  PL = {off: {id: 'ret', type: 'ret', name: 'Return'}, def: {id: 'cover'}, flip: false, los: landY, bx: CX, t: 0, elig: [], thrown: false, isRun: true, handed: true, runner: kr,
        holeX: CX, dropDepth: 0, readT: 99, preview: false, O: {QB: kr}, Dd: {}, rushers: [], pa: false, firstY: 200, maxY: 0, pastLos: true, tSinceThrow: 0,
        ret: {type: pr.type, kr, fromY, landY, landX, losU, T, kickAt: isPunt ? 0.95 : 0.5, caught: false, fc: false, tb: false}};
  ball = isPunt ? {state: 'tee', x: CX, y: losU, z: 0.3} : {state: 'tee', x: CX, y: fromY, z: 0.25};
  user = kr;
  cam.dir = 1; cam.vis = cam.tvis = visFor('pre'); cam.y = cam.ty = camFocusY(); cam.x = cam.tx = CX + (landX - CX) * 0.5;
  $('callSheet').hidden = true;
  phase = 'pre';
  banner(isPunt ? 'Punt return' : 'Kickoff return', 1.3);
  setHUD(); setControls();
}
function retSnap() {
  hideTip();
  phase = 'live';
  PL.t = 0;
  const R = PL.ret;
  if (R.type === 'punt') { ball.state = 'snap'; ball.t = 0; G.sfx && G.sfx('snap'); }
  setControls();
}
function retBall(dt) {
  const R = PL.ret;
  if (ball.state === 'snap') {
    ball.t += dt; const k = Math.min(1, ball.t / 0.5);
    ball.x = CX; ball.y = R.losU + (R.fromY - R.losU) * k; ball.z = 0.4 + 0.7 * k;
    if (k >= 1) ball.state = 'tee';
    return;
  }
  if (ball.state === 'tee') {
    if (phase === 'live' && PL.t >= R.kickAt) {
      ball.state = 'kick'; ball.t = 0; ball.T = R.T; ball.from = {x: ball.x, y: ball.y, z: ball.z}; ball.tx = R.landX; ball.ty = R.landY;
      ball.apex = R.type === 'punt' ? 15 : 13; ball.trail = [];
      const cov = defs().filter(d => d.role !== 'K');
      if (R.type === 'ko') assignBlocks(offs().filter(q => q !== R.kr), cov);
      else { const g = cov.filter(d => d.role[0] === 'G'); offs().filter(q => q.role === 'B8' || q.role === 'B9').forEach((q, i) => { q.blk = g[i]; }); }
      G.sfx && G.sfx('kick');
      setControls();
    }
    return;
  }
  if (ball.state === 'kick') {
    ball.t += dt; const k = Math.min(1, ball.t / ball.T);
    ball.x = ball.from.x + (ball.tx - ball.from.x) * k; ball.y = ball.from.y + (ball.ty - ball.from.y) * k;
    ball.z = ball.from.z + (1.2 - ball.from.z) * k + 4 * ball.apex * k * (1 - k);
    ball.spin = (ball.spin || 0) + dt * 7;
    pushTrail();
    if (k >= 1) {
      if (dist(R.kr, ball) < 2) return retCatch();
      ball.state = 'bounce'; ball.t = 0; ball.vx = (Math.random() * 2 - 1) * 2; ball.vy = R.type === 'punt' ? -4 : -2;
    }
    return;
  }
  if (ball.state === 'bounce') {
    ball.t += dt;
    ball.x = G.clamp(ball.x + ball.vx * dt, 1, FW - 1); ball.y = Math.max(1, ball.y + ball.vy * dt); ball.vx *= 0.97; ball.vy *= 0.97;
    ball.z = Math.abs(Math.sin(ball.t * 7)) * 1.2 * Math.exp(-ball.t * 1.5) + 0.15;
    ball.spin = (ball.spin || 0) + dt * 9;
    if (dist(R.kr, ball) < 1.1 || ball.t > 3) retCatch();
  }
}
function retCatch() {
  const R = PL.ret, kr = R.kr;
  if (ball.state === 'bounce') { kr.x = ball.x; kr.y = ball.y; }
  ball.state = 'held'; ball.holder = kr; ball.trail = [];
  R.caught = true; R.catchY = kr.y; R.catchAt = PL.t;
  PL.los = kr.y; PL.maxY = kr.y;
  G.sfx && G.sfx('catch');
  if (E.auto) {
    if (R.type === 'punt' && nearestDefDist(kr) < 3) R.fc = true;
    if (R.type === 'ko' && kr.y < 4) R.tb = true;
  }
  if (R.fc) return endPlay('fc', kr.y);
  if (R.tb && kr.y < 10) return endPlay('tb', kr.y);
  setControls();
}
function retThinkO(p, dt) {
  const R = PL.ret, c = carrier();
  if (p === R.kr) {
    if (ball.state === 'bounce') { goTo(p, ball.x, ball.y, 1, 0.2); return; }
    goTo(p, ball.state === 'kick' ? ball.tx : R.landX, (ball.state === 'kick' ? ball.ty : R.landY) - 0.2, 1, 0.8);
    p.look = {x: ball.x, y: ball.y};
    return;
  }
  if (!c) {
    // before the catch: hold up the cover men near you, otherwise set up the wall
    if (p.blk && p.blk.stun <= 0 && (ball.state === 'kick' || dist(p, p.blk) < 2.5 || (R.type === 'punt' && PL.t < 1.6))) { blockAI(p, dt); return; }
    const near = nearestDef(p);
    if (near && dist(p, near) < 6.5 && near.y > p.y - 1 && !players.some(q => q !== p && q.blk === near && dist(q, near) < dist(p, near))) { p.blk = near; blockAI(p, dt); return; }
    p.blk = null;
    goTo(p, p.setX, p.setY, 0.9, 1.5);
    p.look = {x: p.x + (R.kr.x - p.x) * 0.2, y: p.y + 6};
    return;
  }
  // after the catch: pick up the nearest cover man in front of the returner
  const b = p.blk;
  if (b && b.stun <= 0 && b.y > c.y - 2 && dist(b, c) < 25 && (b.eng === p || dist(p, b) < 10)) { blockAI(p, dt); return; }
  let best = null, bd = 16;
  for (const d of defs()) {
    if (d.stun > 0 || d.eng || d.y < c.y - 2) continue;
    const taken = players.some(q => q !== p && q.blk === d);
    const dd = dist(p, d) + (taken ? 5 : 0) + Math.max(0, dist(d, c) - 8) * 0.35;
    if (dd < bd) { bd = dd; best = d; }
  }
  p.blk = best;
  if (best) blockAI(p, dt); else goTo(p, c.x + (p.x - c.x) * 0.5, c.y + 6, 0.8);
}
function retThinkD(p, dt) {
  const R = PL.ret, c = carrier();
  const tg = c || R.kr;
  if (p.eng) { goTo(p, tg.x, tg.y, 1, 0.1); p.look = tg; return; }
  if (phase === 'pre') { p.dx = p.dy = 0; p.look = R.kr; return; }
  if (c) {
    // the kicker hangs back as the last line
    if (p.role === 'K' && dist(p, c) > 12) { goTo(p, c.x + (CX - c.x) * 0.3, Math.max(c.y + 9, Math.min(p.y, c.y + 22)), 0.85, 1); p.look = c; return; }
    return pursue(p, c);
  }
  if (p.role === 'K') { goTo(p, CX, Math.max(R.landY + 20, p.y - 4), R.type === 'punt' ? 0.4 : 0.7, 1); p.look = R.kr; return; }
  if (R.type === 'ko' && ball.state === 'tee') { goTo(p, p.x, p.y - 3, 0.45, 1); p.look = R.kr; return; }
  // ball in the air: race down the field in your lane and close in around the catch
  const ty = ball.state === 'kick' || ball.state === 'bounce' ? ball.ty : R.landY;
  const far = G.clamp((p.y - ty) / 40, 0.2, 1);
  const lx = G.clamp(R.landX + (p.lane || 0) * 0.65 * far, 1.5, FW - 1.5);
  goTo(p, lx, ty + 2.6 + Math.abs(p.lane || 0) * 0.12, p.role[0] === 'G' ? 0.92 : R.type === 'punt' ? 0.78 : 0.86, 1.2);
  p.look = R.kr;
}
function endReturn(kind, spotY) {
  const R = PL.ret, isPunt = R.type === 'punt';
  const name = isPunt ? 'Punt return' : 'Kickoff return';
  const touchback = isPunt ? 20 : 25;
  let spot, msg, tone = '';
  if (kind === 'td') {
    GM.stats.tds++; D.stat.td = true;
    D.retTD = name + ' touchdown'; D.ret = null;
    (E.returns = E.returns || []).push({type: R.type, catchY: R.catchY, kind: 'td', yds: 110 - R.catchY});
    celebrate([GM.us.team.c1, GM.us.team.c2, '#ffffff', '#ffd23f']); shake = 5;
    G.sfx && G.sfx('cheer');
    banner(name + ' touchdown!', 2.2, 'good');
    setHUD(); setControls();
    later(2.3, () => endDrive('td'));
    return;
  }
  if (kind === 'tb' || (R.catchY < 10 && spotY <= 10)) { spot = 10 + touchback; msg = `Touchback. Ball at your ${touchback}`; }
  else if (kind === 'fc') { spot = Math.max(11, R.catchY); msg = `Fair catch at your ${Math.round(spot - 10)}`; }
  else {
    spot = G.clamp(spotY, 11, 109);
    const yds = Math.round(spot - R.catchY);
    const at = Math.round(spot - 10);
    msg = `Returned ${yds} yard${yds === 1 ? '' : 's'} to ${at === 50 ? 'midfield' : at < 50 ? 'your ' + at : 'their ' + (100 - at)}${kind === 'oob' ? ', out of bounds' : ''}`;
    if (yds >= (isPunt ? 15 : 35)) { tone = 'good'; G.sfx && G.sfx('cheer'); }
  }
  (E.returns = E.returns || []).push({type: R.type, catchY: R.catchY, kind, spot, yds: kind === 'tackle' || kind === 'oob' ? spot - R.catchY : 0});
  banner(msg, 1.8, tone);
  setControls();
  later(1.9, () => beginDrive({side: 'off', on: Math.round(spot - 10), down: 1, togo: 10}));
}

/* ---------------- special teams ---------------- */
const lateGame = () => GM.seg >= GM.segs.length - 2;
const inOvertime = () => GM.ot > 0 && GM.seg >= GM.segs.length - 2;
// after a touchdown: go for two when the margin it leaves says so
const twoChart = lead => [-10, -5, -2, 1, 5].includes(lead);
function conversion(off) {
  if (off) GM.score.us += 6; else GM.score.them += 6;
  setHUD();
  phase = 'modal';
  const lead = off ? GM.score.us - GM.score.them : GM.score.them - GM.score.us;
  if (off) {
    const two = lateGame() && twoChart(lead);
    modal(`<h2 class="win">Touchdown!</h2>${scoreLine()}
      <p>Kick the extra point for 1, or run one play from the 2-yard line for 2.</p>
      ${two ? `<p class="coach-say">★ Coach: go for two. ${lead < 0 ? `You trail by ${-lead}.` : `You lead by ${lead}.`}</p>` : ''}`,
      [{t: 'Go for two', cls: two ? 'go' : 'alt', f: () => startTry('off')}, {t: 'Extra point', cls: two ? 'alt' : 'go', f: () => {
        startKick(33, made => endDrive('td', {pts: made ? 1 : 0, text: made ? ', extra point good' : ', extra point missed'}), 'Extra point');
      }}]);
    return;
  }
  const go2 = !inOvertime() && (lateGame() && twoChart(lead) || Math.random() < 0.04);
  if (!go2) {
    const k = GM.them.slots.K.a;
    const xp = Math.random() < 0.9 + k.KAC * 0.001;
    return endDrive('td', {pts: xp ? 1 : 0, text: xp ? ', extra point good' : ', extra point missed'});
  }
  modal(`<h2>They're going for two</h2>${scoreLine()}<p>One play from your 2-yard line. Stop it and they get nothing.</p>`,
    [{t: 'Defend it', cls: 'go', f: () => startTry('def')}]);
}
function startTry(side) {
  D.tryPlay = true; D.down = 1; D.togo = 2; D.los = 108; D.firstY = 110; D.goal = true;
  D.plays = 0; D.maxPlays = null; D.stat = newStat();
  cam.dir = side === 'off' ? 1 : -1;
  setHUD();
  openCall();
}
// after a score: who kicks off, and does anyone try an onside kick?
function kickoff(off) {
  if (GM.mode !== 'game' || inOvertime()) return null;
  const hasNext = GM.seg < GM.segs.length - 1;
  if (off) {
    if (!hasNext && GM.score.us >= GM.score.them) return null;
    return {user: true, last: !hasNext};
  }
  // they scored: late and still behind, they try one
  if (!(lateGame() && GM.score.them < GM.score.us)) return null;
  const rec = Math.random() < 0.22;
  const r = Math.random;
  if (rec) { GM.segs.splice(GM.seg + 1, 0, 'def'); GM.nextStart = {on: 51 + Math.round(r() * 4)}; }
  else if (hasNext) GM.nextStart = {on: 55 + Math.round(r() * 4)};
  return {rec, msg: rec ? 'They tried an onside kick and got it back! Your defense goes back out.' : `They tried an onside kick. Your team recovered it${hasNext ? ' near midfield.' : '. Game over.'}`};
}
function onsideKick() {
  phase = 'modal';
  const k = GM.us.slots.K.a;
  const period = 1.05 + k.KAC / 250;
  const t0 = performance.now();
  modal(`<h2>Onside kick</h2><p>Tap <b>Kick</b> when the marker is in the green zone. The closer to the middle, the better your chance to recover it.</p>
    <div class="onside"><span class="os-zone"></span><span class="os-best"></span><i class="os-needle"></i><small class="os-l">Too short</small><small class="os-r">Too far</small></div>`,
    [{t: 'Kick', cls: 'go', f: () => {
      const u = ((performance.now() - t0) / 1000 / period) % 1, x = u < 0.5 ? u * 2 : 2 - u * 2;
      onsideResult(x);
    }}]);
  const nd = $('gameModal').querySelector('.os-needle');
  const tick = () => {
    if (!nd.isConnected) return;
    const u = ((performance.now() - t0) / 1000 / period) % 1, x = u < 0.5 ? u * 2 : 2 - u * 2;
    nd.style.left = (x * 100) + '%';
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
E.onsideOdds = x => { const k = GM ? GM.us.slots.K.a : {KAC: 70}; const q = Math.abs(x - 0.5) <= 0.1 ? 1 - Math.abs(x - 0.5) / 0.1 : 0; return x > 0.92 || x < 0.08 ? 0 : G.clamp(0.12 + 0.36 * q + (k.KAC - 70) * 0.002, 0.05, 0.55) * (q > 0 ? 1 : 0.5); };
function onsideResult(x) {
  const hasNext = GM.seg < GM.segs.length - 1;
  const p = E.onsideOdds(x);
  const rec = Math.random() < p;
  const r = Math.random;
  G.sfx && G.sfx('kick');
  let msg;
  if (rec) {
    GM.segs.splice(GM.seg + 1, 0, 'off');
    GM.nextStart = {on: 45 + Math.round(r() * 4)};
    msg = 'Your team fights for the bouncing ball and comes up with it. Your offense is back on the field near midfield.';
    celebrate([GM.us.team.c1, GM.us.team.c2, '#ffffff', '#ffd23f']);
  } else {
    if (hasNext) GM.nextStart = {on: x > 0.92 ? 46 : 40 + Math.round(r() * 5)};
    msg = (x > 0.92 ? 'Too far: it rolled straight to them.' : x < 0.08 ? "Too short: it didn't go the 10 yards." : 'They fall on it.') + (hasNext ? ' They start in your half of the field.' : ' That ends the game.');
  }
  G.sfx && G.sfx(rec ? 'cheer' : 'boo');
  banner(rec ? 'Onside kick recovered!' : 'Onside kick fails', 1.6, rec ? 'good' : 'bad');
  later(0.9, () => modal(`<h2 class="${rec ? 'win' : 'loss'}">${rec ? 'Recovered!' : 'They recovered it'}</h2>${scoreLine()}<p>${msg}</p><p class="muted">Your chance with that kick: ${Math.round(p * 100)}%</p>`,
    [{t: !rec && !hasNext ? 'Final score' : 'Continue', cls: 'go', f: nextSegment}]));
}
function scoreLine() {
  return `<div class="score"><span style="--c1:${GM.us.team.c1};--c2:${GM.us.team.c2}"><i>${GM.us.id}</i><b>${GM.score.us}</b></span><em>${GM.mode === 'game' ? quarter() : ''}</em><span style="--c1:${GM.them.team.c1};--c2:${GM.them.team.c2}"><b>${GM.score.them}</b><i>${GM.them.id}</i></span></div>`;
}
function finishGame() {
  const us = GM.score.us, them = GM.score.them;
  const res = us > them ? 'W' : us < them ? 'L' : 'T';
  phase = 'modal';
  const cfg = GM.cfg;
  const out = cfg.onEnd ? cfg.onEnd({us, them, res, tds: GM.stats.tds}) : null;
  const rewards = out && out.rewards ? out.rewards : [];
  if (res === 'W') celebrate([GM.us.team.c1, GM.us.team.c2, '#ffd23f', '#ffffff']);
  modal(`<h2 class="${res === 'W' ? 'win' : res === 'L' ? 'loss' : ''}">${res === 'W' ? 'Victory' : res === 'L' ? 'Defeat' : 'Tie game'}</h2>${scoreLine()}
    ${rewardList(rewards)}`, [{t: 'Continue', cls: 'go', f: () => exitGame(out)}]);
  G.sfx && G.sfx(res === 'W' ? 'cheer' : 'whistle');
}
function finishEvent(win, stars, msg) {
  phase = 'modal';
  const out = GM.cfg.onEnd ? GM.cfg.onEnd({win, stars: win ? stars || 1 : 0}) : null;
  if (win) celebrate([GM.us.team.c1, GM.us.team.c2, '#ffd23f', '#ffffff']);
  const rewards = out && out.rewards ? out.rewards : [];
  const ev = GM.ev;
  const btns = out && out.next ? [{t: out.leave || 'Leave', cls: 'alt', f: () => exitGame(out)}, {t: out.next.label || 'Next', cls: 'go', f: () => { hideModal(); E.startEvent(out.next.ev, out.next.onEnd); }}]
    : ev.noRetry ? [{t: 'Done', cls: 'go', f: () => exitGame(out)}]
    : [{t: 'Retry', cls: 'alt', f: () => { const cb = GM.cfg.onEnd; hideModal(); E.startEvent(ev, cb); }}, {t: win && ev.winBtn ? ev.winBtn : 'Done', cls: 'go', f: () => exitGame(out)}];
  modal(`<h2 class="${win ? 'win' : 'loss'}">${G.esc(win ? ev.winTitle || 'Challenge complete' : ev.loseTitle || 'Challenge failed')}</h2>
    <p class="big">${G.esc(msg || '')}</p>
    ${win ? `<div class="stars">${[1, 2, 3].map(i => `<i class="${i <= stars ? 'on' : ''}"></i>`).join('')}</div>` : ''}
    ${rewardList(rewards)}${out && out.note ? `<p class="muted">${out.note}</p>` : ''}`, btns);
  G.sfx && G.sfx(win ? 'cheer' : 'whistle');
}
function rewardList(rs) {
  if (!rs.length) return '';
  return `<div class="rw">${rs.map(r => `<span class="rw-${r.k}">${G.rewardLabel ? G.rewardLabel(r) : r.k + ' ' + r.n}</span>`).join('')}</div>`;
}
function exitGame(out) {
  hideModal(); hideTip(); confetti = []; parts = []; shake = 0;
  GM = null; D = null; PL = null; players = []; ball = null; user = null;
  phase = 'idle';
  $('game').hidden = true;
  G.onGameExit && G.onGameExit(out);
}
E.quit = () => {
  if (!GM) return;
  const g = GM;
  if (g.mode === 'game') {
    // forfeit counts as a loss
    g.score.them = Math.max(g.score.them, g.score.us + 1);
    phase = 'modal';
    finishGame();
  } else { const ev = g.ev; exitGame(null); if (ev && ev.onQuit) ev.onQuit(); }
};

/* ---------------- kicking ---------------- */
function startKick(dist, done, label) {
  phase = 'kick';
  const los = 127 - dist;
  D.los = los;
  const k = (D.side === 'off' ? GM.us : GM.them).slots.K;
  kick = {dist, done, label, y0: los - 7, wind: Math.round((Math.random() * 2 - 1) * 12), k, swipe: null, ball: null};
  // line up a kick formation
  players = [];
  const offT = GM.us, defT = GM.them;
  const xs = [-4, -2.6, -1.3, 0, 1.3, 2.6, 4];
  xs.forEach((x, i) => players.push(mk('O', 'OL' + i, offT.slots[['LT', 'LG', 'C', 'RG', 'RT', 'TE', 'HB'][i]], CX + x, los - 0.9)));
  players.push(mk('O', 'H', offT.slots.QB, CX, los - 7));
  const kp = mk('O', 'K', k, CX - 1.8, los - 9.5); players.push(kp);
  kick.kp = kp;
  [-4.2, -2.6, -1, 1, 2.6, 4.2, -6, 6].forEach((x, i) => players.push(mk('D', 'R' + i, defT.slots[['LE', 'DT1', 'DT2', 'RE', 'LOLB', 'MLB', 'ROLB', 'SS'][i]], CX + x, los + 1.1)));
  ball = {state: 'none', x: CX, y: los - 7, z: 0.2};
  PL = null; user = null;
  cam.dir = 1; cam.vis = cam.tvis = visFor('kick'); cam.y = cam.ty = kick.y0 + 6; cam.x = cam.tx = CX;
  $('callSheet').hidden = true;
  setControls();
  setHUD();
  hint(kick.wind ? `Swipe up to kick. Longer = more power. Aim a little ${(kick.wind > 0) === (cam.dir > 0) ? 'left' : 'right'}: the wind pushes it ${(kick.wind > 0) === (cam.dir > 0) ? 'right' : 'left'}.` : 'Swipe up to kick. Longer = more power. Angle = aim. No wind.');
}
function kickSwipe(dx, dy, dur) {
  if (phase !== 'kick' || !kick) return;
  const len = hyp(dx, dy);
  if (dy > -20 || len < 30) return;
  hint('');
  const a = kick.k.a;
  const maxD = 46 + a.KPW * 0.19;
  const pw = kickPower(len, dur);
  const cap = maxD * Math.min(pw, 1.12);
  const theta = Math.atan2(dx * cam.dir, -dy);
  const noise = (Math.random() * 2 - 1) * (1 - a.KAC / 100) * 1.2 + (pw > 1.12 ? (Math.random() * 2 - 1) * (pw - 1.12) * 12 : 0);
  const lat = Math.tan(theta) * kick.dist * 0.75 + kick.wind * kick.dist * 0.0025 + noise;
  kick.ball = {t: 0, T: 1.8, cap, lat, apex: cap * 0.27};
  ball.trail = [];
  E.seenKick = true;
  phase = 'kickfly';
  kick.kp.vx = 0; kick.kp.vy = 3;
  G.sfx && G.sfx('kick');
}
function kickStep(dt) {
  if (!kick) return;
  if (phase === 'kick') { kick.kp.dx = kick.kp.dy = 0; return; }
  if (phase !== 'kickfly') return;
  const b = kick.ball;
  b.t += dt;
  const s = Math.min(1, b.t / b.T);
  const yy = kick.y0 + b.cap * s;
  ball.state = 'kick';
  ball.y = yy; ball.x = CX + b.lat * (yy - kick.y0) / kick.dist; ball.z = 0.3 + 4 * b.apex * s * (1 - s);
  ball.spin = (ball.spin || 0) + dt * 14;
  pushTrail();
  cam.ty = Math.min(Math.max(kick.y0 + 6, ball.y - 4), 106);
  if (!b.judged && (yy >= 120 || s >= 1)) {
    b.judged = true;
    const crossed = yy >= 120;
    const sAt = Math.min(1, kick.dist / b.cap);
    const zAt = 0.3 + 4 * b.apex * sAt * (1 - sAt);
    const xAt = CX + b.lat;
    const off = Math.abs(xAt - CX);
    const good = crossed && zAt > 3.33 && off < 3.08;
    const why = !crossed || zAt <= 3.33 ? 'Short' : xAt < CX ? (cam.dir > 0 ? 'Wide left' : 'Wide right') : (cam.dir > 0 ? 'Wide right' : 'Wide left');
    banner(good ? "It's good" : 'No good. ' + why, 1.8, good ? 'good' : 'bad');
    if (good && D && D.side === 'off') celebrate([GM.us.team.c1, GM.us.team.c2, '#ffffff']);
    G.sfx && G.sfx(good ? 'cheer' : 'boo');
    const done = kick.done, m = off;
    later(2, () => { kick = null; done(good, m); });
  }
}
function kickPower(len, dur) {
  let pw = G.clamp(len / (Math.min(W, H) * 0.95 + H * 0.2) * 1.55, 0.2, 1.3);
  if (dur > 700) pw *= 0.85;
  return pw;
}
function drawKickUI(t) {
  if (!kick) return;
  const w = kick.wind;
  ctx.save();
  // info card
  const bx = 12, by = H - 66 - (portrait() ? 10 : 0);
  ctx.fillStyle = 'rgba(6,16,11,0.78)'; rrect(bx, by, 132, 52, 10); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = '800 16px "Barlow Condensed", sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(kick.label ? `${kick.label} · ${kick.dist} yds` : `${kick.dist}-yard attempt`, bx + 10, by + 21);
  ctx.fillStyle = w === 0 ? '#9fd8b8' : '#ffd23f';
  ctx.fillText(`Wind ${Math.abs(w)} mph ${w === 0 ? '' : w > 0 ? '→' : '←'}`, bx + 10, by + 42);
  // wind streaks
  if (w !== 0 && !REDUCED) {
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const yy = H * 0.12 + i * H * 0.06;
      const xx = ((t * Math.abs(w) * 9 + i * 137) % (W + 120)) - 60;
      const x0 = w > 0 ? xx : W - xx;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x0 + (w > 0 ? 34 : -34), yy); ctx.stroke();
    }
  }
  if (phase === 'kick') {
    const s = kick.swipe;
    const base = P(CX, kick.y0, 0);
    if (!s && base) {
      // animated guide: a finger swiping up
      const k = (t * 0.8) % 1;
      const gx = W / 2, gy0 = H * 0.86, gy1 = H * 0.5;
      ctx.globalAlpha = 0.85 * (1 - Math.max(0, k - 0.7) / 0.3);
      ctx.strokeStyle = 'rgba(255,210,63,0.5)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.setLineDash([2, 16]);
      ctx.beginPath(); ctx.moveTo(gx, gy0); ctx.lineTo(gx, gy1); ctx.stroke(); ctx.setLineDash([]);
      const fy = gy0 + (gy1 - gy0) * Math.min(1, k / 0.7);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(gx, fy, 15, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.font = '800 20px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeText('SWIPE UP TO KICK', gx, gy1 - 26); ctx.fillText('SWIPE UP TO KICK', gx, gy1 - 26);
    }
    if (s) {
      const dx = s.x - s.x0, dy = s.y - s.y0, len = hyp(dx, dy);
      const pw = kickPower(len, performance.now() - s.t);
      const need = (kick.dist + 3) / (46 + kick.k.a.KPW * 0.19);
      const col = pw > 1.12 ? '#ff5a5a' : pw >= need ? '#3ddc97' : '#ffd23f';
      ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(s.x0, s.y0); ctx.lineTo(s.x, s.y); ctx.stroke();
      // aim line on the field
      if (dy < -10 && base) {
        const theta = Math.atan2(dx * cam.dir, -dy);
        const lat = Math.tan(theta) * kick.dist * 0.75;
        const tgt = P(CX + lat, 120, 3.6);
        if (tgt) {
          ctx.setLineDash([10, 8]); ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(tgt.x, tgt.y); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = Math.abs(lat) < 3.08 ? '#3ddc97' : '#ff5a5a';
          ctx.beginPath(); ctx.arc(tgt.x, tgt.y, 7, 0, 7); ctx.fill();
        }
      }
      // power meter
      const mh = Math.min(220, H * 0.5), mx = W - 34, my = H * 0.5 - mh / 2;
      ctx.fillStyle = 'rgba(6,16,11,0.78)'; rrect(mx - 8, my - 8, 30, mh + 16, 12); ctx.fill();
      const zone = (v, c) => { ctx.fillStyle = c; ctx.fillRect(mx, my + mh * (1 - Math.min(1, v / 1.3)), 14, 2); };
      ctx.fillStyle = col; const f = Math.min(1, pw / 1.3);
      rrect(mx, my + mh * (1 - f), 14, mh * f, 6); ctx.fill();
      zone(need, '#fff'); zone(1.12, '#ff5a5a');
      ctx.fillStyle = '#fff'; ctx.font = '800 13px "Barlow Condensed", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('POWER', mx + 7, my - 14);
    }
  }
  ctx.restore();
}

/* ---------------- HUD & controls ---------------- */
function setHUD() {
  if (!GM) return;
  $('sbUs').innerHTML = `<i style="background:${GM.us.team.c1};color:${GM.us.team.c2}">${GM.us.id}</i><b>${GM.score.us}</b>`;
  $('sbThem').innerHTML = `<b>${GM.score.them}</b><i style="background:${GM.them.team.c1};color:${GM.them.team.c2}">${GM.them.id}</i>`;
  $('sbMid').textContent = GM.mode === 'game' ? quarter() : 'Challenge';
  $('sbSit').textContent = D && phase !== 'kick' && phase !== 'kickfly' ? situation() : kick ? (kick.label || kick.dist + '-yard field goal') : '';
  const ck = $('sbClock');
  if (D && D.clock != null) { ck.hidden = false; const s = Math.ceil(D.clock); ck.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); ck.classList.toggle('low', s <= 10); }
  else ck.hidden = true;
  const pd = $('sbPoss');
  pd.textContent = D ? (D.side === 'off' ? 'Your ball' : 'Their ball') : '';
}
let ctrlKey = '';
/* each defensive position group has its own buttons */
const DGROUP = r => /^(LE|RE|DT)/.test(r) ? 'dl' : /LB$/.test(r) ? 'lb' : 'db';
const DACTS = {dl: ['tackle', 'swat', 'rip'], lb: ['tackle', 'hit', 'swat'], db: ['tackle', 'pick', 'hit']};
const ANAME = {tackle: 'Tackle', swat: 'Swat', rip: 'Rip', hit: 'Big Hit', pick: 'Pick'};
const DPOS = {LE: 'Defensive end', RE: 'Defensive end', DT1: 'Defensive tackle', DT2: 'Defensive tackle', LOLB: 'Outside linebacker', ROLB: 'Outside linebacker', MLB: 'Middle linebacker', CB1: 'Cornerback', CB2: 'Cornerback', FS: 'Free safety', SS: 'Strong safety'};
const andList = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
E.defButtons = role => DACTS[DGROUP(role)].map(a => ANAME[a]);
function setControls() {
  const el = $('ctrl');
  let key = phase;
  const c = carrier();
  if (phase === 'live') {
    if (D.side === 'off') key += userIsQB() && canThrow() ? ':qb' + PL.elig.length : user === c ? ':run' : ':wait';
    else key += ':def:' + (user ? user.role : '');
  }
  if (phase === 'pre') key += ':' + D.side + (D.side === 'def' && user ? ':' + user.role : '');
  const R = PL && PL.ret;
  if (R && (phase === 'pre' || phase === 'live')) {
    const tbOk = R.type === 'ko' && !R.tb && (c ? c === R.kr && c.y < 10 : ball.state !== 'kick' || ball.ty < 10);
    const fcOk = R.type === 'punt' && !R.fc && !c;
    key = phase === 'pre' ? 'pre:ret' : 'live:ret:' + (c ? 'run' : 'air') + (tbOk ? ':tb' : '') + (fcOk ? ':fc' : '') + (R.fc ? ':fcd' : '') + (R.tb ? ':tbd' : '');
  }
  if (key === ctrlKey) return;
  ctrlKey = key;
  let h = '';
  if (key === 'pre:ret') {
    h = `<button class="cb big snap" data-a="snap">Ready</button>`;
    hint(R.type === 'punt' ? 'They punt. Press Ready. Your returner gets under it: then steer behind your blockers, or call a fair catch.' : 'They kick off. Press Ready. Your returner gets under it: then steer behind your blockers.');
    coachTip('preRet', 'Returns', 'Your returner gets under the kick and catches it on his own. After the catch, drag your thumb to steer behind your blockers, and press <b>Juke</b>, <b>Spin</b> or <b>Truck</b> near a tackler. On a punt, <b>Fair catch</b> stops the play where you catch it. When a kickoff comes down in the end zone, <b>Touchback</b> puts the ball at your 25. Don\'t touch anything and he runs it back himself.');
  } else if (key.startsWith('live:ret')) {
    if (key.includes(':run')) h = `<button class="cb mv" data-a="juke">Juke</button><button class="cb mv" data-a="spin">Spin</button><button class="cb mv" data-a="truck">Truck</button>`;
    if (key.includes(':fc')) h += `<button class="cb mv a-fc" data-a="fc">Fair catch</button>`;
    if (key.includes(':tb')) h += `<button class="cb mv a-fc" data-a="tb">Touchback</button>`;
    if (!key.includes(':run')) hint(R.fc ? 'Fair catch called: the play ends at the catch.' : R.tb ? 'Touchback called: the ball goes to your 25 if he catches it in the end zone.' : 'Ball in the air. Steer after the catch.');
  } else if (phase === 'pre') {
    h = `<button class="cb big snap" data-a="snap">${D.side === 'off' ? 'Snap' : 'Ready'}</button>
         <button class="cb small" data-a="call">${D.side === 'off' ? 'Change play' : 'Change call'}</button>`;
    if (D.side === 'def') h += `<button class="cb small" data-a="switch">Switch player</button>`;
    hint(D.side === 'off' ? (PL.isRun ? 'Run play: press Snap. After the handoff, drag your thumb to steer.' : 'Pass play: press Snap, then tap a numbered receiver to throw.') : `${DPOS[user.role] || 'Defender'}: ${andList(E.defButtons(user.role))}. Tap another defender to switch, then press Ready.`);
    if (D.side === 'off' && PL.isRun) coachTip('preR', 'Running play', 'Press <b>Snap</b>. After the handoff your runner follows his blockers on his own. Drag your thumb anywhere on the field to steer, and press <b>Juke</b>, <b>Spin</b> or <b>Truck</b> when a defender is close.');
    else if (D.side === 'off') coachTip('preP', 'Passing play', 'The dashed lines are the routes. Press <b>Snap</b>, wait a moment, then tap a receiver\'s number. <b style="color:#3ddc97">Green</b> means open, <b style="color:#ffd23f">yellow</b> is risky, <b style="color:#ff5a5a">red</b> is covered.');
    else if (G.S.seen && G.S.seen.preD) coachTip('defBtns', 'Buttons by position', 'Each defender has his own buttons. <b>Linemen</b>: Tackle, Swat a pass at the line, Rip past a blocker. <b>Linebackers</b>: Tackle, Big Hit, Swat. <b>Defensive backs</b>: Tackle, Pick off a pass, Big Hit. A Big Hit can jar the ball loose but misses leave you on the ground.');
    else coachTip('preD', 'Your defense', 'You control the player with the <b style="color:#4cc9f0">blue ring</b>. Tap any defender to pick him, then press <b>Ready</b>. Drag your thumb to move. His buttons depend on his position: near the ball carrier, press <b>Tackle</b>. If you let go, the coach keeps him playing.');
  } else if (key.startsWith('live:qb')) {
    hint('Tap a receiver to throw. Green = open.');
    openKey = '';
    h = `<div class="rcv">${PL.elig.map((p, i) => `<button class="cb rc" data-a="thr${i}" style="--bc:${OPEN_COL[PL.open ? PL.open[i] : 'pre']}">${i + 1}<small>${p.role === 'HB' ? 'HB' : p.role === 'TE' ? 'TE' : 'WR'}</small></button>`).join('')}</div>`;
  } else if (key === 'live:run') {
    h = `<button class="cb mv" data-a="juke">Juke</button><button class="cb mv" data-a="spin">Spin</button><button class="cb mv" data-a="truck">Truck</button>`;
  } else if (key.startsWith('live:def')) {
    const role = user ? user.role : 'MLB';
    h = `<span class="cpos">${role.replace(/\d$/, '')} · ${DPOS[role] || ''}</span>` + DACTS[DGROUP(role)].map(a => `<button class="cb mv a-${a}" data-a="${a}">${ANAME[a]}</button>`).join('') + `<button class="cb small" data-a="switch">Switch</button>`;
  }
  if (phase !== 'pre' && phase !== 'kick' && !key.startsWith('live:qb') && !(key.startsWith('live:ret') && !key.includes(':run'))) hint('');
  el.innerHTML = h;
  el.querySelectorAll('[data-a]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); act(b.dataset.a); b.classList.add('hit'); setTimeout(() => b.classList.remove('hit'), 160); }));
}
function act(a) {
  if (a === 'snap') return snap();
  if (a === 'call') { phase = 'call'; showCallSheet(); return; }
  if (phase === 'pre' && a === 'switch') return switchUser(true);
  if (phase !== 'live') return;
  if (a.startsWith('thr')) { const r = PL.elig[+a.slice(3)]; if (r) throwTo(r); return; }
  if ((a === 'fc' || a === 'tb') && PL.ret) {
    const R = PL.ret;
    if (!R.caught) { R[a] = true; floatText(a === 'fc' ? 'Fair catch' : 'Touchback', R.kr.x, R.kr.y, '#4cc9f0'); setControls(); }
    else if (a === 'tb' && carrier() === R.kr && R.kr.y < 10) endPlay('tb', R.kr.y);
    return;
  }
  const c = carrier();
  if ((a === 'juke' || a === 'spin' || a === 'truck') && c && c === user) return doMove(c, a);
  if (a === 'switch') return switchUser();
  if (a === 'tackle' && user && user.side === 'D' && user.stun <= 0) {
    user.dive = 0.35; user.cool = 0;
    const tg = c || null;
    if (tg) { const dx = tg.x - user.x, dy = tg.y - user.y, l = hyp(dx, dy) || 1; user.vx = dx / l * 8; user.vy = dy / l * 8; }
    setTimeout(() => { if (user && user.dive > 0) { user.dive = 0; if (phase === 'live' && user.stun <= 0 && (!c || dist(user, c) > 2.1)) { user.stun = 0.9; user.down = true; } } }, 350);
    return;
  }
  if (a === 'swat' && user && user.side === 'D') { user.swat = 0.6; setTimeout(() => { if (user) user.swat = 0; }, 600); floatText('Swat', user.x, user.y, '#4cc9f0'); }
  if (!user || user.side !== 'D' || user.stun > 0) return;
  const g = DGROUP(user.role);
  if (a === 'rip' && g === 'dl' && !(user.ripCool > 0)) {
    user.ripCool = 1.2;
    const b = user.eng;
    if (b) {
      const edge = Math.max(user.a.PRS, user.a.BSH) - b.a.BLK;
      if (Math.random() < G.clamp(0.55 + edge * 0.012, 0.25, 0.9)) {
        user.eng = null; user.immune = 1.1; user.immuneTo = b; user.helpers = 0; b.stun = 0.45; user.burst = 0.7;
        floatText('Rip!', user.x, user.y, '#4cc9f0'); G.sfx && G.sfx('whoosh');
      } else floatText('Held up', user.x, user.y, '#ffd23f');
    } else { user.burst = 0.5; floatText('Burst', user.x, user.y, '#4cc9f0'); }
    return;
  }
  if (a === 'hit' && g !== 'dl' && !(user.actCool > 0)) {
    if (user.eng) { user.actCool = 0.4; floatText('Blocked', user.x, user.y, '#ffd23f'); return; }
    user.actCool = 1.0; user.hitT = 0.5; user.hitWhiff = true; user.cool = 0; user.hitMin = 99;
    const tg = c || (ball && ball.state === 'air' ? ball.target : null);
    if (tg) { const dx = tg.x - user.x, dy = tg.y - user.y, l = hyp(dx, dy) || 1; user.vx = dx / l * 10; user.vy = dy / l * 10; }
    floatText('Big Hit', user.x, user.y, '#ff8a5b');
    return;
  }
  if (a === 'pick' && g === 'db' && !(user.actCool > 0)) {
    user.actCool = 0.9; user.pick = ball && ball.state === 'air' ? Math.max(0.8, ball.T - ball.t + 0.15) : 0.8;
    if (ball && ball.state === 'air') { const dx = ball.tx - user.x, dy = ball.ty - user.y, l = hyp(dx, dy) || 1; user.vx = dx / l * 9; user.vy = dy / l * 9; }
    floatText('Pick', user.x, user.y, '#4cc9f0');
  }
}
/* Big Hit and Pick send your defender hard at the ball for a moment */
function aimFor(p) {
  if (p.hitT > 0) {
    const t = carrier() || (ball && ball.state === 'air' ? ball.target : null);
    if (t && t.side === 'O') { p.hitMin = Math.min(p.hitMin == null ? 99 : p.hitMin, dist(p, t)); goTo(p, t.x, t.y, 1.3, 0.5); return true; }
  }
  if (p.pick > 0 && ball && ball.state === 'air') { goTo(p, ball.tx, ball.ty, 1.25, 0.3); return true; }
  return false;
}
function switchUser(pre) {
  const ds = defs();
  if (pre) {
    const order = ['MLB', 'LOLB', 'ROLB', 'SS', 'FS', 'CB1', 'CB2', 'LE', 'DT1', 'DT2', 'RE'];
    const i = order.indexOf(user.role);
    user = PL.Dd[order[(i + 1) % order.length]];
    E.lastDef = user.role;
    setControls();
    return;
  }
  const tg = carrier() || (ball.state === 'air' ? {x: ball.tx, y: ball.ty} : ball);
  let best = null, bd = 99;
  for (const d of ds) { if (d === user || d.stun > 0) continue; const dd = hyp(d.x - tg.x, d.y - tg.y); if (dd < bd) { bd = dd; best = d; } }
  if (best) user = best;
  setControls();
}
function coachTip(key, title, text, autoHide) {
  if (E.auto || !G.S.opts.hint) return;
  const seen = G.S.seen || (G.S.seen = {});
  if (seen[key]) return;
  seen[key] = 1; G.save();
  const el = $('coachTip');
  el.innerHTML = `<i>💡</i><div><b>${title}</b><p>${text}</p></div><button>Got it</button>`;
  el.hidden = false;
  el.querySelector('button').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); hideTip(); });
  clearTimeout(coachTip.t);
  if (autoHide) coachTip.t = setTimeout(hideTip, autoHide * 1000);
}
function hideTip() { const el = $('coachTip'); if (el) el.hidden = true; }
let bannerT = 0;
function banner(txt, dur, tone) {
  const b = $('banner');
  b.textContent = txt;
  b.className = 'show ' + (tone || '');
  clearTimeout(bannerT);
  bannerT = setTimeout(() => { b.className = ''; }, (dur || 1.5) * 1000);
}
function hint(txt) {
  const h = $('hintBar');
  if (!G.S.opts.hint && txt) { h.hidden = true; return; }
  h.textContent = txt; h.hidden = !txt;
}
const timers = [];
function later(sec, f) { timers.push({t: sec, f}); }
function modal(html, btns) {
  $('callSheet').hidden = true;
  hideTip();
  const m = $('gameModal');
  m.innerHTML = `<div class="gm-card">${html}<div class="gm-btns">${btns.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${b.t}</button>`).join('')}</div></div>`;
  m.hidden = false;
  m.querySelectorAll('[data-i]').forEach(el => el.onclick = () => { G.sfx && G.sfx('tap'); hideModal(); btns[+el.dataset.i].f(); });
  ctrlKey = ''; $('ctrl').innerHTML = ''; hint('');
}
function hideModal() { $('gameModal').hidden = true; }
function showGameUI() {
  $('game').hidden = false;
  hideModal(); hideTip(); confetti = []; parts = [];
  $('callSheet').hidden = true;
  $('banner').className = '';
  ctrlKey = '';
  timers.length = 0;
  resize();
}
function vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }

/* ---------------- input ---------------- */
function bindInput() {
  const g = $('field');
  const stick = $('stick'), knob = $('stickKnob');
  const R = 56;
  g.addEventListener('pointerdown', e => {
    if (phase === 'kick') { kick.swipe = {x0: e.offsetX, y0: e.offsetY, x: e.offsetX, y: e.offsetY, t: performance.now(), id: e.pointerId}; g.setPointerCapture(e.pointerId); return; }
    // tap on a receiver badge throws
    if (phase === 'live' && E.badgeHits) {
      for (const b of E.badgeHits) if (hyp(e.offsetX - b.x, e.offsetY - b.y) < b.r + 10) { throwTo(b.p); return; }
    }
    if (phase === 'pre' && D && D.side === 'def') {
      // tap a defender to control him
      let best = null, bd = 40;
      for (const p of defs()) { const q = P(p.x, p.y, 1); if (!q) continue; const d = hyp(q.x - e.offsetX, q.y - e.offsetY); if (d < bd) { bd = d; best = p; } }
      if (best) { user = best; E.lastDef = best.role; setControls(); return; }
    }
    if (inp.id != null) return;
    if (e.offsetX > W * 0.62 && phase !== 'live') return;
    inp.id = e.pointerId; inp.on = true; inp.ox = e.offsetX; inp.oy = e.offsetY; inp.jx = inp.jy = 0;
    stick.style.left = (e.offsetX - R) + 'px'; stick.style.top = (e.offsetY - R) + 'px'; stick.hidden = false;
    knob.style.transform = 'translate(0px,0px)';
    try { g.setPointerCapture(e.pointerId); } catch (er) {}
  });
  g.addEventListener('pointermove', e => {
    if (kick && kick.swipe && kick.swipe.id === e.pointerId) { kick.swipe.x = e.offsetX; kick.swipe.y = e.offsetY; return; }
    if (e.pointerId !== inp.id) return;
    let dx = e.offsetX - inp.ox, dy = e.offsetY - inp.oy;
    const l = hyp(dx, dy);
    if (l > R) { dx = dx / l * R; dy = dy / l * R; }
    inp.jx = dx / R; inp.jy = dy / R;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  });
  const up = e => {
    if (kick && kick.swipe && kick.swipe.id === e.pointerId) {
      const s = kick.swipe; kick.swipe = null;
      kickSwipe(e.offsetX - s.x0, e.offsetY - s.y0, performance.now() - s.t);
      return;
    }
    if (e.pointerId !== inp.id) return;
    inp.id = null; inp.on = false; inp.jx = inp.jy = 0;
    stick.hidden = true;
  };
  g.addEventListener('pointerup', up);
  g.addEventListener('pointercancel', up);
  window.addEventListener('keydown', e => {
    if (!GM) return;
    keys[e.key.toLowerCase()] = true;
    const k = e.key.toLowerCase();
    if (k === ' ' && phase === 'pre') { e.preventDefault(); snap(); }
    if (/^[1-5]$/.test(k)) act('thr' + (+k - 1));
    const da = D && D.side === 'def' && user ? DACTS[DGROUP(user.role)] : null;
    if (k === 'j') act(da ? da[0] : 'juke');
    if (k === 'k') act(da ? da[1] : 'spin');
    if (k === 'l') act(da ? da[2] : 'truck');
    if (k === 'i' && da) act('switch');
    if (k === 'f') act('fc');
    if (k === 't') act('tb');
    if (k === 'enter' && phase === 'kick') kickSwipe(0, -H * 0.5, 200);
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  $('pauseBtn').onclick = () => {
    if (!GM || phase === 'modal') return;
    const prev = phase;
    phase = 'modal';
    const resume = () => { phase = prev; ctrlKey = ''; setControls(); if (prev === 'call') showCallSheet(); };
    const paused = () => modal(`<h2>Paused</h2><p>${GM.mode === 'game' ? 'Leaving now forfeits the game.' : 'Leaving ends this challenge.'}</p>`,
      [{t: 'How to play', cls: 'alt', f: () => modal(G.helpHTML ? G.helpHTML() : '', [{t: 'Back', cls: 'go', f: paused}])},
       {t: GM.mode === 'game' ? 'Forfeit' : 'Quit', cls: 'alt', f: () => modal(`<h2>${GM.mode === 'game' ? 'Forfeit this game?' : 'Quit this challenge?'}</h2><p>${GM.mode === 'game' ? (GM.cfg.quitText || 'It counts as a loss in your season.') : GM.ev.quitText || 'You can try it again any time.'}</p>`,
         [{t: 'Stay', cls: 'alt', f: paused}, {t: GM.mode === 'game' ? 'Forfeit' : 'Quit', cls: 'go danger', f: () => E.quit()}])},
       {t: 'Resume', cls: 'go', f: resume}]);
    paused();
  };
}
function keyStick() {
  let x = 0, y = 0;
  if (keys.arrowleft || keys.a) x -= 1; if (keys.arrowright || keys.d) x += 1;
  if (keys.arrowup || keys.w) y -= 1; if (keys.arrowdown || keys.s) y += 1;
  if (x || y) { const l = hyp(x, y); inp.jx = x / l; inp.jy = y / l; inp.kb = true; }
  else if (inp.kb) { inp.jx = inp.jy = 0; inp.kb = false; }
}

/* ---------------- main loop ---------------- */
let last = 0, acc = 0, clockT = 0, ghostOn = false;
function loop(ts) {
  requestAnimationFrame(loop);
  if (!GM) { last = ts; return; }
  const dt = Math.min(0.1, (ts - last) / 1000 || 0);
  last = ts;
  acc += dt;
  if (inp.id == null) keyStick();
  let n = 0;
  while (acc >= 1 / 60 && n < 6) { tick(1 / 60); acc -= 1 / 60; n++; }
  if (n >= 6) acc = 0;
  render(ts / 1000);
  syncOpen();
  const gv = phase === 'live' && !inp.on && !E.auto && !!user && G.S.opts.hint;
  if (gv !== ghostOn) { ghostOn = gv; $('stickGhost').hidden = !gv; }
  clockT += dt;
  if (clockT > 0.25) { clockT = 0; if (D && D.clock != null) setHUD(); }
}
E.simulate = (sec) => { for (let i = 0; i < sec * 60; i++) tick(1 / 60); };
function tick(dt) {
  for (let i = timers.length - 1; i >= 0; i--) { timers[i].t -= dt; if (timers[i].t <= 0) { const f = timers[i].f; timers.splice(i, 1); f(); } }
  if (!GM) return;
  if (phase === 'live') {
    step(dt);
    if (phase === 'live') setControls();
  } else if (phase === 'post') {
    for (const p of players) { if (p.stun > 0 && !p.down) p.stun -= dt; p.dx *= 0.92; p.dy *= 0.92; p.look = null; integrate(p, dt); }
    if (ball && ball.state === 'loose') updateBall(dt);
  } else if (phase === 'kick' || phase === 'kickfly') {
    kickStep(dt);
    if (phase === 'kickfly' && kick) {
      kick.kp.dx = 0; kick.kp.dy = 0.3;
      for (const p of players) { if (p.side === 'D' && kick.ball.t < 1) goTo(p, CX + (p.x - CX) * 0.8, kick.y0 + 2, 0.6); integrate(p, dt); }
    }
  }
  for (const f of fxs) f.t += dt;
  fxs = fxs.filter(f => f.t < f.life);
  fxStep(dt);
  if (user && user.dive > 0) user.dive -= dt;
  // camera
  if (PL && phase !== 'kick' && phase !== 'kickfly') {
    const c = carrier();
    cam.tvis = visFor(phase === 'live' && (qbPocket() || ball.state === 'air') ? 'pocket' : phase === 'live' || phase === 'post' ? 'run' : 'pre');
    cam.ty = camFocusY();
    const fx = c ? c.x : ball ? ball.x : PL.bx;
    cam.tx = CX + (fx - CX) * (portrait() ? 0.8 : 0.55);
  }
  const k = Math.min(1, dt * 3.2);
  cam.y += (cam.ty - cam.y) * k; cam.x += (cam.tx - cam.x) * k; cam.vis += (cam.tvis - cam.vis) * Math.min(1, dt * 2);
  if (E.auto && phase === 'pre') autoSnap();
}
let autoT = 0;
function autoSnap() { autoT += 1 / 60; if (autoT > 0.4) { autoT = 0; snap(); } }

/* test hooks */
E.debug = () => ({phase, D, PL, GM, players, ball, cam, user});
E.kickState = () => kick;
E.kickSwipeTest = (dx, dy, dur) => kickSwipe(dx, dy, dur);
E.pause = () => { const b = $('pauseBtn'); if (b && b.onclick && GM && phase !== 'modal') b.onclick(); };
E.pickPlay = (id) => { const b = document.querySelector(`#callSheet [data-id="${id}"]`); if (b) b.click(); };
}
