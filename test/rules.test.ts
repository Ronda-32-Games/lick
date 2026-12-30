import { test } from 'node:test';
import assert from 'node:assert/strict';
import { type Bug, bugPos, compareResults, makeBug, newGame, onLine, replay, resultOf, RULES, secondsLeft, step, tap, validate, type GameState } from '../src/rules/index.ts';
import { mash, playBot } from '../tools/bot.ts';

const C = { x: RULES.cx, y: RULES.cy };
/** A bug standing still at an angle (0 = right, 1024 = down) on a ring, already hittable. */
const still = (kind: Bug['kind'], a: number, r: number): Bug => ({ kind, r, a, v: 0, born: -RULES.enterMs, id: 0 });
function setup(bugs: Bug[], seed = 1): GameState { const s = newGame(seed); s.bugs = bugs; return s; }
const RIGHT = [C.x + 200, C.y] as const;
const run = (s: GameState, ms: number) => { const to = s.ms + ms; while (s.ms < to && !s.ended) step(s); };

test('points per lick: 1, 3, 10, 25, 50, 100, and more than six pays 100', () => {
  for (const [n, pts] of [[1, 1], [2, 3], [3, 10], [4, 25], [5, 50], [6, 100], [7, 100]] as const) {
    const s = setup(Array.from({ length: n }, (_, i) => still('fly', 0, 100 + i * 20)));
    assert.equal(tap(s, ...RIGHT), true);
    assert.equal(s.score, pts); assert.equal(s.biggest, n); assert.equal(s.eaten, n);
    assert.equal(s.bugs.length, n, 'eaten flies are replaced');
  }
});

test('only flies in that direction and within reach are eaten', () => {
  const s = setup([still('fly', 0, 150), still('fly', 2048, 150), still('fly', 1024, 150)]);
  tap(s, ...RIGHT);
  assert.equal(s.eaten, 1);
});

test('a wasp stops the tongue: flies before count, flies behind stay, 3 s are lost', () => {
  const s = setup([still('fly', 0, 105), still('wasp', 0, 150), still('fly', 0, 240)]);
  const left = s.endMs;
  tap(s, ...RIGHT);
  assert.equal(s.score, 1); assert.equal(s.wasps, 1); assert.equal(s.endMs, left - 3000);
  assert.ok(s.bugs.some(b => b.kind === 'fly' && b.r === 240 && b.v === 0));
});

test('the tongue recharges in 0.9 s; a tap before that does nothing', () => {
  const s = setup([]);
  assert.equal(tap(s, ...RIGHT), true);
  run(s, 880); assert.equal(tap(s, ...RIGHT), false); assert.equal(s.licks, 1);
  run(s, 20); assert.equal(tap(s, ...RIGHT), true);
});

test('a tap on Ranuli himself has no direction: ignored', () => {
  const s = setup([still('fly', 0, 105)]);
  assert.equal(tap(s, C.x, C.y), false);
  assert.equal(s.licks, 0);
});

test('a newcomer cannot be hit for its first 0.7 s', () => {
  const s = setup([{ ...still('fly', 0, 150), born: 0 }]);
  assert.equal(onLine(s, ...RIGHT).length, 0);
  run(s, 700);
  assert.equal(onLine(s, ...RIGHT).length, 1);
});

test('wasps on screen: 0 until 8 s, 1, 2 from 25 s, 3 from 42 s', () => {
  const s = newGame(5), at = (ms: number) => { run(s, ms - s.ms); return s.bugs.filter(b => b.kind === 'wasp').length; };
  assert.deepEqual([at(7980), at(8020), at(24980), at(25020), at(41980), at(42020)], [0, 1, 1, 2, 2, 3]);
  assert.equal(s.bugs.filter(b => b.kind === 'fly').length, 15);
});

test('the round lasts 60 s, and a wasp near the end stops the clock at zero', () => {
  const a = newGame(1); while (!a.ended) step(a);
  assert.equal(a.ms, 60000);
  const s = setup([still('wasp', 0, 150)]); run(s, 58000); s.bugs = [still('wasp', 0, 150)];
  tap(s, ...RIGHT); assert.equal(secondsLeft(s), 0); step(s); assert.equal(s.ended, true);
  assert.ok(s.ms <= 58040);
});

