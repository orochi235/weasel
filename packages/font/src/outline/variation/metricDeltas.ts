/** What an instance changes of the font-wide metrics: `MVAR`'s deltas to fields of `OS/2`, `hhea`, `vhea`, `post`, and `gasp`. */

import { getOwn } from '@weasel-js/registry';
import { tableOf } from '../container/sfnt';
import { tagAt } from '../container/tag';
import { inRange } from './inRange';
import { itemVariationStore } from './itemVariationStore';

type MetricTable = 'OS/2' | 'hhea' | 'vhea' | 'post' | 'gasp';

/**
 * The field each `MVAR` tag varies: its table, its byte offset there, and the name opentype.js reads it under. The
 * horizontal line metrics have tags for `OS/2`'s typo and win fields alone; `hhea`'s do not vary.
 */
const FIELDS: Readonly<Record<string, readonly [MetricTable, at: number, name: string]>> = {
  hasc: ['OS/2', 68, 'sTypoAscender'], hdsc: ['OS/2', 70, 'sTypoDescender'], hlgp: ['OS/2', 72, 'sTypoLineGap'],
  hcla: ['OS/2', 74, 'usWinAscent'], hcld: ['OS/2', 76, 'usWinDescent'],
  xhgt: ['OS/2', 86, 'sxHeight'], cpht: ['OS/2', 88, 'sCapHeight'],
  sbxs: ['OS/2', 10, 'ySubscriptXSize'], sbys: ['OS/2', 12, 'ySubscriptYSize'],
  sbxo: ['OS/2', 14, 'ySubscriptXOffset'], sbyo: ['OS/2', 16, 'ySubscriptYOffset'],
  spxs: ['OS/2', 18, 'ySuperscriptXSize'], spys: ['OS/2', 20, 'ySuperscriptYSize'],
  spxo: ['OS/2', 22, 'ySuperscriptXOffset'], spyo: ['OS/2', 24, 'ySuperscriptYOffset'],
  strs: ['OS/2', 26, 'yStrikeoutSize'], stro: ['OS/2', 28, 'yStrikeoutPosition'],
  hcrs: ['hhea', 18, 'caretSlopeRise'], hcrn: ['hhea', 20, 'caretSlopeRun'], hcof: ['hhea', 22, 'caretOffset'],
  vasc: ['vhea', 4, 'ascent'], vdsc: ['vhea', 6, 'descent'], vlgp: ['vhea', 8, 'lineGap'],
  vcrs: ['vhea', 18, 'caretSlopeRise'], vcrn: ['vhea', 20, 'caretSlopeRun'], vcof: ['vhea', 22, 'caretOffset'],
  undo: ['post', 8, 'underlinePosition'], unds: ['post', 10, 'underlineThickness'],
};

function gaspField(tag: string): readonly [MetricTable, number, string] | undefined {
  if (!/^gsp[0-9]$/.test(tag)) return undefined;
  return ['gasp', 4 + Number(tag[3]) * 4, tag];
}

/** A change to one 16-bit field, in whole font units. */
export interface MetricDelta { table: MetricTable; at: number; name: string; delta: number }

/** The changes `MVAR` makes at normalized `coords`; none in a font without one, or whose `MVAR` cannot be read. */
export function metricDeltas(sfnt: ArrayBuffer, coords: readonly number[]): readonly MetricDelta[] {
  const mvar = tableOf(sfnt, 'MVAR');
  return (mvar && inRange(() => {
    const deltaOf = itemVariationStore(mvar, mvar.getUint16(10), coords);
    if (mvar.getUint16(0) !== 1 || !deltaOf) return null;
    const size = mvar.getUint16(6);
    const found = new Map<string, MetricDelta>();
    for (let i = 0; i < mvar.getUint16(8); i++) {
      const at = 12 + i * size;
      const tag = tagAt(mvar, at);
      const field = getOwn(FIELDS, tag) ?? gaspField(tag);
      if (!field) continue;
      const [table, offset, name] = field;
      const delta = Math.round(deltaOf(mvar.getUint16(at + 4), mvar.getUint16(at + 6)));
      if (delta !== 0) found.set(tag, { table, at: offset, name, delta });
    }
    return [...found.values()];
  })) ?? [];
}

/** `fields`, a parsed table, with the changes `deltas` makes to it; a field it does not state is left out. */
export function withMetricDeltas<T extends object>(
  fields: T | undefined, table: MetricTable, deltas: readonly MetricDelta[],
): T | undefined {
  if (!fields) return fields;
  const changes = new Map(deltas.filter((d) => d.table === table).map((d) => [d.name, d.delta]));
  if (changes.size === 0) return fields;
  return Object.fromEntries(Object.entries(fields).map(([name, value]: [string, unknown]) =>
    [name, typeof value === 'number' ? value + (changes.get(name) ?? 0) : value])) as T;
}
