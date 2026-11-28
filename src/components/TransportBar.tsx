import { useRef, useState } from 'react';
import { engine, type AudioExportFormat } from '../audio/engine';
import { PATTERN_PRESETS } from '../audio/presets';
import { faderToGain, gainToDb, type Project } from '../audio/types';
import { useTransport } from '../hooks/useAudio';
import type { Action } from '../state/project';
import { LevelMeter } from './ui/LevelMeter';
import { DownloadIcon, FolderIcon, KeyboardIcon, PauseIcon, PlayIcon, StopIcon } from './ui/icons';
import { Visualizer } from './Visualizer';

interface TransportBarProps {
  project: Project;
  dispatch: (a: Action) => void;
  onExport: (format: AudioExportFormat, loops: number) => void;
  exporting: boolean;
  onOpenProjects: () => void;
  onToggleHelp: () => void;
}

const fmtDb = (db: number) => (db === -Infinity ? '-∞' : `${db > 0 ? '+' : ''}${db.toFixed(1)}`);

/** Display numérico arrastrable (estilo LCD de FL Studio). */
function DragNumber({
  value,
  min,
  max,
  onChange,
  width = 64,
  title,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  width?: number;
  title?: string;
}) {
  const drag = useRef<{ y: number; v: number } | null>(null);
  return (
    <div
      title={title}
      className="lcd flex h-[30px] cursor-ns-resize touch-none items-center justify-center text-[17px] font-bold tabular-nums"
      style={{ width }}
      onPointerDown={(e) => {
        e.preventDefault();
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        drag.current = { y: e.clientY, v: value };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const sens = e.shiftKey ? 12 : 3;
        const v = drag.current.v + (drag.current.y - e.clientY) / sens;
        onChange(Math.round(Math.min(max, Math.max(min, v))));
      }}
      onPointerUp={() => (drag.current = null)}
      onWheel={(e) => onChange(Math.min(max, Math.max(min, value + (e.deltaY < 0 ? 1 : -1))))}
    >
      {value.toFixed(0)}
    </div>
  );
}

