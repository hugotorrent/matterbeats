import { useRef } from 'react';
import { engine } from '../audio/engine';
import { faderToGain, gainToDb, type MasterSettings, type Track } from '../audio/types';
import { useAnimationFrame } from '../hooks/useAudio';
import type { Action } from '../state/project';
import { Fader } from './ui/Fader';
import { Knob } from './ui/Knob';
import { LevelMeter } from './ui/LevelMeter';

interface MixerProps {
  tracks: Track[];
  master: MasterSettings;
  dispatch: (a: Action) => void;
  selectedTrackId: string | null;
  onSelectTrack: (id: string) => void;
}

const fmtDb = (fader: number) => {
  const db = gainToDb(faderToGain(fader));
  return db === -Infinity ? '-∞' : `${db > 0 ? '+' : ''}${db.toFixed(1)}`;
};

const fmtPan = (v: number) => (Math.abs(v) < 0.01 ? 'C' : v < 0 ? `${Math.round(-v * 100)}L` : `${Math.round(v * 100)}R`);

const FADER_H = 150;

function ChannelStripView({
  track,
  index,
  anySolo,
  selected,
  dispatch,
  onSelect,
}: {
  track: Track;
  index: number;
  anySolo: boolean;
  selected: boolean;
  dispatch: (a: Action) => void;
  onSelect: () => void;
}) {
  const silenced = track.mute || (anySolo && !track.solo);
  const update = (patch: Partial<Pick<Track, 'volume' | 'pan' | 'mute' | 'solo'>>) =>
    dispatch({ type: 'updateTrack', trackId: track.id, patch });

  return (
    <div
      className={`flex w-[78px] shrink-0 flex-col items-center gap-2 rounded border px-1.5 py-2 ${
        selected ? 'border-accent/60 bg-daw-700/70' : 'border-black/70 bg-daw-800'
      }`}
    >
      <button onClick={onSelect} className="flex w-full flex-col items-center gap-1" title="Abrir en el Piano Roll">
        <span className="font-mono text-[9px] text-daw-500">{String(index + 1).padStart(2, '0')}</span>
        <span className="h-1 w-full rounded" style={{ background: track.color, boxShadow: `0 0 6px ${track.color}` }} />
        <span className={`w-full truncate text-center text-[10px] font-semibold ${silenced ? 'text-daw-500' : 'text-daw-100'}`}>{track.name}</span>
      </button>

      <Knob size={30} value={track.pan} min={-1} max={1} defaultValue={0} bipolar color="#7dd3fc" onChange={(pan) => update({ pan })} format={fmtPan} label={fmtPan(track.pan)} title="Panorama" />

      <div className="flex items-stretch gap-1.5">
        <LevelMeter getAnalysers={() => [engine.getChannelAnalyser(track.id)]} width={8} height={FADER_H} />
        <Fader value={track.volume} onChange={(volume) => update({ volume })} height={FADER_H} color={track.color} title="Volumen (doble clic = 0 dB)" />
      </div>

      <span className="lcd w-full py-0.5 text-center text-[10px]">{fmtDb(track.volume)}</span>

      <div className="flex gap-1">
        <button
          onClick={() => update({ mute: !track.mute })}
          className={`h-5 w-6 rounded-[3px] border border-black text-[10px] font-black ${track.mute ? 'bg-mute text-black' : 'bg-daw-700 text-daw-400 hover:text-white'}`}
        >
          M
        </button>
        <button
          onClick={() => update({ solo: !track.solo })}
          className={`h-5 w-6 rounded-[3px] border border-black text-[10px] font-black ${track.solo ? 'bg-solo text-black' : 'bg-daw-700 text-daw-400 hover:text-white'}`}
        >
          S
        </button>
      </div>
    </div>
  );
}

