/**
 * Motor de audio del Beatmaker.
 *
 * - Síntesis 100% procedural (ver instruments.ts).
 * - Reloj de precisión: un Web Worker emite ticks cada 25 ms y en cada tick se
 *   programan, sobre el reloj del AudioContext, todas las notas que caen dentro
 *   de la ventana de lookahead (120 ms). Así el timing depende del hilo de audio
 *   y no de los timers de JavaScript → tempo sin jitter.
 * - Cadena: voces → [filtro LP → ganancia → panorama] por canal → bus master →
 *   compresor → ganancia master → salida (+ analizadores para vúmetro/osciloscopio).
 * - Exportación offline a WAV con OfflineAudioContext (loop "seamless": la cola
 *   de reverb/release que sobresale del final se suma al inicio).
 */
import ClockWorker from './clock.worker?worker';
import { triggerNote, VoiceRegistry } from './instruments';
import { encodeMp3 } from './mp3';
import { encodeWav } from './wav';
import { faderToGain, STEPS, type MasterSettings, type Project, type Track } from './types';

export type AudioExportFormat = 'wav' | 'mp3';

export interface TransportSnapshot {
  playing: boolean;
  /** Paso que está sonando ahora mismo (-1 si detenido). */
  step: number;
}

type Listener = () => void;

const LOOKAHEAD = 0.12; // segundos
const TICK_MS = 25;

function setParam(param: AudioParam, value: number, ctx: BaseAudioContext, smooth: boolean) {
  if (smooth) {
    param.setTargetAtTime(value, ctx.currentTime, 0.015);
  } else {
    param.cancelScheduledValues(0);
    param.setValueAtTime(value, 0);
  }
}

/* ------------------------------------------------------------------ */
/* Channel strip                                                       */
/* ------------------------------------------------------------------ */

export class ChannelStrip {
  readonly input: BiquadFilterNode;
  readonly gain: GainNode;
  readonly panner: StereoPannerNode;
  readonly analyser: AnalyserNode | null;

  constructor(private ctx: BaseAudioContext, dest: AudioNode, withAnalyser: boolean) {
    this.input = ctx.createBiquadFilter();
    this.input.type = 'lowpass';
    this.gain = ctx.createGain();
    this.panner = ctx.createStereoPanner();
    this.input.connect(this.gain).connect(this.panner).connect(dest);
    if (withAnalyser) {
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.smoothingTimeConstant = 0.3;
      this.panner.connect(this.analyser);
    } else {
      this.analyser = null;
    }
  }

  apply(track: Track, audible: boolean, smooth: boolean) {
    const nyquist = this.ctx.sampleRate / 2 - 100;
    setParam(this.input.frequency, Math.min(track.params.cutoff, nyquist), this.ctx, smooth);
    setParam(this.input.Q, track.params.resonance, this.ctx, smooth);
    setParam(this.gain.gain, audible ? faderToGain(track.volume) : 0, this.ctx, smooth);
    setParam(this.panner.pan, track.pan, this.ctx, smooth);
  }

  dispose() {
    this.input.disconnect();
    this.gain.disconnect();
    this.panner.disconnect();
    this.analyser?.disconnect();
  }
}

/* ------------------------------------------------------------------ */
/* Master bus                                                          */
/* ------------------------------------------------------------------ */

export class MasterBus {
  readonly input: GainNode;
  readonly compressor: DynamicsCompressorNode;
  readonly output: GainNode;
  readonly scope: AnalyserNode | null = null;
  readonly meterL: AnalyserNode | null = null;
  readonly meterR: AnalyserNode | null = null;

  constructor(private ctx: BaseAudioContext, withAnalysers: boolean) {
    this.input = ctx.createGain();
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.knee.value = 6;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.2;
    this.output = ctx.createGain();
    this.input.connect(this.compressor).connect(this.output).connect(ctx.destination);

    if (withAnalysers) {
      this.scope = ctx.createAnalyser();
      this.scope.fftSize = 2048;
      this.scope.smoothingTimeConstant = 0.75;
      this.output.connect(this.scope);
      const splitter = ctx.createChannelSplitter(2);
      this.output.connect(splitter);
      this.meterL = ctx.createAnalyser();
      this.meterR = ctx.createAnalyser();
      this.meterL.fftSize = 1024;
      this.meterR.fftSize = 1024;
      splitter.connect(this.meterL, 0);
      splitter.connect(this.meterR, 1);
    }
  }

  apply(m: MasterSettings, smooth: boolean) {
    // Bypass del compresor = threshold 0 dB y ratio 1:1.
    setParam(this.compressor.threshold, m.compressor ? m.threshold : 0, this.ctx, smooth);
    setParam(this.compressor.ratio, m.compressor ? m.ratio : 1, this.ctx, smooth);
    setParam(this.output.gain, faderToGain(m.volume), this.ctx, smooth);
  }
}

const isAudible = (track: Track, anySolo: boolean) => !track.mute && (!anySolo || track.solo);

