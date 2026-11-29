import type { AudioTrackItem } from '../types';

interface PresetDefinition {
  chords: number[][];
  tempoMs: number;
  wave: OscillatorType;
}

const PRESETS: Record<'bruma' | 'ventana' | 'sendero', PresetDefinition> = {
  bruma: {
    // Warm Fmaj7 -> Dm9 -> Bbmaj7 -> C6 ambient progression
    chords: [
      [174.61, 220.0, 261.63, 329.63],
      [146.83, 220.0, 261.63, 329.63],
      [116.54, 174.61, 220.0, 293.66],
      [130.81, 196.0, 220.0, 261.63],
    ],
    tempoMs: 3000,
    wave: 'sine',
  },
  ventana: {
    // Gentle Ebmaj7 -> Cm9 -> Abmaj7 -> Bb6 progression
    chords: [
      [155.56, 196.0, 233.08, 293.66],
      [130.81, 196.0, 233.08, 293.66],
      [103.83, 155.56, 196.0, 261.63],
      [116.54, 174.61, 233.08, 293.66],
    ],
    tempoMs: 3500,
    wave: 'triangle',
  },
  sendero: {
    // Contemplative Am9 -> Fmaj7 -> Dm7 -> Em7 progression
    chords: [
      [110.0, 164.81, 220.0, 246.94],
      [174.61, 220.0, 261.63, 329.63],
      [146.83, 220.0, 261.63, 349.23],
      [164.81, 196.0, 246.94, 293.66],
    ],
    tempoMs: 3250,
    wave: 'sine',
  },
};

export interface AudioProgressCallback {
  onTimeUpdate: (elapsedSeconds: number) => void;
  onTrackEnded: () => void;
}

export class AudioCyclePlayer {
  private audioEl: HTMLAudioElement;
  private audioCtx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private builtinTimer: number | null = null;
  private chordTimer: number | null = null;
  private activeOscillators: OscillatorNode[] = [];
  private builtinElapsed = 0;
  private currentTrack: AudioTrackItem | null = null;
  private isPlaying = false;
  private volume = 0.65;
  private callbacks: AudioProgressCallback;

  constructor(callbacks: AudioProgressCallback) {
    this.callbacks = callbacks;
    this.audioEl = new Audio();
    this.audioEl.preload = 'auto';

    this.audioEl.addEventListener('timeupdate', () => {
      if (this.currentTrack?.sourceType === 'upload') {
        this.callbacks.onTimeUpdate(this.audioEl.currentTime);
      }
    });

    this.audioEl.addEventListener('ended', () => {
      if (this.currentTrack?.sourceType === 'upload' && this.isPlaying) {
        this.callbacks.onTrackEnded();
      }
    });
  }

  public setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    this.audioEl.volume = this.volume;
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.22, this.audioCtx.currentTime, 0.08);
    }
  }

  public async playTrack(track: AudioTrackItem, startAtZero = true): Promise<boolean> {
    const isSameTrack = this.currentTrack?.id === track.id;
    this.stopCurrentPlayback(!isSameTrack || startAtZero);
    this.currentTrack = track;
    this.isPlaying = true;

    if (track.sourceType === 'upload' && track.audioUrl) {
      try {
        if (!isSameTrack || startAtZero) {
          this.audioEl.src = track.audioUrl;
          this.audioEl.currentTime = 0;
        }
        this.audioEl.volume = this.volume;
        await this.audioEl.play();
        return true;
      } catch {
        this.isPlaying = false;
        return false;
      }
    }

    // Built-in ambient Web Audio composition
    return this.startBuiltinTrack(track, startAtZero);
  }

  public pause(): void {
    this.isPlaying = false;
    if (this.currentTrack?.sourceType === 'upload') {
      this.audioEl.pause();
    }
    this.stopBuiltinNodes();
  }

  public stop(): void {
    this.isPlaying = false;
    this.stopCurrentPlayback(true);
    this.currentTrack = null;
  }

  private stopCurrentPlayback(resetTime: boolean): void {
    this.audioEl.pause();
    if (resetTime) {
      this.audioEl.currentTime = 0;
      this.builtinElapsed = 0;
    }
    this.stopBuiltinNodes();
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.audioCtx = new Ctx();
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.value = this.volume * 0.22;
      this.masterGain.connect(this.audioCtx.destination);
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  private startBuiltinTrack(track: AudioTrackItem, startAtZero: boolean): boolean {
    const ctx = this.ensureAudioContext();
    if (!ctx || !this.masterGain) {
      this.isPlaying = false;
      return false;
    }

    if (startAtZero) {
      this.builtinElapsed = 0;
    }

    const preset = PRESETS[track.builtinPreset || 'bruma'];
    let stepIndex = Math.floor((this.builtinElapsed * 1000) / preset.tempoMs);

    const triggerChord = () => {
      if (!this.isPlaying || !this.audioCtx || !this.masterGain) return;
      const chord = preset.chords[stepIndex % preset.chords.length];
      stepIndex += 1;

      const now = this.audioCtx.currentTime;
      const chordDuration = preset.tempoMs / 1000;

      chord.forEach((freq, idx) => {
        if (!this.audioCtx || !this.masterGain) return;
        const osc = this.audioCtx.createOscillator();
        const env = this.audioCtx.createGain();
        const filter = this.audioCtx.createBiquadFilter();

        osc.type = idx === chord.length - 1 ? 'sine' : preset.wave;
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(920, now);

        const peak = idx === 0 ? 0.24 : 0.14;
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(peak, now + 0.65);
        env.gain.exponentialRampToValueAtTime(0.0001, now + chordDuration + 0.45);

        osc.connect(filter);
        filter.connect(env);
        env.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + chordDuration + 0.5);
        this.activeOscillators.push(osc);
        osc.onended = () => {
          this.activeOscillators = this.activeOscillators.filter((o) => o !== osc);
        };
      });
    };

    triggerChord();
    this.chordTimer = window.setInterval(triggerChord, preset.tempoMs);

    this.builtinTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      this.builtinElapsed += 0.25;
      this.callbacks.onTimeUpdate(Math.min(this.builtinElapsed, track.duration));
      if (this.builtinElapsed >= track.duration) {
        this.stopBuiltinNodes();
        this.builtinElapsed = 0;
        this.callbacks.onTrackEnded();
      }
    }, 250);

    return true;
  }

  private stopBuiltinNodes(): void {
    if (this.builtinTimer !== null) {
      window.clearInterval(this.builtinTimer);
      this.builtinTimer = null;
    }
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    this.activeOscillators.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // Already stopped
      }
    });
    this.activeOscillators = [];
  }

  public dispose(): void {
    this.stop();
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
