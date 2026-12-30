import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Bug, bugPos, conga, frenzy, newGame, onLine, replay, RULES, step, tap, type GameState } from '../src/rules/index.ts';
import { mash, playBot } from '../tools/bot.ts';

const RIGHT = [RULES.cx + 200, RULES.cy] as const;
const still = (kind: Bug['kind'], r: number, a = 0): Bug => ({ kind, r, a, v: 0, born: -RULES.enterMs, id: 0 });
const to = (s: GameState, ms: number) => { while (s.ms < ms && !s.ended) step(s); };
const kinds = (s: GameState, k: Bug['kind']) => s.bugs.filter(b => b.kind === k);
/** An empty pond at a given time, with only these bugs. */
function at(ms: number, bugs: Bug[], seed = 1): GameState { const s = newGame(seed); to(s, ms); s.bugs = bugs; return s; }
/** A golden fly in the middle of its crossing, right of the frog. */
const goldRight = (ms: number): Bug => ({ kind: 'gold', id: 0, r: 0, a: 0, v: 132, born: ms - 4000, until: ms + 1000 });

test('golden fly: arrives at 12 s, crosses the pond once and leaves', () => {
  const s = newGame(3);
  to(s, 11980); assert.equal(kinds(s, 'gold').length, 0);
  to(s, 12000); const g = kinds(s, 'gold')[0]!; assert.ok(g);
  const xs = [0, 2500, 4999].map(d => bugPos(g, 12000 + d).x);
  assert.ok((xs[0]! < 0 && xs[2]! > 600) || (xs[0]! > 600 && xs[2]! < 0), `side to side: ${xs}`);
  to(s, 17000); assert.equal(kinds(s, 'gold').length, 0);
});

test('golden fly: counts as a fly, doubles its lick, and is not replaced', () => {
  const s = at(20000, [goldRight(20000), still('fly', 105), still('fly', 240)]);
  assert.equal(tap(s, ...RIGHT), true);
  assert.equal(s.score, 20); assert.equal(s.biggest, 3);
  assert.equal(s.bugs.length, 2, 'only the two common flies are replaced');
});

test('golden fly: off the pond it cannot be eaten', () => {
  const s = at(20000, [{ ...goldRight(20000), born: 20000 - 4990 }]);
  assert.equal(onLine(s, ...RIGHT).length, 0);
});

test('chili: arrives at 24 s, gives no points, and leaves if nobody eats it', () => {
  const s = newGame(3);
  to(s, 23980); assert.equal(kinds(s, 'chili').length, 0);
  to(s, 24000); assert.equal(kinds(s, 'chili').length, 1);
  to(s, 33000); assert.equal(kinds(s, 'chili').length, 0);
  const e = at(20000, [still('chili', 150), still('fly', 240)]);
  tap(e, ...RIGHT);
  assert.equal(e.score, 1); assert.equal(e.eaten, 1);
});

test('chili: for 4 s the tongue comes back in 0.26 s and wasps do not stop it or cost time', () => {
  const s = at(20000, [still('chili', 150)]);
  tap(s, ...RIGHT);
  s.bugs = [still('wasp', 105), still('fly', 240)];
  to(s, 20240); assert.equal(tap(s, ...RIGHT), false);
  to(s, 20260); const end = s.endMs;
  assert.equal(tap(s, ...RIGHT), true);
  assert.equal(s.eaten, 1); assert.equal(s.wasps, 0); assert.equal(s.endMs, end);
  assert.equal(kinds(s, 'wasp').length, 1, 'the wasp is still there');
  to(s, 24000); s.bugs = [still('wasp', 105)];
  assert.equal(tap(s, ...RIGHT), true); assert.equal(s.wasps, 1, 'after 4 s wasps are back');
  to(s, 24880); assert.equal(tap(s, ...RIGHT), false, 'and so is the normal recharge');
});

test('chili behind a wasp is protected', () => {
  const s = at(20000, [still('wasp', 105), still('chili', 150)]);
  tap(s, ...RIGHT);
  assert.equal(s.turboUntil, 0); assert.equal(kinds(s, 'chili').length, 1);
});

test('conga: at 41 s one lick reaches all six, no scheduled wasp in the way, on any seed', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const s = newGame(seed); to(s, RULES.congaMs + RULES.congaLeadMs);
    const c = conga(seed);
    const p = bugPos({ kind: 'fly', id: 0, r: 200, a: c.a, v: 0, born: -9999 }, s.ms);
    tap(s, p.x, p.y);
    assert.ok(s.biggest >= 6, `seed ${seed}: ${s.biggest}`); assert.equal(s.score, 100); assert.equal(s.wasps, 0);
  }
});

test('conga: they are not in line one second before or after, and they leave without being replaced', () => {
  const s = newGame(8), line = RULES.congaMs + RULES.congaLeadMs, c = conga(8);
  const p = bugPos({ kind: 'fly', id: 0, r: 200, a: c.a, v: 0, born: -9999 }, 0);
  const n = () => onLine(s, p.x, p.y).filter(h => h.bug.kind === 'conga').length;
  to(s, line - 1000); assert.ok(n() <= 1, `before ${n()}`);
  to(s, line); assert.equal(n(), 6);
  to(s, line + 1000); assert.ok(n() <= 1, `after ${n()}`);
  to(s, line + 3000); assert.equal(kinds(s, 'conga').length, 0); assert.equal(kinds(s, 'fly').length, 15);
});

test('final frenzy: the last 10 seconds of the clock count double, also after a wasp', () => {
  const late = at(49980, [still('fly', 105)]); tap(late, ...RIGHT); assert.equal(late.score, 1);
  const s = at(50000, [still('fly', 105)]); assert.equal(frenzy(s), true); tap(s, ...RIGHT); assert.equal(s.score, 2);
  const w = at(30000, [still('wasp', 105)]); tap(w, ...RIGHT);
  to(w, 46980); assert.equal(frenzy(w), false); to(w, 47000); assert.equal(frenzy(w), true);
  const both = at(52000, [goldRight(52000), still('fly', 105), still('fly', 240)]); tap(both, ...RIGHT); assert.equal(both.score, 40);
});

test('the client is told about each moment once', () => {
  const s = newGame(5, RULES, true), seen: string[] = [];
  while (!s.ended) { step(s); for (const e of s.events!.splice(0)) if (e.type === 'moment') seen.push(`${e.name}@${s.ms}`); }
  assert.deepEqual(seen, ['gold@12000', 'chili@24000', 'conga@38000', 'frenzy@50000']);
});

test('fair Daily: the same moments whatever the player did before', () => {
  const list = (s: GameState) => { const all = new Set<string>(); while (!s.ended) { step(s); for (const b of s.bugs) if (b.kind !== 'fly' && b.kind !== 'wasp') all.add(JSON.stringify(b)); } return [...all]; };
  const a = newGame(77), b = newGame(77);
  for (let i = 0; i < 10; i++) { to(b, b.ms + 900); tap(b, 300 + i * 20, 100); }
  assert.deepEqual(list(a), list(b)); assert.equal(list(newGame(77)).length, 8);
});

test('a player who taps as fast as allowed still sends a valid round', () => {
  for (let i = 1; i <= 60; i++) assert.ok(replay({ seed: i, taps: mash(i, i) }).ok);
  assert.ok(RULES.maxTaps >= Math.ceil(60000 / 900) + Math.ceil(4000 / 250));
  assert.ok(replay({ seed: 5, taps: playBot(5, { want: 3, patience: 4000, rngSeed: 1 }) }).ok);
});
