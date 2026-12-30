/**
 * Ghost demo before the first game. A scripted pond on the real engine: three flies line up and the ghost
 * eats them in one lick; then a wasp crosses in front of a fly and the ghost waits for it to pass.
 * Taps on the pond do nothing (it is a demo, not a game): its button skips it, and reads "Play!" at the end.
 * It does not come back (kept on the phone and the server), except with ?tutorial or startapp=tutorial.
 */
import { type Bug, bugPos, type GameState, newGame, RULES, step, tap } from '../rules/index.ts';
import { aimPoint } from './render.ts';

/** When the ghost licks (ms), in which direction (angle units: 0 right, 1024 down, 3072 up) and how far out its hand waits, past the flies. */
export const LICKS = [{ ms: 3200, a: 3500, hand: 325 }, { ms: 7000, a: 1750, hand: 285 }] as const;
const AIM_MS = 1300, WASP_CAPTION_MS = 4400, DONE_MS = 7700;

/** A bug that crosses angle `a` at time `ms`. */
function crossing(kind: Bug['kind'], id: number, r: number, v: number, a: number, ms: number): Bug {
  const born = -RULES.enterMs;
  return { kind, id, r, v, born, a: a - (v * (ms - born)) / 1000 };
}

const pond = (): Bug[] => [
  crossing('fly', 0, 105, 300, LICKS[0].a, LICKS[0].ms),
  crossing('fly', 1, 195, -260, LICKS[0].a, LICKS[0].ms),
  crossing('fly', 2, 278, 220, LICKS[0].a, LICKS[0].ms),
  crossing('fly', 3, 240, 60, LICKS[1].a, LICKS[1].ms),
  crossing('wasp', 0, 150, 420, LICKS[1].a, 5800),
  crossing('fly', 4, 195, -90, 700, LICKS[1].ms),
  crossing('fly', 5, 278, -80, 2700, LICKS[0].ms),
];

export class TutorialRun {
  readonly s: GameState;
  caption = 'Wait for flies to line up…';
  tapFlash = 0;
  done = false;
  private next = 0;

  constructor() {
    this.s = newGame(1, RULES, true);
    this.s.bugs = pond();
  }

  /** ms to the ghost's next lick; null when there is none left */
  get nextTapIn(): number | null {
    const l = LICKS[this.next];
    return l ? l.ms - this.s.ms : null;
  }

  /** Where the hand points: the end of the line it is about to lick, so it covers no fly. */
  get target(): { x: number; y: number } {
    const l = LICKS[Math.min(this.next, LICKS.length - 1)]!;
    return bugPos({ kind: 'fly', id: 0, r: l.hand, v: 0, a: l.a, born: -RULES.enterMs }, 0);
  }

  /** The line to draw just before a lick. */
  get aim(): { x: number; y: number } | null {
    const n = this.nextTapIn;
    return n !== null && n <= AIM_MS ? this.target : null;
  }

  tick() {
    if (this.done) return;
    const s = this.s;
    if (this.nextTapIn === 0) {
      const scripted = new Set(s.bugs), p = this.target, at = aimPoint(p.x, p.y);
      tap(s, at.x, at.y);
      s.bugs = s.bugs.filter(b => scripted.has(b)); // no newcomers in the demo: they could cross the next line
      this.caption = this.next === 0 ? '3 flies in one lick: 10 points!' : 'Clean lick!';
      this.next++;
      this.tapFlash = 18;
    }
    step(s);
    if (this.tapFlash > 0) this.tapFlash--;
    if (this.next === 1 && s.ms === WASP_CAPTION_MS) this.caption = 'A wasp stops the tongue and costs 3 seconds. Let it pass…';
    if (s.ms >= DONE_MS) { this.done = true; this.caption = 'Your turn! Press Play.'; }
  }
}
