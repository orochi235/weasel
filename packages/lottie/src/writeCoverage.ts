/**
 * What `writeLottie` does with every field of a clip and of the nodes it moves. `writeCoverage.test.ts` holds it to this.
 * Plain literals, so that a bundle with no writer in it drops them.
 */
import type { Clip, ClipKey, ClipSampledTrack } from '@weasel-js/animator';
import type { Coverage, CoverageByKind } from '@weasel-js/registry';
import type { SvgNode, SvgPaint, SvgStroke } from '@weasel-js/svg';

const NO_CLIP = 'a group\'s clip path has no Lottie form here; its content is written unclipped';
const NO_META = 'what nodes hold in other XML namespaces has no Lottie form; it was dropped';

const META = { lost: NO_META, unless: (v: object) => Object.keys(v).length === 0 } as const;
const INHERITS = { inert: 'the paint a node inherits is also on the node' } as const;
const ANIMATED_FROM = { inert: 'a track that moves a paint is reported as one Lottie cannot animate' } as const;
const READ_BACK = { inert: 'says what the kit reads the group back as, and the group is drawn' } as const;
const NAMES_MOVED = { inert: 'names what a track moves, and one that moves a group is reported' } as const;

type NodeTables = CoverageByKind<Extract<SvgNode, { kind: 'group' | 'path' }>>;

/** A group, whose paths are written each on its own. */
export const GROUP: NodeTables['group'] = {
  children: 'kept', transform: 'kept', opacity: 'kept', hidden: 'kept',
  clip: { lost: NO_CLIP },
  fill: { inert: 'what its children take, and each holds' },
  stroke: { inert: 'what its children take, and each holds' },
  inherits: INHERITS, animatedFrom: ANIMATED_FROM, boolean: READ_BACK, textFrame: READ_BACK, groupBox: READ_BACK,
  boxFrame: { inert: 'places the scene box saved with it, and is already in its children' },
  id: { inert: 'names it for tracks, and one that moves a group is reported' },
  standsFor: NAMES_MOVED, shownBy: NAMES_MOVED,
  copyOf: { inert: 'names the node a copy repeats, for tracks, and one that moves a group is reported' },
  meta: META,
};

/** A path, written as a layer. */
export const PATH: NodeTables['path'] = {
  path: 'kept', fill: 'kept', stroke: 'kept', opacity: 'kept', rotation: 'kept', frame: 'kept', hidden: 'kept', id: 'kept',
  inherits: INHERITS, animatedFrom: ANIMATED_FROM,
  unbaked: { inert: 'what a track moving a transform above it moves, and that track is reported' },
  copyOf: { inert: 'names the node a copy repeats, whose tracks move the copy too' },
  meta: META,
};

const VARYING = 'a varying width';
const MARKERS = { lost: 'markers' } as const;

/** A stroke. Each loss is what {@link strokeLossWarning} lists. */
export const STROKE: Coverage<SvgStroke> = {
  paint: 'kept', width: 'kept', opacity: 'kept', cap: 'kept', join: 'kept', miterLimit: 'kept', dash: 'kept', dashOffset: 'kept', trim: 'kept',
  markerStart: MARKERS, markerMid: MARKERS, markerEnd: MARKERS,
  vertexWidths: { lost: VARYING, unless: (v) => v.length === 0 },
  nib: { lost: VARYING, unless: (v) => !(v.ratio < 1) },
  varyingWidthJoinThreshold: { inert: 'says how widths that vary join, and those are reported' },
  align: { lost: 'an alignment', unless: (v) => v === 'center' },
};

/** A solid paint. */
export const SOLID: CoverageByKind<Extract<SvgPaint, { kind: 'solid' }>>['solid'] = { color: 'kept', opacity: 'kept' };

/** A clip. */
export const CLIP: Coverage<Clip> = {
  version: { inert: 'the version of the clip format, which has one' },
  tracks: 'kept', duration: 'kept', ranges: 'kept',
  // Players loop, and a clip that does not is warned of.
  loop: 'warned',
};

/** A track. A `lost` sentence follows the target's name. */
export const CLIP_TRACK: CoverageByKind<ClipSampledTrack>['sampled'] = {
  target: 'kept', keys: 'kept',
  label: { inert: 'names the track where it is edited' },
  interpolate: { lost: 'goes between its keys by a function of its own, which Lottie cannot; it goes straight' },
  weight: { lost: 'is weighed against other tracks, which Lottie cannot; it is written whole', unless: (v) => v === 1 },
  axes: { inert: 'an opacity and a trim edge have one axis' },
  // A track that adds is skipped by the plan, which warns of it.
  composite: 'warned',
  pace: { lost: 'moves at one speed along its keys, which Lottie cannot; each key keeps its own time', unless: (v) => v === 'stop' },
  face: { inert: 'turns a position as it moves, and one that moves is reported' },
};

/** A key. A `lost` sentence follows its track's target. */
export const CLIP_KEY: Coverage<ClipKey> = {
  t: 'kept', value: 'kept', easing: 'kept',
  handles: {
    lost: 'bends between its keys by handles, which this writer does not write; it goes straight', unless: (v) => !v.in?.length && !v.out?.length,
  },
  back: { inert: 'says which way a face turns there, and a track that moves a position is reported' },
  id: { inert: 'names the key where it is edited' },
};
