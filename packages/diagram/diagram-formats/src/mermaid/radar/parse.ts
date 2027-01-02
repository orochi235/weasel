/** A Mermaid radar's statements, read into the chart they describe. */
import type { RadarAxis, RadarCurve, RadarData } from '@weasel-js/plot';
import { readsKey, vocabulary, type ReadKey } from '@weasel-js/registry';
import { lineError } from '../../lineError';
import { requireNumber } from '../common/number';
import type { Statement } from '../common/lines';

const FORMAT = 'Mermaid';
/** An axis or a curve: its id, then an optional quoted label in brackets. */
const ITEM = /\s*([A-Za-z_][\w-]*)\s*(?:\[\s*"([^"]*)"\s*\])?\s*/y;

/** A curve whose values name their axes, resolved once every axis is known. */
interface PendingCurve {
  curve: Omit<RadarCurve, 'values'>;
  entries: { axis?: string; value: number }[];
  line: number;
}

/** An id and its label off `text` at `at`, and where it ends; `null` when no id starts there. */
function itemAt(text: string, at: number): { id: string; label?: string; end: number } | null {
  ITEM.lastIndex = at;
  const m = ITEM.exec(text);
  if (m === null) return null;
  return { id: m[1]!, ...(m[2] !== undefined ? { label: m[2] } : {}), end: ITEM.lastIndex };
}

/** `axis a["A"], b, …` as its axes. */
function axesOf(rest: string, line: number): RadarAxis[] {
  const out: RadarAxis[] = [];
  let at = 0;
  for (;;) {
    const item = itemAt(rest, at);
    if (item === null) throw lineError(FORMAT, line, `"${rest.slice(at).trim()}" is not an axis`);
    out.push({ id: item.id, ...(item.label !== undefined ? { label: item.label } : {}) });
    if (item.end >= rest.length) return out;
    if (rest[item.end] !== ',') throw lineError(FORMAT, line, `"${rest.slice(item.end).trim()}" is not an axis`);
    at = item.end + 1;
  }
}

/** `{1, 2}` or `{a: 1, b: 2}` as its entries. */
function entriesOf(body: string, line: number): PendingCurve['entries'] {
  const parts = body.split(',').map((p) => p.trim());
  if (parts.length === 1 && parts[0] === '') return [];
  const entries = parts.map((p) => {
    const keyed = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/s.exec(p);
    return keyed === null ? { value: requireNumber(p, line) } : { axis: keyed[1]!, value: requireNumber(keyed[2]!.trim(), line) };
  });
  if (entries.some((e) => e.axis === undefined) && entries.some((e) => e.axis !== undefined)) {
    throw lineError(FORMAT, line, 'a curve\'s values are either all named by axis or none are');
  }
  return entries;
}

/** `curve a["A"]{…}, b{…}` as its curves, their values still to be matched to the axes. */
function curvesOf(rest: string, line: number): PendingCurve[] {
  const out: PendingCurve[] = [];
  let at = 0;
  for (;;) {
    const item = itemAt(rest, at);
    if (item === null || rest[item.end] !== '{') throw lineError(FORMAT, line, `"${rest.slice(at).trim()}" is not a curve`);
    const close = rest.indexOf('}', item.end);
    if (close < 0) throw lineError(FORMAT, line, 'a curve with no closing "}"');
    out.push({ curve: { id: item.id, ...(item.label !== undefined ? { label: item.label } : {}) }, entries: entriesOf(rest.slice(item.end + 1, close), line), line });
    const next = rest.slice(close + 1).trim();
    if (next === '') return out;
    if (!next.startsWith(',')) throw lineError(FORMAT, line, `"${next}" is not a curve`);
    at = rest.indexOf(',', close) + 1;
  }
}

/** A curve's values in axis order. Throws, naming its line, on a count that does not match, an axis left out, or values
 *  named by axis where an axis id is declared twice, which leaves the name meaning either. */
