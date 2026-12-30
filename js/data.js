/* Fourth & Glory: static data, card pool, plays */
window.G = window.G || {};
{
const G = window.G;

/* seeded random (mulberry32) */
G.VERSION = '1.10';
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
  {id:'ANV', city:'Ironport',      name:'Anvils',      c1:'#40464f', c2:'#ff7a1a'},
  {id:'RAT', city:'Redwater',      name:'Rattlers',    c1:'#b3202a', c2:'#f1dcae'},
  {id:'OWL', city:'Northgate',     name:'Night Owls',  c1:'#2d2f78', c2:'#d5d9e2'},
  {id:'CUD', city:'Bayshore',      name:'Barracudas',  c1:'#0f8b8d', c2:'#ff8a75'},
  {id:'GOL', city:'Granite Falls', name:'Goliaths',    c1:'#2f5d3a', c2:'#e8e2c8'},
  {id:'LON', city:'Lakeside',      name:'Loons',       c1:'#1d5fbf', c2:'#ffffff'},
  {id:'PRO', city:'Coppertown',    name:'Prospectors', c1:'#b8682f', c2:'#1d1a17'},
  {id:'SCP', city:'Sunvale',       name:'Scorpions',   c1:'#e9b520', c2:'#1a1a1a'},
  {id:'YET', city:'Frostford',     name:'Yetis',       c1:'#7cc4ea', c2:'#15304a'},
  {id:'MON', city:'Kingsbridge',   name:'Monarchs',    c1:'#5b2a86', c2:'#f0c040'},
  {id:'HAM', city:'Harborview',    name:'Hammerheads', c1:'#26405a', c2:'#a9b6c2'},
  {id:'STM', city:'Prairie City',  name:'Stampede',    c1:'#6b4325', c2:'#f3c868'},
];
/* schools in The Climb story mode: not part of the league */
G.XTEAMS = [
  {id:'MUD', city:'Millbrook',    name:'Mudcats',      c1:'#6a4a2e', c2:'#ffb347'},
  {id:'PIN', city:'Pinecrest',    name:'Pioneers',     c1:'#1f5c4a', c2:'#f4e9d0'},
  {id:'FOX', city:'Eastfield',    name:'Foxes',        c1:'#c4521c', c2:'#fff4e0'},
  {id:'RDG', city:'Ridgeline',    name:'Ridgebacks',   c1:'#7a1f2b', c2:'#f2c14e'},
  {id:'CVL', city:'Cedar Valley', name:'Lumberjacks',  c1:'#2e5e2a', c2:'#e04a3a'},
  {id:'LAM', city:'Lakeshore A&M',name:'Herons',       c1:'#2a6f97', c2:'#e9f1f7'},
  {id:'STC', city:'Summit Tech',  name:'Comets',       c1:'#1b2a4e', c2:'#c9d3e3'},
  {id:'CMB', city:'Showcase',     name:'All-Stars',    c1:'#3a3f47', c2:'#e8e8e8'},
];
G.team = id => G.TEAMS.find(t => t.id === id) || G.XTEAMS.find(t => t.id === id) || G.TEAMS[0];

const FIRST = ['Marcus','Dante','Tyree','Colby','Jalen','Reese','Brody','Quinton','Darnell','Elijah','Mateo','Kellen','Trey','Isaiah','Cade','Andre','Rashad','Silas','Damon','Lucas','Xavier','Bryce','Malik','Tobias','Nico','Devin','Grant','Omari','Zeke','Corey','Jace','Desmond','Ronan','Kobe','Theo','Amari','Landon','Rocco','Kai','Emmett','Jamar','Wes','Dorian','Hollis','Tariq','Beau','Cyrus','Felix','Gideon','Royce','Kendrick','Shane','Lamont','Ty','Augustin','Easton','Bennett','Jericho','Calvin','Otis'];
const LAST = ['Okafor','Brandt','Castellano','Delacroix','Fairbanks','Holloway','Whitlock','Achebe','Marlowe','Pettigrew','Rourke','Vasquez','Lindqvist','Abernathy','Quarles','Stroud-Ellis','Kimbrough','Navarro','Oduya','Penhall','Ridgeway','Tolliver','Underhill','Valente','Wexford','Yarbrough','Zamora','Blackwood','Carrington','Dunmore','Ellison','Faulkner','Galloway','Hargrove','Ironside','Jessup','Kensington','Larkspur','Merriweather','Northcutt','Oyelaran','Prescott','Quintero','Rainwater','Sorensen','Thibodeaux','Umber','Vanterpool','Winslow','Achterberg','Bellweather','Coldiron','Drummond','Easterly','Fontaine','Greenleaf','Hawthorne','Ivory','Jubilee','Kettering','Lovejoy','Mabry','Nightingale','Oakes','Pemberton','Roundtree','Stonecipher','Truelove','Wakefield','Youngblood','Ashby','Battlefield','Copeland','Dewberry','Everhart','Fairweather','Goodnight','Hollister'];
G.NAMES = {FIRST, LAST};

