import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TutorialRun } from '../src/client/tutorial.ts';
import { onLine } from '../src/rules/index.ts';
import { tapAllowed } from '../src/client/input.ts';

test('the demo eats three flies in one lick, then avoids the wasp', () => {
  const t = new TutorialRun(), licks: { n: number; wasp: boolean }[] = [], captions = new Set<string>();
  for (let i = 0; i < 2000 && !t.done; i++) {
    t.tick(); captions.add(t.caption);
    for (const e of t.s.events!.splice(0)) if (e.type === 'lick') licks.push({ n: e.eaten.length, wasp: !!e.wasp });
  }
  assert.ok(t.done);
  assert.deepEqual(licks, [{ n: 3, wasp: false }, { n: 1, wasp: false }]);
  assert.equal(captions.size, 5);
  assert.equal(t.caption, 'Your turn! Press Play.');
  assert.ok(t.s.ms < 8000, 'over before the first scheduled wasp');
});

test('the wasp really is in the way while the ghost waits', () => {
  const t = new TutorialRun();
  while (t.s.ms < 5800) t.tick();
  assert.ok(t.s.bugs.some(b => b.kind === 'wasp'));
  assert.equal(onLine(t.s, t.target.x, t.target.y)[0]?.bug.kind, 'wasp');
});

test('taps on the pond do nothing during the demo, the menu or the result', () => {
  for (const p of ['menu', 'loading', 'tutorial', 'ending', 'paused', 'result'] as const) assert.equal(tapAllowed(p), false);
  assert.equal(tapAllowed('playing'), true);
});
