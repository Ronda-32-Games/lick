/** Automatic players for tests: one waits for lines, the other taps without looking. */
import { bugPos, newGame, onLine, step, tap, type Tap } from '../src/rules/sim.ts';
import { mulberry32, type Rules, RULES } from '../src/rules/index.ts';

export interface BotOpts {
  /** flies it waits for on one line */
  want: number;
  /** ms after which it settles for the best line there is */
  patience: number;
  rngSeed: number;
}
/** People lead the target: it aims this far ahead, with a small error. */
const LEAD_MS = 300, ERROR = 0.05;

export function playBot(seed: number, o: BotOpts, rules: Rules = RULES): Tap[] {
  const s = newGame(seed, rules), rnd = mulberry32(o.rngSeed), taps: Tap[] = [];
  let since = 0, plan: { at: number; x: number; y: number } | null = null;
  while (!s.ended) {
    if (plan && s.ms >= plan.at) {
      if (tap(s, plan.x, plan.y)) taps.push([s.ms, plan.x, plan.y]);
      plan = null; since = s.ms;
    } else if (!plan && s.ms + LEAD_MS >= s.readyAt && s.ms % 60 === 0) {
      let best = { n: 0, x: 0, y: 0 };
      for (const b of s.bugs) {
        if (b.kind !== 'fly') continue;
        const p = bugPos(b, s.ms + LEAD_MS, rules), hits = onLine(s, p.x, p.y, s.ms + LEAD_MS);
        const n = hits.some(h => h.bug.kind === 'wasp') ? 0 : hits.length;
        if (n > best.n) best = { n, ...p };
      }
      if (best.n >= (s.ms - since > o.patience ? 1 : o.want)) {
        const e = (rnd() - 0.5) * 2 * ERROR, dx = best.x - rules.cx, dy = best.y - rules.cy;
        const clamp = (v: number, max: number) => Math.max(0, Math.min(max, Math.round(v)));
        plan = { at: s.ms + LEAD_MS, x: clamp(rules.cx + dx - dy * e, rules.fieldW), y: clamp(rules.cy + dy + dx * e, rules.fieldH) };
      }
    }
    step(s);
  }
  return taps;
}

/** Taps in a random direction as soon as the tongue is back. */
export function mash(seed: number, rngSeed: number, rules: Rules = RULES): Tap[] {
  const s = newGame(seed, rules), rnd = mulberry32(rngSeed), taps: Tap[] = [];
  while (!s.ended) {
    if (s.ms >= s.readyAt) {
      const x = Math.floor(rnd() * rules.fieldW), y = Math.floor(rnd() * rules.fieldH);
      if (tap(s, x, y)) taps.push([s.ms, x, y]);
    }
    step(s);
  }
  return taps;
}
