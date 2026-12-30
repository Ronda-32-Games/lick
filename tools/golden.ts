/**
 * Reference runs ("golden"). Generated in Node (V8); the phone replays them with
 * ?selftest (or startapp=selftest). If an iPhone gives another checksum, the rules are
 * not deterministic there. Regenerate ONLY when the rules change on purpose (and bump
 * rulesVersion): npm run golden
 */
import { writeFileSync } from 'node:fs';
import { replay } from '../src/rules/index.ts';
import { playBot } from './bot.ts';

const cases = [
  { seed: 32, bot: { want: 3, patience: 4000, rngSeed: 1 } },
  { seed: 1, bot: { want: 2, patience: 2000, rngSeed: 2 } },
  { seed: 20261230, bot: { want: 4, patience: 6000, rngSeed: 3 } },
  { seed: 0xffffffff, bot: { want: 1, patience: 0, rngSeed: 4 } },
  { seed: 777, bot: { want: 3, patience: 3000, rngSeed: 5 } },
  { seed: 4242, bot: { want: 2, patience: 5000, rngSeed: 6 } },
];

const out = cases.map(({ seed, bot }) => {
  const taps = playBot(seed, bot);
  const r = replay({ seed, taps });
  if (!r.ok) throw new Error(`golden ${seed} invalid: ${r.reason}`);
  const { score, biggest, checksum, ms } = r.result;
  console.log(`seed ${seed}: score ${score}, biggest ${biggest}, ${taps.length} taps, checksum ${checksum.toString(16)}`);
  return { seed, taps, expect: { score, biggest, checksum, ms } };
});

writeFileSync(new URL('../src/client/golden.json', import.meta.url), JSON.stringify(out) + '\n');
