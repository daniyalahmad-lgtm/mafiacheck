import { clamp } from './utils';
import type { AudioSettings } from '../types/game';

export type MusicScene = 'menu' | 'lobby' | 'night' | 'day' | 'citizensWin' | 'mafiaWin';

export type SfxCue =
  | 'hover'
  | 'click'
  | 'primaryClick'
  | 'dangerClick'
  | 'confirm'
  | 'cancel'
  | 'join'
  | 'vote'
  | 'reveal'
  | 'elimination'
  | 'tick'
  | 'countdown'
  | 'impact'
  | 'citizen'
  | 'mafia'
  | 'doctor'
  | 'sheriff'
  | 'don';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.9,
  musicVolume: 0.6,
  narratorVolume: 0.8,
  sfxVolume: 0.8,
  voiceChatVolume: 0.9,
  muteMusic: false,
  muteSfx: false,
  disableNarrator: false,
};

interface SceneLayer {
  frequency: number;
  gain: number;
  type: OscillatorType;
}

interface SceneMotif {
  tempoMs: number;
  leadGain: number;
  bassGain: number;
  steps: Array<{
    lead?: number;
    bass?: number;
  }>;
}

const SCENE_LAYERS: Record<MusicScene, SceneLayer[]> = {
  menu: [
    { frequency: 82.41, gain: 0.032, type: 'sine' },
    { frequency: 123.47, gain: 0.018, type: 'triangle' },
    { frequency: 164.81, gain: 0.01, type: 'sine' },
  ],
  lobby: [
    { frequency: 98, gain: 0.028, type: 'sine' },
    { frequency: 146.83, gain: 0.016, type: 'triangle' },
    { frequency: 196, gain: 0.01, type: 'sine' },
  ],
  night: [
    { frequency: 65.41, gain: 0.048, type: 'sine' },
    { frequency: 98, gain: 0.024, type: 'triangle' },
    { frequency: 130.81, gain: 0.012, type: 'sine' },
  ],
  day: [
    { frequency: 146.83, gain: 0.04, type: 'triangle' },
    { frequency: 220, gain: 0.022, type: 'sine' },
    { frequency: 293.66, gain: 0.014, type: 'sine' },
  ],
  citizensWin: [
    { frequency: 196, gain: 0.043, type: 'triangle' },
    { frequency: 246.94, gain: 0.025, type: 'sine' },
    { frequency: 329.63, gain: 0.016, type: 'sine' },
  ],
  mafiaWin: [
    { frequency: 73.42, gain: 0.05, type: 'sine' },
    { frequency: 110, gain: 0.026, type: 'triangle' },
    { frequency: 146.83, gain: 0.014, type: 'sine' },
  ],
};

const SCENE_MOTIFS: Partial<Record<MusicScene, SceneMotif>> = {
  menu: {
    tempoMs: 860,
    leadGain: 0.06,
    bassGain: 0.045,
    steps: [
      { lead: 329.63, bass: 82.41 },
      { lead: 293.66 },
      { lead: 246.94, bass: 98 },
      { lead: 220 },
      { lead: 246.94, bass: 82.41 },
      { lead: 293.66 },
      { lead: 329.63, bass: 110 },
      { lead: 196 },
    ],
  },
  lobby: {
    tempoMs: 780,
    leadGain: 0.05,
    bassGain: 0.038,
    steps: [
      { lead: 261.63, bass: 98 },
      { lead: 246.94 },
      { lead: 220, bass: 110 },
      { lead: 246.94 },
      { lead: 293.66, bass: 98 },
      { lead: 246.94 },
      { lead: 220, bass: 110 },
      { lead: 196 },
    ],
  },
};

class AudioDirector {
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private sceneNodes: Array<{ osc: OscillatorNode; gain: GainNode }> = [];
  private sceneTimer: number | null = null;
  private scene: MusicScene = 'menu';
  private activeScene: MusicScene | null = null;
  private motifStep = 0;
  private settings: AudioSettings = DEFAULT_AUDIO_SETTINGS;
  private unlocked = false;

  private ensureContext() {
    if (this.context) return this.context;
    const context = new AudioContext();
    const masterGain = context.createGain();
    const musicGain = context.createGain();
    const sfxGain = context.createGain();

    masterGain.gain.value = this.settings.masterVolume;
    musicGain.gain.value = this.settings.muteMusic ? 0 : this.settings.musicVolume;
    sfxGain.gain.value = this.settings.muteSfx ? 0 : this.settings.sfxVolume;

    musicGain.connect(masterGain);
    sfxGain.connect(masterGain);
    masterGain.connect(context.destination);

    this.context = context;
    this.masterGain = masterGain;
    this.musicGain = musicGain;
    this.sfxGain = sfxGain;
    return context;
  }

  unlock = async () => {
    const context = this.ensureContext();
    try {
      if (context.state !== 'running') {
        await context.resume();
      }
    } catch {
      this.unlocked = false;
      return false;
    }
    this.unlocked = context.state === 'running';
    if (this.unlocked) {
      this.applyScene(this.scene);
    }
    return this.unlocked;
  };

  setSettings = (settings: AudioSettings) => {
    this.settings = settings;
    if (!this.masterGain || !this.musicGain || !this.sfxGain) return;
    this.masterGain.gain.value = clamp(settings.masterVolume, 0, 1);
    this.musicGain.gain.value = settings.muteMusic ? 0 : clamp(settings.musicVolume, 0, 1);
    this.sfxGain.gain.value = settings.muteSfx ? 0 : clamp(settings.sfxVolume, 0, 1);
  };