function Range({
  value,
  min,
  max,
  step,
  onChange,
  width = 90,
  title,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  width?: number;
  title?: string;
}) {
  const fill = ((value - min) / (max - min)) * 100;
  return (
    <input
      type="range"
      className="daw-range"
      title={title}
      min={min}
      max={max}
      step={step}
      value={value}
      style={{ width, ['--fill' as string]: `${fill}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

const Label = ({ children }: { children: React.ReactNode }) => (
  <span className="text-[9px] font-bold tracking-[0.12em] text-daw-400 uppercase">{children}</span>
);

const Divider = () => <div className="h-10 w-px bg-black/60 shadow-[1px_0_0_rgba(255,255,255,0.04)]" />;

export function TransportBar({ project, dispatch, onExport, exporting, onOpenProjects, onToggleHelp }: TransportBarProps) {
  const { playing, step } = useTransport();
  const [loops, setLoops] = useState(2);
  const beat = step >= 0 ? Math.floor(step / 4) + 1 : 1;
  const sub = step >= 0 ? (step % 4) + 1 : 1;
  const masterDb = gainToDb(faderToGain(project.master.volume));
  const preset = PATTERN_PRESETS.find((p) => p.id === project.presetId);

  return (
    <header className="daw-panel flex shrink-0 flex-wrap items-center gap-3 px-3 py-2">
      {/* Logo */}
      <div className="flex items-center gap-2 pr-1">
        <div className="flex h-8 items-end gap-[3px] rounded-md bg-daw-950 px-2 py-1.5 shadow-[inset_0_1px_3px_rgba(0,0,0,0.8)]">
          {[5, 12, 18, 9, 4].map((h, i) => (
            <span
              key={i}
              className={`w-[3px] rounded-sm bg-accent transition-all duration-100 ${playing ? 'opacity-100' : 'opacity-70'}`}
              style={{ height: playing && step >= 0 ? Math.max(3, ((h + step * 7 * (i + 1)) % 18) + 2) : h }}
            />
          ))}
        </div>
        <div className="leading-none">
          <div className="text-[15px] font-black tracking-[0.2em] text-daw-100">MA77ER</div>
          <div className="text-[9px] tracking-[0.18em] text-daw-400">BEATMAKER</div>
        </div>
      </div>

      <Divider />

      {/* Transporte */}
      <div className="flex items-center gap-1.5">
        <button
          className={`daw-btn h-[30px] w-10 ${playing ? 'text-led shadow-[0_0_10px_rgba(125,255,106,0.35)]' : ''}`}
          onClick={() => engine.toggle()}
          title="Play / Pausa (Espacio)"
        >
          {playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
        </button>
        <button className="daw-btn h-[30px] w-10" onClick={() => engine.stop()} title="Stop (Shift + Espacio)">
          <StopIcon size={15} />
        </button>
      </div>

      {/* Posición */}
      <div className="flex flex-col items-center gap-0.5">
        <div className="lcd flex h-[30px] w-[86px] items-center justify-center gap-0.5 text-[15px] font-bold tabular-nums">
          <span>1</span>
          <span className="opacity-50">:</span>
          <span>{beat}</span>
          <span className="opacity-50">:</span>
          <span>{sub}</span>
        </div>
      </div>

      <Divider />

      {/* Tempo */}
      <div className="flex items-center gap-2">
        <div className="flex flex-col items-center gap-0.5">
          <Label>BPM</Label>
          <div className="flex items-center gap-1">
            <button className="daw-btn h-[30px] w-5 px-0" onClick={() => dispatch({ type: 'setBpm', bpm: project.bpm - 1 })}>
              −
            </button>
            <DragNumber
              value={project.bpm}
              min={60}
              max={180}
              onChange={(bpm) => dispatch({ type: 'setBpm', bpm })}
              title="Tempo: arrastrar verticalmente o rueda (60–180 BPM)"
            />
            <button className="daw-btn h-[30px] w-5 px-0" onClick={() => dispatch({ type: 'setBpm', bpm: project.bpm + 1 })}>
              +
            </button>
          </div>
        </div>
        <div className="flex flex-col gap-0.5">
          <div className="flex justify-between">
            <Label>Tempo</Label>
          </div>
          <Range value={project.bpm} min={60} max={180} step={1} onChange={(bpm) => dispatch({ type: 'setBpm', bpm })} width={92} title="Tempo" />
        </div>
        <div className="flex flex-col gap-0.5">
          <div className="flex justify-between">
            <Label>Swing</Label>
            <span className="font-mono text-[10px] text-accent">{Math.round(project.swing * 100)}%</span>
          </div>
          <Range
            value={project.swing}
            min={0}
            max={0.5}
            step={0.01}
            onChange={(swing) => dispatch({ type: 'setSwing', swing })}
            width={92}
            title="Swing (0–50%): retrasa las semicorcheas pares"
          />
        </div>
      </div>

      <Divider />

      {/* Presets */}
      <div className="flex flex-col gap-0.5">
        <Label>Patrón</Label>
        <select
          className="daw-input w-[130px]"
          value={project.presetId}
          title={preset?.description}
          onChange={(e) => {
            dispatch({ type: 'loadPreset', presetId: e.target.value });
            e.currentTarget.blur();
          }}
        >
          {PATTERN_PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.bpm}
            </option>
          ))}
        </select>
      </div>

      <Divider />

      {/* Master */}
      <div className="flex flex-col gap-0.5">
        <div className="flex justify-between gap-2">
          <Label>Master</Label>
          <span className="font-mono text-[10px] text-accent">{fmtDb(masterDb)} dB</span>
        </div>
        <Range
          value={project.master.volume}
          min={0}
          max={1}
          step={0.005}
          onChange={(volume) => dispatch({ type: 'updateMaster', patch: { volume } })}
          width={96}
          title="Volumen master (doble clic en el fader del mixer para 0 dB)"
        />
      </div>

      {/* Visualización */}
      <div className="flex items-center gap-2">
        <Visualizer width={170} height={38} />
        <div className="flex flex-col gap-1">
          <LevelMeter
            orientation="horizontal"
            width={120}
            height={13}
            getAnalysers={() => {
              const a = engine.getMasterAnalysers();
              return [a?.left ?? null, a?.right ?? null];
            }}
          />
          <div className="flex justify-between font-mono text-[8px] text-daw-500">
            <span>-60</span>
            <span>-24</span>
            <span>-12</span>
            <span>0dB</span>
          </div>
        </div>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <div className="flex flex-col gap-0.5">
          <Label>Proyecto</Label>
          <button className="daw-btn" onClick={onOpenProjects} title="Guardar o abrir proyecto (Ctrl + S)">
            <FolderIcon size={13} />
            Guardar / Abrir
          </button>
        </div>
        <div className="flex flex-col gap-0.5">
          <Label>Exportar</Label>
          <div className="flex items-center gap-1">
            <select className="daw-input w-[74px]" value={loops} onChange={(e) => setLoops(Number(e.target.value))} title="Cantidad de repeticiones del loop">
              {[1, 2, 4, 8].map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'loop' : 'loops'}
                </option>
              ))}
            </select>
            <button
              className="daw-btn text-led"
              disabled={exporting}
              onClick={() => onExport('mp3', loops)}
              title="Exportar a MP3 192 kbps (ideal para enviar por WhatsApp)"
            >
              <DownloadIcon size={13} />
              {exporting ? '…' : '.MP3'}
            </button>
            <button
              className="daw-btn text-accent"
              disabled={exporting}
              onClick={() => onExport('wav', loops)}
              title="Renderizar offline a WAV 44.1 kHz / 16-bit (máxima calidad)"
            >
              <DownloadIcon size={13} />
              {exporting ? '…' : '.WAV'}
            </button>
          </div>
        </div>
        <button className="daw-btn mt-3.5 w-8 px-0" onClick={onToggleHelp} title="Atajos de teclado">
          <KeyboardIcon size={15} />
        </button>
      </div>
    </header>
  );
}
