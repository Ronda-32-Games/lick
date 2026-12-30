import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aimPoint, GROOVE, grooveFrame } from '../src/client/render.ts';
import { biteNote } from '../src/client/audio.ts';
import { RULES } from '../src/rules/index.ts';

test('a tap anywhere on the screen keeps its direction and lands inside the field', () => {
  for (const [x, y] of [[300, -400], [300, 1500], [-900, 470], [1400, 900], [330, 470], [10, 20]] as const) {
    const p = aimPoint(x, y);
    assert.ok(Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.x <= RULES.fieldW && p.y >= 0 && p.y <= RULES.fieldH);
    const a = Math.atan2(y - RULES.cy, x - RULES.cx), b = Math.atan2(p.y - RULES.cy, p.x - RULES.cx);
    assert.ok(Math.abs(a - b) < 0.004, `${x},${y}`);
  }
  assert.deepEqual(aimPoint(RULES.cx + 5, RULES.cy), { x: RULES.cx, y: RULES.cy });
});

test('the idle loop stays inside its sheet and bites climb', () => {
  for (const b of [0, 3.99, 4, 1000.5, -0.1]) { const f = grooveFrame(b); assert.ok(f >= 0 && f < GROOVE.frames); }
  assert.equal(grooveFrame(4), 0);
  for (let i = 1; i < 7; i++) assert.ok(biteNote(i) > biteNote(i - 1));
  assert.equal(biteNote(30), biteNote(6));
});
