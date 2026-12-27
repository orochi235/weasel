import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import type { SvgKitLeafData } from '../export/fromKit';
import { svgNodesToKitDrafts, type SvgNodesToKitDraftsOptions } from './unpack';

const MARK = '<g id="m" fill="#ff0000"><rect id="own" width="10" height="10"/><g><rect id="kid" x="20" width="10" height="10"/></g></g>';

/** The fill of `kid`, drafted under the mark `own` with each leaf put through `leaf`. */
function kidFill(leaf?: SvgNodesToKitDraftsOptions<SvgKitLeafData>['leaf']) {
  let n = 0;
  const drafts = svgNodesToKitDrafts<SvgKitLeafData>(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${MARK}</svg>`), () => `d${++n}`, {
    mark: (g) => g.id === 'm', ...(leaf ? { leaf } : {}),
  });
  return drafts.find((d) => d.source === 'kid')!.data.fill;
}
const RED = { paint: { color: '#ff0000' } };
const BLUE = { paint: { color: '#0000ff' } };

describe('a mark whose children take its paint', () => {
  it('hands them its paint as long as `leaf` leaves it', () => {
    expect(kidFill()).toBe('inherit');
    expect(kidFill((_id, { data }) => ({ ...data, label: 'x' }))).toBe('inherit');
  });

  it('leaves them the file\'s paint where `leaf` repaints it, in place or not', () => {
    expect(kidFill((_id, { data }, source) => (source.id === 'own' ? { ...data, fill: BLUE } : data))).toMatchObject(RED);
    expect(kidFill((_id, { data }, source) => {
      if (source.id === 'own') Object.assign((data.fill as { paint: object }).paint, { color: '#0000ff' });
      return data;
    })).toMatchObject(RED);
  });
});
