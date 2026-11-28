/**
 * Instrumentos procedurales: toda la síntesis se genera en tiempo real con
 * osciladores, ruido filtrado y envolventes. Las funciones reciben un
 * BaseAudioContext, por lo que sirven tanto para el AudioContext en vivo como
 * para el OfflineAudioContext de exportación.
 */
import { midiToFreq, type Note, type Track, type SoundParams } from './types';

/* ------------------------------------------------------------------ */
/* Cachés por contexto                                                 */
/* ------------------------------------------------------------------ */

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

function getNoise(ctx: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ctx);
  if (!buf) {
    const length = Math.floor(ctx.sampleRate * 2);
    buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, buf);
  }
  return buf;
}

const curveCache = new Map<number, Float32Array<ArrayBuffer>>();

/** Curva de saturación suave (tipo tanh racional) cacheada por cantidad. */
function getDriveCurve(amount: number): Float32Array<ArrayBuffer> {
  const key = Math.round(amount * 100);
  let curve = curveCache.get(key);
  if (!curve) {
    const n = 2048;
    const k = (key / 100) * 60 + 0.0001;
    curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
    }
    curveCache.set(key, curve);
  }
  return curve;
}

/* ------------------------------------------------------------------ */
/* Gestión de voces (choke / monofonía / pánico)                       */
/* ------------------------------------------------------------------ */

/**
 * Una voz agrupa las fuentes de un golpe/nota y un nodo de "choke" propio,
 * sin automatizaciones previas, que permite cortarla limpiamente en cualquier
 * instante futuro (sin depender de cancelAndHoldAtTime).
 */
export class Voice {
  readonly out: GainNode;
  private sources: AudioScheduledSourceNode[] = [];
  end = 0;
  freq = 0;

  constructor(ctx: BaseAudioContext, dest: AudioNode, private registry: VoiceRegistry) {
    this.out = ctx.createGain();
    this.out.connect(dest);
    registry.live.add(this);
  }

  add(src: AudioScheduledSourceNode, start: number, stop: number) {
    src.start(start);
    src.stop(stop);
    this.sources.push(src);
    if (stop > this.end) {
      this.end = stop;
      src.onended = () => {
        this.registry.live.delete(this);
        this.out.disconnect();
      };
    }
  }

  /** Corta la voz con un fade de 12 ms a partir de `at`. */
  cut(at: number) {
    if (at >= this.end) return;
    const g = this.out.gain;
    g.setValueAtTime(1, at);
    g.linearRampToValueAtTime(0, at + 0.012);
    const stopAt = at + 0.03;
    for (const s of this.sources) {
      try {
        s.stop(stopAt);
      } catch {
        /* fuente ya detenida */
      }
    }
    this.end = stopAt;
  }
}

export class VoiceRegistry {
  /** Voz activa por grupo monofónico / choke. */
  readonly mono = new Map<string, Voice>();
  readonly live = new Set<Voice>();

  cutAll(at: number) {
    for (const v of this.live) v.cut(at);
    this.live.clear();
    this.mono.clear();
  }
}

/* ------------------------------------------------------------------ */
/* Helpers de envolvente                                               */
/* ------------------------------------------------------------------ */

