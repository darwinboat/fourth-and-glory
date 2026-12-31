/* Ninth & Glory: static data, card pool, pitches, events */
window.G = window.G || {};
{
const G = window.G;

G.VERSION = '1.1';
/* seeded random (mulberry32) */
G.rng = seed => {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
G.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
G.fmt = n => Math.round(n).toLocaleString('en-US');
G.esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- fictional league ---------- */
G.TEAMS = [
  {id:'SML', city:'Ironport',      name:'Smelters',     c1:'#40464f', c2:'#ff7a1a'},
  {id:'COP', city:'Redwater',      name:'Copperheads',  c1:'#a8242c', c2:'#f1dcae'},
  {id:'LAN', city:'Northgate',     name:'Lanterns',     c1:'#2d2f78', c2:'#ffd86b'},
  {id:'TID', city:'Bayshore',      name:'Tidebreakers', c1:'#0f8b8d', c2:'#ffe1d6'},
  {id:'QRY', city:'Granite Falls', name:'Quarrymen',    c1:'#2f5d3a', c2:'#e8e2c8'},
  {id:'KNG', city:'Lakeside',      name:'Kingfishers',  c1:'#1d5fbf', c2:'#ffffff'},
  {id:'PIK', city:'Coppertown',    name:'Pickaxes',     c1:'#b8682f', c2:'#1d1a17'},
  {id:'SUN', city:'Sunvale',       name:'Sundogs',      c1:'#e9b520', c2:'#1a1a1a'},
  {id:'ICE', city:'Frostford',     name:'Icebreakers',  c1:'#7cc4ea', c2:'#15304a'},
  {id:'RKS', city:'Kingsbridge',   name:'Rooks',        c1:'#5b2a86', c2:'#f0c040'},
  {id:'FOG', city:'Harborview',    name:'Foghorns',     c1:'#26405a', c2:'#c4d0da'},
  {id:'THR', city:'Prairie City',  name:'Threshers',    c1:'#6b4325', c2:'#f3c868'},
];
/* teams that only appear in The Call-Up story mode */
G.XTEAMS = [
  {id:'DRY', city:'Dry Creek',     name:'Crows',        c1:'#2b2b33', c2:'#ffb347'},
  {id:'MAP', city:'Maple Hollow',  name:'Beavers',      c1:'#7a4a22', c2:'#fff0d0'},
  {id:'HRN', city:'Harlow',        name:'Hornets',      c1:'#d8a016', c2:'#17171c'},
  {id:'CST', city:'Coastal State', name:'Mariachis',    c1:'#157a8c', c2:'#ffe08a'},
  {id:'WHT', city:'Whitfield',     name:'Scholars',     c1:'#6c1f3a', c2:'#f2e6c8'},
  {id:'NVL', city:'Northvale',     name:'Badgers',      c1:'#3b4a56', c2:'#f0f0f0'},
  {id:'BUS', city:'Cobble Bay',    name:'Night Buses',  c1:'#23356b', c2:'#ffd23f'},
  {id:'MUL', city:'Tin Valley',    name:'Mules',        c1:'#5a5148', c2:'#e8743b'},
];
G.team = id => G.TEAMS.find(t => t.id === id) || G.XTEAMS.find(t => t.id === id) || G.TEAMS[0];

const FIRST = ['Marcus','Dante','Tomas','Colby','Jalen','Reese','Brody','Quinton','Hideo','Elijah','Mateo','Kellen','Trey','Isaiah','Cade','Andres','Rafael','Silas','Damon','Lucas','Xavier','Bryce','Luis','Tobias','Nico','Devin','Grant','Omar','Zeke','Corey','Jace','Desmond','Ronan','Kenji','Theo','Amari','Landon','Rocco','Kai','Emmett','Joaquin','Wes','Dorian','Hollis','Emilio','Beau','Cyrus','Felix','Gideon','Royce','Kendrick','Shane','Hector','Ty','Augustin','Easton','Bennett','Jericho','Calvin','Otis'];
const LAST = ['Okafor','Brandt','Castellano','Delacroix','Fairbanks','Holloway','Whitlock','Achebe','Marlowe','Pettigrew','Rourke','Vasquez','Lindqvist','Abernathy','Quarles','Stroud','Kimbrough','Navarro','Oduya','Penhall','Ridgeway','Tolliver','Underhill','Valente','Wexford','Yarbrough','Zamora','Blackwood','Carrington','Dunmore','Ellison','Faulkner','Galloway','Hargrove','Ironside','Jessup','Kurosawa','Larkspur','Merriweather','Northcutt','Oyelaran','Prescott','Quintero','Rainwater','Sorensen','Thibodeaux','Umber','Vanterpool','Winslow','Achterberg','Bellweather','Coldiron','Drummond','Easterly','Fontaine','Greenleaf','Hawthorne','Ivory','Jubilee','Kettering','Lovejoy','Mabry','Nightingale','Oakes','Pemberton','Roundtree','Stonecipher','Truelove','Wakefield','Youngblood','Ashby','Tanabe','Copeland','Dewberry','Everhart','Fairweather','Goodnight','Hollister'];
G.NAMES = {FIRST, LAST};

/* ---------- positions ---------- */
G.POS_LIST = ['SP','RP','C','1B','2B','3B','SS','OF'];
G.POS_NAME = {SP:'Starting pitcher',RP:'Relief pitcher',C:'Catcher','1B':'First baseman','2B':'Second baseman','3B':'Third baseman',SS:'Shortstop',OF:'Outfielder','*':'Hitter'};
const ATTRS = ['CON','POW','EYE','SPD','FLD','ARM','VEL','CTL','BRK','STA'];
G.ATTR_NAME = {CON:'Contact',POW:'Power',EYE:'Plate vision',SPD:'Speed',FLD:'Fielding',ARM:'Arm strength',VEL:'Velocity',CTL:'Control',BRK:'Break',STA:'Stamina'};
const BIAS = {
  SP:{VEL:-1,CTL:1,BRK:0,STA:5,ARM:-4,FLD:-18,SPD:-34},
  RP:{VEL:4,CTL:-2,BRK:2,STA:-26,ARM:-2,FLD:-20,SPD:-34},
  C:{CON:-4,POW:0,EYE:1,SPD:-26,FLD:3,ARM:5},
  '1B':{CON:0,POW:6,EYE:2,SPD:-24,FLD:-2,ARM:-14},
  '2B':{CON:4,POW:-9,EYE:1,SPD:2,FLD:4,ARM:-8},
  '3B':{CON:0,POW:4,EYE:0,SPD:-10,FLD:2,ARM:5},
  SS:{CON:1,POW:-6,EYE:-1,SPD:4,FLD:6,ARM:4},
  OF:{CON:1,POW:1,EYE:0,SPD:4,FLD:0,ARM:0},
};
const HIT = ['CON','POW','EYE','SPD','FLD','ARM'], PIT = ['VEL','CTL','BRK','STA'];
G.KEY_ATTRS = {SP:PIT,RP:PIT,C:HIT,'1B':HIT,'2B':HIT,'3B':HIT,SS:HIT,OF:HIT};
G.isP = pos => pos === 'SP' || pos === 'RP';

G.TIERS = {
  B:{name:'Bronze', lo:50, hi:64},
  S:{name:'Silver', lo:65, hi:74},
  G:{name:'Gold',   lo:75, hi:82},
  E:{name:'Elite',  lo:83, hi:90},
  L:{name:'Legend', lo:91, hi:98},
};
G.tierOf = ovr => ovr >= 91 ? 'L' : ovr >= 83 ? 'E' : ovr >= 75 ? 'G' : ovr >= 65 ? 'S' : 'B';
G.value = c => Math.round(Math.round(80 * Math.pow(1.14, c.ovr - 50) / 10) * 10 * (c.prog === 'Fresh Arms' ? 1.3 : 1));
G.quickSell = c => Math.max(25, Math.round(G.value(c) * 0.25 / 5) * 5);

G.makeAttrs = (pos, ovr, r) => {
  const a = {}, b = BIAS[pos];
  for (const k of ATTRS) a[k] = k in b ? G.clamp(Math.round(ovr + b[k] + (r() - 0.5) * 12), 20, 99) : Math.round(20 + r() * 14);
  return a;
};

/* ---------- pitches ----------
   mph: added to the pitcher's fastball speed. bx/bz: how far the ball bends (bx toward the
   pitcher's glove side, bz down). diff: how much trickier it is to square up. */
G.PITCHES = {
  FF: {name:'Fastball',  mph:0,   bx:-0.10, bz:-0.10, c:'#ff6a5a'},
  SI: {name:'Sinker',    mph:-2,  bx:-0.55, bz:0.55,  c:'#ff9a3d'},
  CT: {name:'Cutter',    mph:-5,  bx:0.45,  bz:0.15,  c:'#ffd23f'},
  SL: {name:'Slider',    mph:-9,  bx:0.95,  bz:0.55,  c:'#4cc9f0'},
  CB: {name:'Curveball', mph:-16, bx:0.45,  bz:1.45,  c:'#b388eb'},
  CH: {name:'Changeup',  mph:-11, bx:-0.45, bz:0.65,  c:'#3ddc97'},
  FS: {name:'Splitter',  mph:-8,  bx:-0.10, bz:1.05,  c:'#f78ad1'},
};
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
G.hash = hash;
/* batting side, throwing hand and pitch mix come from the player's name, so they never change */
G.traitsOf = (name, pos) => {
  const r = G.rng(hash(name + pos));
  const lefty = r() < (pos === 'C' || pos === '3B' || pos === 'SS' || pos === '2B' ? 0 : 0.28);
  const bats = r() < (lefty ? 0.85 : 0.3) ? 'L' : 'R';
  const mix = ['FF'];
  const pool = ['SI', 'CT', 'SL', 'CB', 'CH', 'FS'];
  const n = pos === 'RP' ? 2 : 3;
  while (mix.length < n + 1) mix.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  // everyone has at least one off-speed pitch
  if (!mix.some(p => p === 'CB' || p === 'CH' || p === 'FS')) mix[mix.length - 1] = 'CH';
  return {throws: lefty ? 'L' : 'R', bats, mix};
};
G.handText = c => { const t = G.traitsOf(c.name, c.pos); return G.isP(c.pos) ? 'Throws ' + (t.throws === 'L' ? 'left' : 'right') : 'Bats ' + (t.bats === 'L' ? 'left' : 'right') + ', throws ' + (t.throws === 'L' ? 'left' : 'right'); };

/* ---------- the card pool (deterministic) ---------- */
const COUNTS = {SP:1.6, RP:1.5, C:1, '1B':1, '2B':1, '3B':1, SS:1, OF:2.2};
const PER_TIER = {B:9, S:8, G:7, E:5, L:2};
G.POOL = [];
const numOf = (pos, r) => G.isP(pos) ? 20 + Math.floor(r() * 45) : pos === 'OF' ? 7 + Math.floor(r() * 40) : 1 + Math.floor(r() * 35);
G.numOf = numOf;
{
  const r = G.rng(1999);
  const used = new Set();
  const nm = () => { for (;;) { const n = FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)]; if (!used.has(n)) { used.add(n); return n; } } };
  const add = (pos, ovr, prog) => {
    const name = nm();
    const c = {id: G.POOL.length, name, pos, ovr, tier: G.tierOf(ovr), prog, team: G.TEAMS[Math.floor(r() * G.TEAMS.length)].id, num: numOf(pos, r), a: G.makeAttrs(pos, ovr, r)};
    G.POOL.push(c);
    return c;
  };
  for (const pos of G.POS_LIST) for (const t of Object.keys(PER_TIER)) {
    const n = Math.max(1, Math.round(PER_TIER[t] * COUNTS[pos])), T = G.TIERS[t];
    for (let i = 0; i < n; i++) {
      const ovr = Math.round(T.lo + (T.hi - T.lo) * (n === 1 ? r() : i / (n - 1)) * 0.92 + r() * 1.5);
      add(pos, G.clamp(ovr, T.lo, T.hi), t === 'L' ? 'Legends' : t === 'E' ? 'Elite' : 'Core');
    }
  }
  /* starter roster cards: one per lineup slot, low bronze */
  G.STARTERS = {};
  for (const [slot, pos] of [['C','C'],['1B','1B'],['2B','2B'],['3B','3B'],['SS','SS'],['LF','OF'],['CF','OF'],['RF','OF'],['DH','1B'],['SP','SP'],['RP','RP'],['CL','RP']])
    G.STARTERS[slot] = add(pos, 52 + Math.floor(r() * 7), 'Starter').id;
  /* set-only program cards */
  G.RR_CARDS = {};
  for (const [pos, ovr] of [['SP',87],['SS',86],['OF',87],['C',85],['1B',86],['RP',88]]) G.RR_CARDS[pos] = add(pos, ovr, 'Fresh Arms').id;
  G.LEG_SET = {};
  for (const [pos, ovr] of [['SP',97],['OF',96],['3B',95],['SS',96]]) G.LEG_SET[pos] = add(pos, ovr, 'Legends Tour').id;
}
G.card = pid => G.POOL[pid];
G.packable = G.POOL.filter(c => c.prog === 'Core' || c.prog === 'Elite' || c.prog === 'Legends');