/* ---------- positions ---------- */
G.POS_LIST = ['QB','HB','WR','TE','OL','DE','DT','LB','CB','S','K'];
G.POS_NAME = {QB:'Quarterback',HB:'Halfback',WR:'Wide receiver',TE:'Tight end',OL:'Offensive line',DE:'Defensive end',DT:'Defensive tackle',LB:'Linebacker',CB:'Cornerback',S:'Safety',K:'Kicker'};
const ATTRS = ['SPD','AGI','STR','AWR','CTH','BTK','RTE','THP','ACC','BLK','BSH','PRS','TAK','COV','KPW','KAC'];
G.ATTR_NAME = {SPD:'Speed',AGI:'Agility',STR:'Strength',AWR:'Awareness',CTH:'Catching',BTK:'Break tackle',RTE:'Route running',THP:'Throw power',ACC:'Throw accuracy',BLK:'Blocking',BSH:'Block shedding',PRS:'Pass rush',TAK:'Tackling',COV:'Coverage',KPW:'Kick power',KAC:'Kick accuracy'};
const BIAS = {
  QB:{THP:0,ACC:0,AWR:2,SPD:-16,AGI:-12,STR:-14,BTK:-24},
  HB:{SPD:4,AGI:4,BTK:1,CTH:-10,STR:-8,AWR:-6,RTE:-14,BLK:-28},
  WR:{SPD:5,CTH:2,RTE:0,AGI:3,BTK:-18,STR:-24,AWR:-4},
  TE:{CTH:-2,BLK:-2,SPD:-9,STR:-4,RTE:-10,AGI:-12,BTK:-8,AWR:-4},
  OL:{BLK:3,STR:4,AWR:0,AGI:-20,SPD:-36},
  DE:{BSH:0,PRS:2,SPD:-9,TAK:-4,STR:-4,AGI:-12,AWR:-6},
  DT:{BSH:2,STR:5,TAK:-2,PRS:-4,SPD:-24,AGI:-18,AWR:-6},
  LB:{TAK:2,SPD:-6,COV:-8,BSH:-6,PRS:-12,AGI:-8,STR:-10,AWR:0},
  CB:{COV:2,SPD:5,AGI:4,CTH:-12,TAK:-14,STR:-26,AWR:-4},
  S:{COV:-2,TAK:0,SPD:0,CTH:-10,AGI:-4,STR:-18,AWR:0},
  K:{KPW:2,KAC:0,AWR:-10},
};
G.KEY_ATTRS = {QB:['THP','ACC','AWR','SPD'],HB:['SPD','AGI','BTK','CTH'],WR:['SPD','CTH','RTE','AGI'],TE:['CTH','BLK','SPD','STR'],OL:['BLK','STR','AWR','AGI'],DE:['PRS','BSH','SPD','TAK'],DT:['BSH','STR','TAK','PRS'],LB:['TAK','SPD','COV','BSH'],CB:['COV','SPD','AGI','CTH'],S:['COV','TAK','SPD','CTH'],K:['KPW','KAC']};

