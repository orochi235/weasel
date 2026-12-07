import { describe, it, expect } from 'vitest';
import { parseSvg } from './parse';
import type { SvgGroupNode, SvgPathNode, SvgTextNode } from './types';
import { serializeSvg } from './serialize';
import { pathFromD, registerMarker, type MarkerEntry, type PolygonPath } from '@weasel-js/core';

const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">${body}</svg>`;

describe('marker parsing', () => {
  it('reads a known key off marker-end', () => {
    const { nodes } = parseSvg(wrap(
      '<line x1="0" y1="0" x2="50" y2="0" stroke="#000" marker-end="url(#arrow)"/>',
    ));
    expect((nodes[0] as SvgPathNode).stroke?.markerEnd).toBe('arrow');
  });

  it('reads a quoted url(), in an attribute and in a stylesheet', () => {
    const { nodes } = parseSvg(wrap(
      '<style>line { marker-start: url("#circle") }</style>' +
      `<line x1="0" y1="0" x2="50" y2="0" stroke="#000" marker-end="url('#arrow')"/>`,
    ));
    expect((nodes[0] as SvgPathNode).stroke?.markerStart).toBe('circle');
    expect((nodes[0] as SvgPathNode).stroke?.markerEnd).toBe('arrow');
  });

  it('reads all three positions', () => {
    const { nodes } = parseSvg(wrap(
      '<polyline points="0,0 25,25 50,0" stroke="#000" ' +
      'marker-start="url(#circle)" marker-mid="url(#square)" marker-end="url(#arrow)"/>',
    ));
    const path = nodes[0] as SvgPathNode;
    expect(path.stroke?.markerStart).toBe('circle');
    expect(path.stroke?.markerMid).toBe('square');
    expect(path.stroke?.markerEnd).toBe('arrow');
  });

  it('keeps a marker on a path whose stroke is none or unset, as SVG draws it', () => {
    const { nodes } = parseSvg(wrap(
      '<path d="M0 0L50 0" marker-end="url(#arrow)"/><path d="M0 0L50 0" stroke="none" marker-start="url(#circle)"/>',
    ));
    expect((nodes[0] as SvgPathNode).stroke).toMatchObject({ paint: { kind: 'none' }, markerEnd: 'arrow' });
    expect((nodes[1] as SvgPathNode).stroke).toMatchObject({ paint: { kind: 'none' }, markerStart: 'circle' });
    expect(serializeSvg([nodes[1]])).toMatch(/<path [^>]*stroke="none"[^>]*marker-start="url\(#circle\)"/);
  });

  it('inherits markers from a parent group', () => {
    const { nodes } = parseSvg(wrap(
      '<g stroke="#000" marker-end="url(#arrow)"><line x1="0" y1="0" x2="50" y2="0"/></g>',
    ));
    const group = nodes[0] as { children: typeof nodes };
    expect((group.children[0] as SvgPathNode).stroke?.markerEnd).toBe('arrow');
  });

  it('treats marker-end="none" as absent', () => {
    const { nodes } = parseSvg(wrap(
      '<line x1="0" y1="0" x2="50" y2="0" stroke="#000" marker-end="none"/>',
    ));
    expect((nodes[0] as SvgPathNode).stroke?.markerEnd).toBeUndefined();
  });

  it('warns and drops a marker the document does not define', () => {
    const { nodes, warnings, markers } = parseSvg(wrap(
      '<line x1="0" y1="0" x2="50" y2="0" stroke="#000" marker-end="url(#nowhere)"/>',
    ));
    expect((nodes[0] as SvgPathNode).stroke?.markerEnd).toBeUndefined();
    expect(warnings.join(' ')).toContain('nowhere');
    expect(markers).toBeUndefined();
  });
});

/** A marker's geometry at `size`, as plain rounded numbers. */
const coordsOf = (entry: MarkerEntry, size = 1): number[] => Array.from(
  (entry.path({ size, stroke: { paint: { color: '#000' } } }) as PolygonPath).coords,
  (v) => Math.round(v * 1e4) / 1e4 + 0,
);

// A hand-written arrowhead in the shape most SVG in the wild uses: a 10x10
// viewBox drawn pointing +X, anchored at its tip by refX / refY, sized by
// markerWidth / markerHeight in stroke widths.
const TRI = '<marker id="tri" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6"'
  + ' markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 Z" fill="#ff0000"/></marker>';
