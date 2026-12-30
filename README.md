# Fourth & Glory

An original football game for phones. You collect player cards, open packs, trade on the auction house, set a lineup, play seasons with playoffs and take on event challenges. Everything runs in the browser, with no build step and no server.

## Play

The game plays sideways only. Hold your phone in landscape; held upright, it asks you to turn the phone. If the screen won't turn, turn off Rotation Lock (iPhone: swipe down from the top-right corner and tap the lock) or turn on Auto-rotate (Android).

Open the site, then add it to your Home Screen so it opens full screen like an app:

- **iPhone:** open it in Safari, tap Share, then **Add to Home Screen**.
- **Android:** open it in Chrome, tap ⋮, then **Add to Home screen** (or **Install app**).

Progress is saved on the device. To move progress from another copy of the game, open **Settings → Move your progress → Copy code** there, then tap **I have a save code** on the first screen here (or use the same Settings page) and paste it.

## Files

- `index.html`: the page and its styles
- `js/data.js`: teams, players, plays, events and packs
- `js/state.js`: saving, economy, seasons and the market
- `js/engine.js`: the field, players, AI and controls
- `js/ui.js`: menus, store, lineup, events and settings
- `manifest.webmanifest`, `sw.js`, `icons/`: Home Screen app and offline support
