/** A Mermaid quadrant chart's statements read into the parts of its spec. */
import type { QuadrantAxis, QuadrantPoint, QuadrantPointStyle } from '@weasel-js/plot';
import { vocabulary, type ReadKey } from '@weasel-js/registry';
import { lineError } from '../../lineError';
import { requireNumber } from '../common/number';
import type { Statement } from '../common/lines';
import { unquote } from '../xychart/parse';

/** Text bare or in double quotes, its quotes and Mermaid's `#quot;` read. */
export const textOf = (s: string): string => {
  const t = s.trim();
  return t.length > 1 && t.startsWith('"') && t.endsWith('"') ? unquote(t) : t;
};

/** Where the first `-->` outside double quotes starts, or -1. */
function arrowAt(rest: string): number {
  let quoted = false;
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '"') quoted = !quoted;
    else if (!quoted && rest.startsWith('-->', i)) return i;
  }
  return -1;
}

/** One end of an axis, `''` where it is blank: a writer spells an absent low end `" "`, since Mermaid wants text before the arrow. */
const endOf = (s: string): string => {
  const t = textOf(s);
  return t.trim() === '' ? '' : t;
};

/** `Low --> High`, `Low -->` or `Low` as an axis's ends, a blank one absent. */
export function axisOf(rest: string): QuadrantAxis {
  const at = arrowAt(rest);
  const low = endOf(at < 0 ? rest : rest.slice(0, at));
  const high = at < 0 ? '' : endOf(rest.slice(at + 3));
  return { ...(low !== '' ? { low } : {}), ...(high !== '' ? { high } : {}) };
}

/** What a point's or a class's style is read from. Mermaid refuses any other key, and so does {@link styleOf}. */
export const POINT_STYLE_KEYS = vocabulary({ radius: 'read', color: 'read', 'stroke-color': 'read', 'stroke-width': 'read' });

/** `radius: 10, color: #ff3300, stroke-color: #10f0f0, stroke-width: 5px` as a style. Throws, naming the line, on
 *  anything else. */
export function styleOf(text: string, line: number): QuadrantPointStyle {
  const style: QuadrantPointStyle = {};
  for (const part of text.split(',').map((p) => p.trim()).filter((p) => p !== '')) {
    const m = /^([\w-]+)\s*:\s*(\S+)$/.exec(part);
    if (m === null) throw lineError('Mermaid', line, `"${part}" is not a point style`);
    const key = m[1]!;
    const value = m[2]!;
    switch (key as ReadKey<(typeof POINT_STYLE_KEYS)['rules']>) {
      case 'radius': style.radius = requireNumber(value, line); break;
      case 'color': style.color = value; break;
      case 'stroke-color': style.strokeColor = value; break;
      case 'stroke-width': style.strokeWidth = requireNumber(value.replace(/px$/, ''), line); break;
      default: throw lineError('Mermaid', line, `"${key}" is not a point style`);
    }
  }
  return style;
}

const POINT = /^("[^"]*"|.+?)(?::::([\w-]+))?\s*:\s*\[([^\]]*)\](.*)$/s;

/** `Name:::class: [x, y] styles` as a point, or `null` for a line that is not one. Throws, naming the line, on
 *  coordinates that are not numbers from 0 to 1. */
export function pointOf(s: Statement): QuadrantPoint | null {
  const m = POINT.exec(s.text);
  if (m === null) return null;
  const coords = m[3]!.split(',').map((c) => c.trim());
  if (coords.length !== 2) throw lineError('Mermaid', s.line, `a point takes [x, y], not [${m[3]}]`);
  const [x, y] = coords.map((c) => requireNumber(c, s.line)) as [number, number];
  if (x < 0 || x > 1 || y < 0 || y > 1) throw lineError('Mermaid', s.line, `a point's x and y run from 0 to 1, and [${coords.join(', ')}] does not`);
  const style = styleOf(m[4]!, s.line);
  return {
    name: textOf(m[1]!), x, y,
    ...(m[2] !== undefined ? { className: m[2] } : {}),
    ...(Object.keys(style).length > 0 ? { style } : {}),
  };
}
