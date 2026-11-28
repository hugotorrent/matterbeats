import type { Waveform } from '../../audio/types';

type IconProps = { className?: string; size?: number };

const base = (size = 14) => ({ width: size, height: size, viewBox: '0 0 24 24', fill: 'none' as const });

export const PlayIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M7 4.5v15l12-7.5-12-7.5z" fill="currentColor" />
  </svg>
);

export const PauseIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" />
    <rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" />
  </svg>
);

export const StopIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <rect x="5.5" y="5.5" width="13" height="13" rx="1.5" fill="currentColor" />
  </svg>
);

export const DownloadIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />
  </svg>
);

export const PianoIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className}>
    <rect x="3" y="4" width="18" height="16" rx="1.5" stroke="currentColor" strokeWidth={1.8} />
    <path d="M9 4v16M15 4v16" stroke="currentColor" strokeWidth={1.5} />
    <rect x="7.2" y="4" width="3.6" height="9" fill="currentColor" />
    <rect x="13.2" y="4" width="3.6" height="9" fill="currentColor" />
  </svg>
);

export const MixerIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={2} strokeLinecap="round">
    <path d="M6 3v18M12 3v18M18 3v18" opacity={0.45} />
    <rect x="3.5" y="13" width="5" height="3" rx="1" fill="currentColor" />
    <rect x="9.5" y="7" width="5" height="3" rx="1" fill="currentColor" />
    <rect x="15.5" y="15" width="5" height="3" rx="1" fill="currentColor" />
  </svg>
);

export const TrashIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </svg>
);

export const KeyboardIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
    <rect x="2.5" y="6" width="19" height="12" rx="2" />
    <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" />
  </svg>
);

export const ChevronIcon = ({ className, size, up }: IconProps & { up?: boolean }) => (
  <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <path d={up ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
  </svg>
);

export const SaveIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 4h11l3 3v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z" />
    <path d="M8 4v5h7V4M8 21v-6h8v6" />
  </svg>
);

export const FolderIcon = ({ className, size }: IconProps) => (
  <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
  </svg>
);

const WAVE_PATHS: Record<Waveform, string> = {
  sine: 'M2 12c2.5-8 5.5-8 8 0s5.5 8 8 0 2-4 4-4',
  triangle: 'M2 12l5-7 10 14 5-7',
  sawtooth: 'M2 17L11 6v11l9-11v11',
  square: 'M2 17V7h5v10h5V7h5v10h5',
};

export const WaveIcon = ({ wave, className, size = 18 }: IconProps & { wave: Waveform }) => (
  <svg {...base(size)} className={className} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d={WAVE_PATHS[wave]} />
  </svg>
);
