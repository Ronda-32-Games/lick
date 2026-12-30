/**
 * Lick! rules. Flies and wasps orbit the frog; a tap shoots the tongue in that direction and it
 * eats every fly on the line until a wasp stops it.
 *
 * A bug's place is a closed formula of the round time, so phones can draw between ticks and the
 * server only does work when there is a tap.
 */
import { type Rules, RULES } from './config.ts';
import { mix, mulberry32, toSeed } from './rng.ts';
import { TURN, unit } from './angle.ts';

export type Tap = [ms: number, x: number, y: number];
export type Kind = 'fly' | 'wasp';

export interface Bug {
  kind: Kind;
  /** number in its queue: fly 0..14 start the round, the next ones replace them */
  id: number;
  /** horizontal radius of its orbit */
  r: number;
  /** angle when it was born, and angle units per second (the sign is the direction) */
  a: number;
  v: number;
  born: number;
}

export interface Hit { bug: Bug; along: number }

export type GameEvent =
  | { type: 'lick'; ux: number; uy: number; far: number; eaten: Hit[]; wasp: Hit | null; points: number }
  | { type: 'wasp' }
  | { type: 'end' };

export interface GameState {
  seed: number;
  rules: Rules;
  ms: number;
  /** when the round ends: 60 s minus the wasp penalties */
  endMs: number;
  ended: boolean;
  score: number;
  biggest: number;
  licks: number;
  eaten: number;
  wasps: number;
  /** the tongue is ready from this moment */
  readyAt: number;
  bugs: Bug[];
  nextFly: number;
  nextWasp: number;
  checksum: number;
  /** null on the server */
  events: GameEvent[] | null;
}

export interface Result {
  score: number;
  biggest: number;
  licks: number;
  eaten: number;
  wasps: number;
  ms: number;
  cause: 'time';
  checksum: number;
}

/** Bug number `id` of a round. It depends on the seed and the number only, so every player gets the same queue. */
export function makeBug(seed: number, kind: Kind, id: number, born: number, rules: Rules = RULES): Bug {
  const rnd = mulberry32(mix(seed, (kind === 'wasp' ? 100000 : 1) + id));
  const r = rules.rings[Math.floor(rnd() * rules.rings.length)]!;
  const a = Math.floor(rnd() * TURN);
  const speed = rules.speedMin + Math.floor(rnd() * (rules.speedMax - rules.speedMin + 1));
  return { kind, id, r, a, v: rnd() < 0.5 ? -speed : speed, born };
}

export function newGame(seed: number, rules: Rules = RULES, withEvents = false): GameState {
  const s: GameState = {
    seed: toSeed(seed), rules, ms: 0, endMs: rules.roundMs, ended: false, score: 0, biggest: 0, licks: 0, eaten: 0, wasps: 0,
    readyAt: 0, bugs: [], nextFly: 0, nextWasp: 0, checksum: toSeed(seed) | 0, events: withEvents ? [] : null,
  };
  for (let i = 0; i < rules.flies; i++) s.bugs.push(makeBug(s.seed, 'fly', s.nextFly++, -rules.enterMs, rules));
  return s;
}

/** 0 when it is born outside the field, 1 when it reaches its orbit and can be hit. */
export function entered(b: Bug, ms: number, rules: Rules = RULES): number {
  return Math.max(0, Math.min(1, (ms - b.born) / rules.enterMs));
}

export function bugPos(b: Bug, ms: number, rules: Rules = RULES): { x: number; y: number } {
  const u = unit(b.a + (b.v * (ms - b.born)) / 1000), r = b.r + (1 - entered(b, ms, rules)) * rules.enterFrom;
  return { x: rules.cx + u.c * r, y: rules.cy + u.s * r * rules.stretchY };
}

/** Bugs the tongue would touch from the frog towards (x, y), nearest first. Empty without a direction. */
export function onLine(s: GameState, x: number, y: number, ms = s.ms): Hit[] {
  const r = s.rules, dx = x - r.cx, dy = y - r.cy, len = Math.sqrt(dx * dx + dy * dy);
  if (len < r.deadZone) return [];
  const ux = dx / len, uy = dy / len, hits: Hit[] = [];
  for (const bug of s.bugs) {
    if (entered(bug, ms, r) < 1) continue;
    const p = bugPos(bug, ms, r), px = p.x - r.cx, py = p.y - r.cy, along = px * ux + py * uy;
    if (along > 0 && Math.abs(px * uy - py * ux) < r.reach) hits.push({ bug, along });
  }
  return hits.sort((a, b) => a.along - b.along || a.bug.id - b.bug.id);
}

/** Shoots the tongue. False when nothing happens: recharging, round over, or no direction. */
export function tap(s: GameState, x: number, y: number): boolean {
  const r = s.rules, dx = x - r.cx, dy = y - r.cy, len = Math.sqrt(dx * dx + dy * dy);
  if (s.ended || s.ms >= s.endMs || s.ms < s.readyAt || len < r.deadZone) return false;
  const eaten: Hit[] = [];
  let wasp: Hit | null = null;
  for (const h of onLine(s, x, y)) {
    if (h.bug.kind === 'wasp') { wasp = h; break; }
    eaten.push(h);
  }
  const points = r.points[Math.min(eaten.length, r.points.length - 1)]!;
  s.licks++; s.score += points; s.eaten += eaten.length; s.biggest = Math.max(s.biggest, eaten.length);
  s.readyAt = s.ms + r.rechargeMs;
  s.bugs = s.bugs.filter(b => b !== wasp?.bug && !eaten.some(h => h.bug === b));
  for (let i = 0; i < eaten.length; i++) s.bugs.push(makeBug(s.seed, 'fly', s.nextFly++, s.ms, r));
  if (wasp) { s.wasps++; s.endMs = Math.max(s.ms, s.endMs - r.waspPenaltyMs); }
  s.checksum = mix(mix(s.checksum, s.ms), s.score * 8 + (wasp ? 1 : 0));
  s.events?.push({ type: 'lick', ux: dx / len, uy: dy / len, far: wasp?.along ?? eaten.at(-1)?.along ?? 0, eaten, wasp, points });
  return true;
}

/** Advances one tick: wasps arrive on schedule (a wasp that was hit is replaced) and the clock runs. */
export function step(s: GameState): void {
  if (s.ended) return;
  const r = s.rules;
  if (s.ms >= s.endMs) { s.ended = true; s.events?.push({ type: 'end' }); return; }
  s.ms += r.tickMs;
  let due = 0, now = 0;
  for (const from of r.waspFromMs) if (s.ms >= from) due++;
  for (const b of s.bugs) if (b.kind === 'wasp') now++;
  for (; now < due; now++) { s.bugs.push(makeBug(s.seed, 'wasp', s.nextWasp++, s.ms, r)); s.events?.push({ type: 'wasp' }); }
  if (s.ms >= s.endMs) { s.ended = true; s.events?.push({ type: 'end' }); }
}

export function secondsLeft(s: GameState): number {
  return Math.max(0, Math.ceil((s.endMs - s.ms) / 1000));
}

export function resultOf(s: GameState): Result {
  return { score: s.score, biggest: s.biggest, licks: s.licks, eaten: s.eaten, wasps: s.wasps, ms: s.ms, cause: 'time', checksum: s.checksum };
}

/** Negative when a ranks above b: score, then biggest lick (then who got there first, in the database). */
export function compareResults(a: { score: number; biggest: number }, b: { score: number; biggest: number }): number {
  return b.score - a.score || b.biggest - a.biggest;
}
