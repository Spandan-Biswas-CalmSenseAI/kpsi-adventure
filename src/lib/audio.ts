// Procedural Web Audio API sound effects & Hanish Trees shout engine.
// Zero external audio files required; supports instant mute toggle.

const MUTE_KEY = 'kpsi_adventure_muted';
const VOLUME_KEY = 'kpsi_adventure_volume';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private volume: number = 0.85;
  private lastHanishVoiceAt = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
      const rawVol = localStorage.getItem(VOLUME_KEY);
      if (rawVol !== null) {
        const savedVol = Number(rawVol);
        if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
          this.volume = savedVol;
        }
      }
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public getVolume(): number {
    return this.volume;
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(vol) ? vol : 0.85));
    try {
      localStorage.setItem(VOLUME_KEY, String(this.volume));
    } catch {
      // ignore
    }
    if (this.volume === 0 && !this.muted) {
      this.setMuted(true);
    } else if (this.volume > 0 && this.muted) {
      this.setMuted(false);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? 'true' : 'false');
    } catch {
      // ignore
    }
    if (muted && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || this.volume <= 0 || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playTone(
    freq: number,
    duration = 0.12,
    type: OscillatorType = 'triangle',
    volume = 0.14,
    endFreq?: number,
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const scaledVol = Math.max(0.001, volume * this.volume);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(scaledVol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playCountdownTick(finalGo = false): void {
    if (finalGo) {
      this.playTone(784, 0.18, 'triangle', 0.16, 1046.5);
    } else {
      this.playTone(440, 0.09, 'sine', 0.12);
    }
  }

  public playJump(): void {
    this.playTone(280, 0.14, 'triangle', 0.14, 540);
  }

  public playBananaPickup(combo = 1): void {
    const pitch = Math.min(1200, 480 + combo * 45);
    this.playTone(pitch, 0.09, 'sine', 0.15, pitch * 1.35);
  }

  public playDash(): void {
    this.playTone(220, 0.22, 'sawtooth', 0.12, 740);
  }

  public playHorn(): void {
    this.playTone(340, 0.14, 'sawtooth', 0.09, 345);
    setTimeout(() => this.playTone(430, 0.16, 'sawtooth', 0.08, 425), 55);
  }

  public playChaiBoost(): void {
    this.playTone(440, 0.12, 'triangle', 0.14, 660);
    setTimeout(() => this.playTone(660, 0.16, 'triangle', 0.14, 880), 90);
  }

  public playCheckpoint(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.16, 'triangle', 0.13), idx * 70);
    });
  }

  public playHit(): void {
    this.playTone(150, 0.22, 'sawtooth', 0.18, 45);
  }

  public playGameOver(): void {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.22, 'triangle', 0.14), idx * 110);
    });
  }

  public playBloomChord(): void {
    this.playTone(440, 0.2, 'sine', 0.12, 554.37);
    setTimeout(() => this.playTone(659.25, 0.22, 'triangle', 0.12, 880), 40);
  }

  // Energetic, fun "Hanish" shout pronounced [Huh-ni-sh] using Web Speech API + crisp synth fanfare
  public screamHanish(intensity: 'normal' | 'big' | 'mega' = 'normal'): void {
    if (this.muted) return;

    // Always play crisp synth fanfare punch so it feels snappy even during rapid combos
    if (intensity === 'mega') {
      this.playTone(523, 0.16, 'sawtooth', 0.13, 1046);
      setTimeout(() => this.playTone(784, 0.22, 'triangle', 0.15, 1175), 60);
    } else if (intensity === 'big') {
      this.playTone(460, 0.14, 'triangle', 0.14, 780);
    } else {
      this.playTone(390, 0.11, 'triangle', 0.12, 620);
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const now = performance.now();
    // Rate-limit overlapping speech utterances slightly so rapid clicks sound fun instead of choking
    if (now - this.lastHanishVoiceAt < 280) return;
    this.lastHanishVoiceAt = now;

    try {
      window.speechSynthesis.cancel();
      // "Hunnish" is pronounced /ˈhʌn.ɪʃ/ ("Huh-nish") across English TTS voices without saying "HA-nish"
      const lines =
        intensity === 'mega'
          ? ['Mega Hunnish!', 'Super Hunnish!', 'Hunnish!']
          : intensity === 'big'
            ? ['Hunnish!', 'Go Hunnish!', 'Big Hunnish!']
            : ['Hunnish!', 'Hunnish!'];

      const utter = new SpeechSynthesisUtterance(lines[Math.floor(Math.random() * lines.length)]);
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => /en[-_]IN/i.test(v.lang)) ||
        voices.find((v) => /en[-_]GB/i.test(v.lang) && /natural|google|samantha|daniel/i.test(v.name)) ||
        voices.find((v) => /^en/i.test(v.lang));
      if (preferredVoice) {
        utter.voice = preferredVoice;
        utter.lang = preferredVoice.lang;
      } else {
        utter.lang = 'en-US';
      }
      utter.volume = 1.0;
      utter.rate = intensity === 'mega' ? 1.14 : 1.04 + Math.random() * 0.1;
      utter.pitch = intensity === 'mega' ? 1.16 : 0.98 + Math.random() * 0.14;
      window.speechSynthesis.speak(utter);
    } catch {
      // Speech synthesis blocked or unsupported; synth punch already played
    }
  }

  // Atharva Mendhak: frog ribbit croak + elastic tongue slurp
  public playRibbit(): void {
    this.playTone(175, 0.08, 'sawtooth', 0.11, 290);
    setTimeout(() => this.playTone(230, 0.11, 'triangle', 0.12, 395), 65);
  }

  public playTongueSnap(combo = 1): void {
    const start = Math.min(920, 340 + combo * 35);
    this.playTone(start, 0.07, 'sine', 0.13, start * 1.65);
  }

  // Rudra Maid: playful cat-ear nyaa chime & cash register ding
  public playNyaaTap(combo = 1): void {
    const base = Math.min(1100, 520 + (combo % 12) * 38);
    this.playTone(base, 0.075, 'triangle', 0.12, base * 1.32);
  }

  public playUpgradeBuy(): void {
    this.playTone(587.33, 0.09, 'triangle', 0.12, 783.99);
    setTimeout(() => this.playTone(880, 0.13, 'sine', 0.13, 1174.66), 60);
  }

  // Modi Chaiwala: bubbly sewage pump, tea pour swoosh, and comedic overpressure splat
  public playGasPump(pressurePct: number): void {
    const base = 110 + pressurePct * 2.2;
    this.playTone(base, 0.09, 'sine', 0.13, base * 1.45);
  }

  public playChaiPour(): void {
    this.playTone(460, 0.1, 'triangle', 0.12, 690);
    setTimeout(() => this.playTone(720, 0.12, 'sine', 0.11, 960), 70);
  }

  public playSewageBurp(): void {
    this.playTone(165, 0.14, 'sawtooth', 0.16, 62);
    setTimeout(() => this.playTone(115, 0.18, 'square', 0.12, 48), 90);
  }

  // Vivek Exercise: heavy gym rep thud, PR fanfare, junk food smack
  public playRepHit(combo = 1): void {
    const base = Math.min(760, 260 + combo * 18);
    this.playTone(base, 0.09, 'triangle', 0.14, base * 1.4);
  }

  public playPrPerfect(): void {
    this.playTone(523.25, 0.1, 'triangle', 0.14, 783.99);
    setTimeout(() => this.playTone(783.99, 0.14, 'sine', 0.14, 1046.5), 55);
  }

  public playJunkSmash(): void {
    this.playTone(320, 0.08, 'square', 0.11, 140);
  }

  // Tanishq Andhbhakt: bright festival lotus chime & saffron chant shockwave
  public playLotusCatch(combo = 1, golden = false): void {
    const pitch = Math.min(1180, (golden ? 660 : 480) + combo * 24);
    this.playTone(pitch, 0.1, 'sine', 0.14, pitch * 1.38);
    if (golden) {
      setTimeout(() => this.playTone(pitch * 1.5, 0.14, 'triangle', 0.13, pitch * 2), 50);
    }
  }

  public playLotusChant(): void {
    this.playTone(293.66, 0.16, 'triangle', 0.15, 587.33);
    setTimeout(() => this.playTone(440, 0.18, 'sine', 0.14, 880), 65);
    setTimeout(() => this.playTone(587.33, 0.22, 'triangle', 0.13, 1174.66), 130);
  }

  // Spandan Coder: mechanical keyboard clack, bug zap, and production deploy ding
  public playCodeCommit(combo = 1): void {
    const pitch = Math.min(1040, 420 + combo * 20);
    this.playTone(pitch, 0.06, 'square', 0.08, pitch * 1.25);
  }

  public playBugSquash(): void {
    this.playTone(580, 0.07, 'sawtooth', 0.12, 220);
    setTimeout(() => this.playTone(740, 0.08, 'sine', 0.1, 980), 40);
  }

  public playFeatureShip(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.13, 'triangle', 0.12), idx * 55);
    });
  }
}

export const soundEngine = new SoundEngine();

