import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from './theme';
import type { ColorName } from './tokens';

/** One icon family: 24-unit grid, 1.75 stroke, square joins, drawn for this app. */
const PATHS = {
  today: 'M4 6h16v14H4zM4 10.5h16M8.5 3.5V7M15.5 3.5V7M8.5 15l2.5 2.5 4.5-4.5',
  train: 'M9 12h6M6 6.5h3v11H6zM15 6.5h3v11h-3zM3 9.5v5M21 9.5v5',
  progress: 'M4 4v16h16M7.5 15.5l4-4.5 3 2.5L20 7M20 11V7h-4',
  fuel: 'M3.5 11.5h17a8.5 8.5 0 0 1-5 7.7V20.5h-7v-1.3a8.5 8.5 0 0 1-5-7.7zM9 8c0-2 2-2 2-4M14 8c0-2 2-2 2-4',
  profile: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c.6-3.8 3.6-5.5 7.5-5.5s6.900 1.700 7.500 5.500',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5l4.500 4.500L19 7.500',
  close: 'M6 6l12 12M18 6L6 18',
  back: 'M14.500 5.500L8 12l6.500 6.500',
  next: 'M9.500 5.500L16 12l-6.500 6.500',
  down: 'M5.500 9.500L12 16l6.500-6.500',
  up: 'M5.500 14.500L12 8l6.500 6.500',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20.500 20.500',
  filter: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9.500v-5M8 19.500v-5',
  more: 'M5.500 12h.01M12 12h.01M18.500 12h.01',
  timer: 'M12 20.500a7.500 7.500 0 1 0 0-15 7.500 7.500 0 0 0 0 15zM12 9v4l2.500 2M9.500 3h5',
  play: 'M8 5l11 7-11 7z',
  trash: 'M4.500 7h15M9 7V4h6v3M6.500 7l1 13.500h9l1-13.500M10 11v6M14 11v6',
  edit: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19zM13.500 7l3.500 3.500',
  link: 'M10 14a4 4 0 0 1 0-5.500L13 5.500A4 4 0 0 1 18.500 11L17 12.500M14 10a4 4 0 0 1 0 5.500L11 18.500A4 4 0 0 1 5.500 13L7 11.500',
  swap: 'M4 8.500h14.500M15 5l3.500 3.500L15 12M20 15.500H5.500M9 12l-3.500 3.500L9 19',
  record: 'M7 4h10v5.500a5 5 0 0 1-10 0zM7 6H3.500c0 3 1.500 5 4 5M17 6h3.500c0 3-1.500 5-4 5M12 14.500V18M8 20.500h8',
  streak: 'M12 3c.5 4 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.500 1.500-4 2.500-5 .5 2 1.500 2.500 2 2.500C11.500 9 10.500 6 12 3z',
  bell: 'M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4',
  lock: 'M5.500 10.500h13v10h-13zM8.500 10.500V7.500a3.500 3.500 0 0 1 7 0v3M12 14.500v2.500',
  export: 'M12 15V4M8 7.500L12 3.500l4 4M5 13v7h14v-7',
  import: 'M12 4v11M8 11.500l4 4 4-4M5 15v5h14v-5',
  copy: 'M9 9h11v11H9zM5.500 15H4V4h11v1.500',
  list: 'M8.500 6.500H20M8.500 12H20M8.500 17.500H20M4 6.500h.01M4 12h.01M4 17.500h.01',
  settings: 'M4 7h8M16 7h4M4 17h4M12 17h8M14 9.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600zM10 19.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600z',
  info: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 11v5.500M12 7.800h.01',
  steps: 'M7.500 4c2 0 3 2 3 4.500S9.500 13 8 13s-3-2-3-4.500S5.500 4 7.500 4zM5.500 15.500l4 .3c0 2-.700 3.200-2 3.200s-2-1.200-2-3.500zM16.500 7c2 0 2.500 2 2.500 4.500S17.500 16 16 16s-2.500-2-2.500-4.500S14.500 7 16.500 7zM14.500 18.300l4-.3c0 2.300-.700 3.500-2 3.500s-2-1.200-2-3.200z',
  scale: 'M4 4.500h16v15H4zM8 9.500a5.500 5.500 0 0 1 8 0M12 12l1.500-3',
  target: 'M12 20.500a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  camera: 'M3.500 7.500h4L9 5h6l1.500 2.500h4v12h-17zM12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  history: 'M4.500 12a7.500 7.500 0 1 0 2.500-5.600L4.500 8.500M4.500 4.500v4h4M12 8v4.500l3 1.800',
  skip: 'M6 5l9 7-9 7zM18 5v14',
  bodyweight: 'M12 6.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 9.500h14M9.500 9.500V21M14.500 9.500V21M9.500 15h5',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 22, color = 'text' }: { name: IconName; size?: number; color?: ColorName }) {
  const { c } = useTheme();
  const filled = name === 'play' || name === 'skip';
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path
        d={PATHS[name]}
        stroke={c[color]}
        fill={filled ? c[color] : 'none'}
        strokeWidth={name === 'more' ? 3 : 1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** The mark: an F whose arms are two plates of different size loaded on one bar. */
export function Logo({ size = 40, color = 'primary' }: { size?: number; color?: ColorName }) {
  const { c } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityLabel="FitConnect">
      <Path d="M10 5h8v38h-8z" fill={c[color]} />
      <Path d="M21 5h19v11H21z" fill={c[color]} />
      <Path d="M21 20h12v9H21z" fill={c.target} />
    </Svg>
  );
}