G.TIERS = {
  B:{name:'Bronze', lo:50, hi:64},
  S:{name:'Silver', lo:65, hi:74},
  G:{name:'Gold',   lo:75, hi:82},
  E:{name:'Elite',  lo:83, hi:90},
  L:{name:'Legend', lo:91, hi:98},
};
G.tierOf = ovr => ovr >= 91 ? 'L' : ovr >= 83 ? 'E' : ovr >= 75 ? 'G' : ovr >= 65 ? 'S' : 'B';
G.value = c => Math.round(80 * Math.pow(1.14, c.ovr - 50) / 10) * 10 * (c.prog === 'Rookie Rising' ? 1.3 : 1);
G.quickSell = c => Math.max(25, Math.round(G.value(c) * 0.25 / 5) * 5);

G.makeAttrs = makeAttrs;
function makeAttrs(pos, ovr, r) {
  const a = {};
  const b = BIAS[pos];
  for (const k of ATTRS) {
    if (k in b) a[k] = G.clamp(Math.round(ovr + b[k] + (r() - 0.5) * 10), 25, 99);
    else a[k] = Math.round(22 + r() * 18);
  }
  return a;
}

/* ---------- the card pool (deterministic) ---------- */
const COUNTS = {QB:1, HB:1, WR:1.6, TE:1, OL:2.2, DE:1.4, DT:1.3, LB:1.6, CB:1.4, S:1.4, K:0.7};
const PER_TIER = {B:9, S:7, G:6, E:4, L:2};
G.POOL = [];
{
  const r = G.rng(1616);
  const used = new Set();
  const nm = () => {
    for (;;) {
      const n = FIRST[Math.floor(r() * FIRST.length)] + ' ' + LAST[Math.floor(r() * LAST.length)];
      if (!used.has(n)) { used.add(n); return n; }
    }
  };
  const add = (pos, ovr, prog, extra) => {
    const name = nm();
    const team = G.TEAMS[Math.floor(r() * G.TEAMS.length)].id;
    const num = pos === 'QB' ? 1 + Math.floor(r() * 19) : pos === 'K' ? 1 + Math.floor(r() * 9) : pos === 'OL' ? 60 + Math.floor(r() * 20) : pos === 'DT' || pos === 'DE' ? 90 + Math.floor(r() * 9) : pos === 'LB' ? 40 + Math.floor(r() * 18) : pos === 'WR' ? 10 + Math.floor(r() * 9) : pos === 'TE' ? 80 + Math.floor(r() * 9) : pos === 'HB' ? 20 + Math.floor(r() * 15) : 20 + Math.floor(r() * 19);
    const c = {id: G.POOL.length, name, pos, ovr, tier: G.tierOf(ovr), prog, team, num, a: makeAttrs(pos, ovr, r), ...extra};
    G.POOL.push(c);
    return c;
  };
  for (const pos of G.POS_LIST) {
    for (const t of Object.keys(PER_TIER)) {
      const n = Math.max(1, Math.round(PER_TIER[t] * COUNTS[pos]));
      const T = G.TIERS[t];
      for (let i = 0; i < n; i++) {
        const ovr = Math.round(T.lo + (T.hi - T.lo) * (n === 1 ? r() : i / (n - 1)) * 0.92 + r() * 1.5);
        add(pos, G.clamp(ovr, T.lo, T.hi), t === 'L' ? 'Legends' : t === 'E' ? 'Elite' : 'Core');
      }
    }
  }
  /* starter roster cards: one per lineup slot, low bronze */
  G.STARTERS = {};
  const starterSlots = [['QB','QB'],['HB','HB'],['WR1','WR'],['WR2','WR'],['WR3','WR'],['TE','TE'],['LT','OL'],['LG','OL'],['C','OL'],['RG','OL'],['RT','OL'],['LE','DE'],['RE','DE'],['DT1','DT'],['DT2','DT'],['LOLB','LB'],['MLB','LB'],['ROLB','LB'],['CB1','CB'],['CB2','CB'],['FS','S'],['SS','S'],['K','K']];
  for (const [slot, pos] of starterSlots) G.STARTERS[slot] = add(pos, 52 + Math.floor(r() * 7), 'Starter').id;
  /* set-only program cards */
  G.RR_CARDS = {};
  for (const [pos, ovr] of [['WR',87],['HB',86],['CB',86],['DE',87],['QB',88],['LB',85]]) G.RR_CARDS[pos] = add(pos, ovr, 'Rookie Rising').id;
  G.LEG_SET = {};
  for (const [pos, ovr] of [['QB',97],['WR',96],['LB',95],['HB',96]]) G.LEG_SET[pos] = add(pos, ovr, 'Legends Tour').id;
}
G.card = pid => G.POOL[pid];
G.packable = G.POOL.filter(c => c.prog === 'Core' || c.prog === 'Elite' || c.prog === 'Legends');