/* ---------- lineup slots. p '*' takes any hitter ---------- */
G.SLOTS = [
  {s:'C',p:'C',side:'H'},{s:'1B',p:'1B',side:'H'},{s:'2B',p:'2B',side:'H'},{s:'3B',p:'3B',side:'H'},{s:'SS',p:'SS',side:'H'},
  {s:'LF',p:'OF',side:'H'},{s:'CF',p:'OF',side:'H'},{s:'RF',p:'OF',side:'H'},{s:'DH',p:'*',side:'H'},
  {s:'SP',p:'SP',side:'P'},{s:'RP',p:'RP',side:'P'},{s:'CL',p:'RP',side:'P'},
];
G.SLOT_NAME = {C:'Catcher','1B':'First base','2B':'Second base','3B':'Third base',SS:'Shortstop',LF:'Left field',CF:'Center field',RF:'Right field',DH:'Designated hitter',SP:'Starting pitcher',RP:'Relief pitcher',CL:'Closer'};
G.fits = (pos, slotPos) => slotPos === '*' ? !G.isP(pos) : pos === slotPos;

/* ---------- live events ----------
   side: bat | pit | derby.  outs/on: the situation (on = runners on 1st, 2nd, 3rd).
   goals when batting: hit, xbh, hr, runs:N.  pas = plate appearances you get (otherwise until 3 outs).
   goals when pitching: runs:N (allow at most N runs before 3 outs), k:N (strikeouts before 3 outs). */
