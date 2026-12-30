/**
 * Sine and cosine without Math.sin/cos, whose last digits differ between engines.
 * The table is built with + - * / and sqrt only, which every engine rounds the same way.
 */
export const TURN = 4096;

const COS = new Float64Array(TURN + 1), SIN = new Float64Array(TURN + 1);
{
  // Quarter turn, halved until it is one table step.
  let c = 0, s = 1;
  for (let n = TURN / 4; n > 1; n /= 2) { const half = Math.sqrt((1 + c) / 2); s = s / (2 * half); c = half; }
  COS[0] = 1;
  const Q = TURN / 4;
  for (let i = 1; i < Q; i++) { COS[i] = COS[i - 1]! * c - SIN[i - 1]! * s; SIN[i] = SIN[i - 1]! * c + COS[i - 1]! * s; }
  COS[Q] = 0; SIN[Q] = 1;
  for (let i = Q + 1; i <= TURN; i++) { COS[i] = -SIN[i - Q]!; SIN[i] = COS[i - Q]!; }
}

/** Unit vector at angle `a`, in table units (any number: fractions are interpolated, turns wrap). */
export function unit(a: number): { c: number; s: number } {
  const w = a - Math.floor(a / TURN) * TURN, i = Math.min(TURN - 1, Math.floor(w)), f = w - i;
  return { c: COS[i]! + (COS[i + 1]! - COS[i]!) * f, s: SIN[i]! + (SIN[i + 1]! - SIN[i]!) * f };
}