function percEnv(g: AudioParam, t: number, peak: number, attack: number, decay: number) {
  g.setValueAtTime(0.0001, t);
  g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
  g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function noiseSource(ctx: BaseAudioContext) {
  const src = ctx.createBufferSource();
  src.buffer = getNoise(ctx);
  src.loop = true;
  return src;
}

/* ------------------------------------------------------------------ */
/* Batería                                                             */
/* ------------------------------------------------------------------ */

function playKick(ctx: BaseAudioContext, v: Voice, t: number, vel: number, pitch: number, ds: number) {
  const decay = 0.55 * ds;

  // Cuerpo: seno con barrido exponencial de pitch.
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(165 * pitch, t);
  osc.frequency.exponentialRampToValueAtTime(52 * pitch, t + 0.07);
  osc.frequency.exponentialRampToValueAtTime(44 * pitch, t + decay);

  const shaper = ctx.createWaveShaper();
  shaper.curve = getDriveCurve(0.12);
  const body = ctx.createGain();
  percEnv(body.gain, t, vel, 0.002, decay);
  osc.connect(shaper).connect(body).connect(v.out);
  v.add(osc, t, t + decay + 0.05);

  // Click de ataque: ráfaga de ruido filtrado.
  const click = noiseSource(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 3800 * pitch;
  bp.Q.value = 0.9;
  const cg = ctx.createGain();
  percEnv(cg.gain, t, 0.35 * vel, 0.001, 0.012);
  click.connect(bp).connect(cg).connect(v.out);
  v.add(click, t, t + 0.03);
}

function playSnare(ctx: BaseAudioContext, v: Voice, t: number, vel: number, pitch: number, ds: number) {
  // Cuerpo tonal
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(240 * pitch, t);
  osc.frequency.exponentialRampToValueAtTime(165 * pitch, t + 0.06);
  const og = ctx.createGain();
  percEnv(og.gain, t, 0.55 * vel, 0.001, 0.11 * ds);
  osc.connect(og).connect(v.out);
  v.add(osc, t, t + 0.15 * ds + 0.05);

  // Bordonero: ruido paso altos + presencia
  const noise = noiseSource(ctx);
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1100 * pitch;
  const peak = ctx.createBiquadFilter();
  peak.type = 'peaking';
  peak.frequency.value = 5000;
  peak.gain.value = 5;
  const ng = ctx.createGain();
  percEnv(ng.gain, t, 0.75 * vel, 0.001, 0.2 * ds);
  noise.connect(hp).connect(peak).connect(ng).connect(v.out);
  v.add(noise, t, t + 0.22 * ds + 0.05);
}

const HAT_RATIOS = [2, 3, 4.16, 5.43, 6.79, 8.21];

/** Hi-hat metálico clásico (6 osciladores cuadrados inarmónicos, estilo TR-808). */
function playHat(
  ctx: BaseAudioContext,
  v: Voice,
  t: number,
  vel: number,
  pitch: number,
  decay: number,
  level: number,
) {
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 10000;
  bp.Q.value = 0.8;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7000;
  const g = ctx.createGain();
  percEnv(g.gain, t, level * vel, 0.001, decay);
  bp.connect(hp).connect(g).connect(v.out);

  const stop = t + decay + 0.05;
  const mix = ctx.createGain();
  mix.gain.value = 0.18;
  mix.connect(bp);
  for (const r of HAT_RATIOS) {
    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.value = 40 * r * pitch;
    o.connect(mix);
    v.add(o, t, stop);
  }
  // Un poco de ruido para "aire".
  const n = noiseSource(ctx);
  const ng = ctx.createGain();
  ng.gain.value = 0.35;
  n.connect(ng).connect(bp);
  v.add(n, t, stop);
}

function playClap(ctx: BaseAudioContext, v: Voice, t: number, vel: number, pitch: number, ds: number) {
  const noise = noiseSource(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1200 * pitch;
  bp.Q.value = 1.1;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 600;
  const g = ctx.createGain();
  const p = g.gain;
  const peak = 0.9 * vel;
  p.setValueAtTime(0.0001, t);
  // Tres "palmas" rápidas + cola
  for (let i = 0; i < 3; i++) {
    const ti = t + i * 0.011;
    p.setValueAtTime(peak, ti);
    p.exponentialRampToValueAtTime(peak * 0.12, ti + 0.009);
  }
  const tail = t + 0.033;
  const decay = 0.2 * ds;
  p.setValueAtTime(peak, tail);
  p.exponentialRampToValueAtTime(0.0001, tail + decay);
  noise.connect(bp).connect(hp).connect(g).connect(v.out);
  v.add(noise, t, tail + decay + 0.05);
}

/* ------------------------------------------------------------------ */
/* Sintetizadores (808 / Lead)                                         */
/* ------------------------------------------------------------------ */

function playSynth(
  ctx: BaseAudioContext,
  v: Voice,
  t: number,
  dur: number,
  freq: number,
  vel: number,
  p: SoundParams,
  is808: boolean,
  glideFrom: number | null,
) {
  const level = is808 ? 0.85 : 0.22;
  const peak = level * vel;
  const attack = Math.max(0.001, p.attack);
  const decayTc = Math.max(0.005, p.decay) / 4;
  const release = Math.max(0.01, p.release);
  const noteOff = t + Math.max(dur, attack + 0.005);
  const stop = noteOff + release * 1.5 + 0.05;

  const amp = ctx.createGain();
  const a = amp.gain;
  a.setValueAtTime(0, t);
  a.linearRampToValueAtTime(peak, t + attack);
  a.setTargetAtTime(peak * p.sustain, t + attack, decayTc);
  a.setTargetAtTime(0, noteOff, release / 4);

  let head: AudioNode = amp;
  if (p.drive > 0.001) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = getDriveCurve(p.drive);
    shaper.oversample = '2x';
    shaper.connect(amp);
    head = shaper;
  }
  amp.connect(v.out);

  const detunes = p.detune > 0.5 ? [-p.detune / 2, p.detune / 2] : [0];
  const oscGain = ctx.createGain();
  oscGain.gain.value = 1 / detunes.length;
  oscGain.connect(head);

  for (const d of detunes) {
    const o = ctx.createOscillator();
    o.type = p.waveform;
    o.detune.value = d;
    const f = o.frequency;
    if (glideFrom && p.glide > 0.001) {
      f.setValueAtTime(glideFrom, t);
      f.exponentialRampToValueAtTime(freq, t + p.glide);
    } else if (is808) {
      // "Punch" característico del 808: caída rápida de pitch al inicio.
      f.setValueAtTime(freq * 2.2, t);
      f.exponentialRampToValueAtTime(freq, t + 0.035);
    } else {
      f.setValueAtTime(freq, t);
    }
    o.connect(oscGain);
    v.add(o, t, stop);
  }

  // Sub-oscilador seno para engordar el 808 cuando la onda principal no es seno.
  if (is808 && p.waveform !== 'sine') {
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, t);
    const sg = ctx.createGain();
    sg.gain.value = 0.5;
    sub.connect(sg).connect(head);
    v.add(sub, t, stop);
  }
  v.freq = freq;
}

/* ------------------------------------------------------------------ */
/* Punto de entrada                                                    */
/* ------------------------------------------------------------------ */

/**
 * Programa una nota de una pista en el instante `time` (tiempo del contexto).
 * `dest` es la entrada del channel strip de la pista.
 */
export function triggerNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  track: Track,
  note: Note,
  time: number,
  stepDur: number,
  registry: VoiceRegistry,
) {
  const p = track.params;
  const vel = Math.max(0.05, Math.min(1, note.velocity));
  const pitch = Math.pow(2, (note.midi - 60) / 12);
  const ds = p.decayScale;

  switch (track.type) {
    case 'kick':
      playKick(ctx, new Voice(ctx, dest, registry), time, vel, pitch, ds);
      break;
    case 'snare':
      playSnare(ctx, new Voice(ctx, dest, registry), time, vel, pitch, ds);
      break;
    case 'clap':
      playClap(ctx, new Voice(ctx, dest, registry), time, vel, pitch, ds);
      break;
    case 'chh': {
      // Choke group: el hi-hat cerrado corta al abierto.
      registry.mono.get('hats')?.cut(time);
      registry.mono.delete('hats');
      playHat(ctx, new Voice(ctx, dest, registry), time, vel, pitch, 0.055 * ds, 0.5);
      break;
    }
    case 'ohh': {
      registry.mono.get('hats')?.cut(time);
      const v = new Voice(ctx, dest, registry);
      playHat(ctx, v, time, vel, pitch, 0.42 * ds, 0.42);
      registry.mono.set('hats', v);
      break;
    }
    case 'bass808':
    case 'lead': {
      const freq = midiToFreq(note.midi + p.octave * 12);
      const dur = note.length * stepDur;
      let glideFrom: number | null = null;
      if (p.mono) {
        const prev = registry.mono.get(track.id);
        if (prev && prev.end > time) {
          glideFrom = prev.freq;
          prev.cut(time);
        }
      }
      const v = new Voice(ctx, dest, registry);
      playSynth(ctx, v, time, dur, freq, vel, p, track.type === 'bass808', glideFrom);
      if (p.mono) registry.mono.set(track.id, v);
      break;
    }
  }
}