/** Medidor de reducción de ganancia del compresor (barra que crece hacia abajo). */
function GainReductionMeter() {
  const barRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const smooth = useRef(0);
  useAnimationFrame(() => {
    const gr = engine.getCompressorReduction();
    smooth.current = gr > smooth.current ? gr : smooth.current * 0.9 + gr * 0.1;
    if (barRef.current) barRef.current.style.height = `${Math.min(100, (smooth.current / 20) * 100)}%`;
    if (textRef.current) textRef.current.textContent = `-${smooth.current.toFixed(1)}`;
  });
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative h-[110px] w-2.5 overflow-hidden rounded-sm bg-[#07090b]">
        <div ref={barRef} className="absolute inset-x-0 top-0 bg-gradient-to-b from-[#ffb03c] to-[#ff5a3c]" />
      </div>
      <span ref={textRef} className="font-mono text-[9px] text-accent">
        -0.0
      </span>
      <span className="text-[8px] font-bold tracking-wider text-daw-500">GR</span>
    </div>
  );
}

function MasterStrip({ master, dispatch }: { master: MasterSettings; dispatch: (a: Action) => void }) {
  const update = (patch: Partial<MasterSettings>) => dispatch({ type: 'updateMaster', patch });
  return (
    <div className="flex shrink-0 gap-3 rounded border border-accent/40 bg-gradient-to-b from-daw-750 to-daw-800 px-3 py-2">
      <div className="flex w-[84px] flex-col items-center gap-2">
        <span className="font-mono text-[9px] text-daw-500">MST</span>
        <span className="h-1 w-full rounded bg-accent shadow-[0_0_6px_var(--color-accent)]" />
        <span className="text-[10px] font-bold text-daw-100">Master</span>
        <div className="mt-[38px] flex items-stretch gap-1.5">
          <LevelMeter
            getAnalysers={() => {
              const a = engine.getMasterAnalysers();
              return [a?.left ?? null, a?.right ?? null];
            }}
            width={17}
            height={FADER_H}
          />
          <Fader value={master.volume} onChange={(volume) => update({ volume })} height={FADER_H} title="Volumen master (doble clic = 0 dB)" />
        </div>
        <span className="lcd w-full py-0.5 text-center text-[10px]">{fmtDb(master.volume)} dB</span>
      </div>

      <div className="flex w-[104px] flex-col gap-2 border-l border-black/50 pl-3">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold tracking-widest text-daw-300 uppercase">Compresor</span>
          <button
            onClick={() => update({ compressor: !master.compressor })}
            className={`h-4 w-7 rounded-full border border-black transition-colors ${master.compressor ? 'bg-led/80' : 'bg-daw-600'}`}
            title="Activar / bypass"
          >
            <span className={`block h-3 w-3 rounded-full bg-white shadow transition-transform ${master.compressor ? 'translate-x-3' : 'translate-x-0'}`} />
          </button>
        </div>
        <div className={`flex items-start gap-3 ${master.compressor ? '' : 'opacity-40'}`}>
          <div className="flex flex-col gap-3">
            <Knob label="Thresh" size={34} value={master.threshold} min={-40} max={0} defaultValue={-14} onChange={(threshold) => update({ threshold })} format={(v) => `${v.toFixed(1)} dB`} color="#ffb03c" />
            <Knob label="Ratio" size={34} value={master.ratio} min={1} max={20} defaultValue={4} onChange={(ratio) => update({ ratio })} format={(v) => `${v.toFixed(1)}:1`} color="#ffb03c" />
          </div>
          <GainReductionMeter />
        </div>
      </div>
    </div>
  );
}

/** Mezclador: un channel strip por pista + bus master con compresor. */
export function Mixer({ tracks, master, dispatch, selectedTrackId, onSelectTrack }: MixerProps) {
  const anySolo = tracks.some((t) => t.solo);
  return (
    <div className="flex h-full min-h-0 items-start gap-2 overflow-auto p-3">
      {tracks.map((t, i) => (
        <ChannelStripView
          key={t.id}
          track={t}
          index={i}
          anySolo={anySolo}
          selected={t.id === selectedTrackId}
          dispatch={dispatch}
          onSelect={() => onSelectTrack(t.id)}
        />
      ))}
      <div className="w-2 shrink-0" />
      <MasterStrip master={master} dispatch={dispatch} />
    </div>
  );
}
