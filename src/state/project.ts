/**
 * Estado del proyecto (reducer puro) + persistencia en localStorage.
 */
import { applyPatternToTracks, createDefaultTracks, getSynthPreset, PATTERN_PRESETS } from '../audio/presets';
import { PIANO_MAX, PIANO_MIN, STEPS, type MasterSettings, type Note, type Project, type SoundParams, type Track } from '../audio/types';

export type Action =
  | { type: 'toggleStep'; trackId: string; step: number; on: boolean }
  | { type: 'addNote'; trackId: string; note: Note }
  | { type: 'removeNote'; trackId: string; step: number; midi: number }
  | { type: 'resizeNote'; trackId: string; step: number; midi: number; length: number }
  | { type: 'moveNote'; trackId: string; from: { step: number; midi: number }; to: { step: number; midi: number } }
  | { type: 'clearTrack'; trackId: string }
  | { type: 'transposeTrack'; trackId: string; semitones: number }
  | { type: 'updateTrack'; trackId: string; patch: Partial<Pick<Track, 'volume' | 'pan' | 'mute' | 'solo'>> }
  | { type: 'updateParams'; trackId: string; patch: Partial<SoundParams> }
  | { type: 'loadSynthPreset'; trackId: string; name: string }
  | { type: 'setBpm'; bpm: number }
  | { type: 'setSwing'; swing: number }
  | { type: 'updateMaster'; patch: Partial<MasterSettings> }
  | { type: 'loadPreset'; presetId: string }
  | { type: 'replace'; project: Project };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const mapTrack = (state: Project, trackId: string, fn: (t: Track) => Track): Project => ({
  ...state,
  tracks: state.tracks.map((t) => (t.id === trackId ? fn(t) : t)),
});

const sortNotes = (notes: Note[]) => [...notes].sort((a, b) => a.step - b.step || a.midi - b.midi);

export function createProject(presetId = 'trap'): Project {
  const preset = PATTERN_PRESETS.find((p) => p.id === presetId) ?? PATTERN_PRESETS[0];
  return {
    bpm: preset.bpm,
    swing: preset.swing,
    master: { volume: 0.8, compressor: true, threshold: -14, ratio: 4 },
    tracks: applyPatternToTracks(createDefaultTracks(), preset),
    presetId: preset.id,
  };
}

export function projectReducer(state: Project, action: Action): Project {
  switch (action.type) {
    case 'toggleStep':
      return mapTrack(state, action.trackId, (t) => {
        const others = t.notes.filter((n) => n.step !== action.step);
        if (!action.on) return { ...t, notes: others };
        if (t.notes.some((n) => n.step === action.step)) return t;
        return { ...t, notes: sortNotes([...others, { step: action.step, midi: t.rootNote, length: 1, velocity: 0.85 }]) };
      });

    case 'addNote':
      return mapTrack(state, action.trackId, (t) => {
        const { note } = action;
        if (note.step < 0 || note.step >= STEPS || note.midi < PIANO_MIN || note.midi > PIANO_MAX) return t;
        // Voces mono: una sola nota por paso.
        const kept = t.notes.filter((n) => !(n.step === note.step && (n.midi === note.midi || t.params.mono)));
        const length = clamp(note.length, 1, STEPS - note.step);
        return { ...t, notes: sortNotes([...kept, { ...note, length }]) };
      });

    case 'removeNote':
      return mapTrack(state, action.trackId, (t) => ({
        ...t,
        notes: t.notes.filter((n) => !(n.step === action.step && n.midi === action.midi)),
      }));

    case 'resizeNote':
      return mapTrack(state, action.trackId, (t) => ({
        ...t,
        notes: t.notes.map((n) =>
          n.step === action.step && n.midi === action.midi ? { ...n, length: clamp(action.length, 1, STEPS - n.step) } : n,
        ),
      }));

    case 'moveNote':
      return mapTrack(state, action.trackId, (t) => {
        const { from, to } = action;
        const note = t.notes.find((n) => n.step === from.step && n.midi === from.midi);
        if (!note) return t;
        const step = clamp(to.step, 0, STEPS - note.length);
        const midi = clamp(to.midi, PIANO_MIN, PIANO_MAX);
        if (step === from.step && midi === from.midi) return t;
        if (t.notes.some((n) => n !== note && n.step === step && n.midi === midi)) return t;
        return {
          ...t,
          notes: sortNotes(t.notes.map((n) => (n === note ? { ...n, step, midi } : n))),
        };
      });

    case 'clearTrack':
      return mapTrack(state, action.trackId, (t) => ({ ...t, notes: [] }));

    case 'transposeTrack':
      return mapTrack(state, action.trackId, (t) => {
        const notes = t.notes.map((n) => ({ ...n, midi: n.midi + action.semitones }));
        if (notes.some((n) => n.midi < PIANO_MIN || n.midi > PIANO_MAX)) return t;
        return { ...t, notes };
      });

    case 'updateTrack':
      return mapTrack(state, action.trackId, (t) => ({ ...t, ...action.patch }));

    case 'updateParams':
      return mapTrack(state, action.trackId, (t) => ({ ...t, params: { ...t.params, ...action.patch } }));

    case 'loadSynthPreset': {
      const preset = getSynthPreset(action.name);
      if (!preset) return state;
      return mapTrack(state, action.trackId, (t) => ({ ...t, params: { ...preset.params }, synthPreset: preset.name }));
    }

    case 'setBpm':
      return { ...state, bpm: clamp(Math.round(action.bpm), 60, 180) };

    case 'setSwing':
      return { ...state, swing: clamp(action.swing, 0, 0.5) };

    case 'updateMaster':
      return { ...state, master: { ...state.master, ...action.patch } };

    case 'loadPreset': {
      const preset = PATTERN_PRESETS.find((p) => p.id === action.presetId);
      if (!preset) return state;
      return {
        ...state,
        bpm: preset.bpm,
        swing: preset.swing,
        presetId: preset.id,
        tracks: applyPatternToTracks(state.tracks, preset),
      };
    }

    case 'replace':
      return action.project;
  }
}

