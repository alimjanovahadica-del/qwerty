class SoundManager {
  constructor() {
    this.ctx = null;
    this.sfxEnabled = true;
    this.musicEnabled = true;
    this.volume = 0.7;
    this.musicTimer = null;
    this.stepIndex = 0;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playTone(freq, type = 'sine', duration = 0.12, gainVal = 0.25, slideTo = null) {
    if (!this.sfxEnabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(gainVal * this.volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  click() {
    this.playTone(620, 'triangle', 0.06, 0.2, 820);
  }

  step() {
    this.playTone(120 + Math.random() * 25, 'sine', 0.04, 0.06, 70);
  }

  slash() {
    this.playTone(540, 'sawtooth', 0.14, 0.32, 110);
    setTimeout(() => this.playTone(220, 'square', 0.1, 0.2, 65), 40);
  }

  suspicious() {
    this.playTone(440, 'triangle', 0.16, 0.22, 520);
  }

  alert() {
    this.playTone(760, 'sawtooth', 0.12, 0.3, 980);
    setTimeout(() => this.playTone(980, 'sawtooth', 0.18, 0.3, 620), 110);
  }

  laser() {
    this.playTone(1100, 'sawtooth', 0.14, 0.32, 180);
  }

  victory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 'triangle', 0.22, 0.28), i * 110);
    });
  }

  defeat() {
    const notes = [330, 277.18, 220, 146.83];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, 'sawtooth', 0.25, 0.25), i * 130);
    });
  }

  startMusic() {
    this.stopMusic();
    if (!this.musicEnabled) return;
    const bassline = [110, 110, 130.81, 110, 146.83, 130.81, 98, 110];
    this.musicTimer = setInterval(() => {
      if (!this.musicEnabled) return;
      this.init();
      if (!this.ctx) return;
      const freq = bassline[this.stepIndex % bassline.length];
      this.stepIndex++;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.07 * this.volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.34);
    }, 380);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

window.soundManager = new SoundManager();
