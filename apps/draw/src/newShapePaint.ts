import { DEFAULT_ACTIVE_PAINTS, toolOptionPaint, type ActivePaint } from '@weasel-js/editing';

/** What a new shape is painted with before anyone picks a paint: a blue fill rather than the white default, so it
 *  lands visible against the white page, and a black stroke. Tool option defaults, so in their one spelling
 *  (`toolOptionPaint`). */
export const INITIAL_FILL: ActivePaint = toolOptionPaint({ color: '#7ab8d4' });
export const INITIAL_STROKE: ActivePaint = DEFAULT_ACTIVE_PAINTS.stroke;
