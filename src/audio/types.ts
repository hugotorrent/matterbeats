/**
 * Tipos compartidos entre el motor de audio, los presets y la UI.
 */

export const STEPS = 16;
/** Rango del Piano Roll: C3 (48) a B4 (71) → 2 octavas. */
export const PIANO_MIN = 48;
export const PIANO_MAX = 71;

export type InstrumentType = 'kick' | 'snare' | 'chh' | 'ohh' | 'clap' | 'bass808' | 'lead';

export type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square';

export const WAVEFORMS: Waveform[] = ['sine', 'triangle', 'sawtooth', 'square'];

export interface Note {
  /** Paso inicial (0-15). */
  step: number;
  /** Nota MIDI (48-71 en el Piano Roll). */
  midi: number;
  /** Duración en pasos (1-16). */
  length: number;
  /** Velocidad 0..1. */
  velocity: number;
}

export interface SoundParams {
  waveform: Waveform;
  /** Frecuencia de corte del filtro paso bajos del canal (Hz). */
  cutoff: number;
  /** Resonancia (Q) del filtro. */
  resonance: number;
  /** Envolvente ADSR (segundos / nivel 0..1). */
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  /** Desafinación entre osciladores al unísono (cents). */
  detune: number;
  /** Saturación (waveshaper) 0..1. */
  drive: number;
  /** Portamento en segundos (solo voces mono). */
  glide: number;
  /** Desplazamiento de octava aplicado al tocar. */
  octave: number;
  /** Voz monofónica (una nota corta a la anterior). */
  mono: boolean;
  /** Multiplicador de caída para instrumentos de batería. */
  decayScale: number;
}

export interface Track {
  id: string;
  name: string;
  type: InstrumentType;
  color: string;
  /** Nota que se usa al activar pasos desde el Channel Rack. */
  rootNote: number;
  notes: Note[];
  /** Posición del fader 0..1 (0.8 = 0 dB). */
  volume: number;
  /** Panorama -1 (L) .. 1 (R). */
  pan: number;
  mute: boolean;
  solo: boolean;
  params: SoundParams;
  /** Nombre del preset de sintetizador activo (informativo). */
  synthPreset?: string;
}

export interface MasterSettings {
  /** Posición del fader master 0..1 (0.8 = 0 dB). */
  volume: number;
  compressor: boolean;
  threshold: number;
  ratio: number;
}

export interface Project {
  bpm: number;
  /** Swing 0..0.5 */
  swing: number;
  master: MasterSettings;
  tracks: Track[];
  /** Último preset rítmico cargado (informativo). */
  presetId: string;
}

export const isSynth = (type: InstrumentType) => type === 'bass808' || type === 'lead';

/** Curva de fader: 0.8 → ganancia 1.0 (0 dB), 1.0 → +3.9 dB. */
export const faderToGain = (v: number) => v * v * 1.5625;

export const gainToDb = (g: number) => (g <= 0.00001 ? -Infinity : 20 * Math.log10(g));

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Convención C4 = 60. */
export const midiToName = (midi: number) => `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

export const isBlackKey = (midi: number) => [1, 3, 6, 8, 10].includes(midi % 12);

export const midiToFreq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);
