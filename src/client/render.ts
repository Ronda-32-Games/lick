/** Draws the pond, the bugs, Ranuli and his tongue. The rules decide what happens; this only shows it. */
import { type Bug, bugPos, frenzy, type GameEvent, type GameState, type Hit, type Moment, RULES } from '../rules/index.ts';
import { BPM } from './audio.ts';

const SPRITES = ['idle', 'left', 'right', 'open', 'smirk', 'ouch', 'fly0', 'fly1', 'wasp0', 'wasp1', 'gold0', 'gold1', 'chili', 'pond', 'groove'] as const;
type Sprite = (typeof SPRITES)[number];
type Face = 'idle' | 'left' | 'right' | 'open' | 'smirk' | 'ouch';

/** Idle loop sheet: 32 frames, 8 x 4, over four beats. */
export const GROOVE = { cols: 8, rows: 4, frames: 32, w: 381, h: 322, perBeat: 8 };
const FONT = '"Titan One","Arial Black",system-ui,sans-serif';
const DEEP = '#0B2A25', INK = '#F4FFE8', LIME = '#C5F04A', PINK = '#DD5F7C';
/** Scale of the head sprites; the open mouth (230, 263 in them) sits where the tongue starts. */
const HEAD = 0.4;
const TONGUE_S = 0.3, OUT = 0.35, EMPTY_REACH = 390;

interface Tongue { t: number; ux: number; uy: number; far: number; eaten: Hit[]; hot: boolean }
/** Steam, sparks and flames. */
interface Bit { x: number; y: number; vx: number; vy: number; t: number; life: number; size: number; color: string }
const MOMENTS: Record<Moment, { text: string; color: string; size: number }> = {
  gold: { text: 'GOLDEN FLY ×2', color: '#FFD84A', size: 58 },
  chili: { text: 'CHILI!', color: '#FF7A63', size: 84 },
  conga: { text: 'CONGA!', color: '#C5F04A', size: 84 },
  frenzy: { text: 'DOUBLE POINTS!', color: '#FFD84A', size: 56 },
};
/** A ring on the water. A negative `t` waits; `flat` is its height over its width. */
interface Ripple { x: number; y: number; t: number; life: number; from: number; to: number; power: number; flat: number }
interface Pop { text: string; color: string; t: number; y: number; size: number; life: number }

export class Renderer {
  /** the ghost demo is on: no score pops over its caption */
  demo = false;
  /** the demo shows where the next lick goes */
  aim: { x: number; y: number } | null = null;
  /** beats of the music, or null without music */
  beat: () => number | null = () => null;
  loaded = false;
  private readonly x: CanvasRenderingContext2D;
  private img = {} as Record<Sprite, HTMLImageElement>;
  private loading: Promise<void> | null = null;
  private k = 1; private ox = 0; private oy = 0; private dpr = 1;
  private tongue: Tongue | null = null;
  private pops: Pop[] = [];
  private ripples: Ripple[] = [];
  private bits: Bit[] = [];
  private red: HTMLCanvasElement | null = null;
  private nextDrop = 1;
  private face: Face = 'idle'; private faceT = 0;
  private shake = 0; private time = 0;

