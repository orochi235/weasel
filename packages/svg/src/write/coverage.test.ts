/** Holds the SVG writer, and the two copies between its stroke and the kit's, to their tables: each field set alone, and its effect watched. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import type { GradientPaint, GradStop, ImagePatternPaint, Stroke } from '@weasel-js/paint';
import { pathFromD, type Path } from '@weasel-js/geom';
import { registerFontOutlines, type OutlineFace } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import type { Coverage } from '@weasel-js/registry';
import type { StyledRun, TextStyle } from '@weasel-js/text';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { sweepCoverage, type Samples, type Swept } from '../../../registry/src/testing/sweepCoverage';
import {
  GRADIENT_STOP_COVERAGE, GROUP_STROKE_COVERAGE, LEAF_COVERAGE, NODE_COVERAGE, PAINT_COVERAGE, PAINT_SERVER_COVERAGE, PATH_STROKE_COVERAGE, RUN_COVERAGE, TEXT_STROKE_COVERAGE, TEXT_STYLE_COVERAGE,
} from './coverage';
import { documentSvgNodes } from '../export/documentSvgNodes';
import { strokeDataFromSvg, SVG_STROKE_COVERAGE } from '../unpack/draftPaint';
import type { SvgKitLeafData } from '../export/kitLeaf';
import { SCENE_META_NAMESPACES } from '../meta/sceneMeta';
import { KIT_STROKE_COVERAGE, svgStrokeFromKit } from '../export/kitPaint';
import { coreStroke, CORE_STROKE_COVERAGE } from '../paint/readPaint';
import { serializeSvg } from './serialize';
import { SAMPLING_LOST } from '../unpack/draftLeaf';
import { svgNodesToKitDrafts } from '../unpack/unpack';
import { warmSvg } from './warm';
import type { SvgGroupNode, SvgImageNode, SvgNode, SvgPaint, SvgPathNode, SvgStroke, SvgTextNode } from '../types';

const RED = { kind: 'solid', color: '#ff0000' } as const;
const BLUE = { kind: 'solid', color: '#0000ff' } as const;
const RAMP: GradientPaint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 9, y: 0 }, stops: [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff' }], units: 'world' };
const BOX = { x: 0, y: 0, width: 20, height: 10 };
const LINE: Path = pathFromD('M0 0L10 0L20 10');
const NS = 'urn:x';
const META = { x: { attrs: { a: '1' } } };

const write = (nodes: SvgNode[]): Swept => {
  const warnings: string[] = [];
  const out = serializeSvg(nodes, { viewBox: { x: 0, y: 0, width: 99, height: 99 }, namespaces: { x: NS, ...SCENE_META_NAMESPACES }, onWarn: (m) => warnings.push(m) });
  return { out, warnings };
};

/** What every node can carry. */
const COMMON = {
  hidden: { changes: [true], same: [false] }, id: { changes: ['n1'] }, copyOf: { changes: ['n0'], given: { id: 'n1' } }, meta: { changes: [META] }, animatedFrom: { changes: [{ fill: { id: 'a', value: 1 } }] },
} as const;
const INHERITS = { changes: [{ fill: true as const }] };
const FADE = { changes: [0.5], same: [1] };
const TURN = { changes: [1], same: [0] };
const LINEAR = { changes: [[2, 0.5, 0, 1] as const] };

const path: SvgPathNode = { kind: 'path', path: LINE, fill: RED };
const group: SvgGroupNode = { kind: 'group', children: [path] };
const text: SvgTextNode = { kind: 'text', x: 0, y: 0, width: 50, height: 20, text: 'Hi' };
const image: SvgImageNode = { kind: 'image', href: 'a.png', x: 0, y: 0, width: 20, height: 10 };

const sweepNode = <N extends SvgNode>(base: N, samples: Samples<Omit<N, 'kind'>>, output: (node: SvgNode) => Swept = (n) => write([n]), table: unknown = NODE_COVERAGE[base.kind]) =>
  sweepCoverage<Omit<N, 'kind'>>({ base, samples, table: table as Coverage<Omit<N, 'kind'>>, write: (n) => output(n as unknown as N) });