const lineWith = (attrs: string, defs = TRI, strokeWidth = 2) => wrap(
  `<defs>${defs}</defs><line x1="0" y1="0" x2="50" y2="0" stroke="#000"`
  + ` stroke-width="${strokeWidth}" ${attrs}/>`,
);

describe('ingesting a marker the kit has no key for', () => {
  it('reads its geometry, anchor, paint and orientation into an entry', () => {
    const { nodes, warnings, markers } = parseSvg(lineWith('marker-end="url(#tri)"'));
    expect(warnings).toEqual([]);
    const key = (nodes[0] as SvgPathNode).stroke?.markerEnd;
    expect(key).toMatch(/^tri-/);
    expect(markers).toHaveLength(1);
    const entry = markers![0];
    expect(entry.id).toBe(key);
    // viewBox 10 -> markerWidth 6 is 0.6 stroke widths per unit, and refX/refY
    // (10, 5) lands on the origin: the tip at 0, the back 6 units behind it.
    expect(coordsOf(entry)).toEqual([-6, -3, 0, 0, -6, 3]);
    expect(coordsOf(entry, 2)).toEqual([-12, -6, 0, 0, -12, 6]);
    expect(entry.fill).toEqual({ color: '#ff0000' });
    expect(entry.outline).toBeFalsy();
    expect(entry.orient).toBe('auto');
    expect(entry.inset ?? 0).toBe(0);
  });

  it('resolves refX and refY keywords against the marker\'s size when it has no viewBox', () => {
    const def = '<marker id="k" markerWidth="10" markerHeight="6" refX="center" refY="center">'
      + '<path d="M0 0 L10 3 L0 6 Z" fill="#ff0000"/></marker>';
    const { markers } = parseSvg(lineWith('marker-end="url(#k)"', def));
    expect(coordsOf(markers![0])).toEqual([-5, -3, 5, 0, -5, 3]);
  });

  it('leaves out a part that is display none or hidden', () => {
    const def = '<marker id="h" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6">'
      + '<path d="M0 0 L10 5 L0 10 Z" fill="#ff0000"/><path display="none" d="M0 0 H3 V3 Z" fill="#0000ff"/>'
      + '<g><rect visibility="hidden" width="2" height="2" fill="#00ff00"/></g></marker>';
    const { warnings, markers } = parseSvg(lineWith('marker-end="url(#h)"', def));
    expect(warnings).toEqual([]);
    expect(coordsOf(markers![0])).toEqual([-6, -3, 0, 0, -6, 3]);
  });

  it('reads parts painted alike as alike, whichever element set each property', () => {
    const def = '<marker id="two" viewBox="0 0 10 10" refX="10" refY="5">'
      + '<path d="M0 0 L5 5 L0 10 Z" fill="#ff0000" stroke="#000"/>'
      + '<g stroke="#000"><path d="M5 0 L10 5 L5 10 Z" fill="#ff0000"/></g></marker>';
    const { warnings } = parseSvg(lineWith('marker-end="url(#two)"', def));
    expect(warnings).toEqual([]);
  });

  it('turns an orient="auto" start marker around, since the kit reverses every start', () => {
    const { nodes, markers } = parseSvg(lineWith('marker-start="url(#tri)" marker-end="url(#tri)"'));
    const stroke = (nodes[0] as SvgPathNode).stroke!;
    expect(stroke.markerStart).not.toBe(stroke.markerEnd);
    const start = markers!.find((m) => m.id === stroke.markerStart)!;
    expect(coordsOf(start)).toEqual([6, 3, 0, 0, 6, -3]);
  });

  it('leaves an auto-start-reverse start marker as drawn', () => {
    const { nodes, markers } = parseSvg(lineWith(
      'marker-start="url(#tri)"', TRI.replace('orient="auto"', 'orient="auto-start-reverse"'),
    ));
    const start = markers!.find((m) => m.id === (nodes[0] as SvgPathNode).stroke!.markerStart)!;
    expect(coordsOf(start)).toEqual([-6, -3, 0, 0, -6, 3]);
  });

  it('reads a fixed orient as radians, and an absent one as SVG\'s 0', () => {
    const fixed = parseSvg(lineWith('marker-end="url(#tri)"', TRI.replace('orient="auto"', 'orient="45"')));
    expect(fixed.markers![0].orient).toBeCloseTo(Math.PI / 4);
    const none = parseSvg(lineWith('marker-end="url(#tri)"', TRI.replace(' orient="auto"', '')));
    expect(none.markers![0].orient).toBe(0);
  });

  it('reads userSpaceOnUse geometry in the referencing stroke\'s widths', () => {
    const def = '<marker id="u" markerUnits="userSpaceOnUse" refX="4" refY="2">'
      + '<path d="M0 0 L4 2 L0 4 Z"/></marker>';
    const { markers } = parseSvg(lineWith('marker-end="url(#u)"', def, 2));
    expect(coordsOf(markers![0])).toEqual([-2, -1, 0, 0, -2, 1]);
  });

  it('scales userSpaceOnUse geometry with a transform over the stroke, as a browser draws it', () => {
    const def = '<marker id="u" markerUnits="userSpaceOnUse" refX="4" refY="2">'
      + '<path d="M0 0 L4 2 L0 4 Z"/></marker>';
    const { nodes, markers } = parseSvg(wrap(
      `<defs>${def}</defs><g transform="scale(2)"><line x1="0" y1="0" x2="50" y2="0" stroke="#000"`
      + ' stroke-width="2" marker-end="url(#u)"/></g>',
    ));
    let leaf = nodes[0];
    while (leaf.kind === 'group') leaf = leaf.children[0];
    const width = (leaf as SvgPathNode).stroke!.width as number;
    expect(width).toBe(4);
    // A head 4 user units long, under scale(2), is 8 long on the page: two of these widths.
    expect(coordsOf(markers![0], width)).toEqual([-8, -4, 0, 0, -8, 4]);
  });

  it('reads an outline, and context-stroke as the line\'s own paint', () => {
    const def = '<marker id="v" refX="5" refY="5" orient="auto">'
      + '<path d="M0 0 L5 5 L0 10" fill="none" stroke="context-stroke" stroke-width="1.5"/></marker>';
    const { warnings, markers } = parseSvg(lineWith('marker-end="url(#v)"', def));
    expect(warnings).toEqual([]);
    expect(markers![0].fill).toBe('none');
    expect(markers![0].outline).toEqual({ width: 1.5, paint: 'line' });
  });

  it('converts a unit on the outline\'s stroke-width', () => {
    const def = '<marker id="v" refX="5" refY="5" orient="auto">'
      + '<path d="M0 0 L5 5 L0 10" fill="none" stroke="#000" stroke-width="0.5mm"/></marker>';
    const { markers } = parseSvg(lineWith('marker-end="url(#v)"', def));
    expect((markers![0].outline as { width: number }).width).toBeCloseTo(0.5 * 96 / 25.4);
  });

  it('keys two different markers that share an id apart', () => {
    const a = parseSvg(lineWith('marker-end="url(#tri)"')).markers![0];
    const b = parseSvg(lineWith('marker-end="url(#tri)"', TRI.replace('#ff0000', '#0000ff'))).markers![0];
    expect(a.id).not.toBe(b.id);
  });

  it('reads a marker on a text stroke too', () => {
    const { nodes, markers } = parseSvg(wrap(
      `<defs>${TRI}</defs><text x="0" y="0" stroke="#000" marker-end="url(#tri)">A</text>`,
    ));
    expect((nodes[0] as SvgTextNode).stroke?.markerEnd).toBe(markers![0].id);
  });

  it('round-trips through export under the same key, registered or not', () => {
    const first = parseSvg(lineWith('marker-start="url(#tri)" marker-end="url(#tri)"'));
    const disposers = first.markers!.map(registerMarker);
    const out = serializeSvg(first.nodes);
    for (const d of disposers) d();

    // Read back in a session that never registered them.
    const again = parseSvg(out);
    expect(again.warnings).toEqual([]);
    const s1 = (first.nodes[0] as SvgPathNode).stroke!;
    const s2 = (again.nodes[0] as SvgPathNode).stroke!;
    expect(s2.markerStart).toBe(s1.markerStart);
    expect(s2.markerEnd).toBe(s1.markerEnd);
    for (const m of first.markers!) {
      const back = again.markers!.find((x) => x.id === m.id)!;
      expect(coordsOf(back)).toEqual(coordsOf(m));
      expect(back.fill).toEqual(m.fill);
      expect(back.orient).toEqual(m.orient);
    }
  });

  it('reads a marker a group sets, so a child that takes the group\'s stroke keeps its head on export', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg">'
      + '<defs><marker id="m" markerWidth="4" markerHeight="4" orient="auto"><path d="M0 0L4 2L0 4Z"/></marker></defs>'
      + '<g stroke="#000" fill="none" marker-end="url(#m)"><path d="M0 0H10V10"/></g></svg>';
    const parsed = parseSvg(svg);
    expect(parsed.warnings).toEqual([]);
    const group = parsed.nodes[0] as SvgGroupNode;
    const child = group.children[0] as SvgPathNode;
    expect(group.stroke?.markerEnd).toBe(child.stroke?.markerEnd);
    const disposers = parsed.markers!.map(registerMarker);
    const out = serializeSvg(parsed.nodes);
    for (const d of disposers) d();
    expect(out.slice(out.indexOf('</defs>'))).toMatch(/marker-end="url\(#[^)]+\)"/);
  });
});

