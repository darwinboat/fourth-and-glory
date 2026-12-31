/* Ninth & Glory: save data, economy, season, market */
{
const G = window.G;
const KEY = 'ninth-glory-save-v1';

G.fresh = () => ({
  v: 1, t: 0, started: false, team: null,
  coins: 5000, gems: 60, xp: 0, level: 1,
  items: {badge: 0, token: 0, trophy: 0},
  cards: [], nextUid: 1, lineup: {}, order: null,
  ev: {}, daily: {}, lastLogin: '',
  season: null, listings: [], bought: {},
  opts: {sound: true, len: 'std', diff: 1, aim: 1, hint: true, fs: true, field: true},
  stats: {games: 0, wins: 0, runs: 0, hr: 0, ks: 0, titles: 0},
  seen: {}, codes: {},
  career: null, ccards: [],
  ladder: {pts: 0, w: 0, l: 0, t: 0, streak: 0, best: 0, paid: {}, next: null},
  gaunt: {run: null, best: 0, runs: 0, clears: 0, paid: {}},
  ms: {},
});

G.S = G.fresh();
G.saveStatus = 'device';

const loadLocal = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(G.S)); } catch (e) {} };
const migrate = s => {
  const f = G.fresh();
  const out = Object.assign(f, s);
  out.items = Object.assign(f.items, s.items || {});
  out.opts = Object.assign(G.fresh().opts, s.opts || {});
  out.stats = Object.assign(G.fresh().stats, s.stats || {});
  out.ladder = Object.assign(G.fresh().ladder, s.ladder || {});
  out.gaunt = Object.assign(G.fresh().gaunt, s.gaunt || {});
  return out;
};
{ const l = loadLocal(); if (l && l.v === 1) G.S = migrate(l); }

/* cloud save through the artifact database (private per person) */
let cloud = null, writing = false, dirty = false, timer = 0;
const writeCloud = async () => {
  if (!cloud) return;
  if (writing) { dirty = true; return; }
  writing = true; dirty = false;
  try { await cloud.set({t: G.S.t, v: 1, data: JSON.stringify(G.S)}); G.saveStatus = 'cloud'; }
  catch (e) { G.saveStatus = 'device'; }
  writing = false;
  if (dirty) writeCloud();
};
G.save = () => {
  if (!G.S.started) return;
  G.S.t = Date.now();
  saveLocal();
  clearTimeout(timer);
  timer = setTimeout(writeCloud, 1500);
};
G.initCloud = async () => {
  try {
    if (!window.claude || !window.claude.use) return;
    const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
    if (!db || !user) return;
    const id = await user.id();
    if (!id) return;
    const ref = db.doc('data/users/' + id + '/baseball');
    const snap = await ref.get();
    cloud = ref;
    if (snap.exists) {
      const d = snap.data();
      const remote = d && d.data ? JSON.parse(d.data) : null;
      if (remote && remote.v === 1 && (remote.t || 0) > (G.S.t || 0)) {
        G.S = migrate(remote);
        saveLocal();
        G.saveStatus = 'cloud';
        G.onRemoteLoad && G.onRemoteLoad();
        return;
      }
      G.saveStatus = 'cloud';
      if ((G.S.t || 0) > ((d && d.t) || 0) && G.S.started) writeCloud();
    } else if (!(snap.metadata && snap.metadata.fromCache) && G.S.started) {
      writeCloud();
    } else G.saveStatus = 'cloud';
  } catch (e) { cloud = null; }
};
G.resetSave = () => {
  const opts = G.S.opts;
  G.S = G.fresh();
  G.S.opts = opts;
  saveLocal();
  if (cloud) cloud.set({t: Date.now(), v: 1, data: JSON.stringify(G.S)}).catch(() => {});
};

/* ---------- promo codes ----------
   Codes are kept as hashes so the plain words aren't in the source. Each works once per save. */
