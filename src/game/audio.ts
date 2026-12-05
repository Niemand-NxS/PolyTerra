import { WeatherType } from '../types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  
  private windNoise: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  
  private rainNoise: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  
  private isInitialized = false;
  private isMuted = false;
  private volume = 0.5;
  private ambientTimer: number | null = null;

  public init() {
    if (this.isInitialized) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);

      this.setupWind();
      this.setupRain();
      this.isInitialized = true;
      this.startAmbientLoop();
    } catch {
      console.warn('Web Audio API not supported or blocked');
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx?.currentTime || 0);
    }
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : this.volume, this.ctx?.currentTime || 0);
    }
  }

  private createWhiteNoiseBuffer(): AudioBuffer {
    if (!this.ctx) throw new Error('No audio context');
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private setupWind() {
    if (!this.ctx || !this.masterGain) return;
    const noiseBuffer = this.createWhiteNoiseBuffer();
    this.windNoise = this.ctx.createBufferSource();
    this.windNoise.buffer = noiseBuffer;
    this.windNoise.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 400;
    this.windFilter.Q.value = 3;

    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.05;

    this.windNoise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    this.windNoise.start();

    // LFO for dynamic wind modulation
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.15; // Slow breeze
    lfoGain.gain.value = 200;
    lfo.connect(lfoGain);
    if (this.windFilter) {
      lfoGain.connect(this.windFilter.frequency);
    }
    lfo.start();
  }

  private setupRain() {
    if (!this.ctx || !this.masterGain) return;
    const noiseBuffer = this.createWhiteNoiseBuffer();
    this.rainNoise = this.ctx.createBufferSource();
    this.rainNoise.buffer = noiseBuffer;
    this.rainNoise.loop = true;

    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 1200;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0; // Off by default

    this.rainNoise.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    this.rainNoise.start();
  }

  public updateWeatherSound(weather: WeatherType, windSpeed = 1.0) {
    if (!this.ctx || !this.isInitialized) return;
    const now = this.ctx.currentTime;

    // Adjust Wind Gain & Filter based on weather
    let targetWind = 0.05 * windSpeed;
    let targetRain = 0;

    switch (weather) {
      case 'clear':
        targetWind = 0.03;
        targetRain = 0;
        break;
      case 'cloudy':
        targetWind = 0.08;
        targetRain = 0;
        break;
      case 'rain':
        targetWind = 0.12;
        targetRain = 0.25;
        break;
      case 'thunder':
        targetWind = 0.25;
        targetRain = 0.4;
        break;
      case 'snow':
        targetWind = 0.15;
        targetRain = 0.02; // Muffled snow sound
        break;
      case 'sandstorm':
        targetWind = 0.35;
        targetRain = 0;
        break;
      case 'fog':
        targetWind = 0.02;
        targetRain = 0;
        break;
    }

    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(targetWind, now, 1.5);
    }
    if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(targetRain, now, 1.5);
    }
  }

  public playThunderSound() {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;

    // Low rumble burst
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(60, now);
    osc.frequency.exponentialRampToValueAtTime(20, now + 2.5);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(300, now);

    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 3.0);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 3.1);
  }

  public playBirdChirp() {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const baseFreq = 2000 + Math.random() * 1500;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq + 800, now + 0.1);
    osc.frequency.exponentialRampToValueAtTime(baseFreq - 400, now + 0.2);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playFootstep(surfaceType: 'grass' | 'sand' | 'rock' | 'snow' = 'grass') {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;

    const buffer = this.createWhiteNoiseBuffer();
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    let cutoff = 800;
    let volume = 0.05;

    if (surfaceType === 'rock') {
      cutoff = 1800;
      volume = 0.07;
    } else if (surfaceType === 'sand') {
      cutoff = 500;
      volume = 0.04;
    } else if (surfaceType === 'snow') {
      cutoff = 600;
      volume = 0.03;
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, now);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    source.start(now);
    source.stop(now + 0.09);
  }

  public playUiSound(type: 'click' | 'terraform' | 'photo') {
    if (!this.ctx || !this.masterGain || this.isMuted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (type === 'click') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, now);
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.04);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    } else if (type === 'terraform') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(150, now);
      osc.frequency.linearRampToValueAtTime(350, now + 0.15);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    } else if (type === 'photo') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.setValueAtTime(1200, now + 0.05);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  private startAmbientLoop() {
    this.ambientTimer = window.setInterval(() => {
      // Occasional birds chirping during sunny clear weather
      if (Math.random() < 0.3) {
        this.playBirdChirp();
      }
    }, 8000);
  }

  public dispose() {
    if (this.ambientTimer) clearInterval(this.ambientTimer);
    if (this.ctx) this.ctx.close();
  }
}

export const soundEngine = new SoundEngine();
