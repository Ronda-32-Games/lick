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
- [ ] T1 (S1, S2, S8) inline: rules, validator, bots, tests
- [ ] T2 (S3, S4, S5) inline: server, schema, share texts, tests
- [ ] T3 (S7, S9) inline: renderer, audio, screens, assets
- [ ] T4 (S6) inline: ghost demo
- [ ] T5 (S5) inline: share images, README, art board
- [ ] T6 (all) inline: browser check at phone size with a local server, screenshots; independent review of the replay contract

## Log
- L1 (2026-12-30, original request): "vamos con el Lick de Ranuli sii". After playing the spike: "esta muy bueno me gusta el gameplay",
  "metamos mejr arte.. se pede usar la cara de ranuli de verdad?", "pongamosle una musiquita y movimiento de cabeza chico de ranuli cando no hace nada y mejoremos sonidos".
- L2 (2026-12-30): design approved ("Aprobado"), name stays Lick!. Built inline: the tasks share one set of interfaces.