G.PROGRAMS = [
  {id:'train', name:'Spring training', blurb:'Learn the controls. One-time rewards.', item:null},
  {id:'rr',    name:'Fresh Arms',      blurb:'Earn rookie badges to unlock 85+ program players in Sets.', item:'badge'},
  {id:'leg',   name:'Legends Tour',    blurb:'Tough spots against elite teams. Earn legend tokens.', item:'token'},
];
G.EVENTS = [
  {id:'t1', prog:'train', name:'Batting practice',  desc:'Hit 1 home run in 8 easy pitches.', side:'derby', pitches:8, stars:[1,2,3], opp:50, reward:{coins:400, xp:60}},
  {id:'t2', prog:'train', name:'Put it in play',    desc:'Get a hit. You have 3 batters.', side:'bat', outs:0, on:[0,0,0], pas:3, goal:'hit', opp:52, reward:{coins:400, xp:60}},
  {id:'t3', prog:'train', name:'Paint the corners', desc:'Strike out a batter before you get 3 outs.', side:'pit', outs:0, on:[0,0,0], goal:'k:1', opp:52, reward:{coins:400, xp:60}},
  {id:'t4', prog:'train', name:'Two and through',   desc:'One out, runner on first. Finish the inning without a run.', side:'pit', outs:1, on:[1,0,0], goal:'runs:0', opp:54, reward:{coins:500, xp:70}},
  {id:'t5', prog:'train', name:'Bring the run home',    desc:'Runner on second, nobody out. Score a run.', side:'bat', outs:0, on:[0,1,0], goal:'runs:1', opp:55, reward:{coins:600, xp:80, gems:10}},

  {id:'r1', prog:'rr', name:'Rookie debut',        desc:'Get a hit with 2 batters.', side:'bat', outs:0, on:[0,0,0], pas:2, goal:'hit', opp:60, reward:{coins:350, xp:50}},
  {id:'r2', prog:'rr', name:'Ducks on the pond',   desc:'Bases loaded, one out. Score 2 runs.', side:'bat', outs:1, on:[1,1,1], goal:'runs:2', opp:62, reward:{coins:350, xp:50}},
  {id:'r3', prog:'rr', name:'Out of the jam',      desc:'Runners on first and second, one out. No runs.', side:'pit', outs:1, on:[1,1,0], goal:'runs:0', opp:62, reward:{coins:400, xp:60}},
  {id:'r4', prog:'rr', name:'Swing away',          desc:'Hit 3 home runs in 10 pitches.', side:'derby', pitches:10, stars:[3,4,6], opp:60, reward:{coins:400, xp:60}},
  {id:'r5', prog:'rr', name:'Walk it off',         desc:'Tie game, last of the ninth, nobody on. Score a run.', side:'bat', outs:0, on:[0,0,0], goal:'runs:1', inn:9, score:[3,3], opp:65, reward:{coins:550, xp:80}},
  {id:'r6', prog:'rr', name:'Strike out the side', desc:'Get 2 strikeouts in one inning.', side:'pit', outs:0, on:[0,0,0], goal:'k:2', opp:67, reward:{coins:550, xp:80}},
  {id:'r7', prog:'rr', name:'Gap to gap',          desc:'Get a double or better. You have 4 batters.', side:'bat', outs:0, on:[0,0,0], pas:4, goal:'xbh', opp:68, reward:{coins:600, xp:90}},
  {id:'r8', prog:'rr', name:'First save',          desc:'Up by one in the ninth, nobody out. Hold the lead.', side:'pit', outs:0, on:[0,0,0], goal:'runs:0', inn:9, score:[4,3], opp:72, reward:{coins:800, xp:120}},

  {id:'l1', prog:'leg', name:'Upper deck',         desc:'Hit 5 home runs in 12 pitches.', side:'derby', pitches:12, stars:[5,7,9], opp:78, reward:{coins:900, xp:120}},
  {id:'l2', prog:'leg', name:'Facing an ace',      desc:'Score a run against an 84 OVR staff.', side:'bat', outs:0, on:[0,0,0], goal:'runs:1', opp:84, reward:{coins:1100, xp:150}},
  {id:'l3', prog:'leg', name:'No room at all',     desc:'Bases loaded, one out against an 85 OVR lineup. No runs.', side:'pit', outs:1, on:[1,1,1], goal:'runs:0', opp:85, reward:{coins:1200, xp:160}},
  {id:'l4', prog:'leg', name:'Ninth and glory',    desc:'Down one, two outs, runners on second and third. Score 2.', side:'bat', outs:2, on:[0,1,1], goal:'runs:2', inn:9, score:[3,4], opp:86, reward:{coins:1200, xp:160}},
  {id:'l5', prog:'leg', name:'Grand finish',       desc:'Down three, nobody out, runner on first. Score 4 against an 88 OVR staff.', side:'bat', outs:0, on:[1,0,0], goal:'runs:4', inn:9, score:[2,5], opp:88, reward:{coins:1800, xp:240, gems:15}},
  {id:'l6', prog:'leg', name:'Slam the door',      desc:'Runner on third, one out against a 90 OVR lineup. No runs.', side:'pit', outs:1, on:[0,0,1], goal:'runs:0', inn:9, score:[1,0], opp:90, reward:{coins:2000, xp:260, gems:15}},
];
G.DAILY_POOL = [
  {name:'Daily derby',       desc:'Hit 3 home runs in 10 pitches.', side:'derby', pitches:10, stars:[3,5,7]},
  {name:'Daily knock',       desc:'Get a hit with 2 batters.', side:'bat', outs:0, on:[0,0,0], pas:2, goal:'hit'},
  {name:'Daily rally',       desc:'Runners on first and second, one out. Score 2 runs.', side:'bat', outs:1, on:[1,1,0], goal:'runs:2'},
  {name:'Daily clean inning',desc:'Pitch a full inning without a run.', side:'pit', outs:0, on:[0,0,0], goal:'runs:0'},
  {name:'Daily heat',        desc:'Get 2 strikeouts in one inning.', side:'pit', outs:0, on:[0,0,0], goal:'k:2'},
  {name:'Daily escape',      desc:'Runners on second and third, two outs. No runs.', side:'pit', outs:2, on:[0,1,1], goal:'runs:0'},
  {name:'Daily gapper',      desc:'Get a double or better. You have 4 batters.', side:'bat', outs:0, on:[0,0,0], pas:4, goal:'xbh'},
  {name:'Daily clutch hit',  desc:'Runner on third, two outs. Bring the run home.', side:'bat', outs:2, on:[0,0,1], goal:'runs:1'},
];

