// audio.js — all sound is synthesised with WebAudio: a sawtooth engine
// whose pitch follows the player's speed, a noise skid while the car
// drifts, countdown beeps and a soft bass line. Nothing is loaded.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = 0;
    this.musicStep = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 640;
    this.engineOsc.connect(engineFilter).connect(this.engineGain).connect(ctx.destination);
    this.engineOsc.start();

    const noiseLength = ctx.sampleRate * 1.2;
    const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) data[i] = Math.random() * 2 - 1;
    this.skidSource = ctx.createBufferSource();
    this.skidSource.buffer = noiseBuffer;
    this.skidSource.loop = true;
    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1900;
    this.skidSource.connect(skidFilter).connect(this.skidGain).connect(ctx.destination);
    this.skidSource.start();

    this.bassGain = ctx.createGain();
    this.bassGain.gain.value = 0.05;
    this.bassGain.connect(ctx.destination);
  }

  beep(freq, seconds, when = 0, volume = 0.16) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.value = volume;
    const start = ctx.currentTime + when;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  countdownBeep(final) {
    this.beep(final ? 1320 : 740, final ? 0.42 : 0.16, 0, 0.2);
  }

  lapChime() {
    this.beep(980, 0.12, 0, 0.12);
    this.beep(1470, 0.2, 0.1, 0.12);
  }

  // A slow minor-key bass figure, one note per beat, very quiet.
  updateMusic(dt, racing) {
    if (!this.ctx || this.muted) return;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = racing ? 0.24 : 0.4;
    const line = [55, 55, 82.4, 55, 65.4, 55, 98, 73.4];
    const freq = line[this.musicStep % line.length];
    this.musicStep++;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(racing ? 0.5 : 0.28, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain).connect(this.bassGain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.24);
  }

  update(dt, playerCar, racing) {
    if (!this.ctx) return;
    const ratio = Math.min(1, Math.abs(playerCar.forwardSpeed()) / playerCar.topSpeed);
    const target = this.muted || !racing ? 0 : 0.05 + ratio * 0.05;
    this.engineGain.gain.value += (target - this.engineGain.gain.value) * Math.min(1, dt * 8);
    this.engineOsc.frequency.value = 55 + ratio * 185 + (playerCar.drifting ? 18 : 0);
    const skidTarget = !this.muted && racing && playerCar.drifting ? 0.11 : 0;
    this.skidGain.gain.value += (skidTarget - this.skidGain.gain.value) * Math.min(1, dt * 10);
    this.updateMusic(dt, racing);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.ctx) {
      this.engineGain.gain.value = 0;
      this.skidGain.gain.value = 0;
    }
    return this.muted;
  }
}
