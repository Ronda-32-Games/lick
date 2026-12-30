import raw from './config.json';

export type Rules = typeof raw;
export const RULES_VERSION = raw.rulesVersion;

/** Official rules: the only ones valid for the Daily and challenges. Speeds are in angle units (4096 a turn) per second. */
export const RULES: Rules = raw;

export function makeRules(overrides: Partial<Rules> = {}): Rules {
  return { ...raw, ...overrides };
}
