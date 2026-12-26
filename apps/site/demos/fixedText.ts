import { decimal, qty } from '@weasel-js/quantity';

/** `n` to `places` decimals, a negative with a true minus sign, for a demo's readout. */
export const fixedText = (n: number, places = 0): string => qty(n, decimal({ places, grouping: false })).text;
