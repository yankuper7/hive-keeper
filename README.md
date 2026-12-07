# Hive Keeper 🐝

A browser game: a bee defends her hive from wasps. 20 levels across 10 changing landscapes, 15 kinds of wasps, six multi-phase bosses (levels 5, 8, 10, 13, 17 and 20), 46 upgrades in four rarities, a mission and up to three stars for every level, permanent Hive Lab boosts, 29 awards, four difficulty levels (Nightmare unlocks after the first win), an endless mode, a short interactive tutorial, a victory celebration, and music and sounds generated in code – a different tune for every level and every boss.

## How to open
Double-click `index.html`. Nothing to install, no internet needed.

## Files
- `index.html` – structure and menus
- `style.css` – styling
- `icon.svg` – browser tab icon
- `apple-touch-icon.png` – home-screen icon for phones; `og.jpg` – the picture shown when the link is shared
- `js/core.js` – helpers, saved settings and profile, save versions and migration, save codes, difficulty, high scores
- `js/audio.js` – sound effects and the music sequencer (no audio files): 15 level tracks, 5 boss tracks, menu and victory music
- `js/data.js` – wasps, bosses, level plans, missions, upgrades, lab perks, awards
- `js/world.js` – canvas, screen size, graphics quality, landscapes
- `js/game.js` – game rules: the bee, waves, wasp and boss behaviour, the tutorial, the honey shop
- `js/meta.js` – missions, stars and personal bests
- `js/render.js` – all drawing: insects, hive, particles, weather, lighting, the live title scene
- `js/ui.js` – input (keyboard, mouse, touch), screens, HUD, shop, settings, journey map, dialogs, screen transitions
- `js/main.js` – main loop and start-up
- `backup-before-upgrade/` – the game exactly as it was before the big upgrade
- `hebrew-backup/` – a copy of the earlier Hebrew version

## Controls
- **Computer:** arrow keys or WASD (or hold the mouse), Space for the buzz wave, Shift to dash, P or Esc to pause at any moment, M to mute. On the upgrade screen: 1–3 pick a card, R rerolls.
- **Phone:** drag a finger anywhere like a joystick; the big button is the buzz wave and the small one is the dash. A second finger can press them while the first keeps steering. Settings has a left-handed layout.

## First game
The first time you start, a one-minute tutorial teaches flying, stinging, collecting honey, the buzz wave and the dash. Nothing can hurt you in it and you can skip it. Replay it any time from "How to play".

## The journey
| Level | Landscape | What is new |
|---|---|---|
| 1–2 | Spring Meadow | wasps, hornets |
| 3–4 | Golden Fields | armored wasps, spitters, robbers |
| 5 | Sunset Orchard | **Boss: Wasp Queen** |
| 6–7 | Autumn Woods | bomb wasps, shield wasps, mother wasps, nurses |
| 8 | Storm Marsh | **Boss: Wasp General** |
| 9 | Moonlit Grove | diggers (tunnel under the field), war drummers (enrage the swarm) |
| 10 | Moonlit Grove | **Boss: the Great Nest** – destroy its wardens to crack the shell |
| 11–12 | Frozen Night | lancers (long-range lance), phantoms (fade out and reappear), the elite swarm |
| 13 | Dusty Canyon | **Boss: Tunnel Tyrant** – burrows, erupts, gnaws the hive from below |
| 14 | Emperor's Wasteland | everything at once |
| 15 | Emperor's Wasteland | **Final boss: Wasp Emperor** |

Every level has a **mission** (shown under the health bars) and gives up to **three stars**: one for clearing it, one for keeping the hive almost unharmed, one for the mission. The **Journey** screen shows the stars, missions and best times of every level and your personal best for each difficulty. Each new star is worth royal jelly.

## What is saved (in the browser, localStorage)
- The current run, at the start of every level – return with "Continue".
- High scores.
- Your profile: royal jelly, Hive Lab boosts, awards, stars, best times, personal bests, the wasp guide and lifetime statistics.
- Settings: music and sound volume (separately), graphics quality, screen shake, screen flashes, vibration, FPS counter.
- Whether you have finished the tutorial.

