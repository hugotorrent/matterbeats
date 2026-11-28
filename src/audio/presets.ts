/**
 * Presets: sonidos de sintetizador y patrones rítmicos precargados.
 *
 * Notación de los patrones de batería (16 caracteres = 16 pasos):
 *   'X' = acento (vel 1.0) · 'x' = normal (vel 0.8) · 'o' = ghost note (vel 0.5) · '.' = silencio
 */
import type { InstrumentType, Note, SoundParams, Track } from './types';

/* ------------------------------------------------------------------ */
/* Parámetros base                                                     */
/* ------------------------------------------------------------------ */

const BASE_PARAMS: SoundParams = {
  waveform: 'sine',
  cutoff: 18000,
  resonance: 0.7,
  attack: 0.002,
  decay: 0.3,
  sustain: 0.6,
  release: 0.2,
  detune: 0,
  drive: 0,
  glide: 0,
  octave: 0,
  mono: false,
  decayScale: 1,
};

/* ------------------------------------------------------------------ */
/* Presets de sintetizador                                             */
/* ------------------------------------------------------------------ */

export interface SynthPreset {
  name: string;
  target: 'bass808' | 'lead';
  params: SoundParams;
}

export const SYNTH_PRESETS: SynthPreset[] = [
  // ----- 808 -----
  {
    name: '808 Clásico',
    target: 'bass808',
    params: { ...BASE_PARAMS, waveform: 'sine', cutoff: 6000, attack: 0.002, decay: 1.2, sustain: 0.55, release: 0.25, drive: 0.25, glide: 0.07, octave: -1, mono: true },
  },
  {
    name: '808 Distorsión',
    target: 'bass808',
    params: { ...BASE_PARAMS, waveform: 'sine', cutoff: 3200, resonance: 1.2, attack: 0.002, decay: 1.4, sustain: 0.6, release: 0.2, drive: 0.8, glide: 0.06, octave: -1, mono: true },
  },
  {
    name: 'Sub Profundo',
    target: 'bass808',
    params: { ...BASE_PARAMS, waveform: 'sine', cutoff: 1500, attack: 0.004, decay: 0.8, sustain: 0.85, release: 0.15, drive: 0.05, glide: 0, octave: -1, mono: true },
  },
  {
    name: 'Bajo Cuadrado',
    target: 'bass808',
    params: { ...BASE_PARAMS, waveform: 'square', cutoff: 900, resonance: 6, attack: 0.002, decay: 0.25, sustain: 0.35, release: 0.08, drive: 0.15, glide: 0.03, octave: -1, mono: true },
  },
  {
    name: 'Reese Saw',
    target: 'bass808',
    params: { ...BASE_PARAMS, waveform: 'sawtooth', cutoff: 1100, resonance: 2, attack: 0.01, decay: 0.6, sustain: 0.8, release: 0.2, detune: 22, drive: 0.2, glide: 0.05, octave: -1, mono: true },
  },
  // ----- Lead -----
  {
    name: 'Pluck Campana',
    target: 'lead',
    params: { ...BASE_PARAMS, waveform: 'triangle', cutoff: 7000, resonance: 1, attack: 0.001, decay: 0.35, sustain: 0.05, release: 0.35, detune: 6 },
  },
  {
    name: 'Supersaw',
    target: 'lead',
    params: { ...BASE_PARAMS, waveform: 'sawtooth', cutoff: 5200, resonance: 1.5, attack: 0.008, decay: 0.3, sustain: 0.7, release: 0.3, detune: 18 },
  },
  {
    name: 'Cuadrada Retro',
    target: 'lead',
    params: { ...BASE_PARAMS, waveform: 'square', cutoff: 3200, resonance: 2.5, attack: 0.002, decay: 0.15, sustain: 0.45, release: 0.12, detune: 0 },
  },
  {
    name: 'Keys Suaves',
    target: 'lead',
    params: { ...BASE_PARAMS, waveform: 'sine', cutoff: 9000, attack: 0.004, decay: 0.7, sustain: 0.3, release: 0.5, detune: 4, drive: 0.1 },
  },
  {
    name: 'Pad Oscuro',
    target: 'lead',
    params: { ...BASE_PARAMS, waveform: 'sawtooth', cutoff: 1400, resonance: 3, attack: 0.25, decay: 0.8, sustain: 0.7, release: 0.9, detune: 25 },
  },
  {
    name: 'Stab House',
    target: 'lead',
    params: { ...BASE_PARAMS, waveform: 'square', cutoff: 2400, resonance: 4, attack: 0.002, decay: 0.18, sustain: 0.1, release: 0.15, detune: 10 },
  },
];

export const getSynthPreset = (name: string) => SYNTH_PRESETS.find((p) => p.name === name);

