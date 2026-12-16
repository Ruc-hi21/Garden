const Svg = ({ children }) => <svg viewBox="-12 -12 24 24" width="24" height="24" aria-hidden="true">{children}</svg>;
const around = (n, draw) => Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${(360 / n) * i})`}>{draw}</g>);
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const LilyIcon = () => (
  <Svg>
    {around(6, <path d="M0 0C-4 -4 -3 -8 0 -11.5C3 -8 4 -4 0 0Z" fill="#fdfcf6" stroke="#8c9b78" strokeWidth=".8" />)}
    {around(6, <circle cy="-4" r=".9" fill="#b8611f" />)}
  </Svg>
);
export const LisianthusIcon = () => (
  <Svg>
    {around(5, <ellipse cy="-6" rx="5" ry="5.4" fill="#6a36ad" stroke="#b999e0" strokeWidth=".8" />)}
    {around(5, <ellipse cy="-3" rx="2.8" ry="3" fill="#9a70d0" />)}
    <circle r="1.8" fill="#dbe27e" />
  </Svg>
);
export const DigIcon = () => <Svg><path {...line} d="M4 -9L9 -4M6.5 -6.5L-1 1M-4 -2L2 4C0 8 -5 9 -9 9C-9 5 -8 0 -4 -2Z" /></Svg>;
const speaker = <path {...line} d="M-9 -3H-6L-1 -7V7L-6 3H-9Z" />;
export const SoundOnIcon = () => <Svg>{speaker}<path {...line} d="M3 -3.5A5 5 0 0 1 3 3.5M6 -6.5A9 9 0 0 1 6 6.5" /></Svg>;
export const SoundOffIcon = () => <Svg>{speaker}<path {...line} d="M3 -3L9 3M9 -3L3 3" /></Svg>;
export const ChevronIcon = ({ up }) => <Svg><path {...line} d={up ? 'M-6 3L0 -3L6 3' : 'M-6 -3L0 3L6 -3'} /></Svg>;
export const SunIcon = () => <Svg><circle {...line} r="4" />{around(8, <path {...line} d="M0 -7.5V-9.5" />)}</Svg>;
export const MoonIcon = () => <Svg><path {...line} d="M8 3A8.5 8.5 0 1 1 -3 -8A7 7 0 0 0 8 3Z" /></Svg>;
