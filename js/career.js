/* Fourth & Glory: "The Climb", an original career story mode.
   Every person, school and line of dialogue here is original to this game. */
{
const G = window.G;

/* showcase teams for the pre-draft scrimmage (story only, not in the league) */
G.XTEAMS.push(
  {id:'WHT', city:'Showcase', name:'Team White', c1:'#d9dde3', c2:'#1b1f24'},
  {id:'RED', city:'Showcase', name:'Team Red',   c1:'#a3242c', c2:'#ffffff'}
);

const off = (o) => Object.assign({side:'off', down:1, togo:10}, o);
const def = (o) => Object.assign({side:'def', down:1, togo:10}, o);

G.CAREER = {
  people: {
    june:    {name:'Nana June',          role:'Your grandmother',  c:'#e07a5f'},
    harlan:  {name:'Coach Dee Harlan',   role:'Millbrook High',    c:'#ffb347'},
    tavian:  {name:'Tavian Cole',        role:'Your rival',        c:'#e8743b'},
    brennan: {name:'Coach Walt Brennan', role:'Ridgeline',         c:'#f2c14e'},
    imani:   {name:'Coach Rosa Imani',   role:'Cedar Valley',      c:'#e04a3a'},
    lena:    {name:'Lena Marsh',         role:'Your agent',        c:'#b388eb'},
    gus:     {name:'Gus Ortega',         role:'Veteran teammate',  c:'#4cc9f0'},
    booth:   {name:'The booth',          role:'On the broadcast',  c:'#a9bcae'},
  },
  positions: {
    QB: {name:'Quarterback',  slot:'QB',  blurb:'Read the defense and throw. Every drive runs through you.'},
    HB: {name:'Running back', slot:'HB',  blurb:'Take the handoff and find the hole. Juke, spin and truck.'},
    LB: {name:'Linebacker',   slot:'MLB', blurb:'Lead the defense. Read the play, close fast, make the stop.'},
  },
  /* overall rating after each finished chapter (0 = before chapter 1) */
  ovrBase: [62, 65, 68, 72, 76, 80, 85, 90],
  chapters: [
    {id:'c1', title:'Millbrook', tag:'Friday nights in a small town.', reward:{coins:500, gems:5}, steps:[
      {k:'story', id:'c1s1', title:"June's Diner", bg:'diner', lines:[
        ['june', "Eat something, {first}. Nobody ever won a football game on coffee and nerves."],
        ['you',  "First start tonight, Nana. Coach finally gave me the job."],
        ['june', "Then go earn it twice. Once for Coach Harlan, and once for everybody in this diner who'll be in the stands."],
        ['harlan', "{first}! Bus leaves at five. Bring your helmet and leave the jitters here."],
      ]},
      {k:'choice', id:'c1c1', title:'After practice', bg:'field', lines:[
        ['harlan', "Practice is over. I'll stay out here for anybody who wants extra reps. Nobody has to."],
      ], options:[
        {t:'Stay for extra reps', d:'Sore legs, sharper footwork.', trait:'Grinder', reply:['harlan', "Good. Again. And this time, finish the play."]},
        {t:'Go home and study film', d:'Learn Pinecrest before you meet them.', trait:'Film junkie', reply:['june', "Your light was on past midnight. I hope those Pioneers were worth it."]},
      ]},
      {k:'moment', id:'c1m1', title:'Friday night debut', bg:'night', us:'hs', usOvr:58, opp:'PIN', oppOvr:56,
        intro:"Millbrook against Pinecrest. The bleachers are full and the whole town came out for your first start.",
        by:{
          QB: off({on:30, plays:3, goal:'pass:10', passOnly:1, desc:'Complete a pass for 10 or more yards.'}),
          HB: off({on:30, plays:3, goal:'yards:6', runOnly:1, desc:'Run for 6 or more yards on one carry.'}),
          LB: def({on:35, plays:3, goal:'nofirst', desc:'Stop them short of a first down in 3 plays.'}),
        }, reward:{coins:400, xp:60}},
      {k:'story', id:'c1s2', title:'Under the lights', bg:'night', lines:[
        ['booth', "Remember the name, Millbrook. {first} {last} just showed up."],
        ['harlan', "Not bad, kid. Not bad at all. Now forget it. We've got Eastfield in the playoffs."],
        ['tavian', "Nice game, Mudcat. Tavian Cole, Eastfield. Enjoy it while it lasts. Eastfield doesn't lose to Millbrook."],
        ['you', "There's a first time for everything."],
      ]},
    ]},
    {id:'c2', title:'Rivalry Night', tag:"Millbrook hasn't beaten Eastfield in a long time.", reward:{coins:700, gems:10}, steps:[
      {k:'story', id:'c2s1', title:'A gift', bg:'diner', lines:[
        ['june', "Your granddad wore this wristband the last time Millbrook beat Eastfield. I kept it in the register for thirty-one years."],
        ['you', "Thirty-one years? Nana, no pressure."],
        ['june', "All the pressure. Wear it anyway."],
      ]},
      {k:'moment', id:'c2m1', title:'Beat Eastfield', bg:'night', us:'hs', usOvr:60, opp:'FOX', oppOvr:61,
        intro:"State semifinal. Eastfield leads, and Tavian Cole has been talking all week. This is the moment.",
        by:{
          QB: off({on:65, clock:70, goal:'td', stars:[0,20,35], desc:'Score from their 35 with 1:10 on the clock.'}),
          HB: off({on:88, plays:4, goal:'td', runOnly:1, desc:'Punch it in from the 12 in four plays.'}),
          LB: def({on:20, goal:'notd', desc:'Keep Eastfield out of the end zone from your 20.'}),
        }, reward:{coins:600, xp:80}},
      {k:'story', id:'c2s2', title:'Thirty-one years', bg:'stadium', lines:[
        ['booth', "It's over! Millbrook beats Eastfield for the first time in thirty-one years!"],
        ['tavian', "...Respect, {first}. For real. I'll see you at the next level."],
        ['harlan', "Two college coaches called me during the fourth quarter. Go hug your grandmother. Then we talk."],
      ]},
    ]},
    {id:'c3', title:'The Offer', tag:'Two schools. One choice.', reward:{coins:800, gems:10}, steps:[
      {k:'story', id:'c3s1', title:'Two letters', bg:'diner', lines:[
        ['june', "Two envelopes came today. I didn't open them. I did hold them up to the light."],
        ['harlan', "Ridgeline is the big stage. Huge crowds and a depth chart full of blue-chippers. Cedar Valley would start you on day one."],
      ]},
      {k:'choice', id:'c3c1', title:'Pick your school', bg:'campus', lines:[
        ['harlan', "Nobody can make this one for you, {first}."],
      ], options:[
        {t:'Ridgeline Ridgebacks', d:'Big program. You fight for every snap.', trait:'Big stage', set:{school:'RDG'}, reply:['brennan', "Welcome to Ridgeline. Nobody here is handed anything. Earn it and the whole country will know your name."]},
        {t:'Cedar Valley Lumberjacks', d:'Small school. You start right away.', trait:'Day-one starter', set:{school:'CVL'}, reply:['imani', "I built this offense for a player like you. Don't make me regret it. You won't."]},
      ]},
      {k:'moment', id:'c3m1', title:'College debut', bg:'campus', us:'school', usOvr:67, opp:'LAM', oppOvr:66,
        intro:"{schoolName} against Lakeshore A&M. A bigger stadium, faster players and a playbook as thick as a phone book.",
        by:{
          QB: off({on:40, down:3, togo:8, goal:'first', desc:'Convert 3rd & 8.'}),
          HB: off({on:35, plays:3, goal:'yards:12', runOnly:1, desc:'Break a run of 12 or more yards.'}),
          LB: def({on:40, goal:'nopts', desc:'Force a punt or a turnover from your 40.'}),
        }, reward:{coins:800, xp:100}},
      {k:'story', id:'c3s2', title:'Welcome to college', bg:'campus', lines:[
        ['brennan', "That's one. Keep stacking them and you'll go from backup to starter by October.", 'school:RDG'],
        ['imani', "That's why you start, {first}. Now let's go make some noise.", 'school:CVL'],
        ['you', "Nana, did you watch?"],
        ['june', "The whole diner watched. Somebody cried and it wasn't me. It was me."],
      ]},
    ]},
    {id:'c4', title:'Saturdays', tag:'An old rival comes back.', reward:{coins:1000, gems:15}, steps:[
      {k:'story', id:'c4s1', title:'Rivalry week', bg:'campus', lines:[
        ['booth', "{first} {last} has been the story of the conference. Next up: Summit Tech, and a familiar face."],
        ['tavian', "Summit Tech's starting {rivalPos} says hi. Same deal as high school, {first}. Except this time I win."],
      ]},
      {k:'choice', id:'c4c1', title:'Media day', bg:'campus', lines:[
        ['booth', "Reporters crowd your locker. \"Any message for Tavian Cole and Summit Tech?\""],
      ], options:[
        {t:'"We\'re winning by twenty."', d:'Fire up your team. Fires up theirs too: a tougher game.', trait:'Swagger', set:{hype:1}, reply:['tavian', "Twenty, huh? I saved that clip. See you Saturday."]},
        {t:'"They\'re good. We\'ll be ready."', d:'Nothing for them to pin on the wall.', trait:'Humble', reply:['coach', "Smart. Let them do the talking. We'll do the winning."]},
      ]},
      {k:'moment', id:'c4m1', title:'Summit Tech', bg:'night', us:'school', usOvr:70, opp:'STC', oppOvr:72,
        intro:"Rivalry week under the lights. Down four with under two minutes to play. Tavian is pacing the other sideline.",
        by:{
          QB: off({on:25, clock:105, goal:'td', stars:[0,25,45], desc:'Go 75 yards for the winning touchdown in 1:45.'}),
          HB: off({on:90, plays:4, goal:'td', runOnly:1, desc:'Score from the 10 in four plays to win it.'}),
          LB: def({on:30, goal:'nopts', desc:'Protect the lead: no points from your 30.'}),
        }, reward:{coins:1000, xp:120, gems:5}},
      {k:'story', id:'c4s2', title:'The next level', bg:'night', lines:[
        ['tavian', "Okay. Okay. You're for real. See you in the pros."],
        ['lena', "{first}? Lena Marsh. I represent players, and I'd like to represent you. The pros have been watching all season."],
        ['coach', "Go talk to her. Then go win us a bowl game."],
      ]},
    ]},
    {id:'c5', title:'Draft Night', tag:'The whole town is watching.', reward:{coins:1500, gems:20}, steps:[
      {k:'story', id:'c5s1', title:'The showcase', bg:'stadium', lines:[
        ['lena', "Every scout in the league is in this building. One drill. Make it count."],
        ['you', "One drill. No problem."],
        ['lena', "Good. Bring that same confidence to the interview."],
      ]},
      {k:'moment', id:'c5m1', title:'Draft showcase', bg:'stadium', us:'WHT', usOvr:72, opp:'RED', oppOvr:74,
        intro:"Showcase scrimmage. Scouts with stopwatches line the field. Every rep is on film.",
        by:{
          QB: off({on:30, plays:3, goal:'pass:20', passOnly:1, desc:'Complete a pass of 20 or more yards.'}),
          HB: off({on:30, plays:3, goal:'yards:15', runOnly:1, desc:'Break a run of 15 or more yards.'}),
          LB: def({on:35, plays:3, goal:'nofirst', desc:'No first downs in 3 plays.'}),
        }, reward:{coins:1000, xp:120}},
      {k:'choice', id:'c5c1', title:'The interview', bg:'draft', lines:[
        ['lena', "The {franchiseCity} {franchiseName} want to meet you. Their general manager asks one question: \"Why you?\""],
      ], options:[
        {t:'Tell them about Millbrook', d:"June's Diner, Coach Harlan and thirty-one years.", trait:'Hometown hero', reply:['lena', "Their GM went quiet, then wrote something down and underlined it twice. That's good."]},
        {t:'Break down your own film', d:'Every read, every mistake, every fix.', trait:'Student of the game', reply:['lena', "Forty minutes on one third down. Their GM asked for a copy of your notes. That's good."]},
      ]},
      {k:'story', id:'c5s2', title:'Draft night', bg:'diner', act:'draft', lines:[
        ['booth', "With the fourteenth pick, the {franchiseCity} {franchiseName} select {first} {last}, {posName}, {schoolName}."],
        ['june', "That's my grandbaby! Everybody hush, that's my grandbaby!"],
        ['lena', "Welcome to the league, {first}. You're in the {franchiseName} card collection now. Go earn your spot in the lineup."],
      ]},
    ]},
    {id:'c6', title:'Rookie Year', tag:'Nobody cares what you did in college.', reward:{coins:2000, gems:20}, steps:[
      {k:'story', id:'c6s1', title:'Locker room', bg:'locker', lines:[
        ['gus', "Locker next to mine, rook. Gus Ortega, twelfth season. Rule one: the playbook is heavier than it looks."],
        ['you', "And rule two?"],
        ['gus', "Rule two: nobody cares what you did in college. Show me on game day."],
      ]},
      {k:'moment', id:'c6m1', title:'Pro debut', bg:'stadium', us:'franchise', usOvr:76, opp:'league', oppOvr:76,
        intro:"Your first snaps as a pro. The speed is different. So is the noise.",
        by:{
          QB: off({on:45, down:3, togo:6, goal:'first', desc:'Convert 3rd & 6 on your first drive.'}),
          HB: off({on:95, togo:5, plays:4, goal:'td', runOnly:1, desc:'Goal line: score from the 5.'}),
          LB: def({on:5, togo:5, goal:'notd', desc:'Goal line stand from the 5.'}),
        }, reward:{coins:1200, xp:150}},
      {k:'choice', id:'c6c1', title:'Film room', bg:'locker', lines:[
        ['gus', "I watch film every night at nine. You're welcome to join. Or not. Your call, rook."],
      ], options:[
        {t:'"Nine o\'clock. I\'ll be there."', d:'Learn from twelve seasons of mistakes.', trait:'Mentored', reply:['gus', "Bring a notebook. And snacks. Mostly snacks."]},
        {t:'"I\'ve got my own routine."', d:'Trust what got you here.', trait:'Lone wolf', reply:['gus', "Respect. Door's open if you change your mind."]},
      ]},
      {k:'moment', id:'c6m2', title:'The comeback', bg:'night', us:'franchise', usOvr:79, opp:'league', oppOvr:80,
        intro:"Fourth quarter and the game is on the line. The crowd is getting nervous, and so is your head coach.",
        by:{
          QB: off({on:70, clock:60, goal:'td', stars:[0,20,35], desc:'Down four: score from their 30 in 1:00.'}),
          HB: off({on:55, down:4, togo:1, goal:'first', runOnly:1, desc:'4th & 1 near midfield. Get the first down.'}),
          LB: def({on:50, goal:'nopts', desc:'Protect the lead: no points from midfield.'}),
        }, reward:{coins:1500, xp:180, gems:10}},
      {k:'story', id:'c6s2', title:'Rookie of the year?', bg:'stadium', lines:[
        ['booth', "Write it down: {first} {last} is in the Rookie of the Year conversation, and the {franchiseName} are headed to the Glory Bowl."],
        ['gus', "Twelve seasons and I never made it this far. Don't you dare get comfortable."],
      ]},
    ]},
    {id:'c7', title:'Glory', tag:'One more game.', reward:{coins:3000, gems:50, pack:'legend', trophy:1}, steps:[
      {k:'story', id:'c7s1', title:'Glory Bowl week', bg:'stadium', lines:[
        ['tavian', "Told you I'd see you at the next level. {rivalTeam} against the {franchiseName}. Just like Friday nights."],
        ['you', "Just like Friday nights. Except Nana bought a plane ticket this time."],
        ['june', "First time on an airplane. If you lose, I'm taking the bus home."],
      ]},
      {k:'moment', id:'c7m1', title:'The Glory Bowl', bg:'night', us:'franchise', usOvr:84, opp:'rival', oppOvr:85,
        intro:"The Glory Bowl. 1:30 left, the whole league watching. Everything has led to this.",
        by:{
          QB: off({on:25, clock:90, goal:'td', stars:[0,20,40], desc:'Down four: go 75 yards in 1:30 to win the Glory Bowl.'}),
          HB: off({on:85, plays:4, goal:'td', runOnly:1, desc:'Score from the 15 in four plays to win it.'}),
          LB: def({on:15, goal:'notd', desc:'Final stand: keep them out from your 15.'}),
        }, reward:{coins:3000, xp:300, gems:25}},
      {k:'story', id:'c7s2', title:'Glory', bg:'stadium', act:'finish', lines:[
        ['booth', "{first} {last} and the {franchiseName} are Glory Bowl champions!"],
        ['tavian', "...Good game, Mudcat. Next year, though."],
        ['harlan', "The whole town is in the diner watching on the big screen. They all want a word. Mostly they want you to call your grandmother."],
        ['june', "I'm right here, baby. Told you. Earn it twice: once for the coach, once for everybody."],
      ]},
    ]},
  ],
};
}
