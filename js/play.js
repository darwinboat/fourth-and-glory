/* Fourth & Glory: screens for the game modes (Play hub, The Climb, Ladder, Gauntlet, Milestones) */
{
const G = window.G;
const U = G.UI;
const $ = id => document.getElementById(id);
const esc = G.esc, fmt = G.fmt;
const X = s => esc(G.careerText(s));
const C = G.CAREER;
const tap = () => G.sfx('tap');

const RL = G.rewardLabel;
G.rewardLabel = r => r.k === 'pts' ? (r.n >= 0 ? '+' : '') + r.n + ' ladder points' : r.k === 'trait' ? 'Trait: ' + esc(r.n) : RL(r);
const rwHTML = rs => rs.length ? `<div class="rw">${rs.map(r => `<span class="rw-${r.k}">${G.rewardLabel(r)}</span>`).join('')}</div>` : '';
const giveText = r => [r.coins ? U.coin + fmt(r.coins) : '', r.gems ? U.gem + r.gems : '', r.pack ? G.PACKS.find(p => p.id === r.pack).name : '', r.trophy ? 'Trophy' : ''].filter(Boolean);

/* little pictures for the mode tiles */
const MI = {
  climb: '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M2 46l18-26 9 12 11-20 22 34z" fill="rgba(255,255,255,.16)"/><path d="M40 12l4 7-4-2-4 2z" fill="#ffd23f"/><path d="M40 12v-9l7 3-7 3" fill="#ff6a2b"/></svg>',
  ladder: '<svg viewBox="0 0 64 48" aria-hidden="true"><rect x="6" y="30" width="14" height="16" rx="2" fill="rgba(255,255,255,.16)"/><rect x="25" y="18" width="14" height="28" rx="2" fill="rgba(255,255,255,.22)"/><rect x="44" y="6" width="14" height="40" rx="2" fill="#ffd23f"/></svg>',
  gaunt: '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M32 2c6 10 16 14 16 26a16 16 0 0 1-32 0c0-6 3-9 6-12 1 5 3 7 6 8-2-9 0-16 4-22z" fill="#ff6a2b"/><path d="M32 22c3 5 8 7 8 13a8 8 0 0 1-16 0c0-4 4-7 8-13z" fill="#ffd23f"/></svg>',
  ms: '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M14 4v42" stroke="rgba(255,255,255,.5)" stroke-width="3"/><path d="M15 5h34l-7 9 7 9H15z" fill="#3fd6c6"/></svg>',
  season: '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M20 6h24v10a12 12 0 0 1-24 0z" fill="#ffd23f"/><path d="M20 9h-7a7 7 0 0 0 7 9M44 9h7a7 7 0 0 1-7 9" fill="none" stroke="#ffd23f" stroke-width="3"/><rect x="29" y="28" width="6" height="9" fill="#ffd23f"/><rect x="22" y="37" width="20" height="6" rx="2" fill="#ffd23f"/></svg>',
  events: '<svg viewBox="0 0 64 48" aria-hidden="true"><path d="M32 4l6 13 14 1.6-10.5 9.7 2.9 14L32 35.3 19.6 42.3l2.9-14L12 18.6l14-1.6z" fill="#7fb8ff"/></svg>',
};

/* ================= hub ================= */
function play(v) {
  const cr = G.S.career, g = G.S.gaunt;
  const msN = G.msClaimable(), msDone = G.MILESTONES.filter(m => G.msState(m).claimed).length;
  const se = G.S.season;
  const daily = G.dailyEvents().filter(e => !G.S.daily[e.id]).length;
  const tiles = [
    {go: 'climb', cls: 'm-climb', h: 'The Climb', p: 'Create a player and live his story, from a small-town field to the Glory Bowl.', pill: !cr ? 'New: start your story' : cr.done ? 'Story complete' : `Chapter ${cr.ch + 1} of ${C.chapters.length}`, hot: !cr || !cr.done},
    {go: 'ladder', cls: 'm-ladder', h: 'Ladder', p: 'Quick ranked games. Ten ranks from Rookie to Legend.', pill: G.LADDER[G.ladderRank()].name},
    {go: 'gaunt', cls: 'm-gaunt', h: 'Gauntlet', p: 'Ten challenges in a row. One loss ends the run.', pill: g.run ? `Round ${g.run.round} waiting` : g.best ? `Best: round ${g.best}` : 'No runs yet', hot: !!g.run},
    {go: 'ms', cls: 'm-ms', h: 'Milestones', p: 'Big goals that pay coins, gems and packs.', pill: msN ? `${msN} to claim` : `${msDone} of ${G.MILESTONES.length} claimed`, hot: !!msN},
    {go: 'season', cls: 'm-season', h: 'Season', p: 'A schedule, standings and the playoffs.', pill: se ? `Season ${se.num}` : 'Start a season', ic: 'season'},
    {go: 'events', cls: 't-ev', h: 'Live events', p: 'Training camp, programs and daily challenges.', pill: daily ? daily + ' daily left' : 'Dailies done', ic: 'events'},
  ];
  const card = cr ? G.careerCard(cr) : null;
  v.innerHTML = `<div class="split"><aside class="side"><h2>Play</h2>
      <p class="sub">The Climb is your own player's story. The other modes use your lineup.</p>
      ${card ? `<div class="pcard">${G.cardHTML(card, 'data-climb')}</div><button class="btn go" id="hubClimb">${cr.done ? 'Career' : 'Continue The Climb'}</button>`
        : `<button class="btn go" id="hubClimb">Start The Climb</button><button class="btn alt" id="hubLadder">Quick ranked game</button>`}
    </aside><div class="main"><div class="modes">${tiles.map(t => `<button class="tile mode ${t.cls}" data-go="${t.go}"><span class="mi">${MI[t.ic || t.go]}</span><div><h3>${t.h}</h3><p>${t.p}</p></div><span class="pill ${t.hot ? 'hot' : ''}">${esc(t.pill)}</span></button>`).join('')}</div></div></div>`;
  v.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { tap(); U.go(b.dataset.go); });
  $('hubClimb').onclick = () => { tap(); U.go('climb'); };
  const hl = $('hubLadder'); if (hl) hl.onclick = playLadder;
  const pc = v.querySelector('[data-climb]'); if (pc) pc.onclick = () => { tap(); U.go('climb'); };
}