describe('a document marker sharing a kit key', () => {
  it("draws the document's own def, not the kit's", () => {
    const { nodes } = parseSvg(wrap(
      '<defs><marker id="arrow" viewBox="0 0 10 10" markerWidth="6" markerHeight="6"><circle cx="5" cy="5" r="5"/></marker></defs>'
      + '<line x1="0" y1="0" x2="50" y2="0" stroke="#000" marker-end="url(#arrow)"/>',
    ));
    const end = (nodes[0] as SvgPathNode).stroke?.markerEnd;
    expect(end).toBeDefined();
    expect(end).not.toBe('arrow');
  });

  it("reads this package's own export of a kit marker back as the kit marker", () => {
    const line = {
      kind: 'path', path: pathFromD('M0 0 L50 0'), fill: { kind: 'none' },
      stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, markerEnd: 'arrow' },
    } as SvgPathNode;
    const svg = serializeSvg([line]);
    expect(svg).toContain('<marker id="arrow"');
    expect((parseSvg(svg).nodes[0] as SvgPathNode).stroke?.markerEnd).toBe('arrow');
  });
});

describe('reading a marker as SVG draws it', () => {
  const only = (def: string, attrs = 'marker-end="url(#m)"') => parseSvg(lineWith(attrs, def));
  const head = (body: string, attrs = 'viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6" markerHeight="6"') =>
    `<marker id="m" ${attrs}>${body}</marker>`;
  const TIP = '<path d="M0 0 L10 5 L0 10 Z" fill="#ff0000"/>';

  it('resolves a percentage refX against the viewBox', () => {
    const { markers } = only(head(TIP, 'viewBox="0 0 10 10" refX="50%" refY="5" markerWidth="10" markerHeight="10"'));
    expect(coordsOf(markers![0])).toEqual([-5, -5, 5, 0, -5, 5]);
  });

  it('reads a signed positive orient', () => {
    const { markers } = only(head(TIP, 'viewBox="0 0 10 10" refX="10" refY="5" orient="+45"'));
    expect(markers![0].orient).toBeCloseTo(Math.PI / 4, 9);
  });

  it('draws nothing for a zero-sized viewport', () => {
    const { nodes, markers } = only(head(TIP, 'markerWidth="0"'));
    expect((nodes[0] as SvgPathNode).stroke?.markerEnd).toBeUndefined();
    expect(markers).toBeUndefined();
  });

  it('converts the viewport\'s length units', () => {
    const { markers } = only(head(TIP, 'viewBox="0 0 10 10" refX="10" refY="5" markerWidth="6pt" markerHeight="6pt"'));
    expect(coordsOf(markers![0])).toEqual([-8, -4, 0, 0, -8, 4]);
  });

  it('fades a part\'s paint by its opacity', () => {
    const { markers } = only(head('<path d="M0 0 L10 5 L0 10 Z" fill="#ff0000" opacity=".4"/>'));
    expect(markers![0].fill).toMatchObject({ color: '#ff0000', opacity: 0.4 });
  });

  it('reads a context paint drawn at no opacity as none', () => {
    const { markers } = only(head('<path d="M0 0 L10 5 L0 10 Z" fill="context-stroke" fill-opacity="0"/>'));
    expect(markers![0].fill).toBe('none');
  });

  it('scales a part\'s outline by its own transforms', () => {
    const def = head('<g transform="scale(2)"><path d="M0 0 L5 2.5 L0 5 Z" fill="none" stroke="#000"/></g>');
    const { markers } = only(def);
    expect(markers![0].outline).toMatchObject({ width: 1.2 });
  });

  it('keeps a part\'s fill-rule', () => {
    const { markers } = only(head('<path fill-rule="evenodd" d="M0 0H10V10H0Z M2 2H8V8H2Z" fill="#000"/>'));
    expect((markers![0].path({ size: 1, stroke: { paint: { color: '#000' } } }) as PolygonPath).fillRule).toBe('evenodd');
  });
});