const hashCode = s => { let h1 = 0xdeadbeef, h2 = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); } h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909); return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36); };
const PROMOS = {
  '1ynj3z7upc7': {pack: 'elite'},
  '1zgpfeo2kp3': {team: 'L'},
};
/* a Legend for every lineup slot, best first; a position with too few Legends repeats its best one */
G.legendTeam = () => {
  const lists = {}, used = {}, got = [];
  for (const sl of G.SLOTS) {
    const l = lists[sl.p] || (lists[sl.p] = G.POOL.filter(c => c.tier === 'L' && G.fits(c.pos, sl.p) && !got.includes(c)).sort((a, b) => b.ovr - a.ovr));
    if (!l.length) continue;
    const i = used[sl.p] || 0; used[sl.p] = i + 1;
    got.push(l[i % l.length]);
  }
  for (const c of got) G.addCard(c.id);
  G.bestLineup();
  return got;
};
G.redeemCode = raw => {
  const code = String(raw || '').toUpperCase().replace(/\s+/g, '');
  if (!code) return {ok: false, msg: 'Type a code first.'};
  const k = hashCode(code), pr = PROMOS[k];
  if (!pr) return {ok: false, msg: "That code doesn't work. Check the spelling and try again."};
  G.S.codes = G.S.codes || {};
  if (G.S.codes[k]) return {ok: false, msg: "You've already used that code."};
  G.S.codes[k] = Date.now();
  if (pr.pack) G.S.free = [...(G.S.free || []), pr.pack];
  const team = pr.team ? G.legendTeam() : null;
  G.save();
  return {ok: true, pack: pr.pack, team};
};

/* ---------- save codes ---------- */
G.exportSave = () => 'NG1.' + btoa(unescape(encodeURIComponent(JSON.stringify(G.S))));
G.readSaveCode = code => {
  try {
    const t = String(code || '').replace(/\s+/g, '');
    if (!t.startsWith('NG1.')) return null;
    const o = JSON.parse(decodeURIComponent(escape(atob(t.slice(4)))));
    if (!o || o.v !== 1 || !o.started || !Array.isArray(o.cards)) return null;
    return o;
  } catch (e) { return null; }
};
G.importSave = o => {
  const keepOpts = G.S.opts;
  G.S = migrate(o);
  G.S.opts = Object.assign({}, G.S.opts, {fs: keepOpts.fs});
  G.save();
};

/* ---------- cards ---------- */
G.addCard = pid => { const uid = G.S.nextUid++; G.S.cards.push([uid, pid]); return uid; };
G.pidOf = uid => { const c = G.S.cards.find(c => c[0] === uid); return c ? c[1] : null; };
G.removeCard = uid => {
  G.S.cards = G.S.cards.filter(c => c[0] !== uid);
  for (const k in G.S.lineup) if (G.S.lineup[k] === uid) delete G.S.lineup[k];
};
G.inLineup = uid => Object.values(G.S.lineup).includes(uid);
G.owned = () => G.S.cards.map(([uid, pid]) => ({uid, c: G.card(pid)}));

G.slotCard = slot => { const uid = G.S.lineup[slot]; const pid = uid != null ? G.pidOf(uid) : null; return pid != null ? G.card(pid) : null; };
G.ratings = () => {
  const v = s => { const c = G.slotCard(s); return c ? c.ovr : 40; };
  const hit = G.SLOTS.filter(x => x.side === 'H');
  const bat = hit.reduce((a, x) => a + v(x.s), 0) / hit.length;
  const gl = hit.filter(x => x.s !== 'DH');
  const fld = gl.reduce((a, x) => { const c = G.slotCard(x.s); return a + (c ? c.a.FLD : 40); }, 0) / gl.length;
  const pit = v('SP') * 0.5 + v('RP') * 0.25 + v('CL') * 0.25;
  return {bat: Math.round(bat), pit: Math.round(pit), fld: Math.round(fld), ovr: Math.round(bat * 0.6 + pit * 0.4)};
};
G.bestLineup = () => {
  const used = new Set();
  const lu = {};
  const all = G.owned().sort((a, b) => b.c.ovr - a.c.ovr);
  for (const sl of G.SLOTS.filter(x => x.p !== '*').concat(G.SLOTS.filter(x => x.p === '*'))) {
    const pick = all.find(o => G.fits(o.c.pos, sl.p) && !used.has(o.uid));
    if (pick) { lu[sl.s] = pick.uid; used.add(pick.uid); }
  }
  G.S.lineup = lu;
  G.S.order = null;
};
/* batting order: your own if you set one, otherwise get on base first, power in the middle */
G.autoOrder = get => {
  const left = G.SLOTS.filter(x => x.side === 'H').map(x => ({s: x.s, a: get(x.s)}));
  const take = f => { left.sort((x, y) => f(y.a) - f(x.a)); return left.shift().s; };
  const table = a => a.CON + a.EYE * 0.8 + a.SPD * 0.8, mid = a => a.POW * 1.3 + a.CON, all = a => a.CON + a.POW + a.EYE * 0.5;
  const o = [];
  o[3] = take(mid); o[2] = take(all); o[0] = take(table); o[1] = take(table); o[4] = take(mid);
  for (let i = 5; i < 9; i++) o[i] = take(all);
  return o;
};
const NOBODY = {CON: 40, POW: 40, EYE: 40, SPD: 40};
G.order = () => {
  const o = G.S.order;
  if (Array.isArray(o) && o.length === 9 && new Set(o).size === 9 && o.every(s => G.SLOTS.some(x => x.s === s && x.side === 'H'))) return o;
  return G.autoOrder(s => { const c = G.slotCard(s); return c ? c.a : NOBODY; });
};