/* ---------- sets ---------- */
G.SETS = [
  {id:'up_b', name:'Bronze trade-up', desc:'Trade 5 Bronze players for a random Silver.', need:[{tier:'B', n:5}], give:{tier:'S'}, repeat:1},
  {id:'up_s', name:'Silver trade-up', desc:'Trade 5 Silver players for a random Gold.', need:[{tier:'S', n:5}], give:{tier:'G'}, repeat:1},
  {id:'up_g', name:'Gold trade-up',   desc:'Trade 5 Gold players for a random Elite.', need:[{tier:'G', n:5}], give:{tier:'E'}, repeat:1},
  ...Object.entries(G.RR_CARDS).map(([pos, pid]) => ({id:'rr_'+pos, name:'Fresh Arms ' + pos, desc:'12 rookie badges and 1 Gold ' + pos + '.', need:[{item:'badge', n:12}, {tier:'G', pos, n:1}], give:{pid}, prog:'rr'})),
  ...Object.entries(G.LEG_SET).map(([pos, pid]) => ({id:'lg_'+pos, name:'Legends Tour ' + pos, desc:'15 legend tokens and 2 Elite players.', need:[{item:'token', n:15}, {tier:'E', n:2}], give:{pid}, prog:'leg'})),
];

/* ---------- store ---------- */
G.PACKS = [
  {id:'bronze', name:'Bronze pack', cost:800,  cur:'coins', n:5, odds:{B:.8, S:.18, G:.02}, blurb:'5 players. Mostly Bronze.'},
  {id:'silver', name:'Silver pack', cost:2500, cur:'coins', n:5, odds:{B:.25, S:.6, G:.15}, blurb:'5 players. Mostly Silver, Gold possible.'},
  {id:'gold',   name:'Gold pack',   cost:7500, cur:'coins', n:5, odds:{S:.55, G:.41, E:.04}, guar:'G', blurb:'5 players. 1 Gold guaranteed.'},
  {id:'pro',    name:'Pro pack',    cost:40,   cur:'gems',  n:5, odds:{S:.35, G:.5, E:.15}, guar:'G', blurb:'5 players. Elite chance boosted.'},
  {id:'elite',  name:'Elite pack',  cost:120,  cur:'gems',  n:5, odds:{G:.75, E:.21, L:.04}, guar:'E', blurb:'5 players. 1 Elite guaranteed, Legend possible.'},
  {id:'legend', name:'Legends pack',cost:300,  cur:'gems',  n:3, odds:{E:.7, L:.3}, guar:'L', blurb:'3 players. 1 Legend guaranteed.'},
];

/* season difficulty */
G.SEASON_TIERS = [
  {name:'Rookie',       lo:54, hi:64},
  {name:'Pro',          lo:63, hi:73},
  {name:'All-Star',     lo:72, hi:82},
  {name:'All-League',   lo:80, hi:90},
  {name:'Hall of Glory',lo:86, hi:95},
];
}