/* ---------- lineup slots ---------- */
G.SLOTS = [
  {s:'QB',p:'QB',side:'O'},{s:'HB',p:'HB',side:'O'},{s:'WR1',p:'WR',side:'O'},{s:'WR2',p:'WR',side:'O'},{s:'WR3',p:'WR',side:'O'},{s:'TE',p:'TE',side:'O'},
  {s:'LT',p:'OL',side:'O'},{s:'LG',p:'OL',side:'O'},{s:'C',p:'OL',side:'O'},{s:'RG',p:'OL',side:'O'},{s:'RT',p:'OL',side:'O'},
  {s:'LE',p:'DE',side:'D'},{s:'DT1',p:'DT',side:'D'},{s:'DT2',p:'DT',side:'D'},{s:'RE',p:'DE',side:'D'},
  {s:'LOLB',p:'LB',side:'D'},{s:'MLB',p:'LB',side:'D'},{s:'ROLB',p:'LB',side:'D'},
  {s:'CB1',p:'CB',side:'D'},{s:'CB2',p:'CB',side:'D'},{s:'FS',p:'S',side:'D'},{s:'SS',p:'S',side:'D'},
  {s:'K',p:'K',side:'K'},
];

/* ---------- formations (dx from ball, dy behind LOS negative) ---------- */
G.FORMS = {
  gun:    {name:'Shotgun',     QB:[0,-5],   HB:[1.8,-5.2], WR1:[-18,-0.8], WR2:[18,-0.8], WR3:[-10,-1.2], TE:[4.3,-1.1]},
  trips:  {name:'Gun trips',   QB:[0,-5],   HB:[-1.8,-5.2],WR1:[-18,-0.8], WR2:[19,-0.8], WR3:[13,-1.2],  TE:[8.5,-1.4]},
  single: {name:'Singleback',  QB:[0,-1.3], HB:[0,-6.5],   WR1:[-18,-0.8], WR2:[18,-0.8], WR3:[-10,-1.2], TE:[4.3,-1.1]},
  iform:  {name:'I-formation', QB:[0,-1.3], HB:[0,-7.2],   WR1:[-18,-0.8], WR2:[18,-0.8], WR3:[0,-4.4],   TE:[4.3,-1.1]},
};
G.OL_X = {LT:-2.7, LG:-1.35, C:0, RG:1.35, RT:2.7};

/* routes: points as [in, up] relative to the start; in = toward the middle of the field */
G.ROUTES = {
  go:     {pts:[[0,50]]},
  seam:   {pts:[[0.5,50]]},
  fade:   {pts:[[-2,12],[-4,50]]},
  slant:  {pts:[[0,2.5],[7,8],[24,20]]},
  curl:   {pts:[[0,11.5],[1.5,9.8]], stop:1},
  hitch:  {pts:[[0,6],[0.5,5]], stop:1},
  out:    {pts:[[0,7],[-16,7.5]], stop:1},
  post:   {pts:[[0,11],[8,22],[14,50]]},
  corner: {pts:[[0,11],[-8,20],[-14,34]]},
  dig:    {pts:[[0,12],[26,12.5]]},
  drag:   {pts:[[0,2.5],[32,4]]},
  flat:   {pts:[[-2,1.2],[-14,2.5]], stop:1},
  wheel:  {pts:[[-6,1],[-10,6],[-10,40]]},
  screen: {pts:[[-4,-1.2],[-6,-1]], stop:1},
  check:  {pts:[[-5,2],[-7,5]], stop:1},
  block:  null,
};
G.ROUTE_NAME = {go:'Go',seam:'Seam',fade:'Fade',slant:'Slant',curl:'Curl',hitch:'Hitch',out:'Out',post:'Post',corner:'Corner',dig:'Dig',drag:'Drag',flat:'Flat',wheel:'Wheel',screen:'Screen',check:'Check-down',block:'Block'};

