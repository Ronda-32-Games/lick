/**
 * The whole game on this PC, server included: page, API and a database in memory.
 * It stands in for Telegram with test players (?u=2 is another player), so the Daily, the rankings and
 * the share card work without publishing anything. Nothing leaves the machine.
 * ?song=banana or ?song=fridge plays another song from tools/art/audio, to compare; ?song=goofy goes back.
 *   npm run local   → http://localhost:8043/  (same address with this PC's IP from a phone on the same Wi-Fi)
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extname, resolve, sep } from 'node:path';
import { handle, type Env } from '../src/server/worker.ts';
import { signInitDataForTest } from '../src/server/telegram.ts';
import { makeD1 } from '../test/d1.ts';

const PORT = 8043, TOKEN = '1:LOCAL-TEST', DIST = resolve('dist');
// "." makes the client call this same address, from the PC and from the phone
execFileSync(process.execPath, ['tools/build.mjs'], { env: { ...process.env, API_URL: '.' }, stdio: 'inherit' });
globalThis.fetch = async () => { throw new Error('no network in the local server'); };

const env = {
  BOT_TOKEN: TOKEN, TOKEN_SECRET: 'local', DAILY_SECRET: 'local', STATS_TOKEN: 'local',
  ALLOWED_ORIGIN: `http://localhost:${PORT}`, EVENTS_ENABLED: 'true', DB: makeD1(),
} as Env;
const NAMES = ['Ranuli', 'Player', 'Rival'];
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};

async function page(url: URL): Promise<string> {
  const id = Math.max(1, Math.floor(Number(url.searchParams.get('u')) || 1));
  const start = url.searchParams.get('startapp') ?? '';
  const initData = await signInitDataForTest({
    auth_date: String(Math.floor(Date.now() / 1000)), query_id: 'local',
    user: JSON.stringify({ id, first_name: NAMES[id % NAMES.length], last_name: `N${id}`, language_code: 'en' }),
    ...(start ? { start_param: start } : {}),
  }, TOKEN);
  const tg = { initData, initDataUnsafe: { start_param: start || undefined, user: { id } } };
  const stub = `<script>window.Telegram={WebApp:Object.assign(${JSON.stringify(tg)},{ready(){},expand(){}})}</script>`;
  return readFileSync(`${DIST}/index.html`, 'utf8').replace(/<script src="https:\/\/telegram[^>]*><\/script>/, stub);
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
    if (url.pathname.startsWith('/api/')) {
      const parts: Buffer[] = [];
      for await (const c of req) parts.push(c as Buffer);
      const out = await handle(new Request(url, {
        method: req.method, headers: { 'Content-Type': 'text/plain', Origin: env.ALLOWED_ORIGIN },
        ...(req.method === 'POST' ? { body: Buffer.concat(parts) } : {}),
      }), env, { now: () => Date.now() });
      res.writeHead(out.status, { 'Content-Type': 'application/json' });
      res.end(Buffer.from(await out.arrayBuffer()));
      return;
    }
    if (url.pathname === '/') {
      const pick = url.searchParams.get('song');
      res.writeHead(200, { 'Content-Type': TYPES['.html']!, 'Cache-Control': 'no-store', ...(pick && /^[a-z]+$/.test(pick) ? { 'Set-Cookie': `song=${pick}` } : {}) });
      res.end(await page(url));
      return;
    }
    const song = /song=([a-z]+)/.exec(req.headers.cookie ?? '')?.[1];
    const other = `tools/art/audio/${song}${extname(url.pathname)}`;
    const file = url.pathname.startsWith('/snd/song.') && song && existsSync(other) ? resolve(other) : resolve(DIST, `.${decodeURIComponent(url.pathname)}`);
    if (!(file.startsWith(DIST + sep) || file === resolve(other)) || !existsSync(file)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(readFileSync(file));
  } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); }
}).listen(PORT, () => console.log(`http://localhost:${PORT}/  (?u=2 for a second player)`));