/* ---------- currency & xp ---------- */
G.xpNeed = lvl => 400 + lvl * 150;
G.give = (r, out) => {
  out = out || [];
  if (r.coins) { G.S.coins += r.coins; out.push({k:'coins', n:r.coins}); }
  if (r.gems) { G.S.gems += r.gems; out.push({k:'gems', n:r.gems}); }
  if (r.badge) { G.S.items.badge += r.badge; out.push({k:'badge', n:r.badge}); }
  if (r.token) { G.S.items.token += r.token; out.push({k:'token', n:r.token}); }
  if (r.trophy) { G.S.items.trophy += r.trophy; out.push({k:'trophy', n:r.trophy}); }
  if (r.xp) {
    G.S.xp += r.xp; out.push({k:'xp', n:r.xp});
    while (G.S.xp >= G.xpNeed(G.S.level)) {
      G.S.xp -= G.xpNeed(G.S.level); G.S.level++;
      G.S.coins += 1000; G.S.gems += 10;
      out.push({k:'level', n:G.S.level});
    }
  }
  return out;
};

/* ---------- packs ---------- */
const pickTier = (odds, r) => { let x = r(), acc = 0; for (const t in odds) { acc += odds[t]; if (x < acc) return t; } return Object.keys(odds).pop(); };
G.randomOfTier = (t, r, pos) => {
  const list = G.packable.filter(c => c.tier === t && (!pos || c.pos === pos));
  // weight lower ovr within tier a bit higher
  const w = list.map(c => 1 / (1 + (c.ovr - G.TIERS[t].lo) * 0.12));
  let tot = w.reduce((a, b) => a + b, 0), x = r() * tot;
  for (let i = 0; i < list.length; i++) { x -= w[i]; if (x <= 0) return list[i]; }
  return list[list.length - 1];
};
G.openPack = pack => {
  const r = Math.random;
  G.S.stats.packs = (G.S.stats.packs || 0) + 1;
  const out = [];
  for (let i = 0; i < pack.n; i++) {
    const t = i === 0 && pack.guar ? pack.guar : pickTier(pack.odds, r);
    out.push(G.randomOfTier(t, r));
  }
  return out.sort((a, b) => a.ovr - b.ovr);
};

/* ---------- daily ---------- */
G.today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
G.dailyEvents = () => {
  const day = G.today();
  const seed = day.split('-').reduce((a, b) => a * 37 + +b, 7);
  const r = G.rng(seed);
  const pool = G.DAILY_POOL.slice();
  const out = [];
  const base = G.clamp(G.ratings().ovr + 2, 58, 92);
  for (let i = 0; i < 3; i++) {
    const e = pool.splice(Math.floor(r() * pool.length), 1)[0];
    out.push(Object.assign({}, e, {id: 'd' + i + '_' + day, prog: 'daily', opp: base + i * 2, reward: {coins: 700 + i * 300, xp: 90 + i * 30, gems: i === 2 ? 5 : 0}}));
  }
  return out;
};
G.checkLogin = () => {
  const day = G.today();
  if (G.S.lastLogin === day) return null;
  const first = !G.S.lastLogin;
  G.S.lastLogin = day;
  if (first) return null;
  const r = {coins: 500, gems: 5};
  G.give(r);
  G.save();
  return r;
};

