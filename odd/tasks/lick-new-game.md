# Lick!, new game
Objective: build the approved design `docs/briefs/2026-12-30-lick-design.md` on the Sky Fest template, playable locally.
Branch: main of a new local repo (no remote yet) | Delivery: single-pr equivalent, local commits only | Tests: `npm test`, `npm run typecheck`
Publishing, BotFather, hub card and posts need Ignacio's separate OK.

## Specs
- S1 Rules, scoring and wasps as in the design's "Rules" section (values in `src/rules/config.json`).
- S2 Fair Daily: same starting flies, same wasps and same queue of replacement flies for everyone.
- S3 The server replays `(seed, taps)` and rejects tampered scores, taps during the recharge and rounds sent too early.
- S4 Daily with 3 tries, best kept; ranking by score, biggest lick, then first; friends, group and world boards.
- S5 Share text "🐸 Lick! #N · 214 pts · best lick 5", challenge card, story, "they passed you" alert.
- S6 Ghost demo: waits for three flies, licks, avoids a wasp; taps on the pond do nothing; "Skip demo" / "Play!"; GO!.
- S7 Spike art, music, sounds, idle head loop; result face matches the round; sound switch; assets under 1 MB.
- S8 Random tapping scores under a quarter of waiting for 3 flies.
- S9 Browser version: practice only, button to Telegram.

## Global constraints
- `src/rules` uses only `+ - * /` and `Math.sqrt/abs/min/max/floor/round`. No Co-Authored-By in commits. UI and code in English.
- Key names: `Tap = [ms, x, y]` (integers, field 600x900), `Result { score, biggest, licks, eaten, wasps, ms, cause, checksum }`,
  `newGame(seed, rules?, withEvents?)`, `tap(s, x, y): boolean`, `step(s)`, `resultOf(s)`, `bugPos(b, ms, rules)`, `onLine(s, x, y, ms?)`.

## Review focus
- Tap on Ranuli himself (no direction): ignored, not recorded.
- Tap a moment before the recharge ends: buffered up to 150 ms, not lost.
- Art fails to load on a bad connection: a message, and no Daily try is spent.
- A wasp hit with under 3 s left: the round ends at once, never a negative clock.
- App hidden mid-round: pauses, music stops, resumes without a time jump.

## Tasks
- [x] T1 (S1, S2, S8) inline: rules, validator, bots, tests
- [x] T2 (S3, S4, S5) inline: server, schema, share texts, tests
- [x] T3 (S7, S9) inline: renderer, audio, screens, assets
- [x] T4 (S6) inline: ghost demo
- [x] T5 (S5) inline: share images, README, art board
- [x] T6 (all) inline: browser check at phone size with a local server, screenshots

## Log
- L1 (2026-12-30, original request): "vamos con el Lick de Ranuli sii". After playing the spike: "esta muy bueno me gusta el gameplay",
  "metamos mejr arte.. se pede usar la cara de ranuli de verdad?", "pongamosle una musiquita y movimiento de cabeza chico de ranuli cando no hace nada y mejoremos sonidos".
- L2 (2026-12-30): design approved ("Aprobado"), name stays Lick!. Built inline: the tasks share one set of interfaces.
- L3 (2026-12-30, evidence): 86 tests pass, typecheck clean. Random tapping averages 62 points, waiting for 3 flies 570. Played at 375x812 with a
  scripted player on the local server: Daily 563 points accepted by the server, #1; second player #2; early tap ignored, tap just before the
  recharge kept, pause without a time jump, demo not skippable from the pond. Download 0.86 MB with OGG. Commits 6b2e1bc and following.
- L4: no separate reviewer for the replay contract: tampering is covered by tests/rules and tests/server. Pending: Ignacio's play test on his phone
  (aim, wasps noticed in time, music after 4 rounds), self-test on a real iPhone, publishing (separate OK), deleting `spike/`.
- L5: Engram mirror pending (its project detection is ambiguous from this workspace); this file is the source.
- L6 (2026-12-30, his words): "loos sonidos bajate de galeria publica están medio tristes los del jeugo y la musica tmb perdon". Song and effects replaced by CC0 recordings (CREDITS.md); two other songs to compare on the local server with ?song=goofy and ?song=fridge.
- L7 (2026-12-30): he chose the song: "Goofy Attitude".
- L8 (2026-12-30): "el aguita puede tener alguna animación simple de cuando tiras la lengua? así no queda tan estatico". Ripples on each lick, plus loose drops.
- L9 (2026-12-30): "Sí, publicá": public repository, page, server and hub card. BotFather and secrets by him; video and posts are a separate OK.
- T7 published 2026-12-30: repo Ronda-32-Games/lick, Pages, Worker lick-api, D1 lick. The free plan's 5 cron triggers are taken, so the purge runs on the first request of the day and .github/workflows/daily.yml visits once a day. Pending: BOT_TOKEN, BotFather app, hub card.
- 2026-12-30: BOT_TOKEN set by him, app t.me/ronda32games_bot/lick registered, session accepted in Telegram, hub card live. Pending: first real Daily from his phone; video and posts.
- L10 (2026-12-30): his Daily reached the live server (one finished, validated round). After playing: "siento que falta hacer algo más, queda aburrido un
  minuto de tap nmas a cantidad de moscas, qe podriamos meterle en el medio para variar un poco ?". Proposed four moments (golden fly, chili, conga,
  double points); he answered "Sí, armala". Design in `docs/briefs/2026-12-30-moments-design.md`, built on branch `feat/round-moments`, rules
  `lick-rules-2`. Bots, median: waiting for 3 flies 567 -> 693, random taps 56 -> 74. Not published: waits for his phone test and OK.
- L11 (2026-12-30): after playing the trial: "ahora si r eva, publiquemos". Page and server published with `lick-rules-2` the same day, without waiting for
  the day change: he was the only player so far. Spike deleted. Next, with his OK: video and posts.