const PATH_SAMPLES: Samples<Omit<SvgPathNode, 'kind'>> = {
  ...COMMON, path: { changes: [pathFromD('M0 0H9')] }, fill: { changes: [BLUE, { kind: 'none' }, { kind: 'gradient', paint: RAMP }] },
  stroke: { changes: [{ paint: RED, width: 2 }], same: [] }, inherits: INHERITS, opacity: FADE, rotation: TURN,
  frame: { changes: [[2, 0, 0, 1, 0, 0]], given: { stroke: { paint: RED, width: 2 } } }, unbaked: { changes: [LINE] },
};
const GROUP_SAMPLES: Samples<Omit<SvgGroupNode, 'kind'>> = {
  ...COMMON, children: { changes: [[], [path, path]] }, transform: { changes: [[2, 0, 0, 1, 0, 0]], same: [[1, 0, 0, 1, 0, 0]] }, clip: { changes: [LINE] }, opacity: FADE,
  fill: { changes: [BLUE, { kind: 'gradient', paint: RAMP }] }, stroke: { changes: [{ paint: RED, width: 2 }] }, inherits: { ...INHERITS, given: { fill: BLUE } },
  boxFrame: { changes: [[1, 0, 0, 1, 15, 0]], given: { meta: { wzs: { attrs: { box: '0 0 20 10' } } } } },
  boolean: { changes: ['union', 'subtract'] }, textFrame: { changes: [true] }, groupBox: { changes: [true] },
  standsFor: { changes: ['n1'] }, shownBy: { changes: ['n1'] },
};
const TEXT_SAMPLES: Samples<Omit<SvgTextNode, 'kind'>> = {
  ...COMMON, x: { changes: [5] }, y: { changes: [5] }, width: { changes: [60] }, height: { changes: [30] }, text: { changes: ['Ho', 'a\nb', ''] },
  runs: { changes: [[{ text: 'Hi', bold: true }]] }, style: { changes: [{ fontSize: 20 }], same: [{}] }, verticalAlign: { changes: ['center', 'bottom'], same: ['top'] },
  fit: { changes: ['shrink'], same: [], given: { width: 4, height: 4, style: { fontSize: 40, fontFamily: 'bars' } } }, fill: { changes: [{ paint: RED }, null] },
  stroke: { changes: [{ paint: RED, width: 2 }], same: [{}] }, held: { changes: [[2, 0, 0, 1, 0, 0]], given: { fill: { paint: { ...RAMP, units: 'world' } } } },
  inherits: { ...INHERITS, given: { fill: { paint: RED } } }, opacity: FADE, rotation: TURN, transform: LINEAR, unbaked: { changes: [{ x: 1, y: 1, width: 5, height: 5 }] },
  runsAnimatedFrom: { changes: [[{ 'fill-opacity': { id: 'a', value: 0.5 } }]] },
};
const IMAGE_SAMPLES: Samples<Omit<SvgImageNode, 'kind'>> = {
  ...COMMON, href: { changes: ['b.png'] }, x: { changes: [5] }, y: { changes: [5] }, width: { changes: [60] }, height: { changes: [30] },
  source: { changes: [{ x: 0, y: 0, width: 0.5, height: 1 }] }, flipX: { changes: [true], same: [false] }, flipY: { changes: [true], same: [false] }, sampling: { changes: ['nearest'], same: ['linear'] },
  opacity: FADE, rotation: TURN, transform: LINEAR, unbaked: { changes: [{ x: 1, y: 1, width: 5, height: 5 }] },
};

// A face to measure, without which no text shrinks to fit.
const BARS: OutlineFace = { unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.6, kernOf: () => 0, glyphD: () => 'M0 -0.5L0.2 -0.5L0.2 0L0 0Z' };
beforeAll(async () => {
  registerFontOutlines('bars', {}, new ArrayBuffer(4), { parser: () => BARS });
  await warmSvg([{ ...text, fit: 'shrink', style: { fontFamily: 'bars' } }]);
});
afterAll(() => {
  _resetFontOutlinesForTests();
  _resetFontRegistryForTests();
  _resetLayoutCacheForTests();
});