test('fair Daily: the same start, the same wasps and the same queue of replacements for everyone', () => {
  const key = (b: Bug) => `${b.kind}${b.id}:${b.r}:${b.a}:${b.v}`;
  const a = newGame(99), b = newGame(99);
  assert.deepEqual(a.bugs, b.bugs);
  // a licks early in one direction, b later in another: the bugs that arrive are the same ones, in the same order
  const seen = (s: GameState, dir: number) => {
    const all = new Set(s.bugs.map(key)); let i = 0;
    while (!s.ended) { if (s.ms >= s.readyAt && s.ms % 1000 === dir * 100) tap(s, C.x + (dir ? 100 : -100), C.y + (i++ % 5) * 40 - 80); step(s); s.bugs.forEach(x => all.add(key(x))); }
    return all;
  };
  const A = seen(a, 0), B = seen(b, 5);
  for (const k of A) { const [name] = k.split(':'); const other = [...B].find(o => o.startsWith(`${name}:`)); if (other) assert.equal(other, k); }
  assert.deepEqual({ ...makeBug(99, 'fly', 20, 0) }, { ...makeBug(99, 'fly', 20, 5000), born: 0 });
});

test('bugs stay on their ellipse and move at their speed', () => {
  const b = still('fly', 0, 200); b.v = 400;
  const p = bugPos(b, 2560 + b.born); // 1024 table units: a quarter turn
  assert.ok(Math.abs(p.x - C.x) < 1e-6 && Math.abs(p.y - (C.y + 260)) < 1e-6);
});

test('replay: accepts a real round, rejects tampering', () => {
  const taps = playBot(7, { want: 3, patience: 4000, rngSeed: 1 }), out = replay({ seed: 7, taps });
  assert.ok(out.ok); const { score, biggest, checksum } = out.result;
  assert.ok(score > 100);
  const why = (o: ReturnType<typeof validate>) => (o.ok ? 'ok' : o.reason);
  assert.equal(why(validate({ seed: 7, taps }, { score, biggest, checksum })), 'ok');
  assert.equal(why(validate({ seed: 7, taps }, { score: score + 1, biggest })), 'claim_mismatch');
  assert.equal(why(validate({ seed: 7, taps }, { score, biggest: biggest + 1 })), 'claim_mismatch');
  assert.equal(why(validate({ seed: 7, taps: [[0, 500, 470], [500, 500, 470]] })), 'tap_without_effect', 'faster than the recharge');
  assert.equal(why(validate({ seed: 7, taps: [[0, 300, 470]] })), 'tap_without_effect');
  assert.equal(why(validate({ seed: 7, taps: [[10, 500, 470]] })), 'tap_out_of_range', 'off the tick');
  assert.equal(why(validate({ seed: 7, taps: [[0, 1.5, 470]] })), 'bad_taps');
  assert.equal(why(validate({ seed: 7, taps: [[59980, 700, 470]] })), 'tap_out_of_range');
  assert.equal(why(validate({ seed: -1, taps: [] })), 'bad_seed');
  assert.equal(why(validate({ seed: 7, taps: Array(RULES.maxTaps + 1).fill([0, 1, 1]) })), 'too_many_taps');
});

test('replaying gives the same round, tap by tap', () => {
  const taps = playBot(11, { want: 2, patience: 2000, rngSeed: 3 });
  const a = replay({ seed: 11, taps }), b = replay({ seed: 11, taps });
  assert.deepEqual(a, b);
});

test('ranking: score, then biggest lick', () => {
  assert.ok(compareResults({ score: 10, biggest: 1 }, { score: 9, biggest: 5 }) < 0);
  assert.ok(compareResults({ score: 10, biggest: 3 }, { score: 10, biggest: 2 }) < 0);
  assert.equal(compareResults({ score: 10, biggest: 3 }, { score: 10, biggest: 3 }), 0);
});

test('waiting pays: random tapping scores under a quarter of waiting for 3 flies', () => {
  const N = 40; let m = 0, w = 0;
  for (let i = 0; i < N; i++) {
    const score = (taps: ReturnType<typeof mash>) => { const o = replay({ seed: i + 1, taps }); assert.ok(o.ok); return resultScore(o); };
    m += score(mash(i + 1, i)); w += score(playBot(i + 1, { want: 3, patience: 4000, rngSeed: i }));
  }
  console.log(`# random ${(m / N).toFixed(0)}, waits for 3 ${(w / N).toFixed(0)}`);
  assert.ok(m < w / 4);
});
const resultScore = (o: ReturnType<typeof replay>) => (o.ok ? o.result.score : 0);

test('the server replay is far under the 10 ms CPU limit', () => {
  const taps = mash(3, 1); replay({ seed: 3, taps });
  const t = performance.now(); for (let i = 0; i < 20; i++) replay({ seed: 3, taps });
  assert.ok((performance.now() - t) / 20 < 5);
});
void resultOf;
