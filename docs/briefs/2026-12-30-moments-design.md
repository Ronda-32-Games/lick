# Design: moments of the round

- Status: **approved by Ignacio on 2026-12-30** ("Sí, armala") as a local trial. Publishing needs his separate OK.
- Why: after playing the Daily he found that "queda aburrido un minuto de tap nomás". Only the wasps changed during a
  round, so second 50 felt like second 5.
- Goal: every 10 to 12 seconds something changes the decision, always with the same tap.

## Moments
| Round second | Moment | Rule |
| --- | --- | --- |
| 12 | Golden fly | Crosses the pond once in 5 s. Counts as a fly and doubles the points of the lick that eats it. |
| 24 | Chili | Drifts for about 8 s. Once eaten, for 4 s the tongue comes back at once (0.26 s) and passes through wasps. It is not a fly: it gives no points. A wasp in front still protects it. |
| 38 | Conga | Six flies come in and line up for an instant 3 s later, then leave. The line is never behind a scheduled wasp. |
| Last 10 s | Final frenzy | Points count double and the music speeds up. It follows the clock, so wasps hit earlier do not shorten it. |

Doubles stack: a golden fly in the last 10 seconds pays four times.

## Fairness and server
- Everything comes from the seed and the round time, so the Daily is the same for everyone and the server replays it.
- Rules version `lick-rules-2`: a round started with the old rules is refused, so publish it at a day change.

## Approaches
1. **Timed moments (chosen).** One surprise at a time; each changes when to tap, not how.
2. Missions ("eat 3 blue ones"): they make people read during the action.
3. Levels: they break the 60 second rhythm.

## Done when
- [ ] Rules covered by tests; phone and server agree; random tapping still scores under a quarter of waiting for 3.
- [ ] Each moment has its own look and sound, noticed without reading.
- [ ] Ignacio plays it on his phone and says it is fun.
