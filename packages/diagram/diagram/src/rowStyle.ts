import type { Row, RowTextStyle } from './body';
import { weightOf } from './rowMeasure';

/** The face a diagram node's text is set in. `letterSpacing` is in world units. */
export type DiagramTextStyle = {
  fontFamily: string; fontSize: number; fontWeight?: number; fontStyle?: 'italic'; letterSpacing?: number; align?: 'center' | 'left' | 'right';
};

/** The smallest size text derived from a theme's is set at. */
export const MIN_FONT_SIZE = 1;

/** The face `s` names, `font` filling in what it leaves out. */
export const textFace = (s: RowTextStyle | undefined, font: { fontFamily: string; fontSize: number }): DiagramTextStyle => {
  const fontSize = s?.fontSize ?? font.fontSize;
  const weight = weightOf(s);
  return {
    fontFamily: s?.fontFamily ?? font.fontFamily,
    fontSize,
    ...(weight !== undefined ? { fontWeight: weight } : {}),
    ...(s?.italic === true ? { fontStyle: 'italic' as const } : {}),
    ...(s?.tracking ? { letterSpacing: s.tracking * fontSize } : {}),
  };
};

/** The face a body row's text is set in. A label row's is centered in the row, a header's set left. */
export function rowTextStyle(row: Row | undefined, font: { fontFamily: string; fontSize: number }): DiagramTextStyle {
  const styled = row?.kind === 'label' || row?.kind === 'field' || row?.kind === 'header';
  const face = textFace(styled ? row.style : undefined, font);
  if (row?.kind === 'label') return { ...face, align: 'center' };
  return row?.kind === 'header' ? { ...face, align: 'left' } : face;
}

/** The face a header's `aside` is set in, from its title's: the same, set right. */
export const asideFace = (title: DiagramTextStyle): DiagramTextStyle => ({ ...title, align: 'right' });

/** Records the part of a text face that belongs to the row itself. */
export function ownRowFont(style?: RowTextStyle): { ownFont?: readonly 'family'[] } {
  return style?.fontFamily === undefined ? {} : { ownFont: ['family'] };
}

/** Resizes a drawn face while preserving its letter spacing in ems. */
export function resizeTextFace(style: Record<string, unknown> | undefined, fontSize: number): Record<string, unknown> {
  const { letterSpacing, fontSize: oldSize } = style ?? {};
  const spacing = typeof letterSpacing === 'number' && typeof oldSize === 'number' && oldSize > 0 && oldSize !== fontSize
    ? { letterSpacing: (letterSpacing / oldSize) * fontSize } : {};
  return { ...style, fontSize, ...spacing };
}
