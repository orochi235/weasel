import { CSS_LENGTH_UNITS } from '@weasel-js/quantity';
import { getOwn } from '@weasel-js/registry';

/** How many px one of `unit`, a lowercase CSS absolute unit, is; `undefined` for any other unit. */
export const absolutePx = (unit: string): number | undefined => getOwn(CSS_LENGTH_UNITS as Readonly<Record<string, number>>, unit);