G.OFF_PLAYS = [
  {id:'slants', name:'Slants',          type:'pass', form:'gun',    routes:{WR1:'slant',WR2:'slant',WR3:'slant',TE:'flat',HB:'block'}, drop:2},
  {id:'verts',  name:'Four verticals',  type:'pass', form:'gun',    routes:{WR1:'go',WR2:'go',WR3:'seam',TE:'seam',HB:'check'}, drop:2},
  {id:'curlfl', name:'Curl flats',      type:'pass', form:'single', routes:{WR1:'curl',WR2:'curl',WR3:'flat',TE:'out',HB:'block'}, drop:5},
  {id:'mesh',   name:'Mesh cross',      type:'pass', form:'gun',    routes:{WR1:'post',WR2:'dig',WR3:'drag',TE:'drag',HB:'flat'}, drop:2},
  {id:'deep',   name:'PA deep shot',    type:'pass', form:'single', routes:{WR1:'post',WR2:'corner',WR3:'dig',TE:'block',HB:'block'}, drop:6, pa:1},
  {id:'outs',   name:'Trips outs',      type:'pass', form:'trips',  routes:{WR1:'hitch',WR2:'out',WR3:'out',TE:'seam',HB:'check'}, drop:2},
  {id:'fades',  name:'Corner fades',    type:'pass', form:'trips',  routes:{WR1:'fade',WR2:'fade',WR3:'corner',TE:'slant',HB:'block'}, drop:2},
  {id:'wheel',  name:'HB wheel',        type:'pass', form:'single', routes:{WR1:'dig',WR2:'post',WR3:'curl',TE:'drag',HB:'wheel'}, drop:5},
  {id:'screen', name:'HB screen',       type:'pass', form:'gun',    routes:{WR1:'go',WR2:'go',WR3:'hitch',TE:'block',HB:'screen'}, drop:3, screen:1},
  {id:'izone',  name:'Inside zone',     type:'run',  form:'single', hole:1.4},
  {id:'power',  name:'Power O',         type:'run',  form:'iform',  hole:-2.2},
  {id:'toss',   name:'Toss sweep',      type:'run',  form:'iform',  hole:6.5, toss:1},
  {id:'draw',   name:'HB draw',         type:'run',  form:'gun',    hole:0.6, draw:1},
  {id:'stretch',name:'Outside stretch', type:'run',  form:'gun',    hole:-7},
  {id:'sneak',  name:'QB sneak',        type:'run',  form:'single', hole:0.3, sneak:1},
];

/* defensive plays. zone anchors are [x from ball, y past LOS] */
G.ZONES = {
  flatL:[-15,4], flatR:[15,4], hookL:[-7,8], hookR:[7,8], mid:[0,9],
  curlL:[-12,10], curlR:[12,10], halfL:[-12,18], halfR:[12,18],
  thirdL:[-17,17], thirdM:[0,20], thirdR:[17,17], qL:[-19,15], qML:[-7,17], qMR:[7,17], qR:[19,15],
  robber:[0,12], spy:[0,6],
};
G.DEF_PLAYS = [
  {id:'c2',   name:'Cover 2',        kind:'Zone', a:{CB1:'flatL',CB2:'flatR',FS:'halfL',SS:'halfR',LOLB:'hookL',MLB:'mid',ROLB:'hookR'}},
  {id:'c3',   name:'Cover 3',        kind:'Zone', a:{CB1:'thirdL',CB2:'thirdR',FS:'thirdM',SS:'curlR',LOLB:'curlL',MLB:'mid',ROLB:'flatR'}},
  {id:'c4',   name:'Quarters',       kind:'Zone', a:{CB1:'qL',CB2:'qR',FS:'qML',SS:'qMR',LOLB:'hookL',MLB:'mid',ROLB:'hookR'}},
  {id:'c1',   name:'Cover 1 man',    kind:'Man',  a:{CB1:'man:L',CB2:'man:R',SS:'man:S',ROLB:'man:TE',LOLB:'man:HB',FS:'thirdM',MLB:'spy'}},
  {id:'c0',   name:'Cover 0 blitz',  kind:'Blitz',a:{CB1:'man:L',CB2:'man:R',FS:'man:S',SS:'man:TE',LOLB:'blitz',MLB:'blitz',ROLB:'man:HB'}},
  {id:'fire', name:'Fire zone',      kind:'Blitz',a:{CB1:'thirdL',CB2:'thirdR',FS:'thirdM',SS:'blitz',LOLB:'flatL',MLB:'mid',ROLB:'blitz'}},
  {id:'goal', name:'Goal line stuff',kind:'Run',  a:{CB1:'man:L',CB2:'man:R',FS:'robber',SS:'blitz',LOLB:'blitz',MLB:'blitz',ROLB:'man:TE'}, tight:1},
];

