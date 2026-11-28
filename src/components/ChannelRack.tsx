import { useEffect, useRef } from 'react';
import { isSynth, midiToName, STEPS, type Track } from '../audio/types';
import { useTransport } from '../hooks/useAudio';
import type { Action } from '../state/project';
import { Knob } from './ui/Knob';
import { PianoIcon } from './ui/icons';

interface ChannelRackProps {
  tracks: Track[];
  dispatch: (a: Action) => void;
  selectedTrackId: string | null;
  onOpenPianoRoll: (trackId: string) => void;
}

const stepIndices = Array.from({ length: STEPS }, (_, i) => i);

/** Color de fondo de un paso apagado: grupos de 4 alternados (gris / rojizo) como en FL Studio. */
const offColor = (step: number) => (Math.floor(step / 4) % 2 === 0 ? '#3d454e' : '#4d3c42');

function StepButton({
  track,
  step,
  active,
  label,
  sustained,
  isCurrent,
  onPointerDown,
  onPointerEnter,
  onContextMenu,
}: {
  track: Track;
  step: number;
  active: boolean;
  label?: string;
  sustained: boolean;
  isCurrent: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerEnter: (e: React.PointerEvent) => void;
  onContextMenu: (e: React.MouseEvent) => void;
}) {
  const bg = active ? track.color : offColor(step);
  return (
    <button
      tabIndex={-1}
      onPointerDown={onPointerDown}
      onPointerEnter={onPointerEnter}
      onContextMenu={onContextMenu}
      className="relative h-[26px] min-w-0 flex-1 overflow-hidden rounded-[3px] border border-black/80 transition-[filter,box-shadow] duration-75"
      style={{
        background: active
          ? `linear-gradient(180deg, color-mix(in srgb, ${bg} 100%, white 25%), ${bg} 45%, color-mix(in srgb, ${bg} 70%, black))`
          : `linear-gradient(180deg, color-mix(in srgb, ${bg} 100%, white 8%), ${bg})`,
        boxShadow: active
          ? `0 0 ${isCurrent ? 14 : 6}px color-mix(in srgb, ${track.color} ${isCurrent ? 90 : 45}%, transparent), inset 0 1px 0 rgba(255,255,255,0.35)`
          : 'inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -2px 3px rgba(0,0,0,0.25)',
        filter: isCurrent ? 'brightness(1.45)' : undefined,
      }}
    >
      {sustained && !active && (
        <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 opacity-60" style={{ background: track.color }} />
      )}
      {label && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center font-mono text-[8.5px] font-bold text-black/75">
          {label}
        </span>
      )}
    </button>
  );
}

