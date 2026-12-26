/** What a clipped or partly hidden `<g>` is drafted as. */
import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import { svgNodesToKitDrafts, type SvgNodesToKitDraftsOptions } from './unpack';

function drafts(body: string, options: SvgNodesToKitDraftsOptions<Record<string, unknown>> = {}) {
  let n = 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene"><clipPath id="c"><path d="M0 0H5L0 5Z"/></clipPath>${body}</svg>`;
  return svgNodesToKitDrafts(parseSvg(svg, { keepHidden: true }), () => `n${n++}`, options);
}
const RECT = '<rect width="10" height="10" fill="#ff0000"/>';
const OPERANDS = `<g data-weasel-boolean="union" display="none">${RECT}${RECT}</g>`;
const EFFECT = 'wzs:effect="{&quot;kind&quot;:&quot;zigzag&quot;,&quot;size&quot;:4,&quot;ridges&quot;:3}" wzs:depends-on="[&quot;src&quot;]"';

describe('a <g> with a clip of its own', () => {
  it.each([
    ['a union', '', RECT + OPERANDS, { kind: 'mark', boolean: 'union' }],
    ['a union that draws nothing', '', OPERANDS, { kind: 'mark', boolean: 'union' }],
    ['a mark', 'wzs:role="mark"', `${RECT}<g>${RECT}</g>`, { kind: 'mark' }],
    ['a path effect', EFFECT, RECT, { kind: 'group', source: 'g', effect: { effect: { kind: 'zigzag' } } }],
  ])('drafts %s inside a clipping group, its opacity counted once', (_name, attrs, inner, expected) => {
    const [around, inside] = drafts(`<g id="g" clip-path="url(#c)" opacity="0.5" ${attrs}>${inner}</g>`);
    expect(around).toMatchObject({ kind: 'group', clip: 'outline', standsFor: 'g', pose: { x: 0, y: 0, width: 5, height: 5 } });
    expect(around).not.toHaveProperty('effect');
    expect(inside).toMatchObject({ ...expected, parentId: around!.id });
    expect(inside).not.toHaveProperty('clip');
    const leaves = drafts(`<g id="g" clip-path="url(#c)" opacity="0.5" ${attrs}>${inner}</g>`).filter((d) => (d.data as { fill?: { paint?: unknown } }).fill?.paint);
    for (const d of leaves) expect(d.data.fill).toMatchObject({ paint: { opacity: 0.5 } });
    expect(leaves.length).toBeGreaterThan(0);
  });

  it('asks `mark` once, of the <g> as the file has it', () => {
    const asked: boolean[] = [];
    const out = drafts(`<g clip-path="url(#c)">${RECT}</g>`, { mark: (g) => { asked.push(g.clip !== undefined); return g.clip !== undefined; } });
    expect(asked).toEqual([true]);
    expect(out.map((d) => d.kind)).toEqual(['group', 'mark']);
  });
});

describe('a mark whose own element is hidden', () => {
  it('is a group where something after it shows, so hiding the element hides nothing else', () => {
    const [group, own, kids, kid] = drafts(`<g wzs:role="mark"><rect width="10" height="10" display="none"/><g>${RECT}</g></g>`);
    expect(group!.kind).toBe('group');
    expect(own).toMatchObject({ kind: 'mark', hidden: true, parentId: group!.id });
    for (const d of [group, kids, kid]) expect(d).not.toHaveProperty('hidden');
    expect(kids!.parentId).toBe(group!.id);
  });

  it('stays a mark, hidden, where nothing after it shows', () => {
    const out = drafts(`<g wzs:role="mark"><rect width="10" height="10" display="none"/><g display="none">${RECT}</g></g>`);
    expect(out[0]).toMatchObject({ kind: 'mark', hidden: true });
    expect(out[1]!.parentId).toBe(out[0]!.id);
  });
});