  constructor(private readonly cv: HTMLCanvasElement) {
    this.x = cv.getContext('2d')!;
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  /** Loads the art. After a failure the next call tries again. */
  load(): Promise<void> {
    return this.loading ??= Promise.all(SPRITES.map(n => new Promise<void>((ok, no) => {
      const i = new Image();
      i.onload = () => { this.img[n] = i; ok(); };
      i.onerror = () => no(new Error(n));
      i.src = `img/${n}.webp`;
    }))).then(() => { this.loaded = true; }, e => { this.loading = null; throw e; });
  }

  private resize() {
    this.dpr = Math.min(devicePixelRatio || 1, 2.5);
    this.cv.width = Math.round(innerWidth * this.dpr); this.cv.height = Math.round(innerHeight * this.dpr);
    this.k = Math.min(this.cv.width / RULES.fieldW, this.cv.height / RULES.fieldH);
    this.ox = (this.cv.width - RULES.fieldW * this.k) / 2; this.oy = (this.cv.height - RULES.fieldH * this.k) / 2;
  }

  reset(_s: GameState) { this.tongue = null; this.pops = []; this.ripples = []; this.bits = []; this.faceT = 0; this.shake = 0; this.aim = null; }

  go() { this.pops.push({ text: 'GO!', color: LIME, t: 0, y: 130, size: 110, life: 1.1 }); }

  /** Screen point → tap. Only its direction counts, so it is moved to a fixed distance that is always inside the field. */
  fieldAt(clientX: number, clientY: number): { x: number; y: number } {
    return aimPoint((clientX * this.dpr - this.ox) / this.k, (clientY * this.dpr - this.oy) / this.k);
  }

  screenOf(x: number, y: number): { x: number; y: number } {
    return { x: (this.ox + x * this.k) / this.dpr, y: (this.oy + y * this.k) / this.dpr };
  }

  onEvents(evs: GameEvent[]) {
    for (const e of evs) {
      if (e.type === 'moment' && !this.demo) { const m = MOMENTS[e.name]; this.pops.push({ ...m, t: 0, y: 140, life: 1.5 }); }
      if (e.type !== 'lick') continue;
      const n = e.eaten.length;
      this.tongue = { t: 0, ux: e.ux, uy: e.uy, far: e.far ? Math.max(e.far, 60) : EMPTY_REACH, eaten: e.chili ? [...e.eaten, e.chili] : e.eaten, hot: false };
      this.face = e.wasp ? 'ouch' : n > 2 ? 'smirk' : e.ux < -0.4 ? 'left' : e.ux > 0.4 ? 'right' : 'idle';
      this.faceT = TONGUE_S + (e.wasp || n > 2 ? 0.9 : 0.35);
      this.splash(this.tongue, !!e.wasp);
      if (e.wasp) { this.shake = 0.35; this.pop('-3 s', '#FF7A63', 165, 70); }
      if (n) this.pop(`+${e.points}`, n > 2 || e.gold ? '#FFD84A' : INK, 235, 46 + Math.min(n, 7) * 14);
      if (n && e.times > 1) this.pop(`×${e.times}`, '#FFD84A', 300, 52);
      if (e.chili) { this.pop('HOT!', '#FF7A63', 140, 100); this.shake = 0.25; }
      if (e.gold) this.burst(RULES.cx + e.ux * e.far, RULES.cy + e.uy * e.far, 18, ['#FFD84A', '#FFF3B0', '#FFB52E']);
    }
  }

  draw(s: GameState, d: number, aheadMs: number) {
    const x = this.x, { cx, cy } = RULES, ms = Math.min(s.ms + (s.ended ? 0 : aheadMs), s.rules.roundMs);
    this.time += d;
    const turbo = Math.max(0, (s.turboUntil - ms) / s.rules.turboMs);
    if (this.tongue && turbo > 0) this.tongue.hot = true;
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.loaded) { x.fillStyle = '#6FB5A6'; x.fillRect(0, 0, this.cv.width, this.cv.height); return; }
    const p = this.img.pond, f = Math.max(this.cv.width / p.width, this.cv.height / p.height);
    x.drawImage(p, (this.cv.width - p.width * f) / 2, (this.cv.height - p.height * f) / 2, p.width * f, p.height * f);
    this.shake = Math.max(0, this.shake - d);
    const q = this.shake * 24 * this.k;
    x.setTransform(this.k, 0, 0, this.k, this.ox + (Math.random() - 0.5) * q, this.oy + (Math.random() - 0.5) * q);

    x.strokeStyle = 'rgba(255,255,255,.09)'; x.lineWidth = 2;
    for (const r of RULES.rings) this.ellipse(cx, cy, r, r * RULES.stretchY);
    for (const o of [0, 0.5]) {
      const u = (this.time * 0.35 + o) % 1, r = 58 + u * 45;
      x.strokeStyle = `rgba(214,255,240,${(1 - u) * 0.45})`; x.lineWidth = 3;
      this.ellipse(cx, cy + 60, r, r * 0.42);
    }
    this.drawRipples(d);
    if (this.aim) this.drawAim(this.aim);
    this.faceT = Math.max(0, this.faceT - d);
    this.drawHead(turbo);
    this.drawRecharge(s, ms, turbo);
    if (turbo > 0) this.fume();
    // wasps on top: a fly must never hide one
    for (const kind of ['fly', 'conga', 'chili', 'gold', 'wasp']) for (const b of s.bugs) if (b.kind === kind) this.drawBug(b, bugPos(b, ms), ms, false);
    this.drawTongue(d, ms);
    this.drawBits(d);
    if (!s.ended && !this.demo && frenzy(s)) this.drawFrenzy();
    this.drawPops(d);
  }

