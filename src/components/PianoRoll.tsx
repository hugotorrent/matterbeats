import { useRef, useState } from 'react';
import { engine } from '../audio/engine';
import { SYNTH_PRESETS } from '../audio/presets';
import { isBlackKey, isSynth, midiToName, PIANO_MAX, PIANO_MIN, STEPS, WAVEFORMS, type Note, type Track } from '../audio/types';
import { useTransport } from '../hooks/useAudio';
import type { Action } from '../state/project';
import { Knob } from './ui/Knob';
import { TrashIcon, WaveIcon } from './ui/icons';

interface PianoRollProps {
  track: Track;
  dispatch: (a: Action) => void;
}

const ROW_H = 15;
const KEYS_W = 54;
const ROWS = PIANO_MAX - PIANO_MIN + 1;
const midis = Array.from({ length: ROWS }, (_, i) => PIANO_MAX - i);

type Drag =
  | { mode: 'create' | 'resize'; step: number; midi: number; length: number }
  | {
      mode: 'move';
      downStep: number;
      downMidi: number;
      origStep: number;
      origMidi: number;
      curStep: number;
      curMidi: number;
      length: number;
      moved: boolean;
    }
  | { mode: 'erase' };

const fmtHz = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)} kHz` : `${Math.round(v)} Hz`);
const fmtSec = (v: number) => (v < 1 ? `${Math.round(v * 1000)} ms` : `${v.toFixed(2)} s`);
const fmtPct = (v: number) => `${Math.round(v * 100)}%`;

/** Mini Piano Roll de 2 octavas (C3–B4) × 16 pasos. */
export function PianoRoll({ track, dispatch }: PianoRollProps) {
  const { playing, step: currentStep } = useTransport();
  const gridRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const lastLength = useRef(track.type === 'bass808' ? 2 : 1);
  const [pressedKey, setPressedKey] = useState<number | null>(null);
  const synth = isSynth(track.type);
  const p = track.params;
  const id = track.id;

  const setParam = (patch: Partial<typeof p>) => dispatch({ type: 'updateParams', trackId: id, patch });

  const locate = (e: React.PointerEvent) => {
    const rect = gridRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const step = Math.min(STEPS - 1, Math.max(0, Math.floor((x / rect.width) * STEPS)));
    const row = Math.min(ROWS - 1, Math.max(0, Math.floor(y / ROW_H)));
    return { x, step, midi: PIANO_MAX - row, rect };
  };

  const noteAt = (step: number, midi: number): Note | undefined =>
    track.notes.find((n) => n.midi === midi && step >= n.step && step < n.step + n.length);

  const preview = (midi: number) => void engine.previewNote(id, midi, Math.max(1, lastLength.current));

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    gridRef.current!.setPointerCapture(e.pointerId);
    const { x, step, midi, rect } = locate(e);
    const hit = noteAt(step, midi);

    if (e.button === 2) {
      if (hit) dispatch({ type: 'removeNote', trackId: id, step: hit.step, midi: hit.midi });
      drag.current = { mode: 'erase' };
      return;
    }
    if (e.button !== 0) return;

    if (hit) {
      const rightEdge = ((hit.step + hit.length) / STEPS) * rect.width;
      if (rightEdge - x < 7) {
        drag.current = { mode: 'resize', step: hit.step, midi: hit.midi, length: hit.length };
      } else {
        drag.current = {
          mode: 'move',
          downStep: step,
          downMidi: midi,
          origStep: hit.step,
          origMidi: hit.midi,
          curStep: hit.step,
          curMidi: hit.midi,
          length: hit.length,
          moved: false,
        };
      }
    } else {
      const length = Math.min(lastLength.current, STEPS - step);
      dispatch({ type: 'addNote', trackId: id, note: { step, midi, length, velocity: 0.85 } });
      preview(midi);
      drag.current = { mode: 'create', step, midi, length };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const grid = gridRef.current;
    if (!grid) return;
    const { x, step, midi, rect } = locate(e);
    const d = drag.current;

    if (!d) {
      // Cursor de redimensionado cerca del borde derecho de una nota.
      const hit = noteAt(step, midi);
      const nearEdge = hit && ((hit.step + hit.length) / STEPS) * rect.width - x < 7;
      grid.style.cursor = nearEdge ? 'ew-resize' : hit ? 'grab' : 'crosshair';
      return;
    }

    if (d.mode === 'erase') {
      const hit = noteAt(step, midi);
      if (hit) dispatch({ type: 'removeNote', trackId: id, step: hit.step, midi: hit.midi });
    } else if (d.mode === 'create' || d.mode === 'resize') {
      const length = Math.max(1, Math.min(STEPS - d.step, step - d.step + 1));
      if (length !== d.length) {
        d.length = length;
        lastLength.current = length;
        dispatch({ type: 'resizeNote', trackId: id, step: d.step, midi: d.midi, length });
      }
    } else if (d.mode === 'move') {
      const newStep = Math.max(0, Math.min(STEPS - d.length, d.origStep + (step - d.downStep)));
      const newMidi = Math.max(PIANO_MIN, Math.min(PIANO_MAX, d.origMidi + (midi - d.downMidi)));
      if (newStep === d.curStep && newMidi === d.curMidi) return;
      const collision = track.notes.some(
        (n) => n.step === newStep && n.midi === newMidi && !(n.step === d.curStep && n.midi === d.curMidi),
      );
      if (collision) return;
      dispatch({ type: 'moveNote', trackId: id, from: { step: d.curStep, midi: d.curMidi }, to: { step: newStep, midi: newMidi } });
      if (newMidi !== d.curMidi) preview(newMidi);
      d.curStep = newStep;
      d.curMidi = newMidi;
      d.moved = true;
      grid.style.cursor = 'grabbing';
    }
  };

  const onPointerUp = () => {
    const d = drag.current;
    if (d?.mode === 'move' && !d.moved) {
      // Clic simple sobre una nota → borrarla.
      dispatch({ type: 'removeNote', trackId: id, step: d.origStep, midi: d.origMidi });
    } else if (d?.mode === 'move') {
      lastLength.current = d.length;
    }
    drag.current = null;
  };

  const synthPresets = SYNTH_PRESETS.filter((sp) => sp.target === track.type);

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Barra de herramientas */}
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-black/60 bg-daw-800/60 px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm border border-black" style={{ background: track.color }} />
          <span className="text-[13px] font-bold text-daw-100">{track.name}</span>
          <span className="rounded bg-daw-950 px-1.5 py-0.5 font-mono text-[9px] text-daw-400">{track.notes.length} notas</span>
        </div>

        {synth && (
          <>
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-bold tracking-widest text-daw-400 uppercase">Preset</span>
              <select
                className="daw-input w-[136px]"
                value={track.synthPreset ?? ''}
                onChange={(e) => {
                  dispatch({ type: 'loadSynthPreset', trackId: id, name: e.target.value });
                  e.currentTarget.blur();
                }}
              >
                {!synthPresets.some((sp) => sp.name === track.synthPreset) && <option value="">— Personalizado —</option>}
                {synthPresets.map((sp) => (
                  <option key={sp.name} value={sp.name}>
                    {sp.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-bold tracking-widest text-daw-400 uppercase">Forma de onda</span>
              <div className="flex overflow-hidden rounded border border-black">
                {WAVEFORMS.map((w) => (
                  <button
                    key={w}
                    title={w}
                    onClick={() => setParam({ waveform: w })}
                    className={`flex h-[26px] w-9 items-center justify-center border-r border-black last:border-r-0 ${
                      p.waveform === w ? 'bg-accent text-black' : 'bg-daw-700 text-daw-300 hover:bg-daw-600 hover:text-white'
                    }`}
                  >
                    <WaveIcon wave={w} size={17} />
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        <div className="flex items-end gap-2.5">
          <Knob label="Cutoff" size={30} log value={p.cutoff} min={60} max={18000} defaultValue={18000} onChange={(cutoff) => setParam({ cutoff })} format={fmtHz} color="#38bdf8" />
          <Knob label="Reso" size={30} value={p.resonance} min={0.1} max={18} defaultValue={0.7} onChange={(resonance) => setParam({ resonance })} format={(v) => `Q ${v.toFixed(1)}`} color="#38bdf8" />
          {synth ? (
            <>
              <div className="h-8 w-px bg-black/50" />
              <Knob label="Atk" size={30} log value={Math.max(0.001, p.attack)} min={0.001} max={2} defaultValue={0.002} onChange={(attack) => setParam({ attack })} format={fmtSec} />
              <Knob label="Dec" size={30} log value={Math.max(0.01, p.decay)} min={0.01} max={3} defaultValue={0.3} onChange={(decay) => setParam({ decay })} format={fmtSec} />
              <Knob label="Sus" size={30} value={p.sustain} min={0} max={1} defaultValue={0.6} onChange={(sustain) => setParam({ sustain })} format={fmtPct} />
              <Knob label="Rel" size={30} log value={Math.max(0.01, p.release)} min={0.01} max={3} defaultValue={0.2} onChange={(release) => setParam({ release })} format={fmtSec} />
              <div className="h-8 w-px bg-black/50" />
              <Knob label="Detune" size={30} value={p.detune} min={0} max={50} defaultValue={0} onChange={(detune) => setParam({ detune })} format={(v) => `${v.toFixed(0)} ct`} color="#a78bfa" />
              <Knob label="Drive" size={30} value={p.drive} min={0} max={1} defaultValue={0} onChange={(drive) => setParam({ drive })} format={fmtPct} color="#f87171" />
              {p.mono && (
                <Knob label="Glide" size={30} value={p.glide} min={0} max={0.3} defaultValue={0.06} onChange={(glide) => setParam({ glide })} format={fmtSec} color="#a78bfa" />
              )}
            </>
          ) : (
            <Knob label="Decay" size={30} value={p.decayScale} min={0.25} max={2.5} defaultValue={1} onChange={(decayScale) => setParam({ decayScale })} format={(v) => `×${v.toFixed(2)}`} />
          )}
        </div>

        <div className="ml-auto flex items-center gap-1">
          <span className="mr-1 text-[9px] font-bold tracking-widest text-daw-400 uppercase">Transponer</span>
          {[-12, -1, 1, 12].map((s) => (
            <button
              key={s}
              className="daw-btn w-9 px-0 font-mono"
              title={`Transponer ${s > 0 ? '+' : ''}${s} semitonos`}
              onClick={() => dispatch({ type: 'transposeTrack', trackId: id, semitones: s })}
            >
              {s > 0 ? `+${s}` : s}
            </button>
          ))}
          <button className="daw-btn ml-2 text-mute" title="Borrar todas las notas" onClick={() => dispatch({ type: 'clearTrack', trackId: id })}>
            <TrashIcon size={13} /> Limpiar
          </button>
        </div>
      </div>

      {!synth && (
        <div className="shrink-0 bg-daw-900/70 px-3 py-1 text-[10px] text-daw-400">
          Instrumento de batería: la altura de cada nota afina el golpe (C4 = tono original). Clic = agregar/borrar · arrastrar = mover · borde derecho = duración.
        </div>
      )}

      {/* Rejilla */}
      <div className="min-h-0 flex-1 overflow-auto">
        <div className="flex min-w-[640px]">
          {/* Teclado */}
          <div className="sticky left-0 z-10 shrink-0 border-r border-black bg-daw-900" style={{ width: KEYS_W }}>
            <div className="h-5 border-b border-black bg-daw-850" />
            {midis.map((m) => {
              const black = isBlackKey(m);
              const pressed = pressedKey === m;
              return (
                <div
                  key={m}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setPressedKey(m);
                    preview(m);
                  }}
                  onPointerUp={() => setPressedKey(null)}
                  onPointerLeave={() => setPressedKey(null)}
                  className={`relative flex cursor-pointer items-center justify-end border-b pr-1 font-mono text-[8.5px] font-bold ${
                    black ? 'border-black bg-[#1a1d21] text-daw-400' : 'border-[#9aa3ab] bg-gradient-to-r from-[#c9d0d6] to-[#eef1f4] text-[#38404a]'
                  } ${pressed ? '!bg-accent !text-black' : ''}`}
                  style={{ height: ROW_H }}
                >
                  {black && <span className="absolute inset-y-0 right-0 w-[30%] bg-gradient-to-r from-transparent to-[#cfd5da]/90" />}
                  <span className="relative">{m % 12 === 0 || pressed ? midiToName(m) : ''}</span>
                </div>
              );
            })}
          </div>

          {/* Área de notas */}
          <div className="relative min-w-0 flex-1">
            {/* Regla de pasos */}
            <div className="sticky top-0 z-10 flex h-5 border-b border-black bg-daw-850">
              {Array.from({ length: STEPS }, (_, s) => (
                <div
                  key={s}
                  className={`flex flex-1 items-center pl-1 font-mono text-[9px] ${s % 4 === 0 ? 'border-l border-daw-500 font-bold text-daw-200' : 'border-l border-daw-700 text-daw-500'} ${
                    playing && currentStep === s ? 'bg-led/20 text-led' : ''
                  }`}
                >
                  {s % 4 === 0 ? `${s / 4 + 1}` : `${(s % 4) + 1}`}
                </div>
              ))}
            </div>

            <div
              ref={gridRef}
              className="relative touch-none"
              style={{ height: ROWS * ROW_H, cursor: 'crosshair' }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onContextMenu={(e) => e.preventDefault()}
            >
              {/* Filas */}
              {midis.map((m, row) => (
                <div
                  key={m}
                  className={`absolute inset-x-0 border-b ${isBlackKey(m) ? 'bg-[#20262c]' : 'bg-[#2a3138]'} ${m % 12 === 0 ? 'border-[#11151a]' : 'border-[#1c2227]'}`}
                  style={{ top: row * ROW_H, height: ROW_H }}
                />
              ))}
              {/* Columnas */}
              {Array.from({ length: STEPS }, (_, s) => (
                <div
                  key={s}
                  className={`pointer-events-none absolute inset-y-0 ${s % 4 === 0 ? 'border-l border-[#56616c]' : 'border-l border-[#363e46]'} ${
                    Math.floor(s / 4) % 2 === 1 ? 'bg-black/[0.08]' : ''
                  }`}
                  style={{ left: `${(s / STEPS) * 100}%`, width: `${100 / STEPS}%` }}
                />
              ))}
              {/* Playhead */}
              {playing && currentStep >= 0 && (
                <div
                  className="pointer-events-none absolute inset-y-0 bg-led/10 shadow-[inset_2px_0_0_rgba(125,255,106,0.8)]"
                  style={{ left: `${(currentStep / STEPS) * 100}%`, width: `${100 / STEPS}%` }}
                />
              )}
              {/* Notas */}
              {track.notes.map((n) => {
                const row = PIANO_MAX - n.midi;
                if (row < 0 || row >= ROWS) return null;
                const isPlaying = playing && currentStep >= n.step && currentStep < n.step + n.length;
                return (
                  <div
                    key={`${n.step}-${n.midi}`}
                    className="pointer-events-none absolute overflow-hidden rounded-[3px] border border-black/80"
                    style={{
                      left: `calc(${(n.step / STEPS) * 100}% + 1px)`,
                      width: `calc(${(n.length / STEPS) * 100}% - 2px)`,
                      top: row * ROW_H + 1,
                      height: ROW_H - 1,
                      background: `linear-gradient(180deg, color-mix(in srgb, ${track.color} 100%, white 30%), ${track.color})`,
                      opacity: 0.55 + n.velocity * 0.45,
                      boxShadow: isPlaying ? `0 0 10px ${track.color}` : 'inset 0 1px 0 rgba(255,255,255,0.35)',
                      filter: isPlaying ? 'brightness(1.3)' : undefined,
                    }}
                  >
                    <span className="absolute inset-y-0 left-1 flex items-center font-mono text-[8.5px] leading-none font-bold text-black/75">
                      {midiToName(n.midi)}
                    </span>
                    <span className="absolute inset-y-0.5 right-0.5 w-0.5 rounded bg-black/30" />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
