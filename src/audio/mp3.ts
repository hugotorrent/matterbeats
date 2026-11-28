import { Mp3Encoder } from '@breezystack/lamejs';
import { computeSafeGain, sampleToInt16 } from './wav';

function toInt16Channel(src: Float32Array, gain: number): Int16Array {
  const out = new Int16Array(src.length);
  for (let i = 0; i < src.length; i++) out[i] = sampleToInt16(src[i], gain);
  return out;
}

/**
 * Codificador MP3 estéreo (192 kbps por defecto), compatible con WhatsApp,
 * Android, iOS y cualquier reproductor.
 */
export function encodeMp3(channels: Float32Array[], sampleRate: number, kbps = 192): Blob {
  const numChannels = Math.min(2, Math.max(1, channels.length));
  const gain = computeSafeGain(channels);
  const left = toInt16Channel(channels[0], gain);
  const right = numChannels === 2 ? toInt16Channel(channels[1], gain) : undefined;

  const encoder = new Mp3Encoder(numChannels, sampleRate, kbps);
  const blockSize = 1152;
  const chunks: BlobPart[] = [];

  for (let i = 0; i < left.length; i += blockSize) {
    const lChunk = left.subarray(i, i + blockSize);
    const rChunk = right ? right.subarray(i, i + blockSize) : undefined;
    const encoded = encoder.encodeBuffer(lChunk, rChunk);
    if (encoded.length > 0) chunks.push(new Uint8Array(encoded));
  }

  const tail = encoder.flush();
  if (tail.length > 0) chunks.push(new Uint8Array(tail));

  return new Blob(chunks, { type: 'audio/mpeg' });
}
