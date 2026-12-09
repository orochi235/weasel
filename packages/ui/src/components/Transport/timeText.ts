import { decimal, intlParts, present, spokenSign, textOf } from '@weasel-js/quantity';

/** `value` at exactly `places` decimals, ungrouped, in `locale`. */
function fixed(value: number, places: number, locale: string): string {
  return present(value, decimal({ places, grouping: false }), { locale }).text;
}

/** `ms` as seconds at `places` decimals in `locale`: `1.50s`, spoken `1.50 seconds`, the unit in `locale` too. Every
 *  time the playback controls write goes through here or {@link millisecondsText}, so a readout and a ruler beside it
 *  agree. */
export function secondsText(ms: number, places: number, locale: string): { text: string; spoken: string } {
  const spoken = textOf(intlParts(ms / 1000, locale, {
    style: 'unit', unit: 'second', unitDisplay: 'long', minimumFractionDigits: places, maximumFractionDigits: places, useGrouping: false,
  }));
  return { text: `${fixed(ms / 1000, places, locale)}s`, spoken: spokenSign(spoken, locale) };
}

/** `ms` at `places` decimals in `locale`: `250ms`. */
export function millisecondsText(ms: number, places: number, locale: string): string {
  return `${fixed(ms, places, locale)}ms`;
}