/* ================= The Climb ================= */
const cleanName = s => String(s || '').replace(/[^A-Za-z\u00C0-\u024F' .-]/g, '').replace(/\s+/g, ' ').trim();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const DEF_NUM = {QB: 7, HB: 22, LB: 54};
let form = null;
function climb(v) {
  if (!G.S.career) return climbCreate(v);
  const cr = G.S.career;
  const card = G.careerCard(cr);
  const P = C.positions[cr.pos];
  const step = G.careerStep();
  const stars = Object.values(cr.stars).reduce((a, b) => a + b, 0);
  const chHTML = C.chapters.map((ch, i) => {
    const st = cr.done || i < cr.ch ? 'done' : i === cr.ch ? 'cur' : 'lock';
    const moments = ch.steps.filter(s => s.k === 'moment');
    const got = moments.reduce((a, m) => a + (cr.stars[m.id] || 0), 0);
    const rw = giveText(ch.reward).join(' · ');
    let inner = '';
    if (st === 'cur') {
      inner = `<ol class="steps">${ch.steps.map((s, j) => `<li class="${j < cr.st ? 'ok' : j === cr.st ? 'now' : ''}"><i class="sk-${s.k}"></i><span>${esc(s.title)}</span><small>${s.k === 'moment' ? 'Play' : s.k === 'choice' ? 'Choice' : 'Story'}</small></li>`).join('')}</ol>`;
    } else if (st === 'done') {
      inner = `<div class="replays">${moments.map(m => `<button class="chip" data-replay="${m.id}">${esc(m.title)} <span class="stars sm">${[1, 2, 3].map(k => `<i class="${k <= (cr.stars[m.id] || 0) ? 'on' : ''}"></i>`).join('')}</span></button>`).join('')}</div>`;
    }
    return `<div class="chap ${st}"><span class="cn">${st === 'done' ? '✓' : i + 1}</span><div class="grow">
      <h3>${esc(ch.title)}</h3><p>${esc(ch.tag)}${st === 'done' ? ` · ${got}/${moments.length * 3} ★` : rw ? ` · Reward: ${rw}` : ''}</p>${inner}</div>
      ${st === 'cur' ? `<button class="btn go sm" data-cont>${cr.st ? 'Continue' : 'Start'}</button>` : ''}</div>`;
  }).join('');
  v.innerHTML = `<div class="split"><aside class="side">${U.backBtn('play', 'Modes')}
      <div class="pcard">${G.cardHTML(card)}</div>
      <div class="cinfo"><b>${esc(cr.first)} ${esc(cr.last)}</b><span>${P.name} · #${cr.num} · ${esc(G.team(G.careerTeamNow(cr)).city)} ${esc(G.team(G.careerTeamNow(cr)).name)}</span></div>
      ${cr.traits.length ? `<div class="traits">${cr.traits.map(t => `<span class="pill">${esc(t)}</span>`).join('')}</div>` : ''}
      ${cr.done ? `<button class="btn go" id="newCareer">Start a new career</button>` : `<button class="btn go" data-cont>${step ? (cr.st || cr.ch ? 'Continue: ' : 'Start: ') + esc(step.title) : 'Continue'}</button>`}
    </aside><div class="main">
      <div class="prog-head climb"><h2>The Climb</h2><p>${cr.done ? `${esc(cr.first)} won the Glory Bowl. Replay any moment for more stars: every 7 stars adds a rating point.` : `Chapter ${cr.ch + 1} of ${C.chapters.length}. Win moments, make choices and watch his rating grow. Drafted players join your card collection.`}</p>
      <p class="ovr-line"><b>${G.careerOvr(cr)}</b> OVR · ${stars} ★ · ${cr.traits.length} trait${cr.traits.length === 1 ? '' : 's'}</p></div>
      ${chHTML}
      <button class="linkish" id="quitCareer">${cr.done ? 'Clear this story' : 'Start over with a new player'}</button>
    </div></div>`;
  v.querySelectorAll('[data-cont]').forEach(b => b.onclick = () => { tap(); careerContinue(); });
  v.querySelectorAll('[data-replay]').forEach(b => b.onclick = () => { tap(); const m = findStep(b.dataset.replay); if (m) momentIntro(m, true); });
  const nc = $('newCareer'); if (nc) nc.onclick = () => U.confirmBox('New career', `Start a new story with a new player? ${esc(cr.first)} ${esc(cr.last)} stays in your card collection.`, 'Start over', () => { G.careerQuit(); form = null; U.render(); });
  $('quitCareer').onclick = () => U.confirmBox(cr.done ? 'Clear story' : 'Start over', cr.cid != null ? `End this story? ${esc(cr.first)} ${esc(cr.last)} stays in your card collection at ${G.careerOvr(cr)} OVR, but his rating stops growing.` : `End this story and create a new player? Rewards you already earned stay yours.`, 'End story', () => { G.careerQuit(); form = null; U.render(); });
}
const findStep = id => { for (const ch of C.chapters) for (const s of ch.steps) if (s.id === id) return s; return null; };
const chapterOf = id => C.chapters.find(ch => ch.steps.some(s => s.id === id));

function randomName() {
  const r = Math.random;
  return {first: G.NAMES.FIRST[Math.floor(r() * G.NAMES.FIRST.length)], last: G.NAMES.LAST[Math.floor(r() * G.NAMES.LAST.length)]};
}
function climbCreate(v) {
  form = form || Object.assign({pos: 'QB', num: 7}, randomName());
  const draw = () => {
    const prev = G.makeCareerCard({first: form.first || 'Your', last: form.last || 'Name', pos: form.pos, num: form.num, team: 'MUD', ovr: C.ovrBase[0]}, G.CAREER_PID + 99997);
    const pc = $('cprev'); if (pc) pc.innerHTML = G.cardHTML(prev);
    const ok = cleanName(form.first).length >= 1 && cleanName(form.last).length >= 1;
    const go = $('cfGo'); if (go) go.disabled = !ok;
  };
  v.innerHTML = `<div class="split"><aside class="side">${U.backBtn('play', 'Modes')}
      <div class="pcard sm" id="cprev"></div>
      <button class="btn go" id="cfGo" style="min-height:52px;font-size:21px">Start the story</button></aside>
    <div class="main"><div class="panel cform">
      <div><h3>The Climb: create your player</h3><p class="note">Seven chapters, from Friday nights in Millbrook to the Glory Bowl. Your choices shape his traits.</p></div>
      <div class="cf-row">
        <label class="sel">First name<input id="cfFirst" maxlength="12" autocomplete="off" autocapitalize="words" spellcheck="false" value="${esc(form.first)}"></label>
        <label class="sel">Last name<input id="cfLast" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" value="${esc(form.last)}"></label>
        <label class="sel">Number<select id="cfNum">${Array.from({length: 99}, (_, i) => i + 1).map(n => `<option ${n === form.num ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <button class="btn alt" id="cfRand">Random name</button>
      </div>
      <div class="sel">Position</div>
      <div class="posc">${Object.entries(C.positions).map(([k, p]) => `<button class="posb ${form.pos === k ? 'on' : ''}" data-pos="${k}"><b>${p.name}</b><span>${p.blurb}</span></button>`).join('')}</div>
    </div></div></div>`;
  draw();
  $('cfFirst').oninput = e => { form.first = e.target.value; draw(); };
  $('cfLast').oninput = e => { form.last = e.target.value; draw(); };
  $('cfNum').onchange = e => { form.num = +e.target.value; draw(); };
  $('cfRand').onclick = () => { tap(); Object.assign(form, randomName()); $('cfFirst').value = form.first; $('cfLast').value = form.last; draw(); };
  v.querySelectorAll('[data-pos]').forEach(b => b.onclick = () => {
    tap();
    if (form.num === DEF_NUM[form.pos]) form.num = DEF_NUM[b.dataset.pos];
    form.pos = b.dataset.pos;
    v.querySelectorAll('[data-pos]').forEach(x => x.classList.toggle('on', x === b));
    $('cfNum').value = form.num; draw();
  });
  $('cfGo').onclick = () => {
    const first = cap(cleanName(form.first)), last = cap(cleanName(form.last));
    if (!first || !last) return;
    G.sfx('coin');
    G.careerStart({first, last, pos: form.pos, num: form.num});
    form = null;
    U.render();
    setTimeout(careerContinue, 150);
  };
}

/* ---------- story scenes ---------- */
const BG = {diner: 'Diner', field: 'Practice field', night: 'Under the lights', campus: 'Campus', stadium: 'Stadium', draft: 'Draft room', locker: 'Locker room'};
const SKIN = ['#8d5524', '#c68642', '#5c3a1e', '#e0ac69', '#a0673a', '#f1c27d'];
function portrait(id) {
  const p = G.careerPerson(id);
  if (id === 'booth') return `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="#22332a"/><rect x="48" y="24" width="24" height="44" rx="12" fill="#a9bcae"/><path d="M38 56a22 22 0 0 0 44 0M60 78v16M44 96h32" fill="none" stroke="#a9bcae" stroke-width="5" stroke-linecap="round"/></svg>`;
  const cr = G.S.career;
  const sk = SKIN[(p.name.charCodeAt(0) + p.name.length) % SKIN.length];
  const shirt = p.you ? G.team(G.careerTeamNow(cr)).c1 : p.c;
  const trim = p.you ? G.team(G.careerTeamNow(cr)).c2 : 'rgba(255,255,255,.35)';
  const hat = id === 'harlan' || id === 'brennan' || id === 'imani';
  return `<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="${p.c}" opacity=".28"/>
    <path d="M14 120c2-26 18-38 46-38s44 12 46 38z" fill="${shirt}"/><path d="M46 84l14 14 14-14" fill="none" stroke="${trim}" stroke-width="5" stroke-linejoin="round"/>
    <rect x="51" y="66" width="18" height="16" rx="5" fill="${sk}"/><ellipse cx="60" cy="52" rx="21" ry="24" fill="${sk}"/>
    ${id === 'june' ? '<path d="M38 50c0-20 10-28 22-28s22 8 22 28c-4-10-12-14-22-14s-18 4-22 14z" fill="#d9d9d9"/><circle cx="60" cy="24" r="9" fill="#d9d9d9"/>' : hat ? `<path d="M37 44c0-16 10-24 23-24s23 8 23 24z" fill="${p.c}"/><path d="M58 44h34c0 4-3 6-8 6H58z" fill="${p.c}"/>` : '<path d="M39 48c0-18 9-26 21-26s21 8 21 26c-5-8-12-11-21-11s-16 3-21 11z" fill="#2a1d14"/>'}
    <circle cx="52" cy="54" r="2.6" fill="#1b1410"/><circle cx="68" cy="54" r="2.6" fill="#1b1410"/><path d="M53 65c4 3 10 3 14 0" fill="none" stroke="#1b1410" stroke-width="2.4" stroke-linecap="round"/>
    ${p.you ? `<text x="60" y="114" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="18" fill="${trim}">${cr.num}</text>` : ''}</svg>`;
}
function sceneEl() {
  let s = $('scene');
  if (!s) { s = document.createElement('div'); s.id = 'scene'; document.body.appendChild(s); }
  s.hidden = false;
  return s;
}
function closeScene() { const s = $('scene'); if (s) { s.hidden = true; s.innerHTML = ''; s.onclick = null; } }
G.closeScene = closeScene;
const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

/* plays a list of lines; options (for a choice) appear after the last line */
function runScene(step, onDone, options) {
  const ch = chapterOf(step.id);
  const lines = G.careerLines(step);
  const s = sceneEl();
  s.className = 'bg-' + (step.bg || 'field');
  let i = -1, typing = null, chosen = null;
  s.innerHTML = `<div class="sc-top"><span>Chapter ${C.chapters.indexOf(ch) + 1} · ${esc(ch.title)}</span><b>${esc(step.title)}</b><button class="sc-skip" type="button">Skip ›</button></div>
    <div class="sc-stage"><div class="sc-who"><div class="sc-face"></div><b class="sc-name"></b><small class="sc-role"></small></div>
    <div class="sc-box"><p class="sc-line" aria-live="polite"></p><div class="sc-opts"></div><span class="sc-hint">Tap to continue ›</span></div></div>
    <div class="sc-dots">${lines.map(() => '<i></i>').join('')}${options ? '<i class="q"></i>' : ''}</div>`;
  const face = s.querySelector('.sc-face'), nm = s.querySelector('.sc-name'), role = s.querySelector('.sc-role'), line = s.querySelector('.sc-line'), opts = s.querySelector('.sc-opts'), hint = s.querySelector('.sc-hint');
  const dots = s.querySelectorAll('.sc-dots i');
  const show = (who, text) => {
    const p = G.careerPerson(who);
    face.innerHTML = portrait(who); face.style.setProperty('--pc', p.c);
    nm.textContent = who === 'you' ? G.S.career.first + ' ' + G.S.career.last : p.name;
    role.textContent = p.role;
    s.querySelector('.sc-who').classList.toggle('you', who === 'you');
    const full = G.careerText(text);
    clearInterval(typing);
    if (reduce()) { line.textContent = full; return; }
    let n = 0; line.textContent = '';
    typing = setInterval(() => { n += 2; line.textContent = full.slice(0, n); if (n >= full.length) { clearInterval(typing); typing = null; } }, 16);
    line.dataset.full = full;
  };
  const finish = () => { clearInterval(typing); closeScene(); onDone(chosen); };
  const next = () => {
    if (typing) { clearInterval(typing); typing = null; line.textContent = line.dataset.full; return; }
    if (chosen != null) return finish();
    i++;
    dots.forEach((d, k) => d.classList.toggle('on', k <= i));
    if (i < lines.length) { show(lines[i][0], lines[i][1]); G.sfx('flip'); return; }
    if (options && chosen == null) return ask();
    finish();
  };
  const ask = () => {
    s.classList.add('asking');
    hint.textContent = 'Choose one';
    opts.innerHTML = options.map((o, k) => `<button class="sc-opt" data-o="${k}"><b>${X(o.t)}</b><span>${X(o.d)}</span>${o.trait ? `<small>Trait: ${esc(o.trait)} · +1 OVR</small>` : ''}</button>`).join('');
    opts.querySelectorAll('[data-o]').forEach(b => b.onclick = e => {
      e.stopPropagation();
      chosen = +b.dataset.o;
      G.sfx('coin');
      s.classList.remove('asking');
      opts.innerHTML = '';
      hint.textContent = 'Tap to continue ›';
      const o = options[chosen];
      if (o.trait) opts.insertAdjacentHTML('afterend', `<p class="sc-trait">New trait: <b>${esc(o.trait)}</b> · +1 OVR</p>`);
      if (o.reply) show(o.reply[0], o.reply[1]); else finish();
    });
  };
  s.onclick = e => { if (e.target.closest('.sc-skip') || e.target.closest('.sc-opt')) return; next(); };
  s.querySelector('.sc-skip').onclick = e => {
    e.stopPropagation(); tap();
    if (chosen != null) return finish();
    clearInterval(typing); typing = null;
    if (options) { i = lines.length; dots.forEach(d => d.classList.add('on')); if (lines.length) show(lines[lines.length - 1][0], lines[lines.length - 1][1]); clearInterval(typing); typing = null; line.textContent = line.dataset.full || ''; ask(); }
    else finish();
  };
  next();
}

function careerContinue() {
  const cr = G.S.career;
  if (!cr) return U.render();
  const step = G.careerStep();
  if (!step) return U.render();
  const chBefore = cr.ch;
  if (step.k === 'story') {
    runScene(step, () => { const rw = G.careerAdvance(); after(chBefore, rw); });
  } else if (step.k === 'choice') {
    runScene(step, idx => {
      const o = G.careerChoose(idx == null ? 0 : idx);
      const rw = o && o.trait ? [{k: 'trait', n: o.trait}] : [];
      rw.push(...G.careerAdvance());
      after(chBefore, rw);
    }, step.options);
  } else momentIntro(step, false);
}
function after(chBefore, rw) {
  const cr = G.S.career;
  if (cr.ch !== chBefore || cr.done) return chapterDone(chBefore, rw);
  U.render();
  setTimeout(careerContinue, 60);
}
function chapterDone(idx, rw) {
  const cr = G.S.career;
  const ch = C.chapters[idx];
  const s = sceneEl();
  s.className = 'bg-stadium done';
  const last = cr.done;
  const prevOvr = (() => { const c = Object.assign({}, cr, {ch: idx, done: false}); return G.careerOvr(c); })();
  const drafted = rw.find(r => r.k === 'drafted');
  s.innerHTML = `<div class="sc-done"><small>${last ? 'The Climb complete' : `Chapter ${idx + 1} complete`}</small><h2>${esc(ch.title)}</h2>
    <div class="sc-grow"><div class="pcard">${G.cardHTML(G.careerCard(cr))}</div><div>
      <p class="sc-ovr"><span>${prevOvr}</span> → <b>${G.careerOvr(cr)}</b> OVR</p>
      ${drafted ? `<p class="muted">${esc(cr.first)} joined your card collection${G.inLineup(G.S.cards.find(c => c[1] === G.CAREER_PID + cr.cid)[0]) ? ' and starts in your lineup' : ''}. He gets better as the story goes on.</p>` : ''}
      ${last ? `<p class="muted">Glory Bowl champion. Replay any moment to earn more stars, or start a new story with a new player.</p>` : `<p class="muted">Next: ${esc(C.chapters[idx + 1].title)}. ${esc(C.chapters[idx + 1].tag)}</p>`}
      ${rwHTML(rw.filter(r => r.k !== 'trait' && r.k !== 'drafted'))}
    </div></div>
    <div class="bar-row"><button class="btn alt" data-k="back">Career</button>${last ? '' : `<button class="btn go" data-k="next">Chapter ${idx + 2}</button>`}</div></div>`;
  G.sfx('cheer');
  s.onclick = null;
  s.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    tap(); closeScene();
    if (rw.some(r => r.k === 'pack')) U.toast('Your free pack is waiting in the Store.', 3000);
    U.go('climb');
    if (b.dataset.k === 'next') setTimeout(careerContinue, 120);
  });
  U.render();
}

/* ---------- on-field moments ---------- */
function momentIntro(step, replay) {
  const cr = G.S.career;
  const ev = G.careerMomentEv(step, replay);
  const ch = chapterOf(step.id);
  const us = G.team(ev.us.id), op = G.team(ev.oppId);
  const P = C.positions[cr.pos];
  const s = sceneEl();
  s.className = 'bg-' + (step.bg || 'night') + ' moment';
  s.innerHTML = `<div class="sc-top"><span>Chapter ${C.chapters.indexOf(ch) + 1} · ${esc(ch.title)}${replay ? ' · Replay' : ''}</span><b>${esc(step.title)}</b><button class="sc-skip" type="button" data-k="later">Not now</button></div>
    <div class="sc-moment">
      <div class="sc-mu"><div>${G.shield(us, 62)}<b>${esc(us.name)}</b><small>${ev.us.ovr} OVR</small></div><span class="vsx">VS</span><div>${G.shield(op, 62)}<b>${esc(op.name)}</b><small>${ev.opp} OVR</small></div></div>
      <div class="sc-mbox"><p class="sc-intro">${X(step.intro)}</p>
        <p class="sc-goal"><span class="pill">${ev.side === 'off' ? 'Offense' : 'Defense'}</span> ${esc(ev.desc)}</p>${G.E.starGoal(ev) ? `<p class="star3">★★★ ${esc(G.E.starGoal(ev))}</p>` : ''}
        <p class="sc-you">You control <b>${esc(cr.first)} ${esc(cr.last)}</b>, ${P.name.toLowerCase()} #${cr.num}, ${G.careerOvr(cr)} OVR.${cr.pos === 'HB' ? ' Run plays only: you take the handoff.' : cr.pos === 'LB' ? ' He lines up at middle linebacker.' : ''}</p>
        ${!replay && !cr.stars[step.id] ? `<p class="sc-rw">First win: ${giveText(step.reward).concat(step.reward.xp ? ['+' + step.reward.xp + ' XP'] : []).join(' · ')}</p>` : ''}
        <button class="btn go" data-k="play" style="min-height:52px;font-size:21px">Play the moment</button></div>
    </div>`;
  s.onclick = null;
  s.querySelectorAll('[data-k]').forEach(b => b.onclick = e => {
    e.stopPropagation(); tap(); closeScene();
    if (b.dataset.k === 'later') return U.render();
    G.E.startEvent(ev, res => {
      const out = G.careerMomentDone(step, res, replay);
      out.kind = 'climb';
      if (res.win) out.after = () => { U.go('climb'); if (!replay) setTimeout(careerContinue, 200); };
      return out;
    });
  });
}

/* ================= Ladder ================= */
const DIV = ['rookie', 'rookie', 'pro', 'pro', 'allpro', 'allpro', 'elite', 'elite', 'legend', 'legend'];
const badge = (k, big) => `<span class="rank r-${DIV[k]} ${big ? 'big' : ''}"><b>${['I', 'II'][k % 2]}</b></span>`;
function ladder(v) {
  const L = G.S.ladder;
  const k = G.ladderRank();
  const nx = G.ladderNextOpp();
  const op = G.team(nx.oppId), me = G.team(G.S.team);
  const inRank = L.pts - k * 100;
  v.innerHTML = `<div class="split"><aside class="side">${U.backBtn('play', 'Modes')}
      <div class="rankbox">${badge(k, true)}<div><h2>${G.LADDER[k].name}</h2><p class="sub">${k < 9 ? `${inRank}/100 to ${G.LADDER[k + 1].name}` : `${L.pts - 900} points at the top`}</p></div></div>
      <div class="bar"><i style="width:${k < 9 ? inRank : 100}%"></i></div>
      <p class="note">Record ${L.w}-${L.l}${L.t ? '-' + L.t : ''}${L.streak > 1 ? ` · <b>${L.streak} win streak</b>` : ''}</p>
      <button class="btn go" id="ladPlay" style="min-height:52px">Play ranked game</button>
    </aside><div class="main">
      <div class="row nextopp"><div class="mu-s">${G.shield(me, 40)}<span class="vsx">VS</span>${G.shield(op, 40)}</div><div class="grow"><h3>Next: ${esc(op.city)} ${esc(op.name)}</h3><p>${nx.ovr} OVR · quick game, 2 drives each · your team is ${G.ratings().ovr} OVR</p></div></div>
      <p class="note lad-rules">Win: +35 points, more on a streak or a big win. Tie: +5. Loss: −20. Once you reach Pro, All-Pro, Elite or Legend, you can't fall below it.</p>
      ${G.LADDER.map((r, i) => { const pr = G.LADDER_REWARDS[i]; const done = i <= L.best; return `<div class="row lrank ${i === k ? 'cur' : ''} ${i > L.best ? 'lock' : ''}">${badge(i)}<div class="grow"><h3>${r.name}</h3><p>Opponents about ${G.ladderOppOvr(i)} OVR${pr ? ' · Reach it: ' + giveText(pr).join(' · ') : ''}</p></div>${i === k ? '<span class="pill hot">You</span>' : done && pr ? '<span class="pill">Earned</span>' : ''}</div>`; }).join('')}
    </div></div>`;
  $('ladPlay').onclick = playLadder;
}
function playLadder() {
  tap();
  const nx = G.ladderNextOpp();
  const k = G.ladderRank();
  G.E.startGame({oppId: nx.oppId, oppOvr: nx.ovr, len: 'short', quitText: 'It counts as a loss on the Ladder.', label: 'Ladder · ' + G.LADDER[k].name, onEnd: r => {
    const o = G.ladderResult(r);
    o.rewards.unshift({k: 'pts', n: o.delta});
    if (o.rankAfter > o.rankBefore) o.rewards.unshift({k: 'rank', n: G.LADDER[o.rankAfter].name});
    o.after = () => { U.go('ladder'); if (o.rewards.some(x => x.k === 'pack')) U.toast('A free pack is waiting in the Store.', 3000); };
    return o;
  }});
}

/* ================= Gauntlet ================= */
function gaunt(v) {
  const g = G.S.gaunt, run = g.run;
  const nextEv = run ? G.gauntRound(run, run.round) : null;
  const node = r => {
    const st = run ? (r < run.round ? 'ok' : r === run.round ? 'now' : '') : (r <= g.best ? 'best' : '');
    const b = G.GAUNT_BONUS[r];
    return `<div class="gn ${st}"><b>${r}</b><small>${Math.round(58 + r * 3.5)} OVR</small>${b ? `<span class="gb">${b.pack ? 'Pack' : ''}${b.pack ? ' + ' : ''}${U.gem}${b.gems}</span>` : ''}</div>`;
  };
  v.innerHTML = `<div class="split"><aside class="side">${U.backBtn('play', 'Modes')}
      <h2>Gauntlet</h2><p class="sub">Ten challenges in a row against tougher teams each round. Win to go on. One loss, or quitting a round, ends the run.</p>
      <div class="gstats"><div><b>${g.best}</b><span>Best round</span></div><div><b>${g.clears}</b><span>Cleared</span></div><div><b>${g.runs}</b><span>Runs</span></div></div>
      <button class="btn go" id="gPlay" style="min-height:52px">${run ? 'Play round ' + run.round : 'Start a run'}</button>
      ${run ? '<button class="btn alt" id="gGive">Give up this run</button>' : ''}
    </aside><div class="main">
      <div class="gtrack">${Array.from({length: G.GAUNT_N}, (_, i) => node(i + 1)).join('')}</div>
      ${nextEv ? `<div class="row gnext"><div class="grow"><h3>Round ${run.round}: ${nextEv.side === 'off' ? 'Offense' : nextEv.side === 'def' ? 'Defense' : 'Kicking'}</h3><p>${esc(nextEv.desc)} · vs ${esc(G.team(nextEv.oppId).name)}, ${nextEv.opp} OVR</p></div></div>`
        : `<div class="row gnext"><div class="grow"><h3>How it works</h3><p>Each round is a different kind of challenge: drives, defensive stands, field goals and more. Every round pays coins. Rounds 3, 5, 7 and 10 pay gems the first time you clear them, and round 10 adds an Elite pack.</p></div></div>`}
    </div></div>`;
  $('gPlay').onclick = () => { tap(); playGauntlet(); };
  const gg = $('gGive'); if (gg) gg.onclick = () => U.confirmBox('Give up', 'End this run? Coins you earned stay yours.', 'End run', () => { G.S.gaunt.run = null; G.save(); U.render(); });
}
function playGauntlet() {
  const run = G.S.gaunt.run || G.gauntStart();
  G.E.startEvent(roundEv(run.round), res => chain(run.round, res));
}
const roundEv = round => {
  const ev = G.gauntRound(G.S.gaunt.run, round);
  ev.onQuit = () => { G.gauntResult(round, {win: false}); U.toast('Quitting a round ends the run.', 3000); U.render(); };
  return ev;
};
/* rounds after the first are started from the result screen */
function chain(round, res) {
  const g = G.S.gaunt;
  const out = G.gauntResult(round, res);
  out.kind = 'gaunt';
  if (res.win && round < G.GAUNT_N) {
    out.next = {label: 'Round ' + (round + 1), ev: roundEv(round + 1), onEnd: r => chain(round + 1, r)};
    out.leave = 'Later';
    out.note = `Round ${round + 1} is ready. Play it now or come back later: your run is saved.`;
  } else if (res.win) out.note = 'You cleared all ten rounds!';
  else out.note = `Your run ended in round ${round}. Best ever: round ${g.best}.`;
  return out;
}

/* ================= Milestones ================= */
function ms(v) {
  const list = G.MILESTONES.map(m => Object.assign({m}, G.msState(m)));
  const order = x => x.done && !x.claimed ? 0 : x.claimed ? 2 : 1;
  list.sort((a, b) => order(a) - order(b) || (b.v / b.m.goal) - (a.v / a.m.goal));
  const n = list.filter(x => x.done && !x.claimed).length;
  const claimed = list.filter(x => x.claimed).length;
  v.innerHTML = `<div class="split"><aside class="side">${U.backBtn('play', 'Modes')}
      <h2>Milestones</h2><p class="sub">${claimed} of ${list.length} claimed. Progress counts everything you've done, in every mode.</p>
      <div class="bar"><i style="width:${Math.round(claimed / list.length * 100)}%"></i></div>
      ${n ? `<button class="btn go" id="msAll">Claim all (${n})</button>` : '<p class="note">Nothing to claim right now. Keep playing!</p>'}
    </aside><div class="main">${list.map(x => {
      const pct = Math.round(x.v / x.m.goal * 100);
      return `<div class="row msr ${x.claimed ? 'claimed' : x.done ? 'ready' : ''}"><div class="grow"><h3>${esc(x.m.name)}</h3><p>${esc(x.m.desc)} · ${giveText(x.m.reward).join(' · ')}</p>
        ${x.claimed ? '' : `<div class="bar sm"><i style="width:${pct}%"></i></div>`}</div>
        ${x.claimed ? '<span class="pill">Claimed</span>' : x.done ? `<button class="btn go sm" data-claim="${x.m.id}">Claim</button>` : `<span class="msv">${fmt(x.v)}/${fmt(x.m.goal)}</span>`}</div>`;
    }).join('')}</div></div>`;
  const claim = ids => {
    const all = [];
    for (const id of ids) { const r = G.msClaim(id); if (r) all.push(...r); }
    if (!all.length) return;
    G.sfx('coin');
    const coins = all.filter(r => r.k === 'coins').reduce((a, r) => a + r.n, 0), gems = all.filter(r => r.k === 'gems').reduce((a, r) => a + r.n, 0), packs = all.filter(r => r.k === 'pack');
    U.toast(['Claimed', coins ? U.coin + fmt(coins) : '', gems ? U.gem + gems : '', packs.length ? packs.map(p => p.n).join(', ') + ' (in the Store)' : ''].filter(Boolean).join(' '), 3000);
    U.render();
  };
  v.querySelectorAll('[data-claim]').forEach(b => b.onclick = () => claim([b.dataset.claim]));
  const all = $('msAll'); if (all) all.onclick = () => claim(list.filter(x => x.done && !x.claimed).map(x => x.m.id));
}

G.XVIEWS = {play, climb, ladder, gaunt, ms};
}
