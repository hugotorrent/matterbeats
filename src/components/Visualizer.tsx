import { useRef, useState } from 'react';
import { engine } from '../audio/engine';
import { useAnimationFrame } from '../hooks/useAudio';

interface VisualizerProps {
  width: number;
  height: number;
}

/**
 * Visualizador del bus master usando AnalyserNode.
 * Clic para alternar entre osciloscopio y analizador de espectro.
 */
export function Visualizer({ width, height }: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'scope' | 'spectrum'>('scope');
  const bufs = useRef<{ time: Float32Array<ArrayBuffer> | null; freq: Uint8Array<ArrayBuffer> | null }>({ time: null, freq: null });

  useAnimationFrame(() => {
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

    // Fondo con retícula
    g.fillStyle = '#0a0f0c';
    g.fillRect(0, 0, width, height);
    g.strokeStyle = 'rgba(120, 255, 160, 0.07)';
    g.lineWidth = 1;
    for (let x = 0; x < width; x += width / 8) {
      g.beginPath();
      g.moveTo(x + 0.5, 0);
      g.lineTo(x + 0.5, height);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(0, height / 2 + 0.5);
    g.lineTo(width, height / 2 + 0.5);
    g.stroke();

    const analyser = engine.getMasterAnalysers()?.scope;
    if (!analyser) return;

    if (mode === 'scope') {
      const n = analyser.fftSize;
      if (!bufs.current.time || bufs.current.time.length !== n) bufs.current.time = new Float32Array(n);
      const data = bufs.current.time;
      analyser.getFloatTimeDomainData(data);
      // Disparo (trigger) en cruce por cero ascendente para una forma de onda estable.
      let start = 0;
      for (let i = 1; i < n / 2; i++) {
        if (data[i - 1] < 0 && data[i] >= 0) {
          start = i;
          break;
        }
      }
      const span = Math.floor(n / 2);
      g.lineWidth = 1.5;
      g.strokeStyle = '#7dffa0';
      g.shadowColor = 'rgba(125, 255, 160, 0.7)';
      g.shadowBlur = 6;
      g.beginPath();
      for (let i = 0; i < span; i++) {
        const x = (i / (span - 1)) * width;
        const y = height / 2 - data[start + i] * (height / 2) * 0.9;
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
      g.shadowBlur = 0;
    } else {
      const bins = analyser.frequencyBinCount;
      if (!bufs.current.freq || bufs.current.freq.length !== bins) bufs.current.freq = new Uint8Array(bins);
      const data = bufs.current.freq;
      analyser.getByteFrequencyData(data);
      const sr = engine.context?.sampleRate ?? 44100;
      const bars = 48;
      const fMin = 30;
      const fMax = 16000;
      const bw = width / bars;
      for (let b = 0; b < bars; b++) {
        // Bandas logarítmicas
        const f0 = fMin * Math.pow(fMax / fMin, b / bars);
        const f1 = fMin * Math.pow(fMax / fMin, (b + 1) / bars);
        const i0 = Math.max(0, Math.floor((f0 / (sr / 2)) * bins));
        const i1 = Math.min(bins - 1, Math.max(i0 + 1, Math.floor((f1 / (sr / 2)) * bins)));
        let max = 0;
        for (let i = i0; i < i1; i++) max = Math.max(max, data[i]);
        const h = (max / 255) * height;
        const hue = 140 - (b / bars) * 120;
        g.fillStyle = `hsl(${hue} 90% 60%)`;
        g.fillRect(b * bw + 0.5, height - h, bw - 1.5, h);
      }
    }
  });

  return (
    <canvas
      ref={canvasRef}
      onClick={() => setMode((m) => (m === 'scope' ? 'spectrum' : 'scope'))}
      title={`Visualizador (${mode === 'scope' ? 'osciloscopio' : 'espectro'}) — clic para alternar`}
      style={{ width, height }}
      className="cursor-pointer rounded border border-black shadow-[inset_0_1px_4px_rgba(0,0,0,0.8)]"
    />
  );
}