/* ------------------------------------------------------------------ */
/* Persistencia                                                        */
/* ------------------------------------------------------------------ */

const STORAGE_KEY = 'pulse-beatmaker:project:v1';
const LIBRARY_KEY = 'pulse-beatmaker:library:v1';

export interface SavedProject {
  id: string;
  name: string;
  updatedAt: string;
  project: Project;
}

/** Valida y normaliza un proyecto leído de almacenamiento o archivo JSON. */
export function normalizeProject(raw: unknown): Project | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<Project>;
  const defaults = createProject();
  if (!Array.isArray(parsed.tracks) || parsed.tracks.length !== defaults.tracks.length) return null;

  return {
    ...defaults,
    bpm: typeof parsed.bpm === 'number' && Number.isFinite(parsed.bpm) ? clamp(Math.round(parsed.bpm), 60, 180) : defaults.bpm,
    swing: typeof parsed.swing === 'number' && Number.isFinite(parsed.swing) ? clamp(parsed.swing, 0, 0.5) : defaults.swing,
    presetId: typeof parsed.presetId === 'string' ? parsed.presetId : defaults.presetId,
    master: { ...defaults.master, ...(parsed.master && typeof parsed.master === 'object' ? parsed.master : {}) },
    tracks: defaults.tracks.map((d) => {
      const saved = parsed.tracks!.find((t) => t && t.id === d.id);
      if (!saved) return d;
      const notes = Array.isArray(saved.notes)
        ? saved.notes
            .filter(
              (n): n is Note =>
                Boolean(n) &&
                typeof n.step === 'number' &&
                typeof n.midi === 'number' &&
                typeof n.length === 'number' &&
                typeof n.velocity === 'number',
            )
            .map((n) => {
              const step = clamp(Math.round(n.step), 0, STEPS - 1);
              return {
                step,
                midi: clamp(Math.round(n.midi), PIANO_MIN, PIANO_MAX),
                length: clamp(Math.round(n.length), 1, STEPS - step),
                velocity: clamp(n.velocity, 0, 1),
              };
            })
        : d.notes;
      return {
        ...d,
        ...saved,
        volume: typeof saved.volume === 'number' ? clamp(saved.volume, 0, 1) : d.volume,
        pan: typeof saved.pan === 'number' ? clamp(saved.pan, -1, 1) : d.pan,
        mute: Boolean(saved.mute),
        solo: Boolean(saved.solo),
        notes: sortNotes(notes),
        params: { ...d.params, ...(saved.params && typeof saved.params === 'object' ? saved.params : {}) },
      };
    }),
  };
}

export function loadProject(): Project {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const normalized = normalizeProject(JSON.parse(raw));
      if (normalized) return normalized;
    }
  } catch {
    /* almacenamiento corrupto o no disponible */
  }
  return createProject();
}

export function saveProject(project: Project) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
  } catch {
    /* cuota llena o modo privado */
  }
}

export function listSavedProjects(): SavedProject[] {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    const result: SavedProject[] = [];
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const project = normalizeProject((item as SavedProject).project);
      if (!project) continue;
      result.push({
        id: typeof item.id === 'string' ? item.id : String(Date.now()),
        name: typeof item.name === 'string' && item.name.trim() ? item.name.trim() : 'Sin título',
        updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
        project,
      });
    }
    return result;
  } catch {
    return [];
  }
}

function writeSavedProjects(list: SavedProject[]): SavedProject[] {
  try {
    localStorage.setItem(LIBRARY_KEY, JSON.stringify(list));
  } catch {
    /* cuota llena o modo privado */
  }
  return list;
}

export function saveProjectToLibrary(name: string, project: Project, existingId?: string): { list: SavedProject[]; saved: SavedProject } {
  const cleanName = name.trim() || 'Mi beat';
  const current = listSavedProjects();
  const id = existingId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const entry: SavedProject = {
    id,
    name: cleanName,
    updatedAt: new Date().toISOString(),
    project: structuredClone(project),
  };
  const next = [entry, ...current.filter((p) => p.id !== id)];
  return { list: writeSavedProjects(next), saved: entry };
}

export function deleteSavedProject(id: string): SavedProject[] {
  return writeSavedProjects(listSavedProjects().filter((p) => p.id !== id));
}

export function serializeProjectFile(name: string, project: Project): string {
  return JSON.stringify(
    {
      format: 'ma77er-beatmaker',
      version: 1,
      name: name.trim() || 'Mi beat',
      savedAt: new Date().toISOString(),
      project,
    },
    null,
    2,
  );
}

export function parseProjectFile(text: string): { name?: string; project: Project } | null {
  try {
    const parsed = JSON.parse(text) as { name?: unknown; project?: unknown } | Project;
    if (parsed && typeof parsed === 'object' && 'project' in parsed) {
      const project = normalizeProject(parsed.project);
      if (!project) return null;
      return { name: typeof parsed.name === 'string' ? parsed.name : undefined, project };
    }
    const project = normalizeProject(parsed);
    return project ? { project } : null;
  } catch {
    return null;
  }
}