/* ------------------------------------------------------------------ */
/* Pistas por defecto                                                  */
/* ------------------------------------------------------------------ */

interface TrackDef {
  type: InstrumentType;
  name: string;
  color: string;
  rootNote: number;
  volume: number;
  pan: number;
  params?: Partial<SoundParams>;
  synthPreset?: string;
}

const TRACK_DEFS: TrackDef[] = [
  { type: 'kick', name: 'Kick', color: '#ff8a3d', rootNote: 60, volume: 0.8, pan: 0 },
  { type: 'snare', name: 'Snare', color: '#ffd23d', rootNote: 60, volume: 0.66, pan: 0.04 },
  { type: 'chh', name: 'Closed Hat', color: '#5eead4', rootNote: 60, volume: 0.56, pan: 0.18 },
  { type: 'ohh', name: 'Open Hat', color: '#38bdf8', rootNote: 60, volume: 0.5, pan: 0.22 },
  { type: 'clap', name: 'Clap', color: '#f472b6', rootNote: 60, volume: 0.62, pan: -0.06 },
  { type: 'bass808', name: '808 Bass', color: '#a78bfa', rootNote: 48, volume: 0.72, pan: 0, synthPreset: '808 Clásico' },
  { type: 'lead', name: 'Lead Synth', color: '#4ade80', rootNote: 60, volume: 0.62, pan: -0.1, synthPreset: 'Pluck Campana' },
];

