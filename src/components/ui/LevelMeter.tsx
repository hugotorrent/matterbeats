import { useRef } from 'react';
import { levelToMeter, readLevels, useAnimationFrame } from '../../hooks/useAudio';

interface LevelMeterProps {
  /** Devuelve los analizadores a medir (uno = mono, dos = estéreo). */
  getAnalysers: () => (AnalyserNode | null)[];
  width: number;
  height: number;
  orientation?: 'vertical' | 'horizontal';
}

/**
 * Vúmetro en canvas: barra RMS con degradé verde→amarillo→rojo, pico instantáneo
 * y "peak hold" con caída lenta.
 */
export function LevelMeter({ getAnalysers, width, height, orientation = 'vertical' }: LevelMeterProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef<{ buf: Float32Array<ArrayBuffer> | null; rms: number[]; peak: number[]; hold: number[]; holdT: number[] }>({
    buf: null,
    rms: [0, 0],
    peak: [0, 0],
    hold: [0, 0],
    holdT: [0, 0],
  });

  useAnimationFrame((now) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== width * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, width, height);
    g.fillStyle = '#07090b';
    g.fillRect(0, 0, width, height);

    const analysers = getAnalysers();
    const count = Math.max(1, analysers.length);
    const s = state.current;
    const vertical = orientation === 'vertical';
    const len = vertical ? height : width;
    const thick = ((vertical ? width : height) - (count - 1)) / count;

    for (let i = 0; i < count; i++) {
      const an = analysers[i];
      let rms = 0;
      let peak = 0;
      if (an) {
        if (!s.buf || s.buf.length !== an.fftSize) s.buf = new Float32Array(an.fftSize);
        const lv = readLevels(an, s.buf);
        rms = levelToMeter(lv.rms * 1.41);
        peak = levelToMeter(lv.peak);
      }
      // Balística: subida rápida, caída suave.
      s.rms[i] = rms > s.rms[i] ? rms : s.rms[i] * 0.9 + rms * 0.1;
      s.peak[i] = peak > s.peak[i] ? peak : s.peak[i] * 0.94;
      if (peak >= s.hold[i]) {
        s.hold[i] = peak;
        s.holdT[i] = now;
      } else if (now - s.holdT[i] > 1000) {
        s.hold[i] = Math.max(peak, s.hold[i] - 0.008);
      }

      const grad = vertical ? g.createLinearGradient(0, height, 0, 0) : g.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, '#1fbf5a');
      grad.addColorStop(0.72, '#9be15d');
      grad.addColorStop(0.86, '#ffd23d');
      grad.addColorStop(0.92, '#ff8a3d');
      grad.addColorStop(1, '#ff3d3d');

      const off = i * (thick + 1);
      // Pico (tenue) + RMS (sólido)
      g.globalAlpha = 0.35;
      g.fillStyle = grad;
      const pl = s.peak[i] * len;
      if (vertical) g.fillRect(off, height - pl, thick, pl);
      else g.fillRect(0, off, pl, thick);
      g.globalAlpha = 1;
      const rl = s.rms[i] * len;
      if (vertical) g.fillRect(off, height - rl, thick, rl);
      else g.fillRect(0, off, rl, thick);

      // Peak hold
      const hl = s.hold[i] * len;
      g.fillStyle = s.hold[i] > 0.909 ? '#ff4d4d' : '#e8eef2';
      if (vertical) g.fillRect(off, height - hl - 1, thick, 1.5);
      else g.fillRect(hl - 1, off, 1.5, thick);
    }

    // Marca de 0 dB
    const zero = (60 / 66) * len;
    g.fillStyle = 'rgba(255,255,255,0.25)';
    if (vertical) g.fillRect(0, height - zero, width, 1);
    else g.fillRect(zero, 0, 1, height);
  });

  return <canvas ref={canvasRef} style={{ width, height }} className="rounded-sm" />;
}
