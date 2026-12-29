/** Holds `writeLottie`'s tables to it: every field of a clip and of the nodes it moves, set one at a time. */
import { expect, it } from 'vitest';
import type { Clip, ClipKey, ClipSampledTrack } from '@weasel-js/animator';
import { pathFromD } from '@weasel-js/geom';
import type { Coverage } from '@weasel-js/registry';
import { sweepCoverage, type Samples, type Swept } from '@weasel-js/registry/testing/sweepCoverage';
import type { SvgGroupNode, SvgNode, SvgPaint, SvgPathNode, SvgStroke } from '@weasel-js/svg';
import { writeLottie } from './write';
import { CLIP, CLIP_KEY, CLIP_TRACK, GROUP, PATH, SOLID, STROKE } from './writeCoverage';

/** A node without its `kind`, a union's members each on their own. */
type Plain<T> = T extends unknown ? Omit<T, 'kind'> : never;
const CANVAS = { viewBox: { x: 0, y: 0, width: 100, height: 100 } };
const still: Clip = { version: 1, loop: true, duration: 1000, tracks: [] };
const red: SvgPaint = { kind: 'solid', color: '#ff0000' };

/** The animation and its warnings, those on the stroke of `#a` each as the things it lists, and those on its tracks without its name. */
function write(nodes: SvgNode[], clip: Clip = still): Swept {
  const warnings: string[] = [];
  const out = writeLottie(nodes, clip, { ...CANVAS, onWarn: (m) => warnings.push(m) });
  return {
    out,
    warnings: warnings.flatMap((w) => {
      const listed = /^#a's stroke has (.*), which this writer does not write/.exec(w);
      return listed ? listed[1]!.split(', ') : [w.replace(/^a\.opacity /, '')];
    }),
  };
}

const line: Plain<SvgPathNode> = { id: 'a', path: pathFromD('M0 0 L50 0 L50 20'), fill: { kind: 'none' }, stroke: { paint: red, width: 2 } };
const asPath = (node: Plain<SvgPathNode>): SvgNode => ({ kind: 'path', ...node }) as SvgPathNode;
const sweep = <T extends object>(table: Coverage<T>, base: T, samples: Samples<T>, run: (item: T) => Swept) =>
  expect(sweepCoverage({ base, table, samples, write: run })).toEqual([]);

const INHERITS = { changes: [{ fill: true } as const, { stroke: true } as const] };
const ANIMATED = { changes: [{ fill: { id: 'a', value: 1 } }] };
const META = { changes: [{ app: { attrs: { x: '1' } } }], same: [{}] };
const OPACITY = { changes: [0.5, 0], same: [1] };
const HIDDEN = { changes: [true], same: [false] };

it('a group', () => {
  sweep<Plain<SvgGroupNode>>(GROUP, { children: [asPath(line)] }, {
    children: { changes: [[asPath({ ...line, id: 'b' })], []] },
    transform: { changes: [[2, 0, 0, 2, 0, 0], [1, 0, 0, 3, 5, 5]], same: [[1, 0, 0, 1, 0, 0]] },
    clip: { changes: [{ kind: 'rect', x: 0, y: 0, width: 10, height: 10 }] },
    opacity: OPACITY, fill: { changes: [red] }, stroke: { changes: [{ paint: red, width: 9 }] }, inherits: INHERITS, hidden: HIDDEN,
    boolean: { changes: ['union'] }, textFrame: { changes: [true] }, groupBox: { changes: [true] }, boxFrame: { changes: [[1, 0, 0, 1, 15, 0]] }, id: { changes: ['g'] }, standsFor: { changes: ['g'] }, shownBy: { changes: ['g'] }, copyOf: { changes: ['g'] }, animatedFrom: ANIMATED, meta: META,
  }, (group) => write([{ kind: 'group', ...group }]));
});

it('a path', () => {
  sweep<Plain<SvgPathNode>>(PATH, line, {
    path: { changes: [pathFromD('M0 0 L9 9'), { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }] },
    fill: { changes: [red, { kind: 'gradient', paint: { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [] } }] },
    stroke: { changes: [{ paint: red, width: 9 }, { paint: { kind: 'gradient', paint: { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [] } }, width: 1 }] },
    inherits: INHERITS, opacity: OPACITY, rotation: { changes: [1], same: [0] }, frame: { changes: [[1, 0, 0, 3, 0, 0], [1, 0, 0.5, 1, 0, 0]] },
    unbaked: { changes: [pathFromD('M0 0 L9 9')] }, hidden: HIDDEN, id: { changes: ['b'] }, copyOf: { changes: ['b'] }, animatedFrom: ANIMATED, meta: META,
  }, (path) => write([asPath(path)]));
});