function resolve(p: PendingCurve, axes: readonly RadarAxis[]): RadarCurve {
  const { curve, entries, line } = p;
  if (entries.every((e) => e.axis === undefined)) {
    if (entries.length !== axes.length) throw lineError(FORMAT, line, `curve "${curve.id}" has ${entries.length} value(s) for ${axes.length} axes`);
    return { ...curve, values: entries.map((e) => e.value) };
  }
  const twice = axes.find((a, i) => axes.findIndex((b) => b.id === a.id) !== i);
  if (twice !== undefined) throw lineError(FORMAT, line, `curve "${curve.id}" names its values by axis, and axis "${twice.id}" is declared twice`);
  const named = new Set<string | undefined>();
  for (const e of entries) {
    if (!axes.some((a) => a.id === e.axis)) throw lineError(FORMAT, line, `curve "${curve.id}" names no axis "${e.axis}"`);
    if (named.has(e.axis)) throw lineError(FORMAT, line, `curve "${curve.id}" has two values for axis "${e.axis}"`);
    named.add(e.axis);
  }
  const values = axes.map((a) => {
    const e = entries.find((x) => x.axis === a.id);
    if (e === undefined) throw lineError(FORMAT, line, `curve "${curve.id}" has no value for axis "${a.id}"`);
    return e.value;
  });
  return { ...curve, values };
}

/** Joins a curve whose braces run over several statements into one. */
function joined(body: readonly Statement[]): Statement[] {
  const out: Statement[] = [];
  for (let k = 0; k < body.length; k++) {
    let s = body[k]!;
    const open = (t: string) => {
      const bare = t.replace(/"[^"]*"/g, '');
      return (bare.match(/\{/g)?.length ?? 0) - (bare.match(/\}/g)?.length ?? 0);
    };
    while (/^curve\b/.test(s.text) && open(s.text) > 0 && k + 1 < body.length) s = { ...s, text: `${s.text} ${body[++k]!.text}` };
    out.push(s);
  }
  return out;
}

/** The statements that set one option of the chart. Mermaid refuses any it does not know, and so does {@link parseRadarBody}. */
export const RADAR_KEYS = vocabulary({ max: 'read', min: 'read', ticks: 'read', graticule: 'read', showLegend: 'read' });

type RadarOptions = Partial<Pick<RadarData, 'min' | 'max' | 'ticks' | 'graticule' | 'showLegend'>>;

function readOption(opts: RadarOptions, key: ReadKey<(typeof RADAR_KEYS)['rules']>, value: string, line: number): void {
  switch (key) {
    case 'max':
    case 'min':
    case 'ticks': opts[key] = requireNumber(value, line); break;
    case 'graticule':
      if (value !== 'circle' && value !== 'polygon') throw lineError(FORMAT, line, `"${value}" is not a graticule; it is circle or polygon`);
      opts.graticule = value;
      break;
    case 'showLegend':
      if (value !== 'true' && value !== 'false') throw lineError(FORMAT, line, `"${value}" is not true or false`);
      opts.showLegend = value === 'true';
      break;
  }
}

/** The chart `body` describes, its `title` statement apart. Throws, naming the line, on a statement it cannot read. */
export function parseRadarBody(body: readonly Statement[]): { data: RadarData; title?: string } {
  const axes: RadarAxis[] = [];
  const pending: PendingCurve[] = [];
  const opts: RadarOptions = {};
  let title: string | undefined;
  for (const { text, line } of joined(body)) {
    const m = /^(\S+)\s*(.*)$/s.exec(text)!;
    const keyword = m[1]!;
    const rest = m[2]!.trim();
    switch (keyword) {
      case 'title': title = rest; break;
      case 'axis': axes.push(...axesOf(rest, line)); break;
      case 'curve': pending.push(...curvesOf(rest, line)); break;
      default:
        if (readsKey(RADAR_KEYS, keyword)) readOption(opts, keyword, rest, line);
        else throw lineError(FORMAT, line, `"${keyword}" is not a radar statement`);
    }
  }
  const curves = pending.map((p) => resolve(p, axes));
  return { data: { kind: 'radar', axes, curves, ...opts }, ...(title !== undefined ? { title } : {}) };
}
