import { describe, expect, it } from 'vitest';
import { parseSvg } from './parse';
import { isDeclarationHonored, isDeclarationInvalid, readProperty } from './properties';
import type { SvgNode, SvgPathNode } from './types';

const parse = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
const leafOf = (n: SvgNode): SvgNode => (n.kind === 'group' ? leafOf(n.children[0]) : n);

describe('a length with a unit CSS does not have', () => {
  it('is dropped, so a lower-ranked stroke-width stands', () => {
    const { nodes } = parse('<path d="M0 0L9 9" stroke="#000" stroke-width="4" style="stroke-width: 20xp"/>');
    expect((leafOf(nodes[0]) as SvgPathNode).stroke).toMatchObject({ width: 4 });
  });

  it('is invalid for every length reader, where a real unit it does not convert is not', () => {
    for (const prop of ['stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'font-size', 'letter-spacing', 'baseline-shift']) {
      expect(isDeclarationInvalid(prop, '20xp'), prop).toBe(true);
      expect(readProperty(prop as 'stroke-width', '20xp'), prop).toBeUndefined();
      expect(isDeclarationInvalid(prop, '20cqw'), prop).toBe(false);
    }
    expect(isDeclarationHonored('stroke-width', '20xp')).toBe(false);
  });
});
