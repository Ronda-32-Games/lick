/** Which game phases accept a tap on the pond. Pure, so it is testable in Node. */
export type Phase = 'menu' | 'loading' | 'tutorial' | 'playing' | 'ending' | 'paused' | 'result';

/**
 * Only a real round takes taps. The ghost demo is not a game: taps on the pond do nothing
 * (its own Skip demo / Play! button is the only way out).
 */
export function tapAllowed(phase: Phase): boolean {
  return phase === 'playing';
}