describe('the SVG writer does what its tables say with', () => {
  it('a node of each kind', () => {
    expect(sweepNode(path, PATH_SAMPLES)).toEqual([]);
    expect(sweepNode(group, GROUP_SAMPLES)).toEqual([]);
    expect(sweepNode(text, TEXT_SAMPLES)).toEqual([]);
    expect(sweepNode(image, IMAGE_SAMPLES)).toEqual([]);
  });

  const px = { px: 3 };
  it('a text\'s style', () => {
    const samples: Samples<TextStyle> = {
      fontSize: { changes: [20, px] }, fontFamily: { changes: ['Arial'], same: ['sans-serif'] }, fontWeight: { changes: [700, 'bold'] }, fontStyle: { changes: ['italic'], same: ['normal'] },
      align: { changes: ['center', 'right', 'start', 'end', 'justify'], same: ['left'] }, direction: { changes: ['rtl', 'ltr'], same: ['auto'] }, lineHeight: { changes: [2] },
      tabSize: { changes: [4] }, wrap: { changes: [true], same: [false] }, letterSpacing: { changes: [1, px], same: [0] }, underline: { changes: [true], same: [false] },
      strikethrough: { changes: [true], same: [false] }, overline: { changes: [true], same: [false] }, textTransform: { changes: ['uppercase', 'lowercase', 'capitalize'], same: ['none'] },
      fontVariantCaps: { changes: ['small-caps'], same: ['normal'] }, script: { changes: ['super', 'sub'] }, lang: { changes: ['sr'], same: [''] },
      caretColor: { changes: ['red'] }, selectionBackground: { changes: ['red'] }, selectionColor: { changes: ['red'] },
    };
    expect(sweepCoverage({ base: {}, samples, table: TEXT_STYLE_COVERAGE, write: (style) => write([{ ...text, style }]) })).toEqual([]);
  });

  it('a run', () => {
    const samples: Samples<StyledRun> = {
      text: { changes: ['Ho'] }, bold: { changes: [true], same: [false] }, fontWeight: { changes: [300] }, italic: { changes: [true, false] }, fontFamily: { changes: ['Arial'] },
      fontSize: { changes: [20, px] }, fill: { changes: [{ paint: RED }, null] }, stroke: { changes: [{ paint: RED, width: 2 }] }, letterSpacing: { changes: [0, 1, px] },
      underline: { changes: [true], same: [false] }, strikethrough: { changes: [true], same: [false] }, overline: { changes: [true], same: [false] }, script: { changes: ['super', 'sub'] },
      baselineShift: { changes: [0.5] }, fontScale: { changes: [0.5] }, textTransform: { changes: ['uppercase', 'none'] }, fontVariantCaps: { changes: ['small-caps', 'normal'] },
      rotate: { changes: [30], same: [0] }, lang: { changes: ['sr'], same: [''] },
    };
    expect(sweepCoverage({ base: { text: 'Hi' }, samples, table: RUN_COVERAGE, write: (run) => write([{ ...text, text: 'Hi.', runs: [run, { text: '.' }] }]) })).toEqual([]);
  });

  const STROKED = {
    width: { changes: [3, px] }, cap: { changes: ['butt', 'round', 'square'] }, join: { changes: ['miter', 'round', 'bevel'] }, dash: { changes: [[2, 1]], same: [[]] },
    dashOffset: { changes: [2], same: [0] }, miterLimit: { changes: [9] }, align: { changes: ['inner', 'outer'], same: ['center'] },
    markerStart: { changes: ['arrow', { key: 'dot', size: 3 }] }, markerMid: { changes: ['dot'] }, markerEnd: { changes: ['arrow'] },
    vertexWidths: { changes: [[1, 2, 3], [{ left: 1, right: 2 }]], same: [[]] }, nib: { changes: [{ angle: 1, ratio: 0.5 }] }, trim: { changes: [{ start: 0.25 }, { end: { length: 3 } }] },
  } as const satisfies Partial<Samples<Stroke>>;
  const threshold = { changes: [3], given: { vertexWidths: [1, 2, 3] } };
  const KIT: Samples<Stroke> = { ...STROKED, paint: { changes: [BLUE, RAMP] }, varyingWidthJoinThreshold: threshold, vertexColors: { changes: [[1, 0, 0, 1]], same: [[]] } } as never;
  const SVG: Samples<SvgStroke> = {
    ...STROKED, paint: { changes: [BLUE, { kind: 'gradient', paint: RAMP }] }, opacity: { changes: [0.5], same: [1] }, varyingWidthJoinThreshold: threshold,
  } as never;
  const stroke: SvgStroke = { paint: RED, width: 2 };
  const as = (out: unknown): Swept => ({ out, warnings: [] });

  it('a stroke, of a path, a text, and a group', () => {
    expect(sweepCoverage({ base: stroke, samples: SVG, table: PATH_STROKE_COVERAGE, write: (s) => write([{ ...path, stroke: s }]) })).toEqual([]);
    expect(sweepCoverage<Stroke>({ base: { paint: RED, width: 2 }, samples: KIT, table: TEXT_STROKE_COVERAGE, write: (s) => write([{ ...text, stroke: s }]) })).toEqual([]);
    expect(sweepCoverage({ base: stroke, samples: SVG, table: GROUP_STROKE_COVERAGE, write: (s) => write([{ ...group, stroke: s }]) })).toEqual([]);
  });

  it('a stroke copied between the kit and SVG', () => {
    const svg = { ...SVG, dash: { changes: [[2, 1]] }, align: { changes: ['inner', 'center'] }, vertexWidths: { changes: [[1, 2]] }, opacity: { changes: [0.5] } } as Samples<SvgStroke>;
    const kit = { ...KIT, dash: { changes: [[2, 1]] }, align: { changes: ['inner', 'center'] } } as Samples<Stroke>;
    expect(sweepCoverage<Stroke>({ base: { paint: RED, width: 2 }, samples: kit, table: KIT_STROKE_COVERAGE, write: (s) => as(svgStrokeFromKit(s, BOX)) })).toEqual([]);
    expect(sweepCoverage({ base: stroke, samples: svg, table: SVG_STROKE_COVERAGE, write: (s) => as(strokeDataFromSvg(s, BOX)) })).toEqual([]);
    expect(sweepCoverage({ base: stroke, samples: svg, table: CORE_STROKE_COVERAGE, write: (s) => as(coreStroke(s)) })).toEqual([]);
  });

  it('a paint, and a paint server', () => {
    const filled = (fill: SvgPaint) => write([{ ...path, fill }]);
    expect(sweepCoverage<Omit<Extract<SvgPaint, { kind: 'solid' }>, 'kind'>>({ base: RED, samples: { color: { changes: ['#00ff00'] }, opacity: FADE }, table: PAINT_COVERAGE.solid, write: (p) => filled({ ...p, kind: 'solid' }) })).toEqual([]);
    const AT = { changes: [{ x: 3, y: 4 }] };
    const ramp = {
      stops: { changes: [[{ offset: 0, color: '#00ff00' }]] }, units: { changes: ['bounds'], same: ['world', 'local', 'screen'] }, interpolate: { changes: ['srgb-linear', 'hsl', 'oklab', 'oklch'], same: ['rgb'] }, hue: { changes: ['longer'], same: ['shorter'] }, opacity: FADE,
    } as const;
    const server = <P extends GradientPaint | ImagePatternPaint>(base: P, samples: Samples<Omit<P, 'kind'>>) =>
      sweepCoverage<Omit<P, 'kind'>>({ base, samples, table: PAINT_SERVER_COVERAGE[base.kind] as never, write: (p) => filled({ kind: 'gradient', paint: p as never }) });
    expect(server(RAMP as Extract<GradientPaint, { kind: 'linear-gradient' }>, { ...ramp, from: AT, to: AT } as never)).toEqual([]);
    const shape = { transform: { changes: [[2, 0, 0, 1]] } };
    const at = { center: { x: 1, y: 1 }, stops: RAMP.stops, units: 'world' } as const;
    expect(server({ ...at, kind: 'radial-gradient', radius: 5 }, { ...ramp, ...shape, center: AT, radius: { changes: [6] } } as never)).toEqual([]);
    expect(server({ ...at, kind: 'conic-gradient', angle: 0 }, { ...ramp, ...shape, center: AT, angle: { changes: [1] } } as never)).toEqual([]);
    expect(sweepCoverage<GradStop>({
      base: { offset: 1, color: '#ffffff' }, samples: { offset: { changes: [0.5] }, color: { changes: ['#00ff00', '#ffffff80'] }, ease: { changes: ['ease-in', { steps: 2 }] } }, table: GRADIENT_STOP_COVERAGE,
      write: (stop) => filled({ kind: 'gradient', paint: { ...RAMP, stops: [RAMP.stops[0]!, stop] } }),
    })).toEqual([]);
    expect(server({ kind: 'image', src: 'a.png', width: 4, height: 4 }, {
      src: { changes: ['b.png'] }, width: { changes: [5] }, height: { changes: [5] }, units: { changes: ['bounds'], same: ['world', 'local'] }, origin: { ...AT, same: [{ x: 0, y: 0 }] },
      transform: { changes: [[2, 0, 0, 2]], same: [[1, 0, 0, 1]] }, opacity: FADE,
    } as never)).toEqual([]);
  });
});

