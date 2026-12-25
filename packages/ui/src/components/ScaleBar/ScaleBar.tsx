import type { CSSProperties, ReactElement } from 'react';
import { multiplier, PIXELS, present, scaleBar, type UnitScope, type UnitValue } from '@weasel-js/quantity';
import s from './ScaleBar.module.css';
import { useFieldLocale } from '../../useFieldLocale';

/** Props for {@link ScaleBar}. */
export interface ScaleBarProps {
  /** Screen pixels one world unit covers: the view's `scale.x`. */
  zoom: number;
  /** The unit scopes of the frame it measures, outermost first. Pass the
   *  root's alone for the board, or `sceneSharedUnitScopes` of the selection
   *  to read the frame the selection sits in. Default: a board measured in pixels. */
  scopes?: readonly UnitScope[];
  /** The longest the bar should be, in screen pixels. Default 140. When none of the lengths fits, the shortest is
   *  drawn and runs past it. */
  maxPx?: number;
  /** The lengths it chooses among, in the frame's units; at least one, or it throws. Default: 1, 2 and 5
   *  of every decade of every unit its system carries. */
  lengths?: readonly UnitValue[];
  /** Additional class for the root, to place it. */
  className?: string;
}

const PIXEL_BOARD: readonly UnitScope[] = [{ system: PIXELS }];

/**
 * A scale bar: a rule as long on screen as a round length of the frame it
 * measures, labeled with that length. It reads the frame's unit scopes, so
 * inside a frame drawn at a declared magnification it shows that frame's true
 * lengths and says what size it is drawn at.
 */
export function ScaleBar({ zoom, scopes = PIXEL_BOARD, maxPx, lengths, className }: ScaleBarProps): ReactElement {
  const locale = useFieldLocale();
  const bar = scaleBar({ pxPerUnit: zoom, scopes, locale, ...(maxPx === undefined ? {} : { maxPx }), ...(lengths ? { lengths } : {}) });
  const drawn = bar.magnification === 1 ? null : `drawn at ${present(bar.magnification, multiplier({ figures: 3 }), { locale }).text}`;
  const span = { '--wzl-scale-bar-px': `${bar.px}px` } as CSSProperties;
  return (
    <div className={[s.bar, className].filter(Boolean).join(' ')} role="img" aria-label={`Scale: ${bar.label}${drawn ? `, ${drawn}` : ''}`}>
      <span className={s.rule} style={span} />
      <span className={s.label}>{bar.label}</span>
      {drawn && <span className={s.drawn}>{drawn}</span>}
    </div>
  );
}
