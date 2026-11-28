import { useEffect, useRef, useState } from 'react';

interface KnobProps {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  defaultValue?: number;
  size?: number;
  color?: string;
  label?: string;
  /** Escala logarítmica (útil para frecuencias). */
  log?: boolean;
  /** Arco centrado (útil para panorama). */
  bipolar?: boolean;
  step?: number;
  format?: (v: number) => string;
  title?: string;
}

const START = -135;
const END = 135;

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  if (Math.abs(a1 - a0) < 0.01) return '';
  const s = polar(cx, cy, r, Math.min(a0, a1));
  const e = polar(cx, cy, r, Math.max(a0, a1));
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
}

/**
 * Perilla rotativa: arrastre vertical (Shift = ajuste fino), rueda del mouse,
 * doble clic para restaurar el valor por defecto.
 */
export function Knob({
  value,
  min,
  max,
  onChange,
  defaultValue,
  size = 28,
  color = 'var(--color-accent)',
  label,
  log = false,
  bipolar = false,
  step,
  format,
  title,
}: KnobProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ y: number; norm: number } | null>(null);

  const toNorm = (v: number) => {
    if (log) return Math.log(v / min) / Math.log(max / min);
    return (v - min) / (max - min);
  };
  const fromNorm = (n: number) => {
    const c = Math.min(1, Math.max(0, n));
    let v = log ? min * Math.pow(max / min, c) : min + c * (max - min);
    if (step) v = Math.round(v / step) * step;
    return Math.min(max, Math.max(min, v));
  };

  const norm = Math.min(1, Math.max(0, toNorm(value)));
  const angle = START + norm * (END - START);
  const display = format ? format(value) : value.toFixed(2);

  // Rueda del mouse (listener nativo no pasivo para poder hacer preventDefault).
  const latest = useRef({ norm, fromNorm, onChange });
  latest.current = { norm, fromNorm, onChange };
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { norm: n, fromNorm: f, onChange: cb } = latest.current;
      const delta = (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 0.005 : 0.03);
      cb(f(n + delta));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, norm };
    setDragging(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const sens = e.shiftKey ? 600 : 150;
    const dn = (drag.current.y - e.clientY) / sens;
    onChange(fromNorm(drag.current.norm + dn));
  };
  const onPointerUp = () => {
    drag.current = null;
    setDragging(false);
  };

  const c = size / 2;
  const r = size / 2 - 3;
  const zeroAngle = bipolar ? 0 : START;
  const tip = polar(c, c, r - 4, angle);
  const tipBase = polar(c, c, r * 0.25, angle);

  return (
    <div className="flex flex-col items-center gap-0.5" title={title ?? (label ? `${label}: ${display}` : display)}>
      <div
        ref={ref}
        className="relative cursor-ns-resize touch-none"
        style={{ width: size, height: size }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={() => defaultValue !== undefined && onChange(defaultValue)}
      >
        <svg width={size} height={size} className="overflow-visible">
          <defs>
            <radialGradient id="knob-face" cx="40%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#5b6672" />
              <stop offset="60%" stopColor="#323a43" />
              <stop offset="100%" stopColor="#1c2127" />
            </radialGradient>
          </defs>
          <path d={arc(c, c, r, START, END)} stroke="#0b0d10" strokeWidth={3} fill="none" strokeLinecap="round" />
          <path
            d={arc(c, c, r, zeroAngle, angle)}
            stroke={color}
            strokeWidth={3}
            fill="none"
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 3px ${color})` }}
          />
          <circle cx={c} cy={c} r={r - 3} fill="url(#knob-face)" stroke="#0b0d10" strokeWidth={1} />
          <line x1={tipBase.x} y1={tipBase.y} x2={tip.x} y2={tip.y} stroke="#eef2f5" strokeWidth={1.6} strokeLinecap="round" />
        </svg>
        {dragging && (
          <div className="pointer-events-none absolute left-1/2 -top-6 z-50 -translate-x-1/2 whitespace-nowrap rounded bg-black/90 px-1.5 py-0.5 font-mono text-[10px] text-daw-100 shadow">
            {display}
          </div>
        )}
      </div>
      {label && <span className="text-[9px] font-semibold tracking-wide text-daw-400 uppercase">{label}</span>}
    </div>
  );
}