  private burst(x: number, y: number, n: number, colors: string[]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, v = 90 + Math.random() * 190;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.45 + Math.random() * 0.35, size: 5 + Math.random() * 6, color: colors[i % colors.length]! });
    }
  }

  /** On chili: steam from both sides of his head and small flames under his mouth. */
  private fume() {
    if (Math.random() > 0.55) return;
    const side = Math.random() < 0.5 ? -1 : 1, { cx, cy } = RULES;
    this.bits.push({ x: cx + side * 78, y: cy - 30, vx: side * (70 + Math.random() * 70), vy: -60 - Math.random() * 50, t: 0, life: 0.6, size: 13, color: '#F4FFE8' });
    this.bits.push({ x: cx + (Math.random() - 0.5) * 110, y: cy + 62, vx: (Math.random() - 0.5) * 40, vy: -70 - Math.random() * 60, t: 0, life: 0.4, size: 12, color: Math.random() < 0.5 ? '#FFB52E' : '#FF5A36' });
  }

  private drawBits(d: number) {
    const x = this.x;
    for (const p of this.bits) {
      p.t += d; p.x += p.vx * d; p.y += p.vy * d;
      const u = Math.min(1, p.t / p.life);
      x.globalAlpha = (1 - u) * 0.8; x.fillStyle = p.color;
      x.beginPath(); x.arc(p.x, p.y, p.size * (1 - u * 0.6), 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
    this.bits = this.bits.filter(p => p.t < p.life);
  }

  /** The edges of the screen glow on every beat while points count double. */
  private drawFrenzy() {
    const x = this.x, w = this.cv.width, h = this.cv.height, b = this.beat() ?? this.time * 1.2, u = (b * 2) % 1;
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
    const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.52);
    g.addColorStop(0, 'rgba(255,120,20,0)'); g.addColorStop(1, `rgba(255,130,20,${0.95 - 0.4 * u})`);
    x.globalCompositeOperation = 'screen'; x.fillStyle = g; x.fillRect(0, 0, w, h); x.restore();
  }

  /** The lick moves the water: a wave around Ranuli, a wake under the tongue and a splash at its tip. */
  private splash(t: Tongue, wasp: boolean) {
    const { cx, cy } = RULES, at = (r: number) => ({ x: cx + t.ux * r, y: cy + t.uy * r + 10 }), tip = TONGUE_S * OUT;
    for (const wait of [0, 0.13]) this.ripples.push({ x: cx, y: cy + 60, t: -wait, life: 0.9, from: 60, to: 210, power: 0.75 - wait * 2, flat: 0.5 });
    for (let r = 110; r < t.far - 30; r += 70) this.ripples.push({ ...at(r), t: -tip * (r / t.far), life: 0.55, from: 8, to: 38, power: 0.5, flat: 0.8 });
    for (const wait of [0, 0.12]) this.ripples.push({ ...at(t.far), t: -tip - wait, life: 0.8, from: 10, to: wasp ? 110 : 80, power: 0.85 - wait * 2, flat: 0.8 });
  }

  /** Rings under the bugs: a light crest with a soft dark trough inside. Now and then a drop falls on its own. */
  private drawRipples(d: number) {
    const x = this.x;
    this.nextDrop -= d;
    if (this.nextDrop <= 0) {
      this.nextDrop = 0.7 + Math.random() * 1.1;
      const turn = Math.random() * Math.PI * 2, out = Math.sqrt(Math.random()); // open water only, not the lily pads
      this.ripples.push({ x: RULES.cx + Math.cos(turn) * out * 215, y: RULES.cy + Math.sin(turn) * out * 260, t: 0, life: 1.8, from: 4, to: 46, power: 0.38, flat: 0.8 });
    }
    for (const p of this.ripples) {
      p.t += d;
      const u = p.t / p.life;
      if (u <= 0 || u >= 1) continue;
      const r = p.from + (p.to - p.from) * (1 - (1 - u) ** 2), a = p.power * (1 - u);
      x.lineWidth = 1.5 + 4 * (1 - u);
      x.strokeStyle = `rgba(6,60,54,${a * 0.45})`;
      this.ellipse(p.x, p.y + 2, Math.max(1, r - 5), Math.max(1, r - 5) * p.flat);
      x.strokeStyle = `rgba(226,255,246,${a})`;
      this.ellipse(p.x, p.y, r, r * p.flat);
    }
    this.ripples = this.ripples.filter(p => p.t < p.life);
  }

  private pop(text: string, color: string, y: number, size: number) {
    if (!this.demo) this.pops.push({ text, color, t: 0, y, size, life: 0.9 });
  }

  private ellipse(cx: number, cy: number, rx: number, ry: number) {
    this.x.beginPath(); this.x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); this.x.stroke();
  }

  private drawAim(to: { x: number; y: number }) {
    const x = this.x, { cx, cy } = RULES, dx = to.x - cx, dy = to.y - cy, l = Math.hypot(dx, dy) || 1;
    x.strokeStyle = 'rgba(244,255,232,.85)'; x.lineWidth = 7; x.lineCap = 'round'; x.setLineDash([2, 20]); x.lineDashOffset = -this.time * 40;
    x.beginPath(); x.moveTo(cx + (dx / l) * 60, cy + (dy / l) * 60); x.lineTo(cx + (dx / l) * 340, cy + (dy / l) * 340); x.stroke();
    x.setLineDash([]);
  }

  private drawHead(turbo: number) {
    if (turbo <= 0) return this.paintHead(this.x);
    // painted apart to redden only Ranuli; the colour fades in the last moments
    const c = this.red ??= document.createElement('canvas'), k = this.k;
    c.width = Math.ceil(300 * k); c.height = Math.ceil(260 * k);
    const x = c.getContext('2d')!;
    x.setTransform(k, 0, 0, k, (150 - RULES.cx) * k, (140 - RULES.cy) * k);
    this.paintHead(x);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(235,40,15,${0.55 * Math.min(1, turbo * 4)})`; x.fillRect(0, 0, c.width, c.height);
    const j = Math.sin(this.time * 70) * 2;
    this.x.drawImage(c, RULES.cx - 150 + j, RULES.cy - 140, c.width / k, c.height / k);
  }

  private paintHead(x: CanvasRenderingContext2D) {
    const { cx, cy } = RULES;
    if (this.tongue || this.faceT > 0) {
      const im = this.img[this.tongue ? 'open' : this.face];
      x.drawImage(im, cx - 230 * HEAD, cy - 263 * HEAD, im.width * HEAD, im.height * HEAD);
      return;
    }
    const g = GROOVE, i = grooveFrame(this.beat() ?? (this.time * BPM) / 60), z = (HEAD * 4) / 3;
    x.drawImage(this.img.groove, (i % g.cols) * g.w, Math.floor(i / g.cols) * g.h, g.w, g.h, cx - 191 * z, cy - 197.25 * z, g.w * z, g.h * z);
  }

  /** The arc under the chin fills while the tongue recharges, then goes away. On chili it empties: the time left. */
  private drawRecharge(s: GameState, ms: number, turbo: number) {
    const left = turbo > 0 ? 1 - turbo : (s.readyAt - ms) / s.rules.rechargeMs;
    if (left <= 0 || s.ended) return;
    const x = this.x, { cx, cy } = RULES, from = Math.PI * 0.85;
    x.lineCap = 'round';
    x.lineWidth = 10; x.strokeStyle = 'rgba(11,42,37,.6)';
    x.beginPath(); x.ellipse(cx, cy + 45, 78, 48, 0, from, Math.PI * 0.15, true); x.stroke();
    x.lineWidth = 6; x.strokeStyle = turbo > 0 ? '#FFB52E' : '#FF9DBB';
    x.beginPath(); x.ellipse(cx, cy + 45, 78, 48, 0, from, from - Math.PI * 0.7 * (1 - Math.min(1, left)), true); x.stroke();
  }

  private drawBug(b: Bug, p: { x: number; y: number }, ms: number, held: boolean) {
    if (b.kind === 'chili') return this.drawChili(p, held);
    const x = this.x, gold = b.kind === 'gold', wasp = b.kind === 'wasp', z = wasp || gold ? 88 : 74, dir = Math.sign(b.v) || 1;
    // the heading follows the orbit; the art faces up
    const px = (p.x - RULES.cx) / 1, py = (p.y - RULES.cy) / RULES.stretchY;
    const a = gold ? dir * Math.PI / 2 : Math.atan2(px * RULES.stretchY * dir, -py * dir) + Math.PI / 2;
    if (gold && !held) {
      this.glow(p, 62, '255,216,74');
      if (Math.random() < 0.5) this.bits.push({ x: p.x + (Math.random() - 0.5) * 30, y: p.y + (Math.random() - 0.5) * 30, vx: -dir * 40, vy: 20, t: 0, life: 0.6, size: 5, color: '#FFE88A' });
    }
    if (b.kind === 'conga') this.glow(p, 50, '197,240,74');
    const flap = held ? 0 : Math.floor((ms / 1000) * 24 + b.id) % 2;
    if (!held) {
      x.save(); x.translate(p.x + 7, p.y + 16); x.rotate(a); x.fillStyle = 'rgba(4,32,28,.25)';
      x.beginPath(); x.ellipse(0, 0, z * 0.13, z * 0.27, 0, 0, Math.PI * 2); x.fill(); x.restore();
    }
    x.save(); x.translate(p.x, p.y); x.rotate(a + (held ? 0 : Math.sin(ms * 0.009 + b.id) * 0.12));
    x.drawImage(this.img[`${gold ? 'gold' : wasp ? 'wasp' : 'fly'}${flap === 0 ? 0 : 1}`], -z / 2, -z / 2, z, z);
    x.restore();
  }

  private glow(p: { x: number; y: number }, r: number, rgb: string) {
    const x = this.x, g = x.createRadialGradient(p.x, p.y, 4, p.x, p.y, r);
    g.addColorStop(0, `rgba(${rgb},.75)`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.beginPath(); x.arc(p.x, p.y, r, 0, Math.PI * 2); x.fill();
  }

  private drawChili(p: { x: number; y: number }, held: boolean) {
    const x = this.x, beat = Math.sin(this.time * 7), z = 84 + beat * 5;
    if (!held) this.glow(p, 58 + beat * 6, '255,90,54');
    x.save(); x.translate(p.x, p.y); x.rotate(Math.sin(this.time * 4) * 0.25);
    x.drawImage(this.img.chili, -z / 2, -z / 2, z, z); x.restore();
  }

  private drawTongue(d: number, ms: number) {
    const t = this.tongue;
    if (!t) return;
    t.t += d;
    const u = t.t / TONGUE_S;
    if (u >= 1) { this.tongue = null; return; }
    const x = this.x, { cx, cy } = RULES, out = u < OUT, L = t.far * (out ? u / OUT : 1 - (u - OUT) / (1 - OUT));
    const shape = () => {
      x.beginPath(); x.moveTo(0, -13); x.quadraticCurveTo(L * 0.5, -7, L, -11); x.arc(L, 0, 15, -Math.PI / 2, Math.PI / 2);
      x.quadraticCurveTo(L * 0.5, 7, 0, 13); x.closePath();
    };
    x.save(); x.translate(cx, cy); x.rotate(Math.atan2(t.uy, t.ux));
    x.save(); x.translate(4, 9); x.fillStyle = 'rgba(4,32,28,.3)'; shape(); x.fill(); x.restore();
    const g = x.createLinearGradient(0, -15, 0, 15);
    if (t.hot) { g.addColorStop(0, '#FFD84A'); g.addColorStop(0.45, '#FF6A2E'); g.addColorStop(1, '#B3200E'); }
    else { g.addColorStop(0, '#F7A3B4'); g.addColorStop(0.45, PINK); g.addColorStop(1, '#96304C'); }
    x.fillStyle = g; shape(); x.fill();
    x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 3;
    x.beginPath(); x.moveTo(8, -6); x.quadraticCurveTo(L * 0.5, -3.5, Math.max(8, L), -7); x.stroke();
    x.restore();
    for (const h of t.eaten) {
      const at = out ? h.along : Math.min(h.along, L);
      if (at > 25) this.drawBug(h.bug, { x: cx + t.ux * at, y: cy + t.uy * at }, ms, true);
    }
  }

  private drawPops(d: number) {
    const x = this.x;
    x.textAlign = 'center'; x.lineJoin = 'round';
    for (const p of this.pops) {
      p.t += d;
      const u = p.t / p.life;
      x.globalAlpha = Math.max(0, Math.min(1, (1 - u) * 2.2));
      x.font = `${p.size * (0.7 + 0.3 * Math.min(1, p.t / 0.1))}px ${FONT}`;
      x.lineWidth = Math.max(9, p.size * 0.16); x.strokeStyle = DEEP; x.fillStyle = p.color;
      x.strokeText(p.text, RULES.cx, p.y - p.t * 40); x.fillText(p.text, RULES.cx, p.y - p.t * 40);
    }
    x.globalAlpha = 1;
    this.pops = this.pops.filter(p => p.t < p.life);
  }
}

export function grooveFrame(beat: number): number {
  return ((Math.floor(beat * GROOVE.perBeat) % GROOVE.frames) + GROOVE.frames) % GROOVE.frames;
}

const AIM_DISTANCE = 290;
/** A point of the field in the same direction from the frog, as whole numbers; on the frog itself, the point as it is. */
export function aimPoint(x: number, y: number): { x: number; y: number } {
  const dx = x - RULES.cx, dy = y - RULES.cy, l = Math.hypot(dx, dy);
  const f = l < RULES.deadZone ? 0 : AIM_DISTANCE / l;
  return { x: Math.round(RULES.cx + dx * f), y: Math.round(RULES.cy + dy * f) };
}
