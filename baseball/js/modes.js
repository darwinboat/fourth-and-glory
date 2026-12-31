/* Ninth & Glory: game modes beyond seasons and events.
   The Call-Up (career story), Ladder (ranked games), Gauntlet (one-loss challenge run), Milestones. */
{
const G = window.G;
const C = G.CAREER;

/* ================= career player cards =================
   A career player is a real card in the collection. His card lives in the save (G.S.ccards)
   and uses ids from G.CAREER_PID up, so the card pool never changes. */
G.CAREER_PID = 100000;
const cache = {};
const hash = G.hash;
G.makeCareerCard = (cc, pid) => {
  const key = [pid, cc.first, cc.last, cc.pos, cc.num, cc.team, cc.ovr].join('|');
  if (cache[key]) return cache[key];
  const c = {id: pid, name: cc.first + ' ' + cc.last, pos: cc.pos, ovr: cc.ovr, tier: G.tierOf(cc.ovr), prog: 'The Call-Up', team: cc.team, num: cc.num,
    a: G.makeAttrs(cc.pos, cc.ovr, G.rng(hash(cc.first + cc.last + cc.pos) + cc.ovr * 977)), career: true};
  return (cache[key] = c);
};
const poolCard = G.card;
G.card = pid => pid >= G.CAREER_PID ? (G.S.ccards[pid - G.CAREER_PID] ? G.makeCareerCard(G.S.ccards[pid - G.CAREER_PID], pid) : null) : poolCard(pid);

/* season totals that feed the milestones */
G.addStats = r => { const s = G.S.stats; s.runs += r.us || 0; s.hr += r.hr || 0; s.ks += r.ks || 0; };

/* ================= The Call-Up ================= */
const CR = () => G.S.career;
G.careerChapter = () => CR() && C.chapters[CR().ch];
G.careerStep = () => { const cr = CR(); if (!cr || cr.done) return null; const ch = C.chapters[cr.ch]; return ch ? ch.steps[cr.st] : null; };
G.careerOvr = (cr = CR()) => {
  if (!cr) return 62;
  const done = cr.done ? C.chapters.length : cr.ch;
  const stars = Object.values(cr.stars || {}).reduce((a, b) => a + b, 0);
  return Math.min(99, C.ovrBase[done] + Math.min(3, Math.floor(stars / 7)) + Math.min(5, (cr.traits || []).length));
};
G.careerSchool = (cr = CR()) => cr && cr.set && cr.set.school || null;
G.careerTeamNow = (cr = CR()) => {
  if (!cr) return 'DRY';
  if (cr.ch === 4 && !cr.done) return 'BUS';
  if (cr.cid != null || cr.ch >= 5) return G.S.team;
  if (cr.ch >= 2 && G.careerSchool(cr)) return G.careerSchool(cr);
  return 'DRY';
};
/* the card shown for the career player right now (before the draft it isn't in the collection yet) */
G.careerCard = (cr = CR()) => {
  if (!cr) return null;
  const cc = {first: cr.first, last: cr.last, pos: cr.pos, num: cr.num, team: G.careerTeamNow(cr), ovr: G.careerOvr(cr)};
  return G.makeCareerCard(cc, cr.cid != null ? G.CAREER_PID + cr.cid : G.CAREER_PID + 99999);
};
G.careerSync = () => {
  const cr = CR(); if (!cr || cr.cid == null) return;
  const cc = G.S.ccards[cr.cid]; if (!cc) return;
  cc.ovr = G.careerOvr(cr); cc.team = G.S.team;
};
G.careerStart = ({first, last, pos, num}) => {
  const others = G.TEAMS.filter(t => t.id !== G.S.team);
  const h = hash(first + last + pos + Date.now());
  const rival = others[h % others.length].id;
  const opp = others.filter(t => t.id !== rival)[(h >>> 5) % (others.length - 1)].id;
  G.S.career = {first, last, pos, num, ch: 0, st: 0, traits: [], stars: {}, set: {}, rival, opp, cid: null, done: false, paid: {}, started: Date.now()};
  G.save();
};
G.careerQuit = () => { G.S.career = null; G.save(); };
const PEOPLE = id => {
  const cr = CR();
  if (id === 'you') return {name: cr.first, role: 'You', c: '#ff7a3d', you: true};
  if (id === 'coach') return C.people[G.careerSchool() === 'WHT' ? 'pryor' : 'salcedo'];
  return C.people[id] || {name: id, role: '', c: '#888'};
};
G.careerPerson = PEOPLE;
G.careerText = s => {
  const cr = CR();
  const school = G.careerSchool();
  const fr = G.team(G.S.team), rv = G.team(cr.rival), sc = school ? G.team(school) : null;
  const map = {first: cr.first, num: cr.num, last: cr.last, name: cr.first + ' ' + cr.last, posName: C.positions[cr.pos].name.toLowerCase(),
    schoolName: sc ? sc.city + ' ' + sc.name : 'Dry Creek', franchiseCity: fr.city, franchiseName: fr.name,
    rivalTeam: 'The ' + rv.city + ' ' + rv.name, };
  return String(s).replace(/\{(\w+)\}/g, (m, k) => map[k] != null ? map[k] : m);
};
G.careerLines = step => (step.lines || []).filter(l => {
  if (!l[2]) return true;
  const [k, v] = l[2].split(':');
  return k === 'school' ? G.careerSchool() === v : true;
});
const give = (r, out) => { if (r) G.give(r, out); };
/* move to the next step; pays a chapter's reward when it ends */
G.careerAdvance = () => {
  const cr = CR(); if (!cr || cr.done) return [];
  const out = [];
  const ch = C.chapters[cr.ch];
  const step = ch.steps[cr.st];
  if (step && step.act === 'draft') G.careerDraft(out);
  cr.st++;
  if (cr.st >= ch.steps.length) {
    if (!cr.paid[ch.id]) {
      cr.paid[ch.id] = 1;
      const r = ch.reward || {};
      give({coins: r.coins || 0, gems: r.gems || 0, trophy: r.trophy || 0}, out);
      if (r.pack) { G.S.free = [...(G.S.free || []), r.pack]; out.push({k: 'pack', n: G.PACKS.find(p => p.id === r.pack).name}); }
    }
    cr.ch++; cr.st = 0;
    if (cr.ch >= C.chapters.length) { cr.done = true; cr.finished = Date.now(); G.S.stats.climbs = (G.S.stats.climbs || 0) + 1; }
  }
  G.careerSync();
  G.save();
  return out;
};
G.careerChoose = idx => {
  const cr = CR(); const step = G.careerStep(); if (!step || step.k !== 'choice') return null;
  const o = step.options[idx];
  if (o.trait && !cr.traits.includes(o.trait)) cr.traits.push(o.trait);
  if (o.set) Object.assign(cr.set, o.set);
  return o;
};
G.careerDraft = out => {
  const cr = CR(); if (cr.cid != null) return;
  cr.cid = G.S.ccards.length;
  G.S.ccards.push({first: cr.first, last: cr.last, pos: cr.pos, num: cr.num, team: G.S.team, ovr: G.careerOvr(cr)});
  const uid = G.addCard(G.CAREER_PID + cr.cid);
  // he starts if he's better than whoever has his spot
  const slot = C.positions[cr.pos].slot;
  const cur = G.slotCard(slot);
  if (!cur || cur.ovr < G.careerOvr(cr)) G.S.lineup[slot] = uid;
  if (out) out.push({k: 'drafted', n: cr.first + ' ' + cr.last});
};
const teamFor = (who, cr) => who === 'hs' ? 'DRY' : who === 'minors' ? 'BUS' : who === 'school' ? (G.careerSchool(cr) || 'CST') : who === 'franchise' ? G.S.team
  : who === 'league' ? cr.opp : who === 'rival' ? cr.rival : who;
/* the challenge for a story moment, built for the player's position */
G.careerMomentEv = (step, replay) => {
  const cr = CR();
  const b = step.by[cr.pos] || step.by.BAT;
  const usId = teamFor(step.us, cr), oppId = teamFor(step.opp, cr);
  const card = G.makeCareerCard({first: cr.first, last: cr.last, pos: cr.pos, num: cr.num, team: usId, ovr: G.careerOvr(cr)}, G.CAREER_PID + 99998);
  const hype = step.id === 'c4m1' && cr.set.hype ? 2 : 0;
  return Object.assign({}, b, {id: 'cl_' + step.id, name: step.title, us: {id: usId, ovr: step.usOvr}, oppId, opp: step.oppOvr + hype,
    star: {slot: C.positions[cr.pos].slot, card}, winTitle: replay ? 'Moment replayed' : 'Moment won', loseTitle: 'Not this time', winBtn: replay ? 'Done' : 'Continue the story', career: step.id});
};
G.careerMomentDone = (step, res, replay) => {
  const cr = CR(); const rw = [];
  if (!res.win || !cr) return {rewards: rw};
  const before = G.careerOvr(cr);
  const prev = cr.stars[step.id] || 0;
  if (!prev && !replay) give(step.reward, rw);
  cr.stars[step.id] = Math.max(prev, res.stars);
  const cur = G.careerStep();
  if (!replay && cur && cur.id === step.id) rw.push(...G.careerAdvance());
  if (replay) {
    G.careerSync(); G.save();
    const now = G.careerOvr(cr);
    return {rewards: rw, note: now > before ? `More stars! ${G.esc(cr.first)} is now ${now} OVR.` : `Stars count toward ${G.esc(cr.first)}'s rating: every 7 adds a point, up to 3.`};
  }
  G.careerSync();
  G.save();
  return {rewards: rw, note: `${G.esc(cr.first)} is now ${G.careerOvr(cr)} OVR.`};
};

/* ================= Ladder: ranked games against the computer ================= */
G.LADDER = [
  {name: 'Rookie I'}, {name: 'Rookie II'}, {name: 'Pro I'}, {name: 'Pro II'}, {name: 'All-Star I'},
  {name: 'All-Star II'}, {name: 'Elite I'}, {name: 'Elite II'}, {name: 'Legend I'}, {name: 'Legend II'},
];
G.LADDER_REWARDS = [null, {coins: 1000, gems: 5}, {coins: 1500, gems: 10, pack: 'silver'}, {coins: 2000, gems: 10}, {coins: 2500, gems: 15, pack: 'gold'},
  {coins: 3000, gems: 20}, {coins: 4000, gems: 25, pack: 'elite'}, {coins: 5000, gems: 30}, {coins: 6000, gems: 40, pack: 'elite'}, {coins: 8000, gems: 60, pack: 'legend'}];
G.ladderRank = () => Math.min(9, Math.floor(G.S.ladder.pts / 100));
G.ladderOppOvr = rank => 58 + rank * 4;
G.ladderNextOpp = () => {
  const L = G.S.ladder;
  if (!L.next || L.next.rank !== G.ladderRank()) {
    const others = G.TEAMS.filter(t => t.id !== G.S.team);
    const rank = G.ladderRank();
    L.next = {rank, oppId: others[Math.floor(Math.random() * others.length)].id, ovr: G.clamp(G.ladderOppOvr(rank) + Math.round(Math.random() * 4 - 2), 50, 97)};
  }
  return L.next;
};
G.ladderResult = r => {
  const L = G.S.ladder, rw = [];
  const before = G.ladderRank();
  let delta;
  if (r.res === 'W') { L.w++; L.streak = Math.max(1, L.streak + 1); delta = 35 + (L.streak >= 3 ? 15 : L.streak >= 2 ? 10 : 0) + (r.us - r.them >= 4 ? 5 : 0); }
  else if (r.res === 'T') { L.t++; L.streak = 0; delta = 5; }
  else { L.l++; L.streak = 0; delta = -20; }
  const floor = Math.floor(before / 2) * 200;   // you never drop out of a division you reached
  L.pts = Math.max(floor, Math.min(999, L.pts + delta));
  const after = G.ladderRank();
  L.best = Math.max(L.best, after);
  G.give({coins: r.res === 'W' ? 500 + before * 100 : r.res === 'T' ? 300 : 150, xp: r.res === 'W' ? 120 : 60}, rw);
  if (r.res === 'W') { G.S.stats.games++; G.S.stats.wins++; } else G.S.stats.games++;
  G.addStats(r);
  for (let k = before + 1; k <= after; k++) {
    if (L.paid[k]) continue;
    L.paid[k] = 1;
    const pr = G.LADDER_REWARDS[k];
    if (pr) { G.give({coins: pr.coins, gems: pr.gems}, rw); if (pr.pack) { G.S.free = [...(G.S.free || []), pr.pack]; rw.push({k: 'pack', n: G.PACKS.find(p => p.id === pr.pack).name}); } }
  }
  L.next = null;
  G.save();
  return {rewards: rw, kind: 'ladder', delta, rankBefore: before, rankAfter: after};
};

/* ================= Gauntlet: ten rounds, one loss ends the run ================= */
G.GAUNT_N = 10;
const GT = [
  r => ({side: 'bat', outs: 0, on: [0, 0, 0], goal: 'hit', pas: r > 6 ? 3 : 2, desc: `Get a hit with ${r > 6 ? 3 : 2} batters.`}),
  r => ({side: 'bat', outs: 0, on: [0, 1, 0], goal: 'runs:1', desc: 'Runner on second, nobody out. Score a run.'}),
  r => ({side: 'derby', pitches: 10, stars: [2 + Math.floor(r / 4), 4 + Math.floor(r / 4), 6 + Math.floor(r / 4)], desc: `Hit ${2 + Math.floor(r / 4)} home runs in 10 pitches.`}),
  r => ({side: 'pit', outs: 0, on: [0, 0, 0], goal: 'runs:0', desc: 'Pitch a full inning without a run.'}),
  r => ({side: 'bat', outs: 1, on: [1, 0, 1], goal: 'runs:1', desc: 'Runners on the corners, one out. Score a run.'}),
  r => ({side: 'pit', outs: 2, on: [0, 1, 1], goal: 'runs:0', desc: 'Two outs, runners on second and third. No runs.'}),
  r => ({side: 'pit', outs: 0, on: [0, 0, 0], goal: 'k:1', desc: 'Get a strikeout before you get 3 outs.'}),
  r => ({side: 'bat', outs: 0, on: [1, 1, 0], goal: 'runs:2', desc: 'Runners on first and second, nobody out. Score 2 runs.'}),
  r => ({side: 'pit', outs: 1, on: [1, 0, 0], goal: 'runs:0', desc: 'One out, runner on first. No runs.'}),
];
G.gauntRound = (run, round) => {
  const rnd = G.rng((run.seed + round * 7919) >>> 0);
  // a different kind of challenge every round, in an order fixed for this run
  const order = run.order || (run.order = (() => { const a = GT.map((_, i) => i); const rr = G.rng(run.seed >>> 0); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rr() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })());
  const t = GT[order[(round - 1) % order.length]](round);
  const others = G.TEAMS.filter(x => x.id !== G.S.team);
  return Object.assign(t, {id: 'g' + round + '_' + run.seed, name: `Gauntlet · Round ${round}`, oppId: others[Math.floor(rnd() * others.length)].id,
    opp: Math.round(58 + round * 3.5), noRetry: true, quitText: 'Quitting ends your Gauntlet run.', winTitle: round >= G.GAUNT_N ? 'Gauntlet cleared!' : `Round ${round} cleared`, loseTitle: 'Run over'});
};
G.GAUNT_BONUS = {3: {gems: 5}, 5: {gems: 15}, 7: {gems: 25}, 10: {gems: 60, pack: 'elite'}};
G.gauntStart = () => { G.S.gaunt.run = {seed: (Math.random() * 1e9) >>> 0, round: 1}; G.S.gaunt.runs++; G.save(); return G.S.gaunt.run; };
G.gauntResult = (round, res) => {
  const g = G.S.gaunt, rw = [];
  if (!res.win) { g.run = null; G.save(); return {rewards: rw, lost: true}; }
  G.give({coins: 150 + round * 100, xp: 30 + round * 10}, rw);
  g.best = Math.max(g.best, round);
  const b = G.GAUNT_BONUS[round];
  if (b && !g.paid[round]) {
    g.paid[round] = 1;
    G.give({gems: b.gems}, rw);
    if (b.pack) { G.S.free = [...(G.S.free || []), b.pack]; rw.push({k: 'pack', n: G.PACKS.find(p => p.id === b.pack).name}); }
  }
  if (round >= G.GAUNT_N) { g.run = null; g.clears++; } else g.run.round = round + 1;
  G.save();
  return {rewards: rw};
};

/* ================= Milestones ================= */
const owned = () => G.owned();
const evStars = prog => G.EVENTS.filter(e => e.prog === prog).reduce((a, e) => a + (G.S.ev[e.id] || 0), 0);
G.MILESTONES = [
  {id: 'win1',   name: 'First win',            desc: 'Win a game.',                 goal: 1,   v: () => G.S.stats.wins,         reward: {coins: 500}},
  {id: 'win10',  name: 'Double digits',        desc: 'Win 10 games.',                      goal: 10,  v: () => G.S.stats.wins,         reward: {coins: 2000, gems: 10}},
  {id: 'win50',  name: 'Fifty and counting',   desc: 'Win 50 games.',                      goal: 50,  v: () => G.S.stats.wins,         reward: {gems: 50, pack: 'elite'}},
  {id: 'hr20',   name: 'Going, going',         desc: 'Hit 20 home runs in games.',         goal: 20,  v: () => G.S.stats.hr,           reward: {coins: 2500, gems: 10}},
  {id: 'k50',    name: 'Backwards K',          desc: 'Strike out 50 batters in games.',    goal: 50,  v: () => G.S.stats.ks,           reward: {coins: 2500, gems: 10}},
  {id: 'run100', name: 'Crossing the plate',   desc: 'Score 100 runs in games.',           goal: 100, v: () => G.S.stats.runs,         reward: {gems: 25}},
  {id: 'title1', name: 'Series champion',      desc: 'Win the Glory Series in Season mode.',   goal: 1,   v: () => G.S.stats.titles,       reward: {gems: 40, pack: 'gold'}},
  {id: 'ovr70',  name: 'Contender',            desc: 'Reach a 70 team rating.',            goal: 70,  v: () => G.ratings().ovr,         reward: {coins: 1500}},
  {id: 'ovr85',  name: 'Powerhouse',           desc: 'Reach an 85 team rating.',           goal: 85,  v: () => G.ratings().ovr,         reward: {gems: 30}},
  {id: 'cards100', name: 'Collector',          desc: 'Own 100 player cards.',              goal: 100, v: () => G.S.cards.length,       reward: {coins: 3000}},
  {id: 'legend1', name: 'Legendary',           desc: 'Own a Legend player.',               goal: 1,   v: () => owned().filter(o => o.c && o.c.tier === 'L').length, reward: {gems: 20}},
  {id: 'packs10', name: 'Pack rat',            desc: 'Open 10 packs.',                     goal: 10,  v: () => G.S.stats.packs || 0,   reward: {coins: 1500}},
  {id: 'train',  name: 'Ready for the opener', desc: 'Finish every Spring training lesson.', goal: G.EVENTS.filter(e => e.prog === 'train').length, v: () => G.EVENTS.filter(e => e.prog === 'train' && G.S.ev[e.id]).length, reward: {coins: 1000, gems: 5}},
  {id: 'rr24',   name: 'Rising star',          desc: 'Earn all 24 Fresh Arms stars.',   goal: 24,  v: () => evStars('rr'),          reward: {gems: 25}},
  {id: 'climb2', name: 'Down goes Harlow',     desc: 'Finish chapter 2 of The Call-Up.',     goal: 2,   v: () => G.S.career ? (G.S.career.done ? 7 : G.S.career.ch) : (G.S.stats.climbs ? 7 : 0), reward: {coins: 1500}},
  {id: 'climb5', name: 'Draft day',            desc: 'Get drafted in The Call-Up.',          goal: 1,   v: () => G.S.ccards.length ? 1 : 0, reward: {gems: 20}},
  {id: 'climb7', name: 'The whole road',       desc: 'Win the Glory Series in The Call-Up.',   goal: 1,   v: () => G.S.stats.climbs || 0,  reward: {gems: 50}},
  {id: 'lad4',   name: 'All-Star',             desc: 'Reach All-Star I on the Ladder.',     goal: 5,   v: () => G.S.ladder.best + 1,    reward: {gems: 20}},
  {id: 'lad9',   name: 'Top of the ladder',    desc: 'Reach Legend II on the Ladder.',     goal: 10,  v: () => G.S.ladder.best + 1,    reward: {gems: 60}},
  {id: 'g5',     name: 'Halfway there',        desc: 'Clear round 5 of the Gauntlet.',     goal: 5,   v: () => G.S.gaunt.best,         reward: {coins: 2000}},
  {id: 'g10',    name: 'Survivor',             desc: 'Clear all 10 Gauntlet rounds.',      goal: 10,  v: () => G.S.gaunt.best,         reward: {gems: 40}},
];
G.msState = m => { const v = Math.min(m.goal, m.v() || 0); return {v, done: v >= m.goal, claimed: !!G.S.ms[m.id]}; };
G.msClaimable = () => G.MILESTONES.filter(m => { const s = G.msState(m); return s.done && !s.claimed; }).length;
G.msClaim = id => {
  const m = G.MILESTONES.find(x => x.id === id); if (!m) return null;
  const s = G.msState(m); if (!s.done || s.claimed) return null;
  G.S.ms[id] = Date.now();
  const rw = [];
  G.give({coins: m.reward.coins || 0, gems: m.reward.gems || 0}, rw);
  if (m.reward.pack) { G.S.free = [...(G.S.free || []), m.reward.pack]; rw.push({k: 'pack', n: G.PACKS.find(p => p.id === m.reward.pack).name}); }
  G.save();
  return rw;
};
}
