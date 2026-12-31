# Ninth & Glory

The baseball version of Fourth & Glory. It lives in this folder as its own game, with its own save, icon and offline copy. No build step and no server.

You play the last innings of each game, starting level: two innings in quick games, three in standard ones, five in long ones. Extra innings start with a runner on second, and a game still level after the 12th is a tie.

## Controls

- **Batting:** press **Swing** when the closing ring turns green, with your yellow circle on the ball. Drag anywhere or tap in the box to aim. Early pulls the ball, late pushes it the other way, and aiming just under it lifts it. A meter after each swing shows your timing and aim. **Power** hits farther but needs a much more precise swing. Settings has Aim help (Off, Some, More).
- **Running:** tap a base on the small diamond to send a runner there. Green looks safe, yellow is close, red is a gamble. Tap the base behind a runner to bring them back. Before a pitch, tap a base to steal it.
- **Pitching:** pick a pitch, drag the target, press **Pitch**, then **Release** when the ring meets the target. Pitchers tire; change them from **Bullpen**.
- **Fielding:** your fielder runs to the ball. Drag to steer, **Dive** to stretch, and tap a base to throw there. Settings can hand fielding to the coach.

## Modes

Season and playoffs, The Call-Up (a seven-chapter career story), Ladder, Gauntlet, live events with home run derbies, milestones, packs, card sets and the auction house.

## Code

- `js/engine.js`: the field, pitching, batting, fielding and baserunning
- `js/data.js`: teams, cards, pitches, events, packs
- `js/career.js`: the story
- `js/state.js`, `js/modes.js`: save data and rules for each mode
- `js/ui.js`, `js/play.js`: menus

Change `CACHE` in `sw.js` when you publish an update, so phones pick it up.
