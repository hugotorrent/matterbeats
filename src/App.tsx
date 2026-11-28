import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { engine, type AudioExportFormat } from './audio/engine';
import { PATTERN_PRESETS } from './audio/presets';
import { ChannelRack } from './components/ChannelRack';
import { Mixer } from './components/Mixer';
import { PianoRoll } from './components/PianoRoll';
import { ProjectsModal } from './components/ProjectsModal';
import { TransportBar } from './components/TransportBar';
import { ChevronIcon, MixerIcon, PianoIcon } from './components/ui/icons';
import { useTransport } from './hooks/useAudio';
import { loadProject, projectReducer, saveProject, saveProjectToLibrary, type Action } from './state/project';

type BottomTab = 'piano' | 'mixer';

const ACTIVE_META_KEY = 'pulse-beatmaker:active-meta:v1';

interface ActiveMeta {
  id: string | null;
  name: string;
}

const loadActiveMeta = (presetId: string): ActiveMeta => {
  try {
    const raw = localStorage.getItem(ACTIVE_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ActiveMeta>;
      if (typeof parsed.name === 'string' && parsed.name.trim()) {
        return { id: typeof parsed.id === 'string' ? parsed.id : null, name: parsed.name };
      }
    }
  } catch {
    /* ignorar */
  }
  return { id: null, name: PATTERN_PRESETS.find((p) => p.id === presetId)?.name ?? 'Mi beat' };
};

const SHORTCUTS: [string, string][] = [
  ['Espacio', 'Play / Pausa'],
  ['Shift + Espacio', 'Stop (vuelve al paso 1)'],
  ['Ctrl + S', 'Guardar / abrir proyectos'],
  ['↑ / ↓', 'BPM ±1 (Shift: ±5)'],
  ['← / →', 'Swing ±1%'],
  ['1 – 7', 'Abrir el Piano Roll del canal'],
  ['P', 'Mostrar Piano Roll'],
  ['X', 'Mostrar Mixer'],
  ['Esc', 'Ocultar panel inferior / cerrar ventanas'],
];

const isTextTarget = (el: EventTarget | null) => {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true;
  if (el instanceof HTMLInputElement) return el.type !== 'range' && el.type !== 'checkbox' && el.type !== 'button';
  return false;
};

