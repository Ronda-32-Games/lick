/**
 * Lick! rules. Flies and wasps orbit the frog; a tap shoots the tongue in that direction and it
 * eats every fly on the line until a wasp stops it.
 *
 * A bug's place is a closed formula of the round time, so phones can draw between ticks and the
 * server only does work when there is a tap.
 *
 * Moments of the round: a golden fly that doubles its lick, a chili that frees the tongue for a while, a conga
 * of six flies that line up for an instant, and a frenzy where points count double. They depend on the seed
 * and the time only, so everyone gets the same ones.
 */
import { type Rules, RULES } from './config.ts';
import { mix, mulberry32, toSeed } from './rng.ts';
import { TURN, unit } from './angle.ts';

export type Tap = [ms: number, x: number, y: number];
export type Kind = 'fly' | 'wasp' | 'gold' | 'chili' | 'conga';
export type Moment = 'gold' | 'chili' | 'conga' | 'frenzy';

export interface Bug {
  kind: Kind;
  /** number in its queue: fly 0..14 start the round, the next ones replace them */
  id: number;
  /** horizontal radius of its orbit; for the golden fly, how far below the frog it crosses */
  r: number;
  /** angle when it was born, and angle units per second (the sign is the direction); the golden fly: field units per second */
  a: number;
  v: number;
  born: number;
  /** visitors leave at this moment */
  until?: number;
}

export interface Hit { bug: Bug; along: number }

export type GameEvent =
  | { type: 'lick'; ux: number; uy: number; far: number; eaten: Hit[]; wasp: Hit | null; points: number; times: number; gold: boolean; chili: Hit | null }
  | { type: 'wasp' }
  | { type: 'moment'; name: Moment }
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
  /** the chili works until this moment */
  turboUntil: number;
  /** the frenzy was announced */
  frenzied: boolean;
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
    readyAt: 0, turboUntil: 0, frenzied: false, bugs: [], nextFly: 0, nextWasp: 0, checksum: toSeed(seed) | 0, events: withEvents ? [] : null,
  };
  for (let i = 0; i < rules.flies; i++) s.bugs.push(makeBug(s.seed, 'fly', s.nextFly++, -rules.enterMs, rules));
  return s;
}

/** How far from the frog the golden fly crosses: over his head or under his chin. */
const GOLD_PATHS = [-250, -200, -160, 160, 200, 250];

export function goldenFly(seed: number, rules: Rules = RULES): Bug {
  const rnd = mulberry32(mix(seed, 200001)), r = GOLD_PATHS[Math.floor(rnd() * GOLD_PATHS.length)]!;
  const v = Math.round(((rules.fieldW + 100) * 1000) / rules.goldForMs);
  return { kind: 'gold', id: 0, r, a: Math.floor(rnd() * TURN), v: rnd() < 0.5 ? -v : v, born: rules.goldMs, until: rules.goldMs + rules.goldForMs };
}

export function chili(seed: number, rules: Rules = RULES): Bug {
  const rnd = mulberry32(mix(seed, 200002)), a = Math.floor(rnd() * TURN);
  return { kind: 'chili', id: 0, r: rules.rings[2]!, a, v: rnd() < 0.5 ? -110 : 110, born: rules.chiliMs, until: rules.chiliMs + rules.chiliForMs };
}

/** Turns between two angles, as a distance (0 to half a turn). */
function apart(a: number, b: number): number {
  const d = a - b, w = d - Math.floor(d / TURN) * TURN;
  return Math.min(w, TURN - w);
}

/** The conga: six flies, one per ring, that cross the same angle at the same instant, away from the scheduled wasps. */
export function conga(seed: number, rules: Rules = RULES): { a: number; bugs: Bug[] } {
  const rnd = mulberry32(mix(seed, 200003)), line = rules.congaMs + rules.congaLeadMs;
  const wasps: number[] = [];
  rules.waspFromMs.forEach((from, i) => {
    if (from <= line) { const w = makeBug(seed, 'wasp', i, from, rules); wasps.push(w.a + (w.v * (line - from)) / 1000); }
  });
  const room = (x: number) => wasps.reduce((m, w) => Math.min(m, apart(x, w)), TURN);
  let a = 0, best = -1;
  for (let i = 0; i < 6; i++) { const x = Math.floor(rnd() * TURN), m = room(x); if (m > best) { best = m; a = x; } }
  const bugs = rules.congaRings.map((r, id): Bug => {
    const v = (id % 2 ? -1 : 1) * Math.round(rules.congaSpeed / r);
    return { kind: 'conga', id, r, a: a - (v * rules.congaLeadMs) / 1000, v, born: rules.congaMs, until: rules.congaMs + rules.congaStayMs };
  });
  return { a, bugs };
}