  setScene = (scene: MusicScene) => {
    if (this.activeScene === scene) return;
    this.scene = scene;
    this.applyScene(scene);
  };

  private applyScene(scene: MusicScene) {
    const context = this.ensureContext();
    if (!this.unlocked || !this.musicGain) return;

    this.cleanupSceneNodes(context);

    const layers = SCENE_LAYERS[scene];
    layers.forEach((layer, index) => {
      const osc = context.createOscillator();
      const gain = context.createGain();
      const filter = context.createBiquadFilter();
      osc.type = layer.type;
      osc.frequency.value = layer.frequency;
      filter.type = 'lowpass';
      filter.frequency.value = Math.min(1800, layer.frequency * 8);
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain!);
      const delay = index * 0.08;
      const startAt = context.currentTime + delay;
      gain.gain.linearRampToValueAtTime(layer.gain, startAt + 0.75);
      osc.start(startAt);
      this.sceneNodes.push({ osc, gain });
    });

    const motif = SCENE_MOTIFS[scene];
    if (motif && typeof window !== 'undefined') {
      const playStep = () => {
        if (!this.unlocked || !this.musicGain) return;
        const step = motif.steps[this.motifStep % motif.steps.length];
        const startAt = context.currentTime + 0.02;
        if (step.lead) {
          this.playMusicNote(step.lead, motif.tempoMs / 1000 * 0.64, motif.leadGain, 'triangle', startAt);
        }
        if (step.bass) {
          this.playMusicNote(step.bass, motif.tempoMs / 1000 * 0.82, motif.bassGain, 'sine', startAt);
        }
        this.motifStep += 1;
      };

      this.motifStep = 0;
      playStep();
      this.sceneTimer = window.setInterval(playStep, motif.tempoMs);
    }

    this.activeScene = scene;
  }

  private cleanupSceneNodes(context: AudioContext) {
    if (this.sceneTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.sceneTimer);
      this.sceneTimer = null;
    }

    this.sceneNodes.forEach(({ osc, gain }) => {
      gain.gain.setTargetAtTime(0, context.currentTime, 0.1);
      osc.stop(context.currentTime + 0.32);
    });
    this.sceneNodes = [];
  }

  private playMusicNote(
    frequency: number,
    durationSeconds: number,
    targetGain: number,
    type: OscillatorType,
    startAt: number,
  ) {
    if (!this.context || !this.musicGain) return;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    const filter = this.context.createBiquadFilter();

    osc.type = type;
    osc.frequency.setValueAtTime(frequency, startAt);
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(2200, frequency * 6.5);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(targetGain, startAt + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationSeconds);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(startAt);
    osc.stop(startAt + durationSeconds + 0.04);
  }

  playSfx = (cue: SfxCue) => {
    if (this.settings.muteSfx) return;
    const context = this.ensureContext();
    if (!this.unlocked || !this.sfxGain) return;

    const osc = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;

    const config: Record<SfxCue, { from: number; to: number; duration: number; gain: number }> = {
      hover: { from: 320, to: 360, duration: 0.08, gain: 0.09 },
      click: { from: 240, to: 170, duration: 0.11, gain: 0.14 },
      primaryClick: { from: 260, to: 120, duration: 0.18, gain: 0.2 },
      dangerClick: { from: 180, to: 75, duration: 0.24, gain: 0.22 },
      confirm: { from: 620, to: 820, duration: 0.18, gain: 0.17 },
      cancel: { from: 250, to: 180, duration: 0.14, gain: 0.13 },
      join: { from: 390, to: 530, duration: 0.2, gain: 0.16 },
      vote: { from: 120, to: 90, duration: 0.16, gain: 0.2 },
      reveal: { from: 95, to: 300, duration: 0.45, gain: 0.24 },
      elimination: { from: 70, to: 42, duration: 0.6, gain: 0.25 },
      tick: { from: 880, to: 750, duration: 0.05, gain: 0.11 },
      countdown: { from: 980, to: 900, duration: 0.06, gain: 0.15 },
      impact: { from: 75, to: 50, duration: 0.5, gain: 0.28 },
      citizen: { from: 460, to: 640, duration: 0.24, gain: 0.2 },
      mafia: { from: 120, to: 65, duration: 0.42, gain: 0.26 },
      doctor: { from: 390, to: 710, duration: 0.25, gain: 0.2 },
      sheriff: { from: 520, to: 370, duration: 0.28, gain: 0.2 },
      don: { from: 140, to: 85, duration: 0.4, gain: 0.24 },
    };

    const cfg = config[cue];
    osc.type = cue === 'mafia' || cue === 'don' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(cfg.from, now);
    osc.frequency.exponentialRampToValueAtTime(cfg.to, now + cfg.duration);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(cfg.gain, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + cfg.duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + cfg.duration + 0.02);
  };

  speak = (text: string) => {
    if (this.settings.disableNarrator || typeof window === 'undefined') return;
    if (!('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.88;
    utterance.pitch = 0.68;
    utterance.volume = clamp(this.settings.narratorVolume * this.settings.masterVolume, 0, 1);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };
}

export const audioDirector = new AudioDirector();