/* ---------- season ---------- */
G.newSeason = () => {
  const prev = G.S.season;
  const num = prev ? prev.num + 1 : 1;
  const tier = G.SEASON_TIERS[Math.min(num - 1, G.SEASON_TIERS.length - 1)];
  const r = G.rng(Date.now() & 0xffffff);
  const others = G.TEAMS.filter(t => t.id !== G.S.team).map(t => t.id);
  const ovr = {};
  for (const id of others) ovr[id] = Math.round(tier.lo + r() * (tier.hi - tier.lo));
  for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; }
  const sched = others.slice(0, 10).map(id => ({opp: id, us: null, them: null}));
  // last games are harder: sort schedule loosely by opponent ovr
  sched.sort((a, b) => ovr[a.opp] - ovr[b.opp] + (r() - 0.5) * 8);
  const table = {};
  for (const t of G.TEAMS) table[t.id] = {w: 0, l: 0, t: 0, pf: 0, pa: 0};
  G.S.season = {num, tier: tier.name, ovr, sched, week: 0, table, phase: 'reg', po: null};
  G.save();
};
// opponents keep up with your team, so a stacked lineup still gets a real game
G.oppOvr = id => {
  const base = (G.S.season && G.S.season.ovr[id]) || 70;
  const se = G.S.season, po = se && se.phase !== 'reg';
  const tier = (se && G.SEASON_TIERS.find(t => t.name === se.tier)) || G.SEASON_TIERS[0];
  // keep the spread from weak to strong teams, placed just under your rating (playoff teams a bit higher)
  const f = G.clamp((base - tier.lo) / Math.max(1, tier.hi - tier.lo), 0, 1);
  return Math.min(99, Math.max(base, Math.round(G.ratings().ovr - 5 + f * 6 + (po ? 2 : 0))));
};
const simScore = (a, b, r) => {
  const d = (a - b) / 10;
  let sa = 0, sb = 0;
  for (let i = 0; i < 9; i++) { if (r() < 0.27 + d * 0.07) sa += 1 + Math.floor(r() * r() * 4); if (r() < 0.27 - d * 0.07) sb += 1 + Math.floor(r() * r() * 4); }
  if (sa === sb) { if (r() < 0.5 + d * 0.1) sa++; else sb++; }
  return [sa, sb];
};
const record = (tbl, a, b, sa, sb) => {
  tbl[a].pf += sa; tbl[a].pa += sb; tbl[b].pf += sb; tbl[b].pa += sa;
  if (sa > sb) { tbl[a].w++; tbl[b].l++; } else if (sb > sa) { tbl[b].w++; tbl[a].l++; } else { tbl[a].t++; tbl[b].t++; }
};
G.finishSeasonGame = (us, them) => {
  const se = G.S.season;
  const me = G.S.team;
  if (se.phase === 'reg') {
    const g = se.sched[se.week];
    g.us = us; g.them = them;
    record(se.table, me, g.opp, us, them);
    // sim the rest of the league this week
    const r = Math.random;
    const rest = G.TEAMS.map(t => t.id).filter(id => id !== me && id !== g.opp);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    for (let i = 0; i + 1 < rest.length; i += 2) {
      const [sa, sb] = simScore(G.oppOvr(rest[i]), G.oppOvr(rest[i + 1]), r);
      record(se.table, rest[i], rest[i + 1], sa, sb);
    }
    se.week++;
    if (se.week >= se.sched.length) {
      const seeds = G.standings().slice(0, 4).map(x => x.id);
      if (seeds.includes(me)) {
        const i = seeds.indexOf(me);
        const opp = seeds[3 - i];
        const others = seeds.filter(x => x !== me && x !== opp);
        se.po = {round: 1, seeds, opp, otherSemi: others, champ: null};
        se.phase = 'po';
      } else { se.phase = 'done'; se.po = {missed: true, seeds}; }
    }
  } else if (se.phase === 'po') {
    const po = se.po;
    if (po.round === 1) {
      po.semi = {opp: po.opp, us, them};
      if (us > them) {
        const [sa, sb] = simScore(G.oppOvr(po.otherSemi[0]), G.oppOvr(po.otherSemi[1]), Math.random);
        po.otherResult = [sa, sb];
        po.opp = sa >= sb ? po.otherSemi[0] : po.otherSemi[1];
        po.round = 2;
      } else { se.phase = 'done'; po.out = 'semi'; }
    } else {
      po.final = {opp: po.opp, us, them};
      se.phase = 'done';
      po.out = us > them ? 'champ' : 'final';
      if (us > them) G.S.stats.titles++;
    }
  }
  G.save();
};
G.standings = () => {
  const se = G.S.season;
  return Object.entries(se.table).map(([id, r]) => ({id, ...r, pct: (r.w + r.t * 0.5) / Math.max(1, r.w + r.l + r.t)}))
    .sort((a, b) => b.pct - a.pct || (b.pf - b.pa) - (a.pf - a.pa) || b.pf - a.pf);
};
G.nextGame = () => {
  const se = G.S.season;
  if (!se) return null;
  if (se.phase === 'reg') return {opp: se.sched[se.week].opp, label: 'Game ' + (se.week + 1)};
  if (se.phase === 'po') return {opp: se.po.opp, label: se.po.round === 1 ? 'Semifinal' : 'Glory Series'};
  return null;
};

