import { describe, expect, it } from 'vitest';
import {
  boundsOfPath, markerOf, pathFromD, registerMarker, type PolygonPath,
} from '@weasel-js/core';
import { pathLengthTable, pathToD } from '@weasel-js/geom';
import { markerPlacements } from '@weasel-js/stroke';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { withSeatedHeads, type SeatedPathNode } from './seatedHeads';
import type { SvgPathNode } from '../types';

const INK = { kind: 'solid', color: '#000000' } as const;
const ARC = 'M0 0C40 -60 100 -60 120 0';
const arc = (stroke: SvgPathNode['stroke'], extra: Partial<SvgPathNode> = {}): SvgPathNode => ({
  kind: 'path', path: pathFromD(ARC) as PolygonPath, fill: { kind: 'none' }, stroke, ...extra,
});
const elements = (svg: string) => svg.replace(/<defs>[\s\S]*<\/defs>/, '').match(/<path [^>]*>/g)!;
const attr = (el: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(el)?.[1];
const marker = (svg: string, id: string) => new RegExp(`<marker id="${id}"[^>]*>`).exec(svg)?.[0];

describe('svg export seats an inset head on the cut shaft', () => {
  it('cuts the shaft back by the inset and keeps the path as authored', () => {
    const svg = serializeSvg([arc({ paint: INK, width: 4, markerEnd: 'arrow' })]);
    const [el] = elements(svg);
    const authored = pathToD(pathFromD(ARC));
    expect(attr(el, 'wzl:d')).toBe(authored);
    const total = pathLengthTable(pathFromD(ARC)).total;
    expect(pathLengthTable(pathFromD(attr(el, 'd')!)).total).toBeCloseTo(total - 3 * 4, 3);
    expect(svg).toContain('xmlns:wzl=');
  });

  it("moves the seated def's reference point back by the inset, onto the head's back", () => {
    const svg = serializeSvg([arc({ paint: INK, width: 4, markerEnd: 'arrow' })]);
    const def = marker(svg, 'arrow')!;
    expect(attr(def, 'refX')).toBe('-3');
    expect(attr(def, 'wzl:seated')).toBe('true');
  });

  it('gives a mid reference the unseated def', () => {
    const svg = serializeSvg([arc({ paint: INK, width: 4, markerMid: 'arrow', markerEnd: 'arrow' })]);
    const [shaft, marks] = elements(svg);
    expect(attr(marks, 'marker-mid')).toBe('url(#arrow--tip)');
    expect(attr(shaft, 'wzl:marker-end')).toBe('url(#arrow)');
    const tip = marker(svg, 'arrow--tip')!;
    expect(attr(tip, 'refX')).toBe('0');
    expect(attr(tip, 'wzl:key')).toBe('arrow');
  });

  it('draws the head alone, as its outline, where its inset eats the whole line', () => {
    const short: SvgPathNode = {
      kind: 'path', path: pathFromD('M0 0L5 0') as PolygonPath, fill: { kind: 'none' }, stroke: { paint: INK, width: 4, markerEnd: 'arrow' },
    };
    const svg = serializeSvg([short]);
    const [line, outline] = elements(svg);
    expect(attr(line, 'd')).toBe('M0 0L5 0');
    expect(attr(line, 'stroke-width')).toBe('0');
    expect(attr(line, 'marker-end')).toBeUndefined();
    expect(attr(outline, 'wzl:role')).toBe('stroke-outline');
    // The head's tip on the line's end, and nothing of the line behind its back.
    const b = boundsOfPath(pathFromD(attr(outline, 'd')!));
    expect(b.x + b.width).toBeCloseTo(5, 3);
    expect(b.x).toBeCloseTo(5 - 3 * 4, 3);
    const [node] = parseSvg(svg).nodes as SvgPathNode[];
    expect(node.stroke).toMatchObject({ width: 4, markerEnd: 'arrow' });
    expect(pathToD(node.path)).toBe('M0 0L5 0');
  });

  it('writes a fill whole, under the cut shaft', () => {
    const [fill, shaft] = elements(serializeSvg([arc({ paint: INK, width: 4, markerEnd: 'arrow' }, { fill: { kind: 'solid', color: '#ff0000' } })]));
    expect(attr(fill, 'd')).toBe(pathToD(pathFromD(ARC)));
    expect(attr(fill, 'stroke')).toBe('none');
    expect(attr(shaft, 'fill')).toBe('none');
    expect(attr(shaft, 'wzl:d')).toBe(attr(fill, 'd'));
  });

  it('reads the authored path and the kit markers back', () => {
    const svg = serializeSvg([arc({ paint: INK, width: 4, markerMid: 'arrow', markerEnd: 'arrow' })]);
    const { nodes } = parseSvg(svg);
    expect(nodes).toHaveLength(1);
    const node = nodes[0] as SvgPathNode;
    expect(pathToD(node.path)).toBe(pathToD(pathFromD(ARC)));
    expect(node.stroke?.markerEnd).toBe('arrow');
    expect(node.stroke?.markerMid).toBe('arrow');
  });

  it('reads the d another editor changed over the authored path', () => {
    const svg = serializeSvg([arc({ paint: INK, width: 4, markerEnd: 'arrow' })]);
    const edited = svg.replace(/ d="[^"]*"(?= wzl:d=)/, ' d="M0 0L50 50"');
    expect(edited).not.toBe(svg);
    const [node] = parseSvg(edited).nodes as SvgPathNode[];
    expect(pathToD(node.path)).toBe(pathToD(pathFromD('M0 0L50 50')));
  });

  it('reads a d that CSS gives the cut shaft over the authored path', () => {
    const svg = serializeSvg([arc({ paint: INK, width: 4, markerEnd: 'arrow' })]);
    const styled = svg.replace(/<path (?=[^>]* wzl:d=)/, `<path style="d: path('M0 0 L30 20')" `);
    const ruled = svg.replace(/<path (?=[^>]* wzl:d=)/, '<path class="re" ').replace(/<defs>/, `<style>.re { d: path('M0 0 L30 20') }</style><defs>`);
    for (const edited of [styled, ruled]) {
      expect(edited).not.toBe(svg);
      const [node] = parseSvg(edited).nodes as SvgPathNode[];
      expect(pathToD(node.path)).toBe(pathToD(pathFromD('M0 0 L30 20')));
    }
  });

  it('draws nothing for a cut shaft CSS sets to d: none', () => {
    const svg = serializeSvg([arc({ paint: INK, width: 4, markerEnd: 'arrow' })]);
    const edited = svg.replace(/<path (?=[^>]* wzl:d=)/, '<path style="d: none" ');
    expect(parseSvg(edited).nodes).toHaveLength(0);
  });

  it('reads an unstamped file\'s wzl:d unless CSS replaces its d', () => {
    const svg = serializeSvg([arc({ paint: INK, width: 4, markerEnd: 'arrow' })]).replace(/ wzl:cut="[^"]*"/, '');
    expect(pathToD((parseSvg(svg).nodes[0] as SvgPathNode).path)).toBe(pathToD(pathFromD(ARC)));
    const edited = svg.replace(/<path (?=[^>]* wzl:d=)/, `<path style="d: path('M0 0 L30 20')" `);
    expect(pathToD((parseSvg(edited).nodes[0] as SvgPathNode).path)).toBe(pathToD(pathFromD('M0 0 L30 20')));
  });

  it("reads a seated def it has no entry for with its tip at the origin and its inset", () => {
    const dispose = registerMarker({
      id: 'seat-probe',
      path: ({ size }) => pathFromD(`M0 0L${-4 * size} ${-size}L${-4 * size} ${size}Z`) as PolygonPath,
      inset: 4,
    });
    const svg = serializeSvg([arc({ paint: INK, width: 2, markerEnd: 'seat-probe' })]);
    dispose();
    const entry = markerOf((parseSvg(svg).nodes[0] as SvgPathNode).stroke?.markerEnd);
    expect(entry?.inset).toBe(4);
    const b = boundsOfPath(entry!.path({ size: 1, stroke: { paint: INK } }));
    expect(b.x + b.width).toBeCloseTo(0, 6);
    expect(b.x).toBeCloseTo(-4, 6);
  });

  it('places a box-relative stroke paint on the path as authored, not the cut shaft', () => {
    const paint = {
      kind: 'linear-gradient' as const, units: 'bounds' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 1 },
      stops: [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff' }],
    };
    const line: SvgPathNode = {
      kind: 'path', path: pathFromD('M0 0L100 100') as PolygonPath, fill: { kind: 'none' },
      stroke: { paint: { kind: 'gradient', paint }, width: 4, markerEnd: 'arrow' },
    };
    const shaft = withSeatedHeads(line) as SeatedPathNode;
    expect(shaft.seat).toBeDefined();
    expect(shaft.stroke?.paint).toMatchObject({ kind: 'gradient', paint: { units: 'local', from: { x: 0, y: 0 }, to: { x: 100, y: 100 } } });
  });

  it('seats a fixed-angle head with its back on the cut, turned about it, and reads its tip back', () => {
    const dispose = registerMarker({
      id: 'fixed-probe',
      path: ({ size }) => pathFromD(`M0 0L${-2 * size} ${-size}L${-2 * size} ${size}Z`) as PolygonPath,
      inset: 2,
      orient: Math.PI / 2,
    });
    const horizontal: SvgPathNode = {
      kind: 'path', path: pathFromD('M0 0L50 0') as PolygonPath, fill: { kind: 'none' }, stroke: { paint: INK, width: 1, markerEnd: 'fixed-probe' },
    };
    const svg = serializeSvg([horizontal]);
    dispose();
    const [el] = elements(svg);
    const id = /url\(#([^)]+)\)/.exec(attr(el, 'marker-end')!)![1]!;
    expect(id).toBe('fixed-probe');
    const def = marker(svg, id)!;
    // The head's back, 2 behind its tip on its own axis, is the reference point SVG puts on the cut end.
    expect(Number(attr(def, 'refX'))).toBeCloseTo(-2, 6);
    expect(Number(attr(def, 'refY'))).toBeCloseTo(0, 6);
    const entry = markerOf((parseSvg(svg).nodes[0] as SvgPathNode).stroke?.markerEnd);
    const b = boundsOfPath(entry!.path({ size: 1, stroke: { paint: INK } }));
    expect(b.x + b.width).toBeCloseTo(0, 6);
    expect(b.y + b.height / 2).toBeCloseTo(0, 6);
  });

  it('keeps a mid marker on a corner the cut for an end head takes, drawn along the line as authored', () => {
    // The arrow seats 3 widths (15) back, past the corner at x = 90, 10 from the end.
    const svg = serializeSvg([{
      kind: 'path', path: pathFromD('M0 0L90 0L90 10') as PolygonPath, fill: { kind: 'none' },
      stroke: { paint: INK, width: 5, markerMid: 'dot', markerEnd: 'arrow' },
    }]);
    const [shaft, marks] = elements(svg);
    expect(attr(shaft, 'd')).not.toContain('90 10');
    expect(attr(shaft, 'marker-mid')).toBeUndefined();
    expect(attr(shaft, 'wzl:marker-mid')).toBe('url(#dot)');
    expect(attr(marks, 'd')).toBe('M0 0L90 0L90 10');
    expect(attr(marks, 'marker-mid')).toBe('url(#dot)');
    expect(attr(marks, 'marker-end')).toBeUndefined();
    expect(attr(marks, 'stroke-opacity')).toBe('0');
    expect(attr(marks, 'stroke-width')).toBe('5');
    const { nodes } = parseSvg(svg);
    expect(nodes).toHaveLength(1);
    expect((nodes[0] as SvgPathNode).stroke).toMatchObject({ markerMid: 'dot', markerEnd: 'arrow' });
  });
});

describe('svg export of mid markers on cut corners', () => {
  it('draws one mid marker per rounded vertex, where the kit puts it', () => {
    const elbow = { ...(pathFromD('M0 0L100 0L100 100') as PolygonPath), corners: [null, { shape: 'round', radius: 20 }, null] } as PolygonPath;
    const svg = serializeSvg([{ kind: 'path', path: elbow, fill: { kind: 'none' }, stroke: { paint: INK, width: 2, markerMid: 'dot' } }]);
    const [line, marks] = elements(svg);
    expect(attr(line, 'marker-mid')).toBeUndefined();
    expect(attr(line, 'wzl:marker-mid')).toBe('url(#dot)');
    expect(attr(marks, 'marker-mid')).toBe('url(#dot)');
    const sites = markerPlacements(elbow, { paint: INK, width: 2, markerMid: 'dot' }, 2, undefined);
    expect(sites).toHaveLength(1);
    // Its one interior vertex, the end of its first segment, is the kit's site.
    const d = pathFromD(attr(marks, 'd')!) as PolygonPath;
    expect(d.commands).toHaveLength(3);
    expect(d.coords[2]).toBeCloseTo(sites[0]!.x, 4);
    expect(d.coords[3]).toBeCloseTo(sites[0]!.y, 4);
    // Entered and left along the head's direction.
    const angle = Math.atan2(d.coords[3] - d.coords[1], d.coords[2] - d.coords[0]);
    expect(angle).toBeCloseTo(sites[0]!.angle, 4);
    const { nodes } = parseSvg(svg);
    expect(nodes).toHaveLength(1);
    expect((nodes[0] as SvgPathNode).stroke).toMatchObject({ markerMid: 'dot' });
  });
});

const roundedElbow = {
  ...(pathFromD('M0 0L100 0L100 100') as PolygonPath),
  corners: [null, { shape: 'round', radius: 20 }, null],
} as PolygonPath;

it('overrides the group mid marker on a shaft whose carrier draws it separately', () => {
  const stroke = { paint: INK, width: 2, markerMid: 'dot' } as const;
  const svg = serializeSvg([{ kind: 'group', stroke, children: [
    { ...arc(stroke), path: roundedElbow, inherits: { stroke: true } },
  ] }]);
  const [line, marks] = elements(svg);
  expect(attr(line, 'marker-mid')).toBe('none');
  expect(attr(marks, 'marker-mid')).toBe('url(#dot)');
});

it('keeps shaft opacity when a rounded path has no usable mid marker', () => {
  const svg = serializeSvg([{
    ...arc({ paint: INK, width: 2, markerMid: 'missing-mid-head' }),
    path: roundedElbow, opacity: 0.5,
  }]);
  expect(attr(elements(svg)[0], 'opacity')).toBe('0.5');
});

it('suppresses sized native markers on a zero-width stroke', () => {
  const svg = serializeSvg([arc({ paint: INK, width: 0, markerEnd: { key: 'sized', size: 12, drawing: { d: 'M0 0L-2 1L-2 -1Z', fill: { color: '#000' } } } })]);
  expect(attr(elements(svg)[0], 'marker-end')).toBeUndefined();
  expect((parseSvg(svg).nodes[0] as SvgPathNode).stroke?.markerEnd).toMatchObject({ key: 'sized', size: 12 });
});

it('uses the authored line gradient for a rounded mid-marker carrier', () => {
  const path = { ...pathFromD('M0 0L100 0L100 100'), corners: [null, { shape: 'round', radius: 20 }, null] } as PolygonPath;
  const paint = {
    kind: 'gradient' as const, paint: {
      kind: 'linear-gradient' as const, units: 'bounds' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#000' }, { offset: 1, color: '#fff' }],
    },
  };
  const svg = serializeSvg([{ kind: 'path', path, fill: { kind: 'none' }, stroke: { paint, width: 2, markerMid: 'dot' } }]);
  expect(svg).toMatch(/<linearGradient [^>]*gradientUnits="userSpaceOnUse"[^>]*x2="100"/);
  const [line, carrier] = elements(svg);
  expect(attr(carrier, 'stroke')).toBe(attr(line, 'stroke'));
});

it('keeps node opacity when a rounded mid marker is missing', () => {
  const path = { ...pathFromD('M0 0L100 0L100 100'), corners: [null, { shape: 'round', radius: 20 }, null] } as PolygonPath;
  const svg = serializeSvg([{
    kind: 'path', path, fill: { kind: 'none' }, opacity: 0.4,
    stroke: { paint: INK, width: 2, markerMid: 'missing' },
  }]);
  expect(attr(elements(svg)[0], 'opacity')).toBe('0.4');
});

it('keeps the mid-marker tangent at large translated coordinates', () => {
  const path = {
    ...pathFromD('M100000000 100000000L100000100 100000000L100000100 100000100'),
    corners: [null, { shape: 'round', radius: 20 }, null],
  } as PolygonPath;
  const svg = serializeSvg([{ kind: 'path', path, fill: { kind: 'none' }, stroke: { paint: INK, width: 2, markerMid: 'dot' } }]);
  const d = pathFromD(attr(elements(svg)[1], 'd')!);
  expect(Math.atan2(d.coords[3] - d.coords[1], d.coords[2] - d.coords[0])).toBeCloseTo(Math.PI / 4, 4);
});

it.each(['plain', 'rotated', 'scaled', 'seated', 'trimmed', 'edited'] as const)('restores only matching rounded marker geometry (%s)', (mode) => {
  const path = { ...pathFromD('M0 0L100 0L100 100'), corners: [null, { shape: 'round', radius: 20 }, null] } as PolygonPath;
  const node: SvgPathNode = {
    kind: 'path', path, fill: { kind: 'none' }, ...(mode === 'rotated' ? { rotation: 0.7 } : {}),
    stroke: { paint: INK, width: 2, markerMid: 'dot', ...(mode === 'seated' ? { markerEnd: 'arrow' } : {}),
      ...(mode === 'trimmed' ? { trim: { start: 0.1, end: 0.9 } } : {}),
    },
  };
  const svg = serializeSvg(mode === 'scaled' ? [{ kind: 'group', transform: [2, 0, 0, 2, 0, 0], children: [node] }] : [node]);
  const [written] = elements(svg);
  const edited = mode === 'edited' ? svg.replace(written, written.replace(/d="[^"]+"/, 'd="M0 0 L20 0 L20 20"')) : svg;
  const { nodes } = parseSvg(edited);
  const leaf = nodes[0]?.kind === 'group' ? nodes[0].children[0] : nodes[0];
  expect(leaf?.kind).toBe('path');
  const restored = leaf as SvgPathNode;
  const corners = (restored.path as PolygonPath).corners;
  if (mode === 'edited') {
    expect(corners).toBeUndefined();
  } else {
    expect(corners).toEqual([null, { shape: 'round', radius: mode === 'scaled' ? 40 : 20 }]);
    const rewritten = serializeSvg(nodes);
    expect(rewritten).toContain('wzl:role="stroke-marks"');
    if (mode === 'trimmed') expect(attr(elements(rewritten)[0], 'd')).toBe(attr(written, 'd'));
  }
  if (mode === 'trimmed') expect(restored.stroke?.trim).toEqual({ start: 0.1, end: 0.9 });
});


it('reports the loss of live rounded corners when a trim splits the fill and stroke', () => {
  const path = { ...pathFromD('M0 0L100 0L100 100'), corners: [null, { shape: 'round', radius: 20 }, null] } as PolygonPath;
  const warnings: string[] = [];
  serializeSvg([{
    kind: 'path', path, fill: { kind: 'solid', color: '#fff' },
    stroke: { paint: INK, width: 2, markerMid: 'dot', trim: { end: 0.9 } },
  }], { onWarn: (warning) => warnings.push(warning) });
  expect(warnings).toContainEqual(expect.stringContaining('editable corners and trim cannot be restored'));
});

const elbow = (stroke: NonNullable<SvgPathNode['stroke']>, rounded = true): SvgPathNode => ({
  kind: 'path',
  path: {
    ...pathFromD('M0 0L100 0L100 100'),
    ...(rounded ? { corners: [null, { shape: 'round', radius: 20 }, null] } : {}),
  } as PolygonPath,
  fill: { kind: 'none' },
  stroke,
});

it.each([
  { paint: INK, opacity: 0.4 },
  { paint: { kind: 'solid' as const, color: 'rgba(0, 0, 0, 0.4)' } },
])('draws a translucent shaft and its mid marks as one outline (%j)', (paint) => {
  for (const rounded of [true, false]) {
    const stroke = { width: 2, markerMid: 'dot', ...(rounded ? {} : { markerEnd: 'arrow' }), ...paint };
    const svg = serializeSvg([elbow(stroke, rounded)]);
    expect(elements(svg).filter((tag) => attr(tag, 'wzl:role') === 'stroke-outline')).toHaveLength(1);
    expect(svg).not.toContain('wzl:role="stroke-marks"');
  }
});

it.each(['markerEnd', 'markerMid'] as const)('states the leaf stroke when it changes inherited %s', (field) => {
  const ref = field === 'markerEnd' ? 'arrow' : 'dot';
  const stroke = { paint: INK, width: 2, [field]: ref };
  const svg = serializeSvg([{
    kind: 'group', stroke, children: [{ ...elbow(stroke), inherits: { stroke: true } }],
  }]);
  const [shaft] = elements(svg);
  if (field === 'markerEnd') expect(attr(shaft, 'marker-end')).toBe('url(#arrow)');
  else expect(attr(shaft, 'marker-mid')).toBe('none');
  const [group] = parseSvg(svg).nodes;
  expect(group.kind === 'group' && (group.children[0] as SvgPathNode).stroke?.[field]).toBe(ref);
});

it.each([true, false])('draws the end head after the mid heads (rounded: %s)', (rounded) => {
  const stroke = { paint: INK, width: 2, markerMid: 'dot', markerEnd: rounded ? 'dot' : 'arrow' };
  const svg = serializeSvg([{
    kind: 'group', stroke,
    children: [{ ...elbow(stroke, rounded), id: 'hidden-elbow', hidden: true, inherits: { stroke: true } }],
  }]);
  const [shaft, mid, end] = elements(svg);
  const ref = `url(#${stroke.markerEnd})`;
  expect(attr(shaft, 'wzl:marker-end')).toBe(ref);
  expect(attr(shaft, 'marker-end')).toBe('none');
  expect(attr(mid, 'marker-mid')).toBe('url(#dot)');
  expect(attr(mid, 'marker-end')).toBe('none');
  expect(attr(end, 'd')).toBe(attr(shaft, 'd'));
  expect(attr(end, 'marker-end')).toBe(ref);
  expect(attr(end, 'marker-mid')).toBe('none');
  const [group] = parseSvg(svg, { keepHidden: true }).nodes;
  expect(group.kind === 'group' && group.children).toMatchObject([
    { id: 'hidden-elbow', hidden: true, stroke: { markerMid: 'dot', markerEnd: stroke.markerEnd } },
  ]);
});

it.each([
  { transform: [2, 0, 0, 2, 0, 0] as const, rotation: 0, end: 97 },
  { transform: [2, 0, 0, 3, 0, 0] as const, rotation: Math.PI / 2, end: 98 },
])('cuts a pixel-width shaft in the root frame (%j)', ({ transform, rotation, end }) => {
  const svg = serializeSvg([{
    kind: 'group', transform, children: [arc({ paint: INK, width: { px: 2 }, markerEnd: 'arrow' }, {
      rotation, path: pathFromD('M0 0L100 0'),
    })],
  }]);
  expect(attr(elements(svg)[0], 'd')).toBe(`M0 0L${end} 0`);
});

it('outlines a shaft only its root-scale heads eat', () => {
  const svg = serializeSvg([{
    kind: 'group', transform: [0.5, 0, 0, 1, 0, 0], children: [
      arc({ paint: INK, width: { px: 2 }, markerEnd: 'arrow' }, { path: pathFromD('M0 0L10 0') }),
    ],
  }]);
  expect(elements(svg).some((tag) => attr(tag, 'wzl:role') === 'stroke-outline')).toBe(true);
});

it.each([
  { start: 0.1, fill: false, endHead: false, mids: 1 },
  { start: 0.5, fill: false, endHead: false, mids: 0 },
  { start: 0.1, fill: true, endHead: true, mids: 1 },
  { start: 0.1, fill: true, endHead: false, mids: 1 },
])('keeps authored mid sites on a trimmed elbow (%j)', ({ start, fill, endHead, mids }) => {
  const node = elbow({ paint: INK, width: 2, markerMid: 'dot', trim: { start }, ...(endHead ? { markerEnd: 'arrow' } : {}) });
  const tags = elements(serializeSvg([{ ...node, ...(fill ? { fill: INK } : {}) }]));
  const native = tags.filter((tag) => attr(tag, 'marker-mid') === 'url(#dot)');
  expect(native).toHaveLength(mids);
  for (const mark of native) {
    expect(attr(mark, 'wzl:role')).toBe('stroke-marks');
    expect((pathFromD(attr(mark, 'd')!) as PolygonPath).commands).toHaveLength(3);
  }
});

it('writes each authored mid site once when a trim spans several rounded subpaths', () => {
  const path = {
    ...pathFromD('M0 0L100 0L100 100 M200 0L300 0L300 100'),
    corners: [null, { shape: 'round', radius: 20 }, null, null, { shape: 'round', radius: 20 }, null],
  } as PolygonPath;
  const node = elbow({ paint: INK, width: 2, markerMid: 'dot', dash: [2, 2], trim: { start: 0.1 } });
  const tags = elements(serializeSvg([{ ...node, path }]));
  expect(tags.map((tag) => attr(tag, 'wzl:role'))).toEqual([undefined, 'stroke-marks', undefined, 'stroke-marks']);
  for (const tag of [tags[1], tags[3]]) {
    expect((pathFromD(attr(tag, 'd')!) as PolygonPath).commands).toHaveLength(3);
  }
});