export function createDefaultTracks(): Track[] {
  return TRACK_DEFS.map((d) => {
    const preset = d.synthPreset ? getSynthPreset(d.synthPreset) : undefined;
    return {
      id: d.type,
      name: d.name,
      type: d.type,
      color: d.color,
      rootNote: d.rootNote,
      notes: [],
      volume: d.volume,
      pan: d.pan,
      mute: false,
      solo: false,
      params: { ...(preset ? preset.params : BASE_PARAMS), ...d.params },
      synthPreset: d.synthPreset,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Helpers de notación                                                 */
/* ------------------------------------------------------------------ */

const VEL: Record<string, number> = { X: 1, x: 0.8, o: 0.5 };

/** Convierte "X...x...o......." en notas de batería. */
export function pattern(s: string, midi = 60): Note[] {
  const notes: Note[] = [];
  [...s].forEach((c, i) => {
    if (i < 16 && VEL[c] !== undefined) notes.push({ step: i, midi, length: 1, velocity: VEL[c] });
  });
  return notes;
}

/** Nota melódica: paso, MIDI, duración en pasos, velocidad. */
const n = (step: number, midi: number, length = 1, velocity = 0.85): Note => ({ step, midi, length, velocity });

/** Acorde: varias notas en el mismo paso. */
const chord = (step: number, midis: number[], length = 1, velocity = 0.75): Note[] =>
  midis.map((m) => n(step, m, length, velocity));

/* ------------------------------------------------------------------ */
/* Patrones rítmicos                                                   */
/* ------------------------------------------------------------------ */

export interface PatternPreset {
  id: string;
  name: string;
  description: string;
  bpm: number;
  swing: number;
  notes: Partial<Record<InstrumentType, Note[]>>;
  synth: { bass808: string; lead: string };
  /** Ajustes de caída por instrumento de batería. */
  decay?: Partial<Record<InstrumentType, number>>;
}

export const PATTERN_PRESETS: PatternPreset[] = [
  {
    id: 'trap',
    name: 'Trap',
    description: 'Half-time a 140 BPM, hats en semicorcheas y 808 con glide en Do menor.',
    bpm: 140,
    swing: 0,
    notes: {
      kick: pattern('X......x..x.....'),
      snare: pattern('........X.......'),
      clap: pattern('........x.......'),
      chh: pattern('x.x.x.xox.x.xxox'),
      ohh: pattern('......x.........'),
      bass808: [n(0, 48, 6), n(7, 48, 3), n(10, 51, 4, 0.9), n(14, 53, 2)],
      lead: [n(0, 67, 2), n(2, 63, 2), n(4, 65, 1), n(6, 67, 2), n(8, 68, 3), n(11, 67, 1), n(12, 65, 2), n(14, 63, 2)],
    },
    synth: { bass808: '808 Clásico', lead: 'Pluck Campana' },
    decay: { ohh: 0.8, kick: 0.9 },
  },
  {
    id: 'boombap',
    name: 'Boom Bap',
    description: 'Groove de los 90 a 90 BPM con swing, ghost notes y acordes de keys en Re menor.',
    bpm: 90,
    swing: 0.3,
    notes: {
      kick: pattern('X......x.x....x.'),
      snare: pattern('....X.......X..o'),
      clap: pattern('............o...'),
      chh: pattern('X.x.X.x.X.x.X.xo'),
      ohh: pattern('..........x.....'),
      bass808: [n(0, 50, 4), n(7, 53, 2), n(9, 50, 3), n(14, 48, 2)],
      lead: [...chord(0, [62, 65, 69], 3), ...chord(6, [60, 64, 67], 2, 0.6), ...chord(10, [58, 62, 65], 3), ...chord(14, [57, 60, 64], 2, 0.6)],
    },
    synth: { bass808: 'Sub Profundo', lead: 'Keys Suaves' },
    decay: { snare: 1.2, kick: 1.1 },
  },
  {
    id: 'reggaeton',
    name: 'Reggaetón',
    description: 'Dembow clásico a 95 BPM con bajo y melodía en La menor.',
    bpm: 95,
    swing: 0.05,
    notes: {
      kick: pattern('X...X...X...X...'),
      snare: pattern('...X..X....X..X.'),
      clap: pattern('...o..x....o..x.'),
      chh: pattern('xo..xo..xo..xo..'),
      ohh: pattern('..x...x...x...x.'),
      bass808: [n(0, 57, 3), n(3, 57, 3), n(6, 55, 2), n(8, 53, 3), n(11, 53, 3), n(14, 55, 2)],
      lead: [n(0, 69, 1), n(2, 67, 1), n(3, 64, 2), n(6, 67, 2), n(8, 65, 1), n(10, 64, 1), n(11, 62, 2), n(14, 64, 2)],
    },
    synth: { bass808: 'Bajo Cuadrado', lead: 'Cuadrada Retro' },
    decay: { ohh: 0.5, kick: 0.8 },
  },
  {
    id: 'house',
    name: 'House',
    description: 'Four-on-the-floor a 124 BPM, open hats en contratiempo y stabs de acordes.',
    bpm: 124,
    swing: 0.08,
    notes: {
      kick: pattern('X...X...X...X...'),
      snare: pattern('...............o'),
      clap: pattern('....X.......X...'),
      chh: pattern('.o.x.o.x.o.x.o.x'),
      ohh: pattern('..X...X...X...X.'),
      bass808: [n(2, 48, 2), n(6, 48, 1), n(7, 60, 1, 0.7), n(10, 51, 2), n(14, 53, 2)],
      lead: [...chord(3, [60, 63, 67, 70], 1), ...chord(6, [60, 63, 67, 70], 2), ...chord(11, [58, 62, 65, 69], 1), ...chord(14, [58, 62, 65, 69], 2)],
    },
    synth: { bass808: 'Bajo Cuadrado', lead: 'Stab House' },
    decay: { ohh: 0.55, kick: 0.85, clap: 1.2 },
  },
  {
    id: 'praisegod',
    name: 'Praise God',
    description: 'Trap oscuro estilo Donda a 118 BPM en Do# menor, 808 con distorsión y pad atmosférico.',
    bpm: 118,
    swing: 0,
    notes: {
      kick: pattern('X......x..x..o..'),
      snare: pattern('........X.......'),
      clap: pattern('........X.......'),
      chh: [...pattern('x.x.x.x.x.x.....'), n(12, 60, 1, 0.55), n(13, 62, 1, 0.7), n(14, 57, 1, 0.85), n(15, 60, 1, 0.95)],
      ohh: pattern('......o.......x.'),
      bass808: [n(0, 49, 6, 0.95), n(7, 49, 3, 0.85), n(10, 57, 4, 0.9), n(14, 56, 2, 0.85)],
      lead: [...chord(0, [61, 64, 68], 8, 0.65), ...chord(8, [56, 59, 63], 8, 0.65)],
    },
    synth: { bass808: '808 Distorsión', lead: 'Pad Oscuro' },
    decay: { kick: 1.05, snare: 1.1, ohh: 0.65 },
  },
  {
    id: 'init',
    name: 'Init (vacío)',
    description: 'Proyecto en blanco.',
    bpm: 120,
    swing: 0,
    notes: {},
    synth: { bass808: '808 Clásico', lead: 'Pluck Campana' },
  },
];

/** Aplica un patrón a las pistas manteniendo la mezcla (volumen, pan, mute, solo). */
export function applyPatternToTracks(tracks: Track[], preset: PatternPreset): Track[] {
  return tracks.map((t) => {
    const notes = (preset.notes[t.type] ?? []).map((note) => ({ ...note }));
    if (t.type === 'bass808' || t.type === 'lead') {
      const synth = getSynthPreset(preset.synth[t.type]);
      return synth ? { ...t, notes, params: { ...synth.params }, synthPreset: synth.name } : { ...t, notes };
    }
    return { ...t, notes, params: { ...t.params, decayScale: preset.decay?.[t.type] ?? 1 } };
  });
}
