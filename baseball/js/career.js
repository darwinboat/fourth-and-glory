/* Ninth & Glory: "The Call-Up", an original career story mode.
   Every person, school, team and line of dialogue here is original to this game. */
{
const G = window.G;

const bat = o => Object.assign({side:'bat', outs:0, on:[0,0,0]}, o);
const pit = o => Object.assign({side:'pit', outs:0, on:[0,0,0]}, o);

G.CAREER = {
  people: {
    walt:    {name:'Grandpa Walt',        role:'Your grandfather',     c:'#e0a458'},
    bea:     {name:'Coach Bea Lindgren',  role:'Dry Creek High',       c:'#ffb347'},
    mack:    {name:'Mack Dupree',         role:'Your rival',           c:'#d8a016'},
    salcedo: {name:'Coach Rey Salcedo',   role:'Coastal State',        c:'#37a6b8'},
    pryor:   {name:'Coach Nell Pryor',    role:'Whitfield',            c:'#b5476b'},
    dana:    {name:'Dana Whitlow',        role:'Scout',                c:'#b388eb'},
    skip:    {name:'Skip Tanaka',         role:'Cobble Bay manager',   c:'#ffd23f'},
    ozzie:   {name:'Ozzie Crane',         role:'Roommate, 14th season',c:'#4cc9f0'},
    booth:   {name:'The booth',           role:'On the broadcast',     c:'#a8b5c8'},
  },
  positions: {
    SP: {name:'Pitcher',        slot:'SP', blurb:'The ball is in your hand. Get outs when it matters most.'},
    SS: {name:'Shortstop',      slot:'SS', blurb:'Quick bat, quick feet. Rallies start with you.'},
    OF: {name:'Center fielder', slot:'CF', blurb:'Power and speed. You come up when somebody is on base.'},
  },
  /* overall rating after each finished chapter (0 = before chapter 1) */
  ovrBase: [62, 65, 68, 72, 76, 80, 85, 90],
  chapters: [
    {id:'c1', title:'Dry Creek', tag:'A dirt infield and a borrowed glove.', reward:{coins:500, gems:5}, steps:[
      {k:'story', id:'c1s1', title:'The feed store', bg:'diner', lines:[
        ['walt', "You're early, {first}. The feed sacks aren't going anywhere, and neither is your ride."],
        ['you',  "First start on varsity today, Grandpa. I couldn't sleep."],
        ['walt', "I drove a grain truck for forty years so I could hear ballgames on the radio. Today I get to see one with my name in it."],
        ['bea', "{last}! Warmups in twenty. And somebody chase the chickens off the infield."],
      ]},
      {k:'choice', id:'c1c1', title:'Before first pitch', bg:'field', lines:[
        ['bea', "You've got ten minutes to yourself. How you use them is up to you."],
      ], options:[
        {t:'Take extra swings and throws', d:'Get loose, get loud, get ready.', trait:'Cage rat', reply:['bea', "Blisters already? Good. Those turn into something."]},
        {t:'Watch the other team warm up', d:'Everybody gives something away.', trait:'Quiet eyes', reply:['bea', "You noticed the same thing I did. Keep that in your back pocket."]},
      ]},
      {k:'moment', id:'c1m1', title:'Opening day', bg:'field', us:'hs', usOvr:58, opp:'MAP', oppOvr:54,
        intro:"Dry Creek against Maple Hollow. Two rows of bleachers, one hot dog cart, and Grandpa Walt behind the backstop.",
        by:{
          SP:  pit({outs:1, on:[1,0,0], goal:'runs:0', desc:'One out, runner on first. Get out of the inning without a run.'}),
          BAT: bat({pas:3, goal:'hit', desc:'Get a hit. Your team sends up 3 batters, starting with you.'}),
        }, reward:{coins:400, xp:60}},
      {k:'story', id:'c1s2', title:'The hot dog cart', bg:'field', lines:[
        ['walt', "I yelled so loud I dropped my lunch. The dog on the third-base side says thank you."],
        ['mack', "So you're the new kid. Mack Dupree, Harlow. We've won this county six years running."],
        ['you', "Then you must be tired."],
        ['mack', "Ha! See you in the county final, Crow. Bring a broom. You'll be sweeping up after us."],
      ]},
    ]},
    {id:'c2', title:'The County Final', tag:'Harlow has won six in a row.', reward:{coins:700, gems:10}, steps:[
      {k:'story', id:'c2s1', title:'A coffee can', bg:'diner', lines:[
        ['walt', "Found this in the garage. It's a coffee can of dirt from the old Dry Creek ballpark, before they paved it."],
        ['you', "You kept a can of dirt for thirty years?"],
        ['walt', "I kept a ballpark for thirty years. Toss some out there for me before the game."],
      ]},
      {k:'moment', id:'c2m1', title:'Beat Harlow', bg:'night', us:'hs', usOvr:61, opp:'HRN', oppOvr:60,
        intro:"Last inning of the county final. Mack Dupree is grinning in the other dugout. The dirt from the coffee can is on the field.",
        by:{
          SP:  pit({on:[1,0,0], goal:'runs:0', inn:7, score:[2,1], desc:'Up by one with a runner on first and nobody out. Hold the lead.'}),
          BAT: bat({outs:1, on:[0,1,0], goal:'runs:1', inn:7, score:[2,2], desc:'Tie game, one out, runner on second. Bring in the winning run.'}),
        }, reward:{coins:600, xp:80}},
      {k:'story', id:'c2s2', title:'Down goes Harlow', bg:'night', lines:[
        ['booth', "County radio, folks, and I can't hear myself talk! Dry Creek has beaten Harlow!"],
        ['mack', "I counted wrong. Turns out you can't win seven without beating you. Good game. I hate it, but good game."],
        ['bea', "There was a scout by the fence with a radar gun and a very bad hat. She asked how to spell {last}."],
      ]},
    ]},
    {id:'c3', title:'Two Letters', tag:'Pick your road.', reward:{coins:800, gems:10}, steps:[
      {k:'story', id:'c3s1', title:'The kitchen table', bg:'diner', lines:[
        ['walt', "Two colleges want you. One has a stadium with an upper deck. The other has a stadium with a cow."],
        ['bea', "Coastal State plays in front of ten thousand people. At Whitfield you'd play every inning and learn the game from the inside out."],
      ]},
      {k:'choice', id:'c3c1', title:'Pick your school', bg:'campus', lines:[
        ['walt', "I'm not saying a word. I already said a lot of words. This one's yours."],
      ], options:[
        {t:'Coastal State Mariachis', d:'Big crowds. You fight for your spot.', trait:'Bright lights', set:{school:'CST'}, reply:['salcedo', "We have a brass band and three All-Americans. You'll have to be louder than both."]},
        {t:'Whitfield Scholars', d:'Small school. You play from day one.', trait:'Every inning', set:{school:'WHT'}, reply:['pryor', "I can teach you to think two pitches ahead. The cow I can't do anything about."]},
      ]},
      {k:'moment', id:'c3m1', title:'College debut', bg:'campus', us:'school', usOvr:67, opp:'NVL', oppOvr:65,
        intro:"{schoolName} against Northvale. The ball gets on you quicker here, and nobody swings at the bad ones.",
        by:{
          SP:  pit({goal:'k:1', desc:'Strike out a batter before you get three outs.'}),
          BAT: bat({outs:0, on:[1,0,0], pas:3, goal:'hit', desc:'Runner on first. Get a hit within 3 batters.'}),
        }, reward:{coins:800, xp:100}},
      {k:'story', id:'c3s2', title:'Long distance', bg:'campus', lines:[
        ['salcedo', "Not bad for a first day. The band wrote you a song. It's four notes, but it's yours.", 'school:CST'],
        ['pryor', "You moved your feet before the pitch in the last inning. You didn't even notice. That's the good part.", 'school:WHT'],
        ['you', "Grandpa, did you get it on the radio?"],
        ['walt', "I parked on top of Miller's Hill and held the antenna out the window. Heard every pitch."],
      ]},
    ]},
    {id:'c4', title:'Draft Day', tag:'One phone call changes everything.', reward:{coins:1200, gems:20, pack:'gold'}, steps:[
      {k:'story', id:'c4s1', title:'The bad hat', bg:'campus', lines:[
        ['dana', "Dana Whitlow. I'm the one with the hat. I've written down your name in four different notebooks."],
        ['dana', "My bosses want one more look at you against somebody who throws hard and talks too much."],
        ['mack', "She means me. Hi. Northvale took me on a transfer."],
      ]},
      {k:'choice', id:'c4c1', title:'The interview', bg:'draft', lines:[
        ['dana', "Off the record. When it goes wrong out there, and it will, what do you do?"],
      ], options:[
        {t:'"Forget it by the next pitch."', d:'Short memory, steady hands.', trait:'Short memory', reply:['dana', "That's the answer. Most people take ten years to find it."]},
        {t:'"Remember it for the next time."', d:'Every mistake is a note to yourself.', trait:'Notebook', reply:['dana', "Then you'll want a bigger notebook. Trust me on that."]},
      ]},
      {k:'moment', id:'c4m1', title:'One more look', bg:'night', us:'school', usOvr:71, opp:'NVL', oppOvr:71,
        intro:"Twelve scouts, twelve radar guns and Mack Dupree chirping from the top step. {schoolName} against Northvale.",
        by:{
          SP:  pit({outs:1, on:[0,1,1], goal:'runs:1', desc:'Runners on second and third, one out. Allow one run at most.'}),
          BAT: bat({outs:0, pas:4, goal:'xbh', desc:'Get a double or better. Your team sends up 4 batters, starting with you.'}),
        }, reward:{coins:1000, xp:120}},
      {k:'story', id:'c4s2', title:'The call', bg:'draft', act:'draft', lines:[
        ['walt', "The phone's ringing. Is it supposed to ring this loud?"],
        ['dana', "{first}, it's Dana. Congratulations. The {franchiseCity} {franchiseName} just took you. I bought a new hat to celebrate."],
        ['you', "Grandpa. It's {franchiseCity}. It's the big leagues."],
        ['walt', "It's the minor leagues first, kid. Pack a pillow. The buses are terrible."],
      ]},
    ]},
    {id:'c5', title:'The Night Bus', tag:'Eleven hours to Tin Valley.', reward:{coins:1500, gems:20}, steps:[
      {k:'story', id:'c5s1', title:'Seat 14', bg:'locker', lines:[
        ['skip', "Welcome to Cobble Bay. The bus leaves at midnight, the coffee's from yesterday, and I love this job more than anything."],
        ['ozzie', "Ozzie Crane. Fourteen seasons down here, eleven days up there. I snore. You're in seat 14, next to the good window."],
        ['you', "Eleven days? What was it like?"],
        ['ozzie', "The baseballs are whiter. I don't know how else to say it."],
      ]},
      {k:'choice', id:'c5c1', title:'Two in the morning', bg:'locker', lines:[
        ['ozzie', "I can't sleep on this thing. Want to hear everything I did wrong in fourteen years, or do you want the window?"],
      ], options:[
        {t:'"Tell me everything."', d:'Fourteen seasons in one bus ride.', trait:'Old soul', reply:['ozzie', "It started with a bunt in a rainstorm. You'll want to sit down. You are sitting. Good."]},
        {t:'"I need the rest."', d:'Fresh legs win day games.', trait:'Fresh legs', reply:['ozzie', "Smartest thing anyone's ever said on this bus. Goodnight, rook."]},
      ]},
      {k:'moment', id:'c5m1', title:'Tin Valley', bg:'night', us:'minors', usOvr:74, opp:'MUL', oppOvr:74,
        intro:"Eleven hours on the road and first pitch is in one. The Tin Valley mascot is a real mule, and it doesn't like you.",
        by:{
          SP:  pit({goal:'k:2', desc:'Get 2 strikeouts in one inning.'}),
          BAT: bat({outs:1, on:[1,1,0], goal:'runs:2', desc:'Runners on first and second, one out. Drive in 2 runs.'}),
        }, reward:{coins:1200, xp:140}},
      {k:'story', id:'c5s2', title:"The manager's office", bg:'locker', lines:[
        ['skip', "Close the door, {first}. I've given this speech nineteen times and I've never gotten through it without crying."],
        ['skip', "You're going up. {franchiseCity}, tomorrow night. Go. Don't let me see you back here."],
        ['ozzie', "Whiter baseballs, rook. Throw one in your bag for me."],
      ]},
    ]},
    {id:'c6', title:'The Call-Up', tag:'Your name on a big-league jersey.', reward:{coins:2000, gems:30, pack:'elite'}, steps:[
      {k:'story', id:'c6s1', title:'A locker with your name', bg:'locker', lines:[
        ['booth', "Making a big-league debut tonight for the {franchiseName}: number {num}, {first} {last}, out of Dry Creek."],
        ['walt', "I'm in section 112. I brought the coffee can. Security had questions."],
      ]},
      {k:'moment', id:'c6m1', title:'Big-league debut', bg:'stadium', us:'franchise', usOvr:78, opp:'league', oppOvr:77,
        intro:"Forty thousand people and one grandfather. The baseballs really are whiter.",
        by:{
          SP:  pit({goal:'runs:0', desc:'Pitch a full inning without a run.'}),
          BAT: bat({pas:3, goal:'hit', desc:'Get a hit within 3 batters, starting with your first at-bat.'}),
        }, reward:{coins:1500, xp:160}},
      {k:'choice', id:'c6c1', title:'The first ball', bg:'locker', lines:[
        ['booth', "They stopped the game to save the ball for you. It's sitting in your locker with a strip of tape on it."],
      ], options:[
        {t:'Give it to Grandpa Walt', d:'He listened to every pitch.', trait:'Rooted', reply:['walt', "I'm putting it in the coffee can. Don't look at me. I've got dirt in my eye."]},
        {t:'Mail it to Ozzie', d:'Eleven days up here, fourteen years down there.', trait:'Good teammate', reply:['ozzie', "You weren't supposed to actually do it, rook. I'm not crying. The bus is dusty."]},
      ]},
      {k:'moment', id:'c6m2', title:'September', bg:'night', us:'franchise', usOvr:80, opp:'league', oppOvr:80,
        intro:"One win from the Glory Series. Late innings, no room for mistakes, and your spot in the order is coming up.",
        by:{
          SP:  pit({outs:1, on:[1,1,0], goal:'runs:0', inn:8, score:[3,2], desc:'Up by one, runners on first and second, one out. No runs.'}),
          BAT: bat({outs:1, on:[1,0,1], goal:'runs:1', inn:8, score:[2,2], desc:'Tie game, runners on the corners, one out. Take the lead.'}),
        }, reward:{coins:1500, xp:180, gems:10}},
      {k:'story', id:'c6s2', title:'One more round', bg:'stadium', lines:[
        ['booth', "The {franchiseName} are going to the Glory Series! And the kid from Dry Creek is right in the middle of the pile!"],
        ['dana', "I owe my boss an apology and he owes me a steak. See you at the Series."],
      ]},
    ]},
    {id:'c7', title:'Glory', tag:'The ninth inning.', reward:{coins:3000, gems:50, pack:'legend', trophy:1}, steps:[
      {k:'story', id:'c7s1', title:'The Glory Series', bg:'stadium', lines:[
        ['mack', "{rivalTeam} called me up in August. Tell me this isn't the county final all over again."],
        ['you', "It's the county final all over again."],
        ['mack', "I was afraid of that. This time I brought my own broom."],
        ['walt', "Dry Creek closed the feed store. The whole town's in section 112. The dog came too."],
      ]},
      {k:'moment', id:'c7m1', title:'Ninth and glory', bg:'night', us:'franchise', usOvr:84, opp:'rival', oppOvr:84,
        intro:"Game seven. The ninth inning. Everybody is standing, and it all comes down to you.",
        by:{
          SP:  pit({on:[1,0,0], goal:'runs:0', inn:9, score:[3,2], desc:'Up by one with a runner on first and nobody out. Three outs win the Glory Series.'}),
          BAT: bat({outs:1, on:[0,1,1], goal:'runs:2', inn:9, score:[3,4], desc:'Down one, one out, runners on second and third. Score 2 to win the Glory Series.'}),
        }, reward:{coins:3000, xp:300, gems:25}},
      {k:'story', id:'c7s2', title:'Glory', bg:'stadium', act:'finish', lines:[
        ['booth', "It's over! The {franchiseName} win the Glory Series, and {first} {last} is at the bottom of the happiest pile in baseball!"],
        ['mack', "Two finals. Two brooms. I'm getting a vacuum."],
        ['ozzie', "Watched it on the bus. We made the driver pull over. Fourteen seasons, rook, and that was the best one."],
        ['walt', "Come here, kid. Hold out your hand. That's a little Dry Creek dirt. Toss it out there. Now it's ours too."],
      ]},
    ]},
  ],
};
}