export default function App() {
  const [project, dispatch] = useReducer(projectReducer, undefined, loadProject);
  const [selectedTrackId, setSelectedTrackId] = useState<string>('lead');
  const [tab, setTab] = useState<BottomTab | null>('piano');
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [showProjects, setShowProjects] = useState(false);
  const [activeMeta, setActiveMeta] = useState<ActiveMeta>(() => loadActiveMeta(project.presetId));
  const { playing } = useTransport();

  const projectRef = useRef(project);
  projectRef.current = project;
  const activeMetaRef = useRef(activeMeta);
  activeMetaRef.current = activeMeta;

  // El motor siempre lee el estado más reciente (sin reiniciar la reproducción).
  useEffect(() => {
    engine.setProject(project);
    const id = setTimeout(() => saveProject(project), 300);
    return () => clearTimeout(id);
  }, [project]);

  useEffect(() => {
    try {
      localStorage.setItem(ACTIVE_META_KEY, JSON.stringify(activeMeta));
    } catch {
      /* ignorar */
    }
  }, [activeMeta]);

  const handleDispatch = useCallback((action: Action) => {
    dispatch(action);
    if (action.type === 'loadPreset') {
      const p = PATTERN_PRESETS.find((x) => x.id === action.presetId);
      setActiveMeta({ id: null, name: p?.name ?? 'Mi beat' });
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const openPianoRoll = useCallback((trackId: string) => {
    setSelectedTrackId(trackId);
    setTab('piano');
  }, []);

  const handleExport = useCallback(async (format: AudioExportFormat, loops: number) => {
    setExporting(true);
    try {
      const p = projectRef.current;
      const blob = await engine.exportAudio(p, format, loops);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const name = PATTERN_PRESETS.find((x) => x.id === p.presetId)?.id ?? 'beat';
      a.href = url;
      a.download = `ma77er-${name}-${p.bpm}bpm-${loops}x.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      const sizeText = blob.size >= 1024 * 1024 ? `${(blob.size / 1024 / 1024).toFixed(2)} MB` : `${Math.round(blob.size / 1024)} KB`;
      const extra = format === 'mp3' ? ' (listo para WhatsApp)' : '';
      setToast(`${format.toUpperCase()} exportado${extra} · ${loops} ${loops === 1 ? 'loop' : 'loops'}, ${sizeText}`);
    } catch (err) {
      console.error(err);
      setToast(`Error al renderizar el ${format.toUpperCase()}`);
    } finally {
      setExporting(false);
    }
  }, []);

  // Atajos de teclado globales
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.code === 'KeyS') {
        e.preventDefault();
        if (activeMetaRef.current.id) {
          const { saved } = saveProjectToLibrary(activeMetaRef.current.name, projectRef.current, activeMetaRef.current.id);
          setToast(`Proyecto guardado: "${saved.name}"`);
        } else {
          setShowProjects(true);
        }
        return;
      }
      if (isTextTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      const p = projectRef.current;
      switch (e.code) {
        case 'Space':
          e.preventDefault();
          if (e.repeat) return;
          if (e.shiftKey) engine.stop();
          else engine.toggle();
          return;
        case 'ArrowUp':
        case 'ArrowDown': {
          e.preventDefault();
          const delta = (e.code === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1);
          dispatch({ type: 'setBpm', bpm: p.bpm + delta });
          return;
        }
        case 'ArrowLeft':
        case 'ArrowRight': {
          e.preventDefault();
          dispatch({ type: 'setSwing', swing: p.swing + (e.code === 'ArrowRight' ? 0.01 : -0.01) });
          return;
        }
        case 'Escape':
          if (showProjects) setShowProjects(false);
          else if (showHelp) setShowHelp(false);
          else setTab(null);
          return;
        case 'KeyP':
          setTab('piano');
          return;
        case 'KeyX':
          setTab('mixer');
          return;
      }
      if (/^Digit[1-7]$/.test(e.code)) {
        const idx = Number(e.code.slice(5)) - 1;
        const track = p.tracks[idx];
        if (track) openPianoRoll(track.id);
      }
    };
    // Evita que la barra espaciadora "clickee" el botón con foco al soltarla.
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTextTarget(e.target)) e.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [openPianoRoll, showHelp, showProjects]);

  const selectedTrack = project.tracks.find((t) => t.id === selectedTrackId) ?? project.tracks[0];
  const preset = PATTERN_PRESETS.find((p) => p.id === project.presetId);

  return (
    <div className="flex h-full flex-col gap-2 bg-[radial-gradient(ellipse_at_top,#1d242b_0%,#0f1215_70%)] p-2">
      <TransportBar
        project={project}
        dispatch={handleDispatch}
        onExport={handleExport}
        exporting={exporting}
        onOpenProjects={() => setShowProjects(true)}
        onToggleHelp={() => setShowHelp((s) => !s)}
      />

      <ChannelRack tracks={project.tracks} dispatch={handleDispatch} selectedTrackId={tab === 'piano' ? selectedTrack.id : null} onOpenPianoRoll={openPianoRoll} />

      {/* Panel inferior: Piano Roll / Mixer */}
      <section className={`daw-panel flex min-h-0 flex-col overflow-hidden ${tab ? 'flex-1' : 'shrink-0'}`}>
        <div className="daw-titlebar flex h-8 shrink-0 items-center gap-1 px-2">
          <button
            onClick={() => setTab(tab === 'piano' ? null : 'piano')}
            className={`flex h-6 items-center gap-1.5 rounded px-2.5 text-[11px] font-bold ${
              tab === 'piano' ? 'bg-daw-600 text-white shadow-[inset_0_-2px_0_var(--color-accent)]' : 'text-daw-300 hover:bg-daw-700'
            }`}
          >
            <PianoIcon size={13} /> Piano Roll
            <span className="font-normal text-daw-400">· {selectedTrack.name}</span>
          </button>
          <button
            onClick={() => setTab(tab === 'mixer' ? null : 'mixer')}
            className={`flex h-6 items-center gap-1.5 rounded px-2.5 text-[11px] font-bold ${
              tab === 'mixer' ? 'bg-daw-600 text-white shadow-[inset_0_-2px_0_var(--color-accent)]' : 'text-daw-300 hover:bg-daw-700'
            }`}
          >
            <MixerIcon size={13} /> Mixer
          </button>
          {tab === 'piano' && (
            <div className="ml-3 flex items-center gap-1">
              {project.tracks.map((t, i) => (
                <button
                  key={t.id}
                  onClick={() => setSelectedTrackId(t.id)}
                  title={`${t.name} (${i + 1})`}
                  className={`h-5 rounded-sm border px-1.5 text-[9.5px] font-semibold ${
                    t.id === selectedTrack.id ? 'border-white/40 text-black' : 'border-black text-daw-300 hover:text-white'
                  }`}
                  style={{ background: t.id === selectedTrack.id ? t.color : '#2a3138' }}
                >
                  {t.name}
                </button>
              ))}
            </div>
          )}
          <button className="ml-auto flex h-6 w-6 items-center justify-center rounded text-daw-300 hover:bg-daw-700" onClick={() => setTab(tab ? null : 'piano')} title={tab ? 'Ocultar panel (Esc)' : 'Mostrar panel'}>
            <ChevronIcon size={14} up={!tab} />
          </button>
        </div>
        {tab && (
          <div className="min-h-0 flex-1">
            {tab === 'piano' ? (
              <PianoRoll key={selectedTrack.id} track={selectedTrack} dispatch={handleDispatch} />
            ) : (
              <Mixer tracks={project.tracks} master={project.master} dispatch={handleDispatch} selectedTrackId={selectedTrack.id} onSelectTrack={openPianoRoll} />
            )}
          </div>
        )}
      </section>

      {/* Barra de estado */}
      <footer className="flex h-5 shrink-0 items-center gap-3 px-1 font-mono text-[10px] text-daw-500">
        <span className={playing ? 'text-led' : ''}>{playing ? '● PLAY' : '■ STOP'}</span>
        <span>
          {activeMeta.id ? `★ ${activeMeta.name}` : (preset?.name ?? 'Personalizado')} · {project.bpm} BPM · swing {Math.round(project.swing * 100)}%
        </span>
        <span className="hidden truncate md:inline">{preset?.description}</span>
        <span className="ml-auto hidden lg:inline">Web Audio · reloj en Web Worker · lookahead 120 ms · síntesis procedural</span>
        <span>{engine.context ? `${(engine.context.sampleRate / 1000).toFixed(1)} kHz` : 'audio inactivo — pulsa Play'}</span>
      </footer>

      {toast && (
        <div className="fixed right-4 bottom-8 z-50 rounded border border-accent/50 bg-daw-800 px-3 py-2 text-[11px] text-daw-100 shadow-xl">{toast}</div>
      )}

      {showProjects && (
        <ProjectsModal
          project={project}
          activeId={activeMeta.id}
          activeName={activeMeta.name}
          onClose={() => setShowProjects(false)}
          onLoadProject={(loaded, meta) => {
            dispatch({ type: 'replace', project: loaded });
            setActiveMeta(meta);
          }}
          onSaved={(meta) => setActiveMeta(meta)}
          onNotify={setToast}
        />
      )}

      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px]" onClick={() => setShowHelp(false)}>
          <div className="daw-panel w-[380px] overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="daw-titlebar flex h-8 items-center px-3 text-[11px] font-bold tracking-wider text-daw-100 uppercase">Atajos de teclado</div>
            <div className="flex flex-col gap-1.5 p-3">
              {SHORTCUTS.map(([k, d]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <kbd className="rounded border border-black bg-daw-700 px-1.5 py-0.5 font-mono text-[10px] text-daw-100 shadow-[inset_0_-2px_0_rgba(0,0,0,0.4)]">{k}</kbd>
                  <span className="text-daw-300">{d}</span>
                </div>
              ))}
              <div className="mt-2 border-t border-black/50 pt-2 text-[10.5px] leading-relaxed text-daw-400">
                <b className="text-daw-200">Perillas:</b> arrastrar vertical · Shift = ajuste fino · rueda · doble clic = valor por defecto.
                <br />
                <b className="text-daw-200">Piano Roll:</b> clic = nota · arrastrar = mover · borde derecho = duración · clic derecho = borrar.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
