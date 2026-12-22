/**
 * Colour, type and geometry for the whole app. Screens never write a raw colour or
 * font size; tests/contrast.test.ts checks every pairing below against WCAG AA.
 *
 * The palette is taken from competition plates, where colour already means load:
 * blue is the app's own voice and the one action to take, yellow is today's target,
 * green is work that is done, and red is loss or error. Nothing is coloured to decorate.
 */

export interface Palette {
  /** Page, panel, raised panel, and recessed wells such as inputs. */
  bg: string;
  surface: string;
  raised: string;
  sunken: string;
  line: string;
  lineStrong: string;

  text: string;
  textMuted: string;
  textFaint: string;

  /** Blue for text and icons; `primaryFill` for buttons. */
  primary: string;
  primaryFill: string;
  onPrimary: string;
  primarySoft: string;

  /** Yellow for today's target. `target` is a fill or mark, `targetText` is the readable version. */
  target: string;
  onTarget: string;
  targetText: string;
  targetSoft: string;

  success: string;
  successFill: string;
  onSuccess: string;
  successSoft: string;

  warning: string;
  danger: string;
  dangerFill: string;
  onDanger: string;
  dangerSoft: string;

  /** One blue, light to dark, for heatmaps: nothing, then four levels. */
  heat: [string, string, string, string, string];
  scrim: string;
}

export const DARK: Palette = {
  bg: '#0D1016', surface: '#151A22', raised: '#1D232D', sunken: '#090B10',
  line: '#262E3A', lineStrong: '#465165',
  text: '#F1F4F8', textMuted: '#A9B4C3', textFaint: '#8793A5',
  primary: '#8FABFF', primaryFill: '#3B66F5', onPrimary: '#FFFFFF', primarySoft: '#1A2547',
  target: '#F5C518', onTarget: '#171200', targetText: '#F5C518', targetSoft: '#2D270F',
  success: '#5BD19A', successFill: '#2FA56C', onSuccess: '#06140D', successSoft: '#11291D',
  warning: '#FFB35C',
  danger: '#FF9088', dangerFill: '#C93434', onDanger: '#FFFFFF', dangerSoft: '#35181A',
  heat: ['#1D232D', '#1F3170', '#2C4BB5', '#4B75F7', '#A6BDFF'],
  scrim: 'rgba(3, 5, 9, 0.68)',
};

export const LIGHT: Palette = {
  bg: '#F2F4F6', surface: '#FFFFFF', raised: '#FFFFFF', sunken: '#E8EBEF',
  line: '#DADFE6', lineStrong: '#A9B4C2',
  text: '#12161C', textMuted: '#465162', textFaint: '#5B6778',
  primary: '#1A45C9', primaryFill: '#1A45C9', onPrimary: '#FFFFFF', primarySoft: '#E3EAFD',
  target: '#F5C518', onTarget: '#171200', targetText: '#735500', targetSoft: '#FDF3CF',
  success: '#12663D', successFill: '#1B7F4E', onSuccess: '#FFFFFF', successSoft: '#DFF2E8',
  warning: '#8A4500',
  danger: '#B3261E', dangerFill: '#B3261E', onDanger: '#FFFFFF', dangerSoft: '#FCE6E4',
  heat: ['#E3E7EC', '#BDCDFB', '#7F9DF5', '#3F68E3', '#142F8C'],
  scrim: 'rgba(12, 16, 24, 0.45)',
};

export const space = { xxs: 4, xs: 8, sm: 12, md: 16, lg: 20, xl: 28, xxl: 40 } as const;
export const radius = { sm: 6, md: 10, full: 999 } as const;
/** Comfortable with sweaty hands: nothing tappable is smaller than this. */
export const TOUCH = 48;

export const font = {
  regular: 'SofiaSans-Regular',
  medium: 'SofiaSans-Medium',
  semibold: 'SofiaSans-SemiBold',
  bold: 'SofiaSans-Bold',
  figure: 'SofiaSansXC-Bold',
  figureHeavy: 'SofiaSansXC-ExtraBold',
} as const;

/**
 * Two voices. Sofia Sans for reading; its extra-condensed cut for titles and for
 * every number that matters, so 102.5 kg stays large in a narrow column.
 */
export const type = {
  display: { fontFamily: font.figureHeavy, fontSize: 64, lineHeight: 64 },
  title: { fontFamily: font.figureHeavy, fontSize: 38, lineHeight: 40 },
  heading: { fontFamily: font.figure, fontSize: 26, lineHeight: 30 },
  figureXl: { fontFamily: font.figureHeavy, fontSize: 48, lineHeight: 50 },
  figureLg: { fontFamily: font.figure, fontSize: 32, lineHeight: 34 },
  figure: { fontFamily: font.figure, fontSize: 24, lineHeight: 28 },
  bodyStrong: { fontFamily: font.semibold, fontSize: 17, lineHeight: 23 },
  body: { fontFamily: font.regular, fontSize: 16, lineHeight: 23 },
  small: { fontFamily: font.regular, fontSize: 14, lineHeight: 20 },
  smallStrong: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: font.medium, fontSize: 12.5, lineHeight: 17 },
} as const;

export type TypeVariant = keyof typeof type;
export type ColorName = { [K in keyof Palette]: Palette[K] extends string ? K : never }[keyof Palette];

export const motion = { fast: 140, base: 220, slow: 420 } as const;
