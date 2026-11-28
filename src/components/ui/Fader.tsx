import { useRef } from 'react';

interface FaderProps {
  value: number; // 0..1
  onChange: (v: number) => void;
  defaultValue?: number;
  height?: number;
  color?: string;
  title?: string;
}

/** Fader vertical de consola (arrastre, Shift = fino, doble clic = reset). */
export function Fader({ value, onChange, defaultValue = 0.8, height = 140, color = 'var(--color-accent)', title }: FaderProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; v: number } | null>(null);
  const thumbH = 22;
  const travel = height - thumbH;
  const pos = (1 - Math.min(1, Math.max(0, value))) * travel;

  const setFromClientY = (clientY: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    const v = 1 - (clientY - rect.top - thumbH / 2) / travel;
    onChange(Math.min(1, Math.max(0, v)));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const target = e.target as HTMLElement;
    if (!target.dataset.thumb) setFromClientY(e.clientY);
    drag.current = { y: e.clientY, v: value };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const sens = e.shiftKey ? 4 : 1;
    const dv = (drag.current.y - e.clientY) / travel / sens;
    onChange(Math.min(1, Math.max(0, drag.current.v + dv)));
  };
  const end = () => {
    drag.current = null;
  };

  // Marcas de dB: posiciones de fader para +3, 0, -6, -12, -24, -inf
  const marks = [1, 0.8, 0.566, 0.4, 0.2, 0.0];

  return (
    <div
      ref={trackRef}
      title={title}
      className="relative w-7 cursor-ns-resize touch-none"
      style={{ height }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={() => onChange(defaultValue)}
    >
      {marks.map((m) => (
        <div
          key={m}
          className={`absolute right-0 left-0 h-px ${m === 0.8 ? 'bg-daw-400' : 'bg-daw-600'}`}
          style={{ top: (1 - m) * travel + thumbH / 2 }}
        />
      ))}
      <div className="absolute top-[11px] bottom-[11px] left-1/2 w-1 -translate-x-1/2 rounded bg-black shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]" />
      <div
        className="absolute bottom-[11px] left-1/2 w-1 -translate-x-1/2 rounded"
        style={{ height: Math.max(0, travel - pos), background: color, opacity: 0.55 }}
      />
      <div
        data-thumb="1"
        className="absolute left-0 w-7 rounded-[3px] border border-black bg-gradient-to-b from-[#dfe4e8] via-[#9aa4ad] to-[#6f7a84] shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
        style={{ top: pos, height: thumbH }}
      >
        <div data-thumb="1" className="absolute top-1/2 right-1 left-1 h-0.5 -translate-y-1/2 bg-black/70" />
      </div>
    </div>
  );
}
