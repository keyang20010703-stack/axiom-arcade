// Web Audio API synthesized arcade sound engine (zero external audio files needed)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('axiom_sfx_muted') === 'true';
    } catch {
      this.muted = false;
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('axiom_sfx_muted', String(this.muted));
    } catch {}
    return this.muted;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public click() {
    this.tone(540, 0.05, 'triangle', 0.06, 0, 720);
  }

  public correct() {
    this.tone(523.25, 0.1, 'triangle', 0.11, 0);
    this.tone(659.25, 0.12, 'triangle', 0.11, 0.07);
    this.tone(783.99, 0.18, 'sine', 0.12, 0.14);
  }

  public crit() {
    this.tone(587.33, 0.09, 'sawtooth', 0.09, 0);
    this.tone(880, 0.11, 'sawtooth', 0.1, 0.06);
    this.tone(1174.66, 0.22, 'triangle', 0.13, 0.12);
  }

  public wrong() {
    this.tone(240, 0.16, 'sawtooth', 0.09, 0, 150);
    this.tone(175, 0.22, 'sawtooth', 0.09, 0.12, 110);
  }

  public laser() {
    this.tone(880, 0.08, 'square', 0.045, 0, 220);
  }

  public explosion() {
    this.tone(150, 0.18, 'sawtooth', 0.09, 0, 38);
    this.tone(95, 0.22, 'triangle', 0.1, 0.03, 30);
  }

  public upgrade() {
    this.tone(440, 0.08, 'triangle', 0.1, 0);
    this.tone(554.37, 0.08, 'triangle', 0.1, 0.07);
    this.tone(659.25, 0.08, 'triangle', 0.1, 0.14);
    this.tone(880, 0.22, 'sine', 0.12, 0.21);
  }

  public shield() {
    this.tone(330, 0.15, 'sine', 0.1, 0, 660);
    this.tone(495, 0.2, 'triangle', 0.08, 0.08, 740);
  }

  public emp() {
    this.tone(720, 0.35, 'sawtooth', 0.1, 0, 80);
    this.tone(360, 0.4, 'sine', 0.12, 0.05, 90);
  }

  public boss() {
    this.tone(140, 0.25, 'sawtooth', 0.1, 0, 120);
    this.tone(130, 0.3, 'sawtooth', 0.11, 0.24, 90);
  }

  public victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => this.tone(n, 0.2, 'triangle', 0.12, idx * 0.1));
  }
}

export const sfx = new SoundEngine();