function ChannelRow({
  track,
  currentStep,
  playing,
  selected,
  anySolo,
  dispatch,
  onOpenPianoRoll,
  paint,
}: {
  track: Track;
  currentStep: number;
  playing: boolean;
  selected: boolean;
  anySolo: boolean;
  dispatch: (a: Action) => void;
  onOpenPianoRoll: (id: string) => void;
  paint: React.RefObject<{ trackId: string; on: boolean } | null>;
}) {
  const synth = isSynth(track.type);
  const active = new Array<boolean>(STEPS).fill(false);
  const lowest = new Array<number>(STEPS).fill(Infinity);
  const sustained = new Array<boolean>(STEPS).fill(false);
  for (const n of track.notes) {
    active[n.step] = true;
    if (synth) {
      lowest[n.step] = Math.min(lowest[n.step], n.midi);
      for (let s = n.step + 1; s < Math.min(STEPS, n.step + n.length); s++) sustained[s] = true;
    }
  }
  // Etiqueta con la nota más grave de cada paso (solo sintetizadores).
  const labels = lowest.map((m) => (Number.isFinite(m) ? midiToName(m) : undefined));

  const silenced = track.mute || (anySolo && !track.solo);
  const hit = playing && currentStep >= 0 && active[currentStep];

  const onStepDown = (step: number) => (e: React.PointerEvent) => {
    if (e.button === 2) return;
    e.preventDefault();
    // Liberamos la captura implícita para poder "pintar" pasos arrastrando.
    (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    const on = !active[step];
    paint.current = { trackId: track.id, on };
    dispatch({ type: 'toggleStep', trackId: track.id, step, on });
  };
  const onStepEnter = (step: number) => (e: React.PointerEvent) => {
    const p = paint.current;
    if (!p || e.buttons !== 1 || p.trackId !== track.id) return;
    if (active[step] !== p.on) dispatch({ type: 'toggleStep', trackId: track.id, step, on: p.on });
  };

  return (
    <div className={`group flex h-[34px] items-center gap-2 rounded px-2 ${selected ? 'bg-white/[0.04]' : ''}`}>
      {/* LED de actividad */}
      <span
        className="h-2 w-2 shrink-0 rounded-full border border-black/70 transition-colors duration-75"
        style={{
          background: silenced ? '#3a2424' : hit ? '#9dff8a' : '#2d5a2a',
          boxShadow: hit && !silenced ? '0 0 8px #7dff6a' : undefined,
        }}
      />

      {/* Mute / Solo */}
      <div className="flex shrink-0 gap-1">
        <button
          onClick={() => dispatch({ type: 'updateTrack', trackId: track.id, patch: { mute: !track.mute } })}
          title="Mute"
          className={`h-5 w-5 rounded-[3px] border border-black text-[10px] font-black ${
            track.mute ? 'bg-mute text-black shadow-[0_0_8px_rgba(255,90,90,0.6)]' : 'bg-daw-700 text-daw-400 hover:text-daw-200'
          }`}
        >
          M
        </button>
        <button
          onClick={() => dispatch({ type: 'updateTrack', trackId: track.id, patch: { solo: !track.solo } })}
          title="Solo"
          className={`h-5 w-5 rounded-[3px] border border-black text-[10px] font-black ${
            track.solo ? 'bg-solo text-black shadow-[0_0_8px_rgba(255,207,60,0.6)]' : 'bg-daw-700 text-daw-400 hover:text-daw-200'
          }`}
        >
          S
        </button>
      </div>

      {/* Pan / Vol */}
      <div className="flex shrink-0 items-center gap-1">
        <Knob
          size={24}
          value={track.pan}
          min={-1}
          max={1}
          defaultValue={0}
          bipolar
          color="#7dd3fc"
          onChange={(pan) => dispatch({ type: 'updateTrack', trackId: track.id, patch: { pan } })}
          format={(v) => (Math.abs(v) < 0.01 ? 'C' : v < 0 ? `${Math.round(-v * 100)}% L` : `${Math.round(v * 100)}% R`)}
          title="Panorama (doble clic = centro)"
        />
        <Knob
          size={24}
          value={track.volume}
          min={0}
          max={1}
          defaultValue={0.8}
          color="var(--color-accent)"
          onChange={(volume) => dispatch({ type: 'updateTrack', trackId: track.id, patch: { volume } })}
          format={(v) => {
            const g = v * v * 1.5625;
            return g <= 0.00001 ? '-∞ dB' : `${(20 * Math.log10(g)).toFixed(1)} dB`;
          }}
          title="Volumen (doble clic = 0 dB)"
        />
      </div>

      {/* Nombre del canal */}
      <button
        onClick={() => onOpenPianoRoll(track.id)}
        title="Abrir Piano Roll"
        className={`relative h-[26px] w-[112px] shrink-0 overflow-hidden rounded-[3px] border text-left text-[11px] font-semibold transition-colors ${
          selected ? 'border-accent/70 bg-daw-600 text-white' : 'border-black bg-gradient-to-b from-daw-600 to-daw-700 text-daw-100 hover:from-daw-500'
        } ${silenced ? 'opacity-50' : ''}`}
      >
        <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: track.color }} />
        <span className="block truncate pr-1 pl-3.5">{track.name}</span>
      </button>

      {/* Grilla de 16 pasos */}
      <div className={`flex min-w-0 flex-1 gap-[3px] ${silenced ? 'opacity-55' : ''}`}>
        {[0, 1, 2, 3].map((group) => (
          <div key={group} className="flex min-w-0 flex-1 gap-[3px]">
            {stepIndices.slice(group * 4, group * 4 + 4).map((step) => (
              <StepButton
                key={step}
                track={track}
                step={step}
                active={active[step]}
                label={labels[step]}
                sustained={sustained[step]}
                isCurrent={playing && currentStep === step}
                onPointerDown={onStepDown(step)}
                onPointerEnter={onStepEnter(step)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (active[step]) dispatch({ type: 'toggleStep', trackId: track.id, step, on: false });
                }}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Piano roll */}
      <button
        onClick={() => onOpenPianoRoll(track.id)}
        title={synth ? 'Piano Roll (melodía)' : 'Piano Roll (afinación por paso)'}
        className={`flex h-[26px] w-8 shrink-0 items-center justify-center rounded-[3px] border border-black ${
          selected ? 'bg-accent text-black' : 'bg-daw-700 text-daw-300 hover:text-white'
        }`}
      >
        <PianoIcon size={15} />
      </button>
    </div>
  );
}

/** Channel Rack: secuenciador de 16 pasos con mezcla por canal. */
export function ChannelRack({ tracks, dispatch, selectedTrackId, onOpenPianoRoll }: ChannelRackProps) {
  const { playing, step } = useTransport();
  const paint = useRef<{ trackId: string; on: boolean } | null>(null);
  const anySolo = tracks.some((t) => t.solo);

  useEffect(() => {
    const up = () => (paint.current = null);
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  return (
    <section className="daw-panel flex shrink-0 flex-col overflow-hidden">
      <div className="daw-titlebar flex h-7 items-center gap-2 px-3">
        <span className="h-2 w-2 rounded-full bg-accent shadow-[0_0_6px_var(--color-accent)]" />
        <span className="text-[11px] font-bold tracking-wider text-daw-100 uppercase">Channel Rack</span>
        <span className="text-[10px] text-daw-400">· 16 pasos · clic/arrastrar para pintar · clic derecho borra</span>
        <span className="ml-auto font-mono text-[10px] text-daw-400">{tracks.length} canales</span>
      </div>

      <div className="flex flex-col gap-0.5 py-1.5">
        {/* Indicador luminoso de reproducción */}
        <div className="flex h-4 items-center gap-2 px-2">
          <div className="w-2 shrink-0" />
          <div className="w-11 shrink-0" />
          <div className="w-[52px] shrink-0" />
          <div className="w-[112px] shrink-0 text-right text-[9px] font-bold tracking-widest text-daw-500 uppercase">Paso</div>
          <div className="flex min-w-0 flex-1 gap-[3px]">
            {[0, 1, 2, 3].map((group) => (
              <div key={group} className="flex min-w-0 flex-1 gap-[3px]">
                {stepIndices.slice(group * 4, group * 4 + 4).map((s) => {
                  const on = step === s;
                  return (
                    <div key={s} className="flex flex-1 flex-col items-center gap-px">
                      <span
                        className="h-1.5 w-full max-w-[22px] rounded-full border border-black/70 transition-colors duration-75"
                        style={{
                          background: on ? (playing ? '#7dff6a' : '#ffcf3c') : s % 4 === 0 ? '#3b4a3a' : '#2a312a',
                          boxShadow: on ? `0 0 8px ${playing ? '#7dff6a' : '#ffcf3c'}` : undefined,
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="w-8 shrink-0" />
        </div>

        {tracks.map((t) => (
          <ChannelRow
            key={t.id}
            track={t}
            currentStep={step}
            playing={playing}
            selected={t.id === selectedTrackId}
            anySolo={anySolo}
            dispatch={dispatch}
            onOpenPianoRoll={onOpenPianoRoll}
            paint={paint}
          />
        ))}

        {/* Numeración de tiempos */}
        <div className="flex h-3 items-center gap-2 px-2">
          <div className="w-[240px] shrink-0" />
          <div className="flex min-w-0 flex-1 gap-[3px]">
            {[0, 1, 2, 3].map((group) => (
              <div key={group} className="flex min-w-0 flex-1 gap-[3px] text-[9px] font-bold text-daw-500">
                <span className="pl-0.5">{group + 1}</span>
              </div>
            ))}
          </div>
          <div className="w-8 shrink-0" />
        </div>
      </div>
    </section>
  );
}
