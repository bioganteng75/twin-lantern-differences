# Twin Lanterns — Spot the Difference

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/bioganteng75/twin-lantern-differences/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/bioganteng75/twin-lantern-differences/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

Two pictures hang side by side under a string of lanterns. They look
identical — but a boat has turned around, a sign has been re-lettered, a
lantern has gone dark. **Twin Lanterns** is a complete spot-the-difference
game with five hand-drawn (in code) illustrated scenes, a campaign, a
no-timer Zen mode, and a seeded Daily puzzle you can share.

Every scene is painted procedurally on a canvas — no image files, no
network, no build step. Open `game/index.html` in a desktop browser (it
works from `file://`) or run `node serve.ts` and visit
<http://localhost:8080>.

## The five scenes

1. **Dawn Harbor** — fishing boats, a lighthouse, a very smug cat. 5 differences.
2. **Night Market** — lantern strings, noodle stalls, bargaining crowds. 6 differences.
3. **The Greenhouse** — ferns, frogs, butterflies and one proud cactus. 7 differences.
4. **Mountain Station** — the northbound train is almost ready. 8 differences.
5. **The Cozy Bakery** — warm bread, pendant lights, a sleeping cat. 9 differences.

Differences are always real object-level changes, never pixel tricks:
things vanish, change colour, grow, move, turn around, get re-lettered
(`HARBOR 7` → `HARBOR 9`, `OPEN` → `CLOSED`), switch their light on or
off, change pattern, or a clock starts telling a different time. Which
changes appear is chosen from a seed, so every run — and every Daily
puzzle — is a fresh hunt, and the same seed always deals the same game.

## How to play

- **Click or tap** a difference on *either* picture. Found differences get
  a golden ring and a check badge on both panels; the HUD counter and dots
  track how many remain.
- Consecutive finds build a **combo** that multiplies points; a wrong
  click breaks it, costs 25 points and 5 seconds, and shakes the panels.
- **Hints** (3 per level) pulse a ring around a hiding difference for
  50 points. Finishing with time to spare earns a time bonus, and each
  level awards 1–3 stars. Progress, stars and best score are saved in
  `localStorage`.

### Modes

- **Campaign** — five levels in order, 5 → 9 differences, generous timers.
- **Zen** — no timer, unlimited free hints, just looking.
- **Daily** — one seeded scene per day (7 differences); finish it and copy
  a shareable result line to your clipboard.

### Controls

| Input | Action |
| --- | --- |
| Mouse / touch | Mark a difference on either picture |
| Arrow keys | Move the keyboard cursor ring |
| Enter / Space | Mark at the cursor |
| Tab | Switch the cursor between pictures |
| H | Use a hint |
| Shift (hold) or Z | Magnifier lens |
| M | Mute / unmute |
| Esc or P | Pause |

URL parameters: `?seed=1234` deals a specific game, `?level=3` jumps into
a campaign level, `?mode=zen` / `?mode=daily` start those modes, and
`?shot=title|play|found|complete` renders the frozen states used for the
screenshots in this repo.

## Tech notes

- `game/src/scenes.js` — the five scenes as object lists, plus seeded
  difference generation (pure data, no DOM).
- `game/src/render.js` — canvas painters: layered backdrops and one small
  painter per object kind (boats, cats, clocks, cupcakes…).
- `game/src/audio.js` — WebAudio synthesis only: pentatonic find chimes
  that climb with your combo, a wrong-click buzz, completion jingles.
- `game/src/main.js` — screens, HUD, input, scoring, hints, magnifier,
  particles, persistence.
- `main.ts` — copy-only hand-in program: copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json` with
  the vendored `buildDossier`.
- `serve.ts` — tiny static server for local play.

Classic scripts rather than ES modules, so the game runs identically from
`file://` and any static host. HiDPI-crisp rendering, responsive
letterboxing, and both panels always stay aligned.

## License

MIT — see [LICENSE](LICENSE).