/** The last seconds of the clock, when points count double. */
export function frenzy(s: GameState): boolean {
  return s.endMs - s.ms <= s.rules.frenzyMs;
}

/** 0 when it is outside the field, 1 when it is on its orbit and can be hit. Visitors go out the way they came. */
export function entered(b: Bug, ms: number, rules: Rules = RULES): number {
  if (b.kind === 'gold') { const x = bugPos(b, ms, rules).x; return x >= 0 && x <= rules.fieldW ? 1 : 0; }
  const left = b.until === undefined ? 1 : (b.until - ms) / rules.enterMs;
  return Math.max(0, Math.min(1, (ms - b.born) / rules.enterMs, left));
}

export function bugPos(b: Bug, ms: number, rules: Rules = RULES): { x: number; y: number } {
  if (b.kind === 'gold') {
    // side to side, bobbing up and down
    const t = (ms - b.born) / 1000, side = b.v < 0 ? 1 : -1;
    return { x: rules.cx + side * (rules.fieldW / 2 + 50) + b.v * t, y: rules.cy + b.r + unit(b.a + t * 3200).s * 24 };
  }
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
  const eaten: Hit[] = [], turbo = s.ms < s.turboUntil;
  let wasp: Hit | null = null, hot: Hit | null = null, gold = false;
  for (const h of onLine(s, x, y)) {
    if (h.bug.kind === 'wasp') { if (turbo) continue; wasp = h; break; }
    if (h.bug.kind === 'chili') { hot = h; continue; }
    if (h.bug.kind === 'gold') gold = true;
    eaten.push(h);
  }
  const times = (gold ? 2 : 1) * (frenzy(s) ? 2 : 1), points = times * r.points[Math.min(eaten.length, r.points.length - 1)]!;
  s.licks++; s.score += points; s.eaten += eaten.length; s.biggest = Math.max(s.biggest, eaten.length);
  if (hot) s.turboUntil = s.ms + r.turboMs;
  s.readyAt = s.ms + (turbo || hot ? r.turboRechargeMs : r.rechargeMs);
  s.bugs = s.bugs.filter(b => b !== wasp?.bug && b !== hot?.bug && !eaten.some(h => h.bug === b));
  for (const h of eaten) if (h.bug.kind === 'fly') s.bugs.push(makeBug(s.seed, 'fly', s.nextFly++, s.ms, r));
  if (wasp) { s.wasps++; s.endMs = Math.max(s.ms, s.endMs - r.waspPenaltyMs); }
  s.checksum = mix(mix(s.checksum, s.ms), s.score * 8 + (wasp ? 1 : 0) + (hot ? 2 : 0));
  s.events?.push({ type: 'lick', ux: dx / len, uy: dy / len, far: wasp?.along ?? Math.max(eaten.at(-1)?.along ?? 0, hot?.along ?? 0), eaten, wasp, points, times, gold, chili: hot });
  return true;
}

/** Advances one tick: wasps and moments arrive on schedule (a wasp that was hit is replaced) and the clock runs. */
export function step(s: GameState): void {
  if (s.ended) return;
  const r = s.rules;
  if (s.ms >= s.endMs) { s.ended = true; s.events?.push({ type: 'end' }); return; }
  s.ms += r.tickMs;
  const visit = (name: Moment, bugs: Bug[]) => { s.bugs.push(...bugs); s.events?.push({ type: 'moment', name }); };
  if (s.ms === r.goldMs) visit('gold', [goldenFly(s.seed, r)]);
  if (s.ms === r.chiliMs) visit('chili', [chili(s.seed, r)]);
  if (s.ms === r.congaMs) visit('conga', conga(s.seed, r).bugs);
  if (!s.frenzied && frenzy(s)) { s.frenzied = true; visit('frenzy', []); }
  if (s.bugs.some(b => b.until !== undefined && s.ms >= b.until)) s.bugs = s.bugs.filter(b => b.until === undefined || s.ms < b.until);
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
