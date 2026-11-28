/** Factor de ganancia para evitar clipping si el pico supera 0 dBFS. */
export function computeSafeGain(channels: Float32Array[]): number {
  let peak = 0;
  for (const ch of channels) for (let i = 0; i < ch.length; i++) peak = Math.max(peak, Math.abs(ch[i]));
  return peak > 0.989 ? 0.989 / peak : 1;
}

/** Convierte una muestra float (-1..1) a entero PCM 16-bit con dither TPDF. */
export function sampleToInt16(sample: number, gain: number): number {
  const dither = (Math.random() - Math.random()) / 32768;
  const s = Math.max(-1, Math.min(1, sample * gain + dither));
  return s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
}

/**
 * Codificador WAV PCM 16-bit con dither TPDF.
 */
export function encodeWav(channels: Float32Array[], sampleRate: number): Blob {
  const numChannels = channels.length;
  const length = channels[0]?.length ?? 0;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // tamaño del chunk fmt
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const gain = computeSafeGain(channels);
  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      view.setInt16(offset, sampleToInt16(channels[c][i], gain), true);
      offset += 2;
    }
  }
  return new Blob([buffer], { type: 'audio/wav' });
}