it('a stroke', () => {
  const HEAD = { changes: ['arrow', { key: 'arrow', size: 4 }] };
  sweep<SvgStroke>(STROKE, { paint: red, width: 2 }, {
    paint: { changes: [{ kind: 'none' }, { kind: 'solid', color: '#00ff00' }] }, width: { changes: [5, { px: 5 }] }, opacity: OPACITY,
    cap: { changes: ['round', 'square'], same: ['butt'] }, join: { changes: ['round', 'bevel'], same: ['miter'] }, miterLimit: { changes: [9], same: [4] },
    dash: { changes: [[4, 2], [4]], same: [[], [0, 0], [4, -1]] }, dashOffset: { changes: [1, -1], same: [0], given: { dash: [4, 2] } },
    align: { changes: ['inner', 'outer'], same: ['center'] }, markerStart: HEAD, markerMid: HEAD, markerEnd: HEAD,
    vertexWidths: { changes: [[1, 5, 1]], same: [[]] }, nib: { changes: [{ angle: 1, ratio: 0.2 }], same: [{ angle: 1, ratio: 1 }, { angle: 1, ratio: NaN }] },
    varyingWidthJoinThreshold: { changes: [3] }, trim: { changes: [{ start: 0.2, end: 0.8 }, { start: 0, end: 0.5 }] },
  }, (stroke) => write([asPath({ ...line, stroke })]));
});

it('a solid paint', () => {
  const samples: Samples<Plain<Extract<SvgPaint, { kind: 'solid' }>>> = { color: { changes: ['#00ff00', '#ff000080', 'nonsense'] }, opacity: OPACITY };
  sweep(SOLID, { color: '#ff0000' }, samples, (paint) => write([asPath({ ...line, fill: { kind: 'solid', ...paint } })]));
  sweep(SOLID, { color: '#ff0000' }, samples, (paint) => write([asPath({ ...line, stroke: { paint: { kind: 'solid', ...paint }, width: 2 } })]));
});

const keys: ClipKey[] = [{ t: 0, value: 0 }, { t: 1000, value: 1 }];
const track: Plain<ClipSampledTrack> = { target: 'a.opacity', keys };
const playing = (...tracks: Plain<ClipSampledTrack>[]): Clip => ({ ...still, tracks: tracks.map((t) => ({ kind: 'sampled', ...t })) });

it('a clip, its tracks and their keys', () => {
  sweep<Clip>(CLIP, playing(track), {
    version: { changes: [1] },
    tracks: { changes: [[], [{ kind: 'event', events: [{ t: 0, name: 'x' }] }], [{ kind: 'timeline', at: 0, timeline: { tracks: [] } }]] },
    duration: { changes: [2000] }, loop: { changes: [false, 3], same: [true] }, ranges: { changes: [{ loop: [100, 500] }, { hit: [100, 100] }], same: [{}] },
  }, (clip) => write([asPath(line)], clip));
  sweep<Plain<ClipSampledTrack>>(CLIP_TRACK, track, {
    target: { changes: ['a.trim.end', 'a.fill', 'b.opacity'] }, keys: { changes: [[{ t: 0, value: 0.5 }], []] },
    label: { changes: ['x'] }, interpolate: { changes: ['mine'] }, weight: { changes: [0.5, 'fade'], same: [1] }, axes: { changes: [[0]] },
    composite: { changes: ['add'], same: ['replace'] }, pace: { changes: ['path'], same: ['stop'] }, face: { changes: [{ offset: 90 }] },
  }, (t) => write([asPath(line)], playing(t)));
  sweep<ClipKey>(CLIP_KEY, { t: 500, value: 0.5 }, {
    t: { changes: [300, 2000] }, value: { changes: [0.2, 'x', [1]] }, easing: { changes: ['easeInQuad', { steps: 1 }, { bezier: [0.4, 0, 0.2, 1] }, { linear: [0, 0.8, 1] }] },
    handles: { changes: [{ in: [1] }, { out: [1] }], same: [{}] }, back: { changes: [true] }, id: { changes: ['k'] },
  }, (key) => write([asPath(line)], playing({ ...track, keys: [keys[0]!, key, keys[1]!] })));
});
