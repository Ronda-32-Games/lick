/**
 * Sound: a music loop and recorded effects, all CC0 (tools/art/sounds.py, CREDITS.md).
 * OGG first; phones that cannot decode it get the WAV version. Browsers only start audio after a tap,
 * so everything waits for unlock(). If anything fails the game goes on in silence.
 */
interface Store { get<T>(k: string): T | null; set(k: string, v: unknown): void }
const NAMES = ['song', 'lick', 'gulp', 'miss', 'wasp', 'combo', 'start', 'tick', 'end', 'gold', 'cash', 'chili', 'conga', 'frenzy'] as const;
export type SoundName = (typeof NAMES)[number];

/** Beat of Ranuli's head: half the tempo of the song (140). */
export const BPM = 70;
const MUSIC = { play: 0.4, menu: 0.2 }, SFX = 0.75, HURRY = 1.12;
/** Semitones of each bite of one lick: a rising arpeggio. */
const BITES = [0, 4, 7, 12, 16, 19, 24];
export const biteNote = (i: number): number => BITES[Math.min(i, BITES.length - 1)]!;

export class Sound {
  enabled: boolean;
  private ac: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private snd: Partial<Record<SoundName, AudioBuffer>> = {};
  private raw: Partial<Record<SoundName, Promise<ArrayBuffer>>> = {};
  private loading: Promise<void> | null = null;
  private music: AudioBufferSourceNode | null = null;
  private mode: 'play' | 'menu' = 'menu';
  private rate = 1;
  private pos = 0;
  private at = 0;

  constructor(private readonly store: Store) {
    this.enabled = store.get<boolean>('lk.sound') !== false;
  }

  /** Downloads the sounds early, so they are ready by the first tap. */
  preload() {
    for (const n of NAMES) this.raw[n] ??= this.fetch(`snd/${n}.ogg`);
    for (const n of NAMES) this.raw[n]!.catch(() => { delete this.raw[n]; });
  }

  unlock() {
    try {
      if (!this.ac) this.open();
      if (this.ac!.state !== 'running' && !document.hidden) void this.ac!.resume();
      this.load();
    } catch { /* no audio on this device */ }
  }

  /** Louder in a round, quieter in menus. */
  setMode(mode: 'play' | 'menu') {
    this.mode = mode;
    if (!this.ac) return;
    this.musicBus.gain.setTargetAtTime(MUSIC[mode], this.ac.currentTime, 0.12);
    if (mode === 'menu') this.setHurry(false);
    if (!this.music) this.playMusic();
  }

  /** A round starts: the song goes back to its first bar. */
  startRound() {
    this.playMusic();
    this.setMode('play');
    this.play('start');
  }

  /** Last ten seconds, or Ranuli on chili: faster music. */
  setHurry(on: boolean) {
    const rate = on ? HURRY : 1;
    if (rate === this.rate) return;
    this.track();
    this.rate = rate;
    if (this.music) this.music.playbackRate.value = rate;
  }

  /** One lick: slurp, a gulp per fly (each one higher), then what happened. Three flies or more end in a big swallow. */
  lick(flies: number, wasp: boolean, { gold = false, chili = false } = {}) {
    this.play('lick', { semi: Math.random() * 2 - 1, vol: 0.7 });
    for (let i = 0; i < flies; i++) this.play('gulp', { semi: biteNote(i), at: 0.09 + i * 0.07 });
    if (wasp) this.play('wasp', { at: 0.1 });
    else if (!flies && !chili) this.play('miss', { at: 0.08, vol: 0.7 });
    if (flies > 2) this.play('combo', { at: 0.1 + flies * 0.07, semi: flies > 3 ? -3 : 0 });
    if (gold) this.play('cash', { at: 0.15 });
    if (chili) this.play('chili', { at: 0.12 });
  }

  play(name: SoundName, { semi = 0, vol = 1, at = 0 } = {}) {
    const b = this.snd[name];
    if (!this.ac || !b || !this.enabled || this.ac.state !== 'running') return;
    const src = this.ac.createBufferSource(), g = this.ac.createGain();
    src.buffer = b; src.playbackRate.value = 2 ** (semi / 12); g.gain.value = vol;
    src.connect(g).connect(this.sfxBus);
    src.start(this.ac.currentTime + at);
  }

  click() { this.play('tick', { semi: -5, vol: 0.5 }); }

  /** Beats played by the music (it drives Ranuli's head), or null when there is no music. */
  beat(): number | null {
    if (!this.ac || !this.music || this.ac.state !== 'running') return null;
    this.track();
    return (this.pos * BPM) / 60;
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.store.set('lk.sound', on);
    if (this.ac) this.master.gain.setTargetAtTime(on ? 1 : 0, this.ac.currentTime, 0.03);
  }

  suspend() { void this.ac?.suspend(); }
  resume() { void this.ac?.resume(); }

  private track() {
    if (!this.ac) return;
    const now = this.ac.currentTime;
    this.pos += (now - this.at) * this.rate;
    this.at = now;
  }

  private playMusic() {
    if (!this.ac || !this.snd.song) return;
    this.music?.stop();
    this.music = this.ac.createBufferSource();
    this.music.buffer = this.snd.song; this.music.loop = true;
    this.music.connect(this.musicBus);
    this.music.start();
    this.rate = 1; this.pos = 0; this.at = this.ac.currentTime;
  }

  private open() {
    const w = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const ac = this.ac = new (w.AudioContext ?? w.webkitAudioContext!)();
    const gain = (v: number) => { const g = ac.createGain(); g.gain.value = v; return g; };
    this.master = gain(this.enabled ? 1 : 0); this.musicBus = gain(MUSIC[this.mode]); this.sfxBus = gain(SFX);
    const limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -8; limiter.ratio.value = 8;
    this.musicBus.connect(limiter); this.sfxBus.connect(limiter);
    limiter.connect(this.master).connect(ac.destination);
  }

  /** Decodes what is missing; a failed download is tried again on the next tap. */
  private load() {
    if (this.loading || NAMES.every(n => this.snd[n])) return;
    this.preload();
    this.loading = Promise.all(NAMES.filter(n => !this.snd[n]).map(async n => {
      try { this.snd[n] = await this.decode(await this.raw[n]!); }
      catch { try { this.snd[n] = await this.decode(await this.fetch(`snd/${n}.wav`)); } catch { delete this.raw[n]; } }
      if (n === 'song' && this.snd.song && !this.music) this.playMusic();
    })).then(() => { this.loading = null; });
  }

  private async fetch(url: string): Promise<ArrayBuffer> {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url} ${r.status}`);
    return r.arrayBuffer();
  }

  /** Callback form: old Safari has no promise version. */
  private decode(b: ArrayBuffer): Promise<AudioBuffer> {
    return new Promise((ok, no) => { void this.ac!.decodeAudioData(b, ok, no); });
  }
}
