import { describe, expect, it } from 'vitest';
import { markLayers } from './mark';

describe('markLayers', () => {
  it('gives a part drawn without a stroke exactly one stroke-width in the cut, the band', () => {
    const { cut } = markLayers('<path stroke-width="1" stroke="none" d="M0 0h4"/>');
    expect(cut.body.match(/stroke-width=/g)).toHaveLength(1);
    expect(cut.body).toBe('<path stroke-width="6" d="M0 0h4"/>');
  });

  it('fills a part drawn with fill="none" in the cut, so the cut clears its interior', () => {
    const { cut, mark } = markLayers('<circle cx="10" cy="10" r="6" fill="none"/>');
    expect(cut.body).toBe('<circle cx="10" cy="10" r="6"/>');
    expect(mark.body).toBe('<circle cx="10" cy="10" r="6" fill="none"/>');
  });

  it('reads a part\'s attributes in either quote and any spacing, cutting the same silhouette', () => {
    const attrsOf = (body: string) => Object.fromEntries([...body.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((a) => [a[1], a[2] ?? a[3]]));
    const spellings = [
      '<path fill="none" stroke="none" stroke-width="1" fill-rule="evenodd" d="M0 0h4"/>',
      "<path fill='none' stroke='none' stroke-width='1' fill-rule='evenodd' d='M0 0h4'/>",
      '<path\n  fill = "none"\tstroke= \'none\'  stroke-width ="1" fill-rule=\'evenodd\' d="M0 0h4"/>',
    ];
    for (const body of spellings) {
      const { cut, mark } = markLayers(body);
      expect(attrsOf(cut.body), body).toEqual({ 'stroke-width': '6', d: 'M0 0h4' });
      expect(mark.body).toBe(body);
    }
  });

  it('reads a tag whole when a quoted value holds a >', () => {
    const { cut } = markLayers('<path data-note="a>b" fill="none" d="M0 0h4"/>');
    expect(cut.body).toBe('<path data-note="a>b" d="M0 0h4"/>');
  });
});
