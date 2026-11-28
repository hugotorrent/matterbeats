import { useEffect, useRef, useSyncExternalStore } from 'react';
import { engine } from '../audio/engine';

/** Estado del transporte (playing / paso actual) sincronizado con el motor. */
export function useTransport() {
  return useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot);
}

/** Ejecuta `callback` en cada frame de animación mientras el componente esté montado. */
export function useAnimationFrame(callback: (time: number) => void) {
  const cb = useRef(callback);
  cb.current = callback;
  useEffect(() => {
    let id = 0;
    const loop = (t: number) => {
      cb.current(t);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);
}

/** Pico y RMS (lineales) de un AnalyserNode. */
export function readLevels(analyser: AnalyserNode, buffer: Float32Array<ArrayBuffer>) {
  analyser.getFloatTimeDomainData(buffer);
  let peak = 0;
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) {
    const v = buffer[i];
    const a = Math.abs(v);
    if (a > peak) peak = a;
    sum += v * v;
  }
  return { peak, rms: Math.sqrt(sum / buffer.length) };
}

/** Mapea una amplitud lineal a 0..1 en una escala de -60 dB a +6 dB. */
export function levelToMeter(amp: number) {
  if (amp <= 0.000001) return 0;
  const db = 20 * Math.log10(amp);
  return Math.max(0, Math.min(1, (db + 60) / 66));
}
