# Lick!

A Ronda 32 mini-game with Ranuli, the studio's frog: one tap shoots his tongue and it eats every fly on the line. TypeScript, canvas, no engine. Telegram Mini App with a Daily, rankings and challenges, built on the Sky Fest template.

- Approved design: `docs/briefs/2026-12-30-lick-design.md`
- Rule values: `src/rules/config.json`
- Play: https://t.me/ronda32games_bot/lick (Telegram, with the Daily) or https://ronda-32-games.github.io/lick/ (browser, practice only)

## How it plays

- A round lasts 60 seconds. 15 flies orbit Ranuli on 5 rings, in both directions.
- **One tap, one lick**, in the direction of the tap. The tongue recharges in 0.9 s.
- Points per lick: 1, 3, 10, 25, 50 and 100 for 1 to 6 flies (100 for more). Waiting for a line pays.
- **Wasps** stop the tongue and cost 3 seconds. Flies in front of the wasp still count. One from 8 s, two from 25 s, three from 42 s.
- **Moments:** a golden fly at 12 s doubles its lick; a chili at 24 s frees the tongue for 4 s, through wasps too; a conga of six flies lines up at 41 s; the last 10 s count double.
- Ranking: score, then biggest lick, then who got there first.
- The seed fixes the first flies, the wasps, the moments and the queue of replacement flies, so the Daily is the same for everyone.

## Layout

```
src/rules/    shared rules: the phone plays them, the server replays them
src/client/   browser game (canvas, sound, screens, Telegram); assets/ holds sprites and sounds
src/server/   Cloudflare Worker: Daily seed, replay check, rankings, challenges
test/         tests (node:test)
tools/        build, local server, test players, reference rounds; art/ makes sprites, sounds and share images
```

**Golden rule:** a round is `(seed, taps)`, each tap `[ms, x, y]` in whole numbers on a 600x900 field, with fixed 20 ms steps. The server replays it with the same `src/rules` and accepts the score only if it matches. `src/rules` uses `+ - * /` and `Math.sqrt/abs/min/max/floor/round` only; `angle.ts` builds its own sine table that way.

## Commands

```
npm install
npm run local       # everything on this PC, Daily and rankings included: http://localhost:8043 (?u=2 is a second player)
npm run dev         # page only, http://localhost:8040
npm test
npm run typecheck
npm run build
npm run golden      # new reference rounds: only when the rules change (bump rulesVersion)
```

Art and sound: `tools/art/` (Blender for `ranuli.py`, `groove.py`, `bugs.py`; then `pack.py`, `share.py` with Python). Sounds are CC0 recordings from public libraries, credited in `CREDITS.md` and prepared by `sounds.py`. `out/` and `audio/` there are intermediate files and stay out of git.

## Test mode

| Address | From Telegram | What it does |
| --- | --- | --- |
| `?test` | `startapp=test` | numbers panel (fps, ms, taps, checksum) |
| `?seed=32` | `startapp=test_seed32` | fixed round, no record |
| `?tutorial` | `startapp=tutorial` | shows the demo again |
| `?selftest` | `startapp=selftest` | replays the reference rounds on this phone: PASS or FAIL |

## Publishing

Every push to `main` runs the tests and publishes the page (GitHub Pages). The server (Cloudflare Worker `lick-api`, database `lick`) is published by the same workflow when the repository has the `CLOUDFLARE_API_TOKEN` secret; without it, from the PC with `npx wrangler deploy` (put the D1 id in `wrangler.toml` first, and do not commit it). The Worker needs the `BOT_TOKEN`, `TOKEN_SECRET`, `DAILY_SECRET` and `STATS_TOKEN` secrets.
