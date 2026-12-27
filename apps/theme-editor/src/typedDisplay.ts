import { decimal } from '@weasel-js/quantity';

/** How a slider's readout shows a value that can be finer than the slider's step, typed or computed: to four places, which
 *  drops the float noise of a unit conversion. */
export const TYPED_DISPLAY = decimal({ maxPlaces: 4, grouping: false });
