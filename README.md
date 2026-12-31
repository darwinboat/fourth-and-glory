# Fourth & Glory

An original football game for phones. You collect player cards, open packs, trade on the auction house, set a lineup, play seasons with playoffs and take on event challenges. Everything runs in the browser, with no build step and no server.

There is also a baseball version, **Ninth & Glory**, in [`baseball/`](baseball/README.md). Open it by adding `baseball/` to the site's address.

## Play

The game plays sideways only. Hold your phone in landscape; held upright, it asks you to turn the phone. If the screen won't turn, turn off Rotation Lock (iPhone: swipe down from the top-right corner and tap the lock) or turn on Auto-rotate (Android).

Open the site, then add it to your Home Screen so it opens full screen like an app:

- **iPhone:** open it in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap ⋮, then **Add to Home screen** (or **Install app**).

Progress is saved on the device. To move progress from another copy of the game, open **Settings → Move your progress → Copy code** there, then tap **I have a save code** on the first screen here (or use the same Settings page) and paste it.

## Defense

The buttons on defense depend on the player you control:

- **Linemen:** Tackle, Swat (bat a pass down at the line) and Rip (shed a blocker).
- **Linebackers:** Tackle, Big Hit and Swat.
- **Defensive backs:** Tackle, Pick (jump the route and try to intercept) and Big Hit.

A Big Hit can knock the ball loose from a receiver or force a fumble, but a miss leaves your player on the ground. Switch jumps to the defender nearest the ball, and the buttons change with him.

## Special teams

- **After a touchdown:** kick the extra point (swipe to kick, like a field goal) or go for two with one play from the 2-yard line. Late in a close game, the coach tells you when the score calls for two.
- **Field goals:** offered on 4th down in range, and on any down during your last drive.
- **Kickoffs:** after you score, kick deep or try an onside kick. Stop the marker in the green zone to get the ball back near midfield; if they recover it, they start in your half of the field.
- **Returns:** when the other team kicks off (the opening kickoff, or after they score) or punts, you play the return. Your returner catches it on his own; steer him behind your blockers and use Juke, Spin and Truck. Call a fair catch on punts, or take a touchback when a kickoff lands in the end zone. Returns can be skipped in Settings.
- **Their side:** opponents go for two when the score calls for it and try onside kicks when they trail late. Stop a two-point try and they get nothing.

## Difficulty and stars

- **Seasons:** opponents keep up with your team. Their ratings sit just under yours, from the weakest to the strongest team on the schedule, and playoff teams are a little stronger. So a stacked lineup still gets a real game. Defenders also tackle better and get off blocks faster in full games. The Difficulty setting still moves everything up or down.
- **Challenges:** every challenge card shows what 3 stars takes, and so does the play-call screen while you play. Goal-line stands are now won on downs, because opponents go for it on 4th down when they need a touchdown.

## Game modes

Tap **Play** in the side menu to see every mode.

- **The Climb:** a career story in seven chapters. Create a player (quarterback, running back or linebacker) and follow him from a small-town high school, through college and the draft, to the Glory Bowl. Story scenes have their own characters, your choices give him traits, and on-field moments are built for his position. Once he's drafted, his card joins your collection and keeps getting better as the story goes on.
- **Ladder:** quick ranked games against the computer. Win to climb ten ranks from Rookie I to Legend II, with rewards for each new rank. Once you reach a new tier you can't fall below it.
- **Gauntlet:** ten challenges in a row against tougher teams each round. One loss, or quitting a round, ends the run. Rounds 3, 5, 7 and 10 pay gems, and clearing all ten adds an Elite pack.
- **Milestones:** long-term goals across every mode that pay coins, gems and packs when you claim them.
- **Season** and **Live events** are still there too.

All of these are original to this game: the story, characters, schools and rules were written for it.

## Files

- `index.html`: the page and its styles
- `js/data.js`: teams, players, plays, events and packs
- `js/career.js`: The Climb's story, people and chapters
- `js/state.js`: saving, economy, seasons and the market
- `js/modes.js`: rules for The Climb, Ladder, Gauntlet and Milestones
- `js/engine.js`: the field, players, AI and controls
- `js/ui.js`: menus, store, lineup, events and settings
- `js/play.js`: screens for the game modes and the story scenes
- `manifest.webmanifest`, `sw.js`, `icons/`: Home Screen app and offline support