describe('the document writer does what its table says with the data of', () => {
  const save = (kind: 'mark' | 'group') => (data: SvgKitLeafData): Swept => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.untracked(() => scene.add({ id: 'n', kind, layer: 'main', pose: { x: 0, y: 0, width: 40, height: 20 }, data } as never));
    if (kind === 'group') scene.untracked(() => scene.add({ id: 'c', kind: 'mark', layer: 'main', parent: 'n', pose: { x: 0, y: 0, width: 9, height: 9 }, data: { shape: 'rect' } } as never));
    const warnings: string[] = [];
    const onWarn = (m: string): void => { warnings.push(m); };
    const nodes = documentSvgNodes(scene as never, { onWarn });
    return { out: serializeSvg(nodes, { viewBox: { x: 0, y: 0, width: 99, height: 99 }, namespaces: { ...SCENE_META_NAMESPACES }, onWarn }), warnings };
  };
  const paint = { changes: [{ paint: RED }], same: [null, {}] };
  const line = { changes: [{ paint: RED, width: 2 }], same: [null, {}] };
  const framed = { background: { paint: RED } };
  const SAMPLES: Samples<SvgKitLeafData> = {
    path: { changes: [LINE] }, shape: { changes: ['ellipse', 'star'] }, sides: { changes: [3], given: { shape: 'polygon' } }, points: { changes: [7], given: { shape: 'star' } },
    fill: paint, stroke: line, text: { changes: ['Ho'] }, style: { changes: [{ fontSize: 20 }], same: [{}] }, runs: { changes: [[{ text: 'Hi', bold: true }]] },
    verticalAlign: { changes: ['center'], same: ['top'] }, fit: { changes: ['shrink'], given: { style: { fontSize: 99, fontFamily: 'bars' } } }, background: paint, border: line,
    padding: { changes: [3], same: [0] }, overflow: { changes: ['clip'], same: ['visible'] }, edge: { changes: [{ width: 1, shade: 0.5 }], given: framed },
    shadow: { changes: [{ x: 1, y: 1, blur: 2, alpha: 0.5 }], given: framed }, minSize: { changes: [{ width: 5, height: 5 }] }, image: { changes: [{ src: 'b.png' }] },
    generator: { changes: [{ kind: 'star', points: 5, innerRadiusRatio: 0.5, rotation: 0 }] }, label: { changes: ['Name'] },
  };

  it('each kind of node', () => {
    const sweep = (kind: keyof typeof LEAF_COVERAGE, base: SvgKitLeafData, samples: Partial<Samples<SvgKitLeafData>> = {}) =>
      sweepCoverage({ base, samples: { ...SAMPLES, ...samples }, table: LEAF_COVERAGE[kind], write: save(kind === 'group' ? 'group' : 'mark') });
    expect(sweep('shape', { shape: 'rect', fill: { paint: BLUE } }, { fill: { ...paint, same: [] } })).toEqual([]);
    expect(sweep('text', { text: 'Hi' })).toEqual([]);
    expect(sweep('image', { image: { src: 'a.png' } }, { sides: { changes: [3] }, points: { changes: [7] } })).toEqual([]);
    expect(sweep('group', {})).toEqual([]);
  });
});

