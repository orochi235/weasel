import type { CSSProperties } from 'react';
import { colorRampCss, type ColorRamp } from '@weasel-js/paint';
import s from './RampSwatch.module.css';

/** Props for {@link RampSwatch}. */
export interface RampSwatchProps {
  ramp: ColorRamp;
  className?: string;
}

/** A color ramp as a small strip, low to high along the reading direction. Hidden from screen readers: its name is the caller's. */
export function RampSwatch({ ramp, className }: RampSwatchProps) {
  const vars = { '--ramp': colorRampCss(ramp), '--ramp-rtl': colorRampCss(ramp, 'left') } as CSSProperties;
  return <span aria-hidden="true" className={className ? `${s.swatch} ${className}` : s.swatch} style={vars} />;
}
