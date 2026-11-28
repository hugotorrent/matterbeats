/**
 * Reloj del secuenciador en un Web Worker. Los timers del hilo principal se
 * congelan o retrasan cuando la pestaña está en segundo plano o el render está
 * ocupado; el worker emite "ticks" regulares y el motor usa lookahead
 * scheduling sobre el reloj del AudioContext, por lo que el tempo no tiene jitter.
 */

type ClockCommand = { cmd: 'start'; interval: number } | { cmd: 'stop' };

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<ClockCommand>) => void) | null;
  postMessage: (msg: unknown) => void;
};

let timer: ReturnType<typeof setInterval> | null = null;

scope.onmessage = (e) => {
  const data = e.data;
  if (data.cmd === 'start') {
    if (timer !== null) clearInterval(timer);
    scope.postMessage('tick');
    timer = setInterval(() => scope.postMessage('tick'), data.interval);
  } else if (data.cmd === 'stop') {
    if (timer !== null) clearInterval(timer);
    timer = null;
  }
};