describe('a draft holds every field of the node it is made from', () => {
  const draft = (n: SvgNode): Swept => {
    let id = 0;
    const sources: unknown[] = [];
    const warnings: string[] = [];
    const out = svgNodesToKitDrafts([n], (() => `d${id++}`) as never, { onWarn: (m) => warnings.push(m), leaf: (_id, d, source) => { sources.push(source.meta); return { ...d.data } as never; }, keepEmpty: () => true });
    return { out: [out, sources], warnings };
  };
  const { group: GROUP, ...LEAVES } = NODE_COVERAGE;

  it('of each kind', () => {
    // `copyOf` is the writer's alone: no file states it, so no draft is read from one.
    const kept = (table: object): object => Object.fromEntries(Object.entries(table).filter(([k]) => k !== 'copyOf').map(([k]) => [k, 'kept']));
    const leaf = { ...COMMON };
    expect(sweepNode(path, { ...PATH_SAMPLES, ...leaf, inherits: { changes: [] } } as never, draft, kept(LEAVES.path)).filter((f) => !f.startsWith('inherits'))).toEqual([]);
    expect(sweepNode(text, { ...TEXT_SAMPLES, inherits: { changes: [] }, style: { changes: [{ fontSize: 20 }] }, stroke: { changes: [{ paint: RED, width: 2 }] }, verticalAlign: { changes: ['center'] } } as never, draft, kept(LEAVES.text)).filter((f) => !f.startsWith('inherits'))).toEqual([]);
    expect(sweepNode(image, IMAGE_SAMPLES, draft, { ...kept(LEAVES.image), sampling: { lost: SAMPLING_LOST } })).toEqual([]);
    // A `<g>`'s own metadata reaches `keepEmpty`, `mark` and the scene vocabulary, never a draft; its frame and box marks say how to read its children.
    expect(sweepNode(group, GROUP_SAMPLES, draft, kept(GROUP)).filter((f) => !/^(?:meta|textFrame|groupBox|inherits|boolean) /.test(f))).toEqual([]);
  });
});