/** Programa todas las notas que comienzan en `step`, para todas las pistas. */
function scheduleStepNotes(
  ctx: BaseAudioContext,
  project: Project,
  strips: Map<string, ChannelStrip>,
  registry: VoiceRegistry,
  step: number,
  time: number,
  stepDur: number,
) {
  for (const track of project.tracks) {
    const strip = strips.get(track.id);
    if (!strip) continue;
    for (const note of track.notes) {
      if (note.step === step) triggerNote(ctx, strip.input, track, note, time, stepDur, registry);
    }
  }
}

const swingOffset = (step: number, swing: number, stepDur: number) => (step % 2 === 1 ? swing * stepDur : 0);

/* ------------------------------------------------------------------ */
/* Engine                                                              */
/* ------------------------------------------------------------------ */

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: MasterBus | null = null;
  private strips = new Map<string, ChannelStrip>();
  private project: Project | null = null;

  private registry = new VoiceRegistry();
  private previewRegistry = new VoiceRegistry();

  private worker: Worker | null = null;
  private fallbackTimer: ReturnType<typeof setInterval> | null = null;

  private nextStep = 0;
  private nextStepTime = 0;
  private resumeStep = 0;
  private stepQueue: { step: number; time: number }[] = [];
  private rafId = 0;

  private snapshot: TransportSnapshot = { playing: false, step: -1 };
  private listeners = new Set<Listener>();

  /* ---------- suscripción (useSyncExternalStore) ---------- */

  subscribe = (listener: Listener) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = () => this.snapshot;

  private setSnapshot(next: Partial<TransportSnapshot>) {
    this.snapshot = { ...this.snapshot, ...next };
    this.listeners.forEach((l) => l());
  }

  /* ---------- contexto ---------- */

  get context() {
    return this.ctx;
  }

  /** Crea/reanuda el AudioContext (debe llamarse desde un gesto del usuario). */
  async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx = ctx;
      this.master = new MasterBus(ctx, true);
      if (this.project) this.syncGraph(false);
    }
    if (this.ctx.state !== 'running') await this.ctx.resume();
    return this.ctx;
  }

  /** Recibe el estado actual del proyecto (se llama en cada cambio desde React). */
  setProject(project: Project) {
    this.project = project;
    if (this.ctx) this.syncGraph(true);
  }

  private syncGraph(smooth: boolean) {
    const ctx = this.ctx;
    const project = this.project;
    if (!ctx || !project || !this.master) return;
    this.master.apply(project.master, smooth);
    const anySolo = project.tracks.some((t) => t.solo);
    const ids = new Set(project.tracks.map((t) => t.id));
    for (const [id, strip] of this.strips) {
      if (!ids.has(id)) {
        strip.dispose();
        this.strips.delete(id);
      }
    }
    for (const track of project.tracks) {
      let strip = this.strips.get(track.id);
      const isNew = !strip;
      if (!strip) {
        strip = new ChannelStrip(ctx, this.master.input, true);
        this.strips.set(track.id, strip);
      }
      strip.apply(track, isAudible(track, anySolo), smooth && !isNew);
    }
  }

  /* ---------- transporte ---------- */

  get isPlaying() {
    return this.snapshot.playing;
  }

  async play() {
    if (this.snapshot.playing) return;
    const ctx = await this.ensureContext();
    this.nextStep = this.resumeStep % STEPS;
    this.nextStepTime = ctx.currentTime + 0.06;
    this.stepQueue = [];
    this.startClock();
    this.setSnapshot({ playing: true });
    this.rafId = requestAnimationFrame(this.frame);
  }

  pause() {
    if (!this.snapshot.playing) return;
    this.haltPlayback();
    const current = this.snapshot.step;
    this.resumeStep = current >= 0 ? (current + 1) % STEPS : 0;
    this.setSnapshot({ playing: false });
  }

  stop() {
    this.haltPlayback();
    this.resumeStep = 0;
    this.setSnapshot({ playing: false, step: -1 });
  }

  toggle() {
    if (this.snapshot.playing) this.pause();
    else void this.play();
  }

  private haltPlayback() {
    this.stopClock();
    cancelAnimationFrame(this.rafId);
    this.stepQueue = [];
    if (this.ctx) this.registry.cutAll(this.ctx.currentTime);
  }

  private startClock() {
    this.stopClock();
    try {
      if (!this.worker) {
        this.worker = new ClockWorker();
        this.worker.onmessage = () => this.tick();
      }
      this.worker.postMessage({ cmd: 'start', interval: TICK_MS });
    } catch {
      // Fallback si el entorno no permite workers.
      this.fallbackTimer = setInterval(() => this.tick(), TICK_MS);
      this.tick();
    }
  }

  private stopClock() {
    this.worker?.postMessage({ cmd: 'stop' });
    if (this.fallbackTimer !== null) clearInterval(this.fallbackTimer);
    this.fallbackTimer = null;
  }

  /** Lookahead scheduler: programa todo lo que cae en [ahora, ahora + LOOKAHEAD]. */
  private tick() {
    const ctx = this.ctx;
    const project = this.project;
    if (!ctx || !project || !this.snapshot.playing) return;

    // Si el hilo principal estuvo bloqueado mucho tiempo, re-sincroniza en lugar de "ametrallar" notas.
    if (this.nextStepTime < ctx.currentTime - 0.2) this.nextStepTime = ctx.currentTime + 0.02;

    while (this.nextStepTime < ctx.currentTime + LOOKAHEAD) {
      const stepDur = 60 / project.bpm / 4;
      const time = this.nextStepTime + swingOffset(this.nextStep, project.swing, stepDur);
      scheduleStepNotes(ctx, project, this.strips, this.registry, this.nextStep, time, stepDur);
      this.stepQueue.push({ step: this.nextStep, time });
      this.nextStepTime += stepDur;
      this.nextStep = (this.nextStep + 1) % STEPS;
    }
  }

  /** Sincroniza el indicador visual con el instante en que el audio realmente suena. */
  private frame = () => {
    const ctx = this.ctx;
    if (!ctx || !this.snapshot.playing) return;
    const now = ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
    let step = this.snapshot.step;
    while (this.stepQueue.length && this.stepQueue[0].time <= now) {
      step = this.stepQueue.shift()!.step;
    }
    if (step !== this.snapshot.step) this.setSnapshot({ step });
    this.rafId = requestAnimationFrame(this.frame);
  };

  /* ---------- previsualización ---------- */

  /** Toca una nota suelta de una pista (clic en el Piano Roll / teclado). */
  async previewNote(trackId: string, midi: number, lengthSteps = 2) {
    const project = this.project;
    if (!project) return;
    const ctx = await this.ensureContext();
    const track = project.tracks.find((t) => t.id === trackId);
    const strip = this.strips.get(trackId);
    if (!track || !strip) return;
    const stepDur = 60 / project.bpm / 4;
    triggerNote(
      ctx,
      strip.input,
      track,
      { step: 0, midi, length: lengthSteps, velocity: 0.85 },
      ctx.currentTime + 0.005,
      stepDur,
      this.previewRegistry,
    );
  }

  /* ---------- medición ---------- */

  getMasterAnalysers() {
    if (!this.master) return null;
    return { scope: this.master.scope, left: this.master.meterL, right: this.master.meterR };
  }

  getChannelAnalyser(trackId: string) {
    return this.strips.get(trackId)?.analyser ?? null;
  }

  /** Reducción de ganancia actual del compresor master (dB, valor positivo). */
  getCompressorReduction() {
    return this.master ? Math.abs(this.master.compressor.reduction) : 0;
  }

  /* ---------- exportación ---------- */

  private async renderLoopChannels(project: Project, loops: number, sampleRate: number): Promise<Float32Array[]> {
    const stepDur = 60 / project.bpm / 4;
    const loopDur = STEPS * stepDur * loops;
    const tail = 3;
    const totalFrames = Math.ceil((loopDur + tail) * sampleRate);
    const off = new OfflineAudioContext(2, totalFrames, sampleRate);

    const master = new MasterBus(off, false);
    master.apply(project.master, false);
    const anySolo = project.tracks.some((t) => t.solo);
    const strips = new Map<string, ChannelStrip>();
    for (const track of project.tracks) {
      const strip = new ChannelStrip(off, master.input, false);
      strip.apply(track, isAudible(track, anySolo), false);
      strips.set(track.id, strip);
    }

    const registry = new VoiceRegistry();
    for (let i = 0; i < STEPS * loops; i++) {
      const step = i % STEPS;
      const time = i * stepDur + swingOffset(step, project.swing, stepDur);
      scheduleStepNotes(off, project, strips, registry, step, time, stepDur);
    }

    const rendered = await off.startRendering();

    // Loop perfecto: la cola que excede el final se "envuelve" sobre el inicio.
    const loopFrames = Math.round(loopDur * sampleRate);
    const channels: Float32Array[] = [];
    for (let c = 0; c < 2; c++) {
      const src = rendered.getChannelData(c);
      const out = new Float32Array(loopFrames);
      out.set(src.subarray(0, loopFrames));
      for (let i = loopFrames; i < src.length; i++) out[(i - loopFrames) % loopFrames] += src[i];
      channels.push(out);
    }
    return channels;
  }

  /**
   * Renderiza `loops` repeticiones del patrón en un OfflineAudioContext y
   * devuelve un archivo WAV (16-bit) o MP3 (192 kbps, compatible con WhatsApp).
   */
  async exportAudio(project: Project, format: AudioExportFormat, loops = 1, sampleRate = 44100): Promise<Blob> {
    const channels = await this.renderLoopChannels(project, loops, sampleRate);
    return format === 'mp3' ? encodeMp3(channels, sampleRate, 192) : encodeWav(channels, sampleRate);
  }

  async exportWav(project: Project, loops = 1, sampleRate = 44100): Promise<Blob> {
    return this.exportAudio(project, 'wav', loops, sampleRate);
  }
}

/** Instancia única compartida por toda la app. */
export const engine = new AudioEngine();
