/** What `svgNodesToKitDrafts` leaves with the children of a `<g>` it drafts as nothing. */
import { describe, expect, it } from 'vitest';
import { INHERIT } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import { svgNodesToKitDrafts, type SvgNodesToKitDraftsOptions } from './unpack';

function drafts(body: string, options: SvgNodesToKitDraftsOptions<Record<string, unknown>> = {}) {
  let n = 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene" viewBox="0 0 100 100">${body}</svg>`;
  return svgNodesToKitDrafts(parseSvg(svg, { keepHidden: true }), () => `n${n++}`, options);
}
const PAGE = 'wzs:role="page" wzs:page-id="p1"';
const RECT = '<rect width="10" height="10"/>';
const RED = { paint: { color: '#ff0000' } };
const BLUE = { paint: { color: '#0000ff' } };

describe('a page\'s <g>', () => {
  it('leaves the fill and stroke it sets on each draft under it', () => {
    const [leaf] = drafts(`<g ${PAGE} fill="#ff0000" stroke="#0000ff">${RECT}</g>`);
    expect(leaf).toMatchObject({ page: 'p1', parentId: null, data: { fill: RED, stroke: BLUE } });
  });

  it('fades the paint it leaves by its opacity', () => {
    const [leaf] = drafts(`<g ${PAGE} fill="#ff0000" opacity="0.5">${RECT}</g>`);
    expect(leaf!.data.fill).toEqual({ paint: { color: '#ff0000', opacity: 0.5 } });
  });

  it('leaves its paint on a group in it and on what that group holds', () => {
    const [group, leaf] = drafts(`<g ${PAGE} fill="#ff0000"><g>${RECT}</g></g>`);
    expect(group).toMatchObject({ kind: 'group', data: { fill: RED } });
    expect(leaf!.data.fill).toEqual(RED);
  });

  it('lets what is under it inherit from the group around the page', () => {
    const [group, leaf] = drafts(`<g fill="#ff0000"><g ${PAGE}>${RECT}</g></g>`);
    expect(group!.data.fill).toEqual(RED);
    expect(leaf!.data.fill).toBe(INHERIT);
  });

  it('hides what is under it where it is hidden', () => {
    expect(drafts(`<g ${PAGE} display="none">${RECT}</g>`)[0]).toMatchObject({ hidden: true });
  });
});

describe('a page\'s <g> under pageGroups', () => {
  const page = (attrs: string, inner = '<rect width="10" height="10"/>') =>
    drafts(`<clipPath id="c"><rect width="5" height="5"/></clipPath><g ${PAGE} clip-path="url(#c)" ${attrs}>${inner}</g>`, { pageGroups: true });

  it('is a group clipped to the page, without its background, whose paint what is in it takes', () => {
    const out = page('fill="#ff0000"', `<path wzs:role="background" d="M0 0H5V5H0Z" fill="#fff"/>${RECT}`);
    expect(out).toHaveLength(2);
    expect(out[0]).toMatchObject({ kind: 'group', clip: 'outline', page: 'p1', parentId: null, pose: { width: 5, height: 5 }, data: { fill: RED } });
    expect(out[1]).toMatchObject({ parentId: out[0]!.id, data: { fill: INHERIT } });
  });

  it('hides what is in it by being hidden itself', () => {
    const [group, leaf] = page('display="none"');
    expect(group).toMatchObject({ hidden: true });
    expect(leaf).not.toHaveProperty('hidden');
  });
});

describe('a mark\'s <g>', () => {
  it('leaves its paint on the mark\'s children where the mark is left out', () => {
    const left = drafts(`<g wzs:role="mark" fill="#ff0000"><rect id="own" width="10" height="10"/><g><rect id="kid" width="4" height="4"/></g></g>`,
      { leaf: (_id, { data }, source) => (source.id === 'own' ? null : data as Record<string, unknown>) });
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ parentId: null, data: { fill: RED } });
  });

  it('keeps the clip and the hiding of a mark that is left out', () => {
    const [group, kid] = drafts(`<clipPath id="c"><rect width="5" height="5"/></clipPath><g wzs:role="mark" display="none"><rect id="own" width="10" height="10"/>`
      + '<g clip-path="url(#c)"><rect id="kid" width="40" height="40"/></g></g>',
    { leaf: (_id, { data }, source) => (source.id === 'own' ? null : data as Record<string, unknown>) });
    expect(group).toMatchObject({ kind: 'group', clip: 'outline', hidden: true, parentId: null });
    expect(kid!.parentId).toBe(group!.id);
  });

  it('gives the mark the paint its element inherits, for its children to inherit', () => {
    const [mark, kid] = drafts(`<g wzs:role="mark" fill="#ff0000">${RECT}<g>${RECT}</g></g>`);
    expect(mark!.data.fill).toEqual(RED);
    expect(kid!.data.fill).toBe(INHERIT);
  });

  it('keeps on a child the paint its <g> sets and the mark\'s own element does not', () => {
    const [mark, kid] = drafts(`<g wzs:role="mark" fill="#ff0000"><rect width="10" height="10" fill="#0000ff"/><g>${RECT}</g></g>`);
    expect(mark!.data.fill).toEqual(BLUE);
    expect(kid!.data.fill).toEqual(RED);
  });
});
