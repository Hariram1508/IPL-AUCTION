class SoundEffects {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem("ipl_sound_muted") === "true";
  }

  getContext() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== "undefined") {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    localStorage.setItem("ipl_sound_muted", String(this.muted));
  }

  isMuted() {
    return this.muted;
  }

  playTone(freq, duration = 0.12, type = "sine", volume = 0.12, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;

    const startTime = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  playBid() {
    this.playTone(620, 0.08, "triangle", 0.12, 0);
    this.playTone(880, 0.12, "triangle", 0.1, 0.06);
  }

  playTick() {
    this.playTone(440, 0.04, "sine", 0.05, 0);
  }

  playSold() {
    this.playTone(523.25, 0.12, "triangle", 0.15, 0);
    this.playTone(659.25, 0.12, "triangle", 0.15, 0.1);
    this.playTone(783.99, 0.25, "triangle", 0.18, 0.2);
  }

  playUnsold() {
    this.playTone(320, 0.15, "sawtooth", 0.08, 0);
    this.playTone(240, 0.22, "sawtooth", 0.08, 0.14);
  }
}

export const soundFX = new SoundEffects();