/* ---------- auction house (simulated market) ---------- */
G.mktSlot = () => Math.floor(Date.now() / 600000);
G.listings = () => {
  const slot = G.mktSlot();
  const r = G.rng(slot * 7919 + 13);
  const out = [];
  const base = G.ratings().ovr;
  for (let i = 0; i < 40; i++) {
    const x = r();
    const t = x < 0.28 ? 'B' : x < 0.58 ? 'S' : x < 0.84 ? 'G' : x < 0.97 ? 'E' : 'L';
    const c = G.randomOfTier(t, r);
    const price = Math.round(G.value(c) * (0.85 + r() * 0.6) / 10) * 10;
    const mins = 5 + Math.floor(r() * 115);
    out.push({i, slot, pid: c.id, price, mins});
  }
  const got = G.S.bought[slot] || [];
  void base;
  return out.filter(l => !got.includes(l.i));
};
G.buyListing = l => {
  if (G.S.coins < l.price) return false;
  G.S.coins -= l.price;
  G.S.bought = {[l.slot]: [...(G.S.bought[l.slot] || []), l.i]};
  G.addCard(l.pid);
  G.save();
  return true;
};
G.listCard = (uid, price) => {
  const pid = G.pidOf(uid);
  if (pid == null) return;
  const c = G.card(pid);
  const ratio = price / G.value(c);
  const chance = G.clamp(1.55 - ratio * 0.75, 0.02, 0.97);
  const sells = Math.random() < chance;
  const wait = (40 + Math.random() * 200) * 1000 * (sells ? 1 : 2);
  G.removeCard(uid);
  G.S.listings.push({pid, price, at: Date.now(), until: Date.now() + wait, sells});
  G.save();
};
G.resolveListings = () => {
  const now = Date.now(), done = [];
  G.S.listings = G.S.listings.filter(l => {
    if (now < l.until) return true;
    if (l.sells) { const net = Math.round(l.price * 0.9); G.S.coins += net; done.push({sold: true, pid: l.pid, net}); }
    else { G.addCard(l.pid); done.push({sold: false, pid: l.pid}); }
    return false;
  });
  if (done.length) G.save();
  return done;
};

/* ---------- sets ---------- */
G.setPlan = set => {
  const picks = [];
  const avail = G.owned().filter(o => !G.inLineup(o.uid) && !o.c.career).sort((a, b) => a.c.ovr - b.c.ovr);
  let ok = true;
  for (const n of set.need) {
    if (n.item) { if ((G.S.items[n.item] || 0) < n.n) ok = false; continue; }
    const got = avail.filter(o => o.c.tier === n.tier && (!n.pos || o.c.pos === n.pos) && !picks.includes(o)).slice(0, n.n);
    picks.push(...got);
    if (got.length < n.n) ok = false;
  }
  if (!set.repeat && (G.S.ev['set_' + set.id])) ok = false;
  return {ok, picks};
};
G.doSet = set => {
  const plan = G.setPlan(set);
  if (!plan.ok) return null;
  for (const n of set.need) if (n.item) G.S.items[n.item] -= n.n;
  for (const p of plan.picks) G.removeCard(p.uid);
  const c = set.give.pid != null ? G.card(set.give.pid) : G.randomOfTier(set.give.tier, Math.random);
  G.addCard(c.id);
  if (!set.repeat) G.S.ev['set_' + set.id] = 1;
  G.save();
  return c;
};

/* starting a franchise */
G.startFranchise = teamId => {
  G.S.team = teamId;
  G.S.started = true;
  G.S.lastLogin = G.today();
  for (const [slot, pid] of Object.entries(G.STARTERS)) G.S.lineup[slot] = G.addCard(pid);
  G.newSeason();
  G.save();
};
}