**Saves survive new versions.** The save has a version number (`hiveKeeper.meta`). When a newer version of the game finds an older save it first stores an untouched copy (`hiveKeeper.backup`) and then converts it; nothing is deleted. Saves from versions 1 and 2 load as they are (a saved endless run continues in endless mode).

**Save codes.** Settings → "Copy save code" gives a text code with everything in it; "Load save code" restores it – in another browser, on another device, or after the browser's data was cleared.

Settings → "Reset all progress" erases everything. Beating level 15 unlocks endless mode and the Nightmare difficulty.

## Graphics quality
"Auto" measures the frame rate while you play and steps down (high → medium → low) within a few seconds if the device cannot keep up; the result is remembered for next time. Low quality draws at a lower resolution with fewer particles and a lighter night-lighting pass. Settings → "Show FPS" displays the frame rate and the current quality.

## Tips
- Stay close to the hive: the bee stings the nearest wasp, and wasps that are stinging the hive come first.
- Spare honey? In the shop between levels, "Fortify hive" and "Toughen bee" raise maximum health for the rest of the run.
- Each boss arrives a few seconds into its level – use the opening to clear the first wasps. The line under the boss's health bar tells you what it is doing and when to strike.
- Hornets flash before they lunge – dash through.
- Shield wasps block stings from the front: get behind them or break the shield with a buzz wave.
- Take out nurse wasps and war drummers first; catch robber wasps before they leave with your honey.
- A buzz wave digs diggers out of the ground and forces phantoms to turn solid.
- Lancers lock their red line a moment before they fire – step aside, or hide behind the hive.
- The Wasp Queen can be staggered if you hit her hard while she winds up a dive at the hive.
- The Wasp General is exposed right after a charge and after a buzz wave.
- The Great Nest cannot be hurt while its wardens live. Kill them, then strike while the shell is open.
- When the Tunnel Tyrant goes underground, keep moving; dodge the eruption and he is dazed. If he gets under the hive, fly next to it and use a buzz wave.

## Languages
English and Hebrew. The game opens in the device language; Settings → Language switches (the page reloads, progress is kept).
- `js/he.js` is the Hebrew dictionary: the English text as it appears on screen → the Hebrew. `#` stands for any number. Sentences that carry a name (a wasp, a boss, a difficulty) are matched by the patterns at the end of the file.
- `js/i18n.js` swaps every text as it appears on screen (and the floating texts on the game field), so the rest of the code stays in English. A new English text needs a line in `js/he.js`, or it shows in English.
- In Hebrew the screens read right to left; the in-game status bar and the touch buttons keep their layout.

## Phone app (Android and iPhone)
The same game, wrapped with Capacitor – nothing was rewritten. The phone app works with no internet (Android does not even ask for internet access).
- `npm install`, then `npm run sync` copies the game into the `android/` and `ios/` projects (run it after every change to the game).
- Android: `cd android` then `gradlew assembleDebug` (a test build) or `gradlew bundleRelease` (the file for Google Play). Needs JDK 21 and the Android SDK.
- iPhone: on a Mac, `npx cap open ios` and build in Xcode.
- `js/app.js` runs only inside the app: it pauses and silences the game when the phone locks or the app is left, makes the Android back button work like Esc, uses the phone's own vibration, adds a "Screen turning" choice to Settings (hides Fullscreen), and keeps a copy of the save in the phone's own app settings, because phones may clear web storage.
- `assets/` holds the icon and splash sources; `npx capacitor-assets generate` rebuilds all icon sizes from them.
- `store/` holds the store listings (English, Hebrew), screenshots, privacy policy, age-rating answers, and `STEPS-he.md` – what only the owner can do (accounts, payment, testers, signing key).
- The signing key and its passwords never go into git: `android/keystore.properties` and `*.jks` are ignored.

## Putting it online (GitHub Pages, free)
The game is ready for GitHub Pages: every path is relative and the web game needs no build step (the npm scripts are only for the phone app). The privacy policy for the stores will be at `.../hive-keeper/store/privacy-policy.html`.
1. On GitHub: Settings → Pages → Source "Deploy from a branch" → branch `main`, folder `/ (root)` → Save.
2. After a minute the game is at `https://yankuper7.github.io/hive-keeper/`.

Note: Pages on a free account needs the repository to be public. Share previews use `og.jpg` from that address.
