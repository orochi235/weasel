import { describe, expect, it } from 'vitest';
import { parseSvg } from './parse';

const parse = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);

describe('an <image> with a negative size', () => {
  it.each(['', ' transform="translate(5 0)"', ' transform="scale(-1 1)"'])('is dropped with a warning, under%s', (transform) => {
    const { nodes, warnings } = parse(`<image href="a.png" width="-20" height="10"${transform}/>`);
    expect(nodes).toEqual([]);
    expect(warnings.some((w) => w.includes('negative'))).toBe(true);
  });

  it('is dropped in the cropped form too', () => {
    const { nodes } = parse(
      '<g data-weasel-image="true" transform="translate(5 0)"><svg x="0" y="0" width="10" height="-4" viewBox="0 0 1 1">'
      + '<image href="a.png" x="0" y="0" width="1" height="1"/></svg></g>',
    );
    expect(nodes.filter((n) => n.kind === 'image')).toEqual([]);
  });
});
