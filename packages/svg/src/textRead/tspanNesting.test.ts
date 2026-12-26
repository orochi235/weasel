import { describe, expect, it } from 'vitest';
import { NESTING_LIMIT, parseSvg } from '../read/parse';
import type { SvgTextNode } from '../types';

const WARNING = `elements nest more than ${NESTING_LIMIT} deep; what is deeper is not drawn`;

/** A text holding `shallow`, then a chain of `depth` tspans with `deep` in the innermost, then a rect beside it. */
const chained = (depth: number): string => '<svg xmlns="http://www.w3.org/2000/svg"><text x="0" y="10">'
  + `<tspan>shallow</tspan>${'<tspan>'.repeat(depth)}deep${'</tspan>'.repeat(depth)}</text>`
  + '<rect width="5" height="5"/></svg>';

const textOf = (node: SvgTextNode): string => node.text;

describe('a tspan chain nested past the limit', () => {
  it('leaves out what is deeper, keeping shallower text and siblings, with one warning', () => {
    const out = parseSvg(chained(NESTING_LIMIT + 10));
    expect(out.error).toBeUndefined();
    const [text, rect] = out.nodes;
    expect(text?.kind).toBe('text');
    expect(textOf(text as SvgTextNode)).toContain('shallow');
    expect(textOf(text as SvgTextNode)).not.toContain('deep');
    expect(rect?.kind).toBe('path');
    expect(out.warnings.filter((w) => w === WARNING)).toHaveLength(1);
  });
});
