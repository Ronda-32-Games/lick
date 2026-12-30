# Design: Lick!, new game

- Status: **approved by Ignacio on 2026-12-30**. Built locally; publishing needs a separate OK.
- Date: 2026-12-30 | Engine: web (TypeScript + canvas), Cloudflare Worker + D1, Telegram Mini App
- Why: Ranuli is the studio's face and has no game of his own. With Lick!, each Ranuli video also promotes a game.

## Decided by Ignacio
- The game is Lick! with Ranuli (chosen over Half and Least Picked).
- 60 s rounds, one kind of tap, a choice that makes you think.
- The spike's gameplay, the real Ranuli face, realistic insects, music, idle head movement, better sounds.

## Goals
- One more Ronda 32 Daily that friends compete on. Success: people who play one day come back the next.
- A silent clip explains it: flies line up, one lick, all gone.

Non-goals for this version: Stars, ads, skins, progression, new bot alert types, new insects or levels.
It fails if tapping at random scores close to waiting for a line, or if a wasp hit feels unfair.

## Rules
Same as the spike he played (`lick/spike/core.js`):
- 15 flies orbit Ranuli on 5 rings. A tap shoots the tongue in that direction; it eats every fly on the line.
- Points per lick: 1, 3, 10, 25, 50, 100 for 1 to 6 flies. More than 6 pays 100.
- A wasp stops the tongue: flies before it count, flies behind it do not, and the round loses 3 s.
- Wasps on screen: 0 until 8 s, then 1, 2 from 25 s, 3 from 42 s.
- The tongue recharges in 0.9 s. Eaten flies are replaced; a newcomer cannot be hit for its first 0.7 s.

## Daily and practice (my proposal, same as Sky Fest)
- Daily: 3 tries a day, best one counts. Practice: unlimited, not ranked.
- Fairness: everyone gets the same starting flies, the same wasps, and the same queue of replacement flies. The round then
  differs only by what each player eats and when.
- Ranking: score, then biggest lick, then who got there first. Friends, group and world boards.
- Share card and Share to story: "Lick! #N · 214 pts · best lick 5".
- "They passed you" alert: the one the template already has, with its on/off switch.
- Browser version: practice only, with a button to Telegram, like the other games.

## Screens
- Menu: Ranuli keeping the beat, Daily, Practice, rankings, sound switch.
- First time: a ghost hand waits for three flies to line up, licks, then avoids a wasp. Taps do nothing during the demo;
  "Skip demo" / "Play!" leaves it, and a big GO! marks the real start.
- Result: score, best lick, Ranuli's face matching how it went, then share and play again.

## Approaches considered
1. **Sky Fest's template with the spike's rules, art and audio (recommended).** Rankings, sharing, server checks and
   privacy are already built and tested. Cost: the rules must be rewritten so phones and server give identical results.
2. Grow the spike. Quickest to look finished, but it has no server and no tests, so the rankings could be cheated.
3. Godot. Better if this became a real 3D game; heavier to load inside Telegram and none of the template is reusable.

## How it is built (my calls)
- Repository `lick`, structure like `sky-fest`. The spike stays apart as a reference and is deleted at the end.
- A round is `(seed, taps)`; the server replays it and only accepts a matching score. Orbits use a table of whole-number
  angles shipped with the rules, never `Math.sin`, so every engine agrees.
- Server cost, measured on this PC with a prototype replay of 67 licks: 0.7 ms on a cold start, 0.04 ms on average. The
  free plan allows 10 ms, so no scheduled precomputation is needed.
- The recharge, the wasp penalty and the 60 s limit are enforced by the server too.
- Art and audio weigh 1.1 MB now. Target: under 1 MB, with the menu usable before the sounds finish loading.
- OGG audio with a WAV fallback for phones that cannot play it.

## Look identity
- Mood: warm, lazy pond at midday, with a deadpan star. Differs from Sky Fest (plum night), Floe Rush (pale ice) and
  Link Daily (light paper).
- Palette: water #6FB5A6, deep water #0B2A25 (panels, outlines), ink #F4FFE8, frog lime #C5F04A (buttons), tongue pink
  #DD5F7C (recharge, highlights), headphone red #7A1F33.
- Type: Titan One (title, score, points) / Figtree (body), Google Fonts. Neither is used by another Ronda 32 game.
- UI shape: solid deep-water panels, lime pill buttons, large bold text.

## First seconds
- Sounds: tongue slap, a bite that rises in pitch with each fly, wasp buzz and thud.
- Focus in the first 2 s: Ranuli's face at the centre, moving to the music.
- Music: the spike's loop, 112 BPM, faster in the last 10 s.

## Done when
- [ ] The rules give the same score on phone and server for reference rounds; a tampered score is rejected.
- [ ] Bots: tapping at random scores under a quarter of waiting for 3 flies.
- [ ] The ghost demo cannot be skipped by tapping the pond.
- [ ] A full Daily works locally: 3 tries, best kept, rankings, share card.
- [ ] Ignacio plays it on his phone: finger aim, wasps noticed in time, music not tiring after 4 rounds.

## Budget
- Money: 0. Art with Blender and audio synthesised on this PC.

## Needs a separate OK from Ignacio
Creating the public repository, publishing the page and server, registering the game in BotFather, adding it to the hub
page, and any post or video.