/* ---------- live events ---------- */
/* side: off | def | kick. on: yards from the offense's own goal (off) or yards from YOUR goal (def) */
G.PROGRAMS = [
  {id:'train', name:'Training camp', blurb:'Learn the controls. One-time rewards.', item:null},
  {id:'rr',    name:'Rookie Rising', blurb:'Earn rookie badges to unlock 85+ program players in Sets.', item:'badge'},
  {id:'leg',   name:'Legends Tour',  blurb:'Tough scenarios against elite teams. Earn legend tokens.', item:'token'},
];
G.EVENTS = [
  {id:'t1', prog:'train', name:'Find the hole',    desc:'Run the ball and gain 4 or more yards on one play.', side:'off', on:30, down:1, togo:10, plays:1, goal:'yards:4', runOnly:1, opp:55, reward:{coins:400, xp:60}},
  {id:'t2', prog:'train', name:'Hit the open man', desc:'Complete a pass for 8 or more yards.', side:'off', on:30, down:1, togo:10, plays:2, goal:'pass:8', passOnly:1, opp:55, reward:{coins:400, xp:60}},
  {id:'t3', prog:'train', name:'Through the uprights', desc:'Swipe up to kick a 33-yard field goal.', side:'kick', dist:33, opp:55, reward:{coins:400, xp:60}},
  {id:'t4', prog:'train', name:'Hold the line',    desc:'Stop them short of a first down in 3 plays.', side:'def', on:40, down:1, togo:10, plays:3, goal:'nofirst', opp:55, reward:{coins:500, xp:70}},
  {id:'t5', prog:'train', name:'Red zone finish',  desc:'Score a touchdown from the 15 in four downs.', side:'off', on:85, down:1, togo:10, goal:'td', opp:56, reward:{coins:600, xp:80, gems:10}},

  {id:'r1', prog:'rr', name:'Rookie debut',        desc:'Score from the 30 in 60 seconds.', side:'off', on:70, down:1, togo:10, clock:60, goal:'td', opp:60, stars:[0,20,35], reward:{coins:350, xp:50}},
  {id:'r2', prog:'rr', name:'Third and long',      desc:'Convert 3rd & 9.', side:'off', on:45, down:3, togo:9, goal:'first', opp:62, reward:{coins:350, xp:50}},
  {id:'r3', prog:'rr', name:'Goal line stand',     desc:'Keep them out of the end zone from the 5.', side:'def', on:5, down:1, togo:5, goal:'notd', opp:63, reward:{coins:400, xp:60}},
  {id:'r4', prog:'rr', name:'Long range',          desc:'Drill a 44-yard field goal.', side:'kick', dist:44, opp:64, reward:{coins:400, xp:60}},
  {id:'r5', prog:'rr', name:'Two-minute rookie',   desc:'Go 75 yards for a touchdown in 1:45.', side:'off', on:25, down:1, togo:10, clock:105, goal:'td', opp:66, stars:[0,25,45], reward:{coins:550, xp:80}},
  {id:'r6', prog:'rr', name:'Get off the field',   desc:'Stop a drive starting at your 45.', side:'def', on:45, down:1, togo:10, goal:'nopts', opp:68, reward:{coins:550, xp:80}},
  {id:'r7', prog:'rr', name:'Breakaway',           desc:'Gain 20+ yards on a single play.', side:'off', on:35, down:1, togo:10, plays:3, goal:'yards:20', opp:70, reward:{coins:600, xp:90}},
  {id:'r8', prog:'rr', name:'Rookie final exam',   desc:'Score from midfield in 50 seconds.', side:'off', on:50, down:1, togo:10, clock:50, goal:'td', opp:73, stars:[0,12,22], reward:{coins:800, xp:120}},

  {id:'l1', prog:'leg', name:'Ice in the veins',   desc:'Make a 52-yard field goal.', side:'kick', dist:52, opp:80, reward:{coins:900, xp:120}},
  {id:'l2', prog:'leg', name:'Elite defense',      desc:'Score from the 40 against an 84 OVR defense.', side:'off', on:60, down:1, togo:10, goal:'td', opp:84, reward:{coins:1100, xp:150}},
  {id:'l3', prog:'leg', name:'Brick wall',         desc:'Stop an 85 OVR offense from your 25 — no points allowed.', side:'def', on:25, down:1, togo:10, goal:'nopts', opp:85, reward:{coins:1200, xp:160}},
  {id:'l4', prog:'leg', name:'Fourth and glory',   desc:'4th & 6 on their 38. Convert it.', side:'off', on:62, down:4, togo:6, goal:'first', opp:86, reward:{coins:1200, xp:160}},
  {id:'l5', prog:'leg', name:'Ninety-nine yards',  desc:'Score from your own 1 in 2:30 vs an 88 OVR team.', side:'off', on:1, down:1, togo:10, clock:150, goal:'td', opp:88, stars:[0,30,60], reward:{coins:1800, xp:240, gems:15}},
  {id:'l6', prog:'leg', name:'Final stand',        desc:'Keep a 90 OVR offense out of the end zone from the 10.', side:'def', on:10, down:1, togo:10, goal:'notd', opp:90, reward:{coins:2000, xp:260, gems:15}},
];
G.DAILY_POOL = [
  {name:'Daily drive',      desc:'Score from the 35 in 70 seconds.', side:'off', on:65, down:1, togo:10, clock:70, goal:'td', stars:[0,20,35]},
  {name:'Daily kick',       desc:'Hit a 47-yard field goal.', side:'kick', dist:47},
  {name:'Daily stop',       desc:'Keep them out of the end zone from your 20.', side:'def', on:20, down:1, togo:10, goal:'notd'},
  {name:'Daily conversion', desc:'Convert 3rd & 7.', side:'off', on:40, down:3, togo:7, goal:'first'},
  {name:'Daily big play',   desc:'Gain 15+ yards on a pass.', side:'off', on:30, down:1, togo:10, plays:3, goal:'pass:15'},
  {name:'Daily red zone',   desc:'Score from the 20 in four plays.', side:'off', on:80, down:1, togo:10, plays:4, goal:'td'},
  {name:'Daily turnover',   desc:'Force a punt or turnover from your 40.', side:'def', on:40, down:1, togo:10, goal:'nopts'},
  {name:'Daily ground game',desc:'Rush for 10+ yards on one carry.', side:'off', on:30, down:1, togo:10, plays:3, goal:'yards:10', runOnly:1},
];

/* ---------- sets ---------- */
G.SETS = [
  {id:'up_b', name:'Bronze trade-up', desc:'Trade 5 Bronze players for a random Silver.', need:[{tier:'B', n:5}], give:{tier:'S'}, repeat:1},
  {id:'up_s', name:'Silver trade-up', desc:'Trade 5 Silver players for a random Gold.', need:[{tier:'S', n:5}], give:{tier:'G'}, repeat:1},
  {id:'up_g', name:'Gold trade-up',   desc:'Trade 5 Gold players for a random Elite.', need:[{tier:'G', n:5}], give:{tier:'E'}, repeat:1},
  ...Object.entries(G.RR_CARDS).map(([pos, pid]) => ({id:'rr_'+pos, name:'Rookie Rising ' + pos, desc:'12 rookie badges and 1 Gold ' + pos + '.', need:[{item:'badge', n:12}, {tier:'G', pos, n:1}], give:{pid}, prog:'rr'})),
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
  {name:'Rookie',       lo:56, hi:66},
  {name:'Pro',          lo:64, hi:74},
  {name:'All-Pro',      lo:72, hi:82},
  {name:'All-League',   lo:80, hi:90},
  {name:'Hall of Glory',lo:86, hi:95},
];
}
