/**
 * The style keys a diagram is read from, for each kind of cell. A key named here as `'read'` is one the reader can ask
 * for; any other a file sets is reported. Most of a draw app's keys say how a cell is edited, and draw nothing.
 */
import { bagOf, vocabulary, type KeyRule, type ReadKey, type Vocabulary, type Warnings } from '@weasel-js/registry';
import { DODGE_KEY, ROLE_KEY, hasText, type RawCell } from './cells';
import type { CellStyle } from './style';

/** A key that is lost but where its value is one of `plain`, the values a draw app gives a cell that names none. */
const lost = (sentence: string, ...plain: readonly string[]) => ({ lost: sentence, unless: (v: string) => plain.includes(v) });
const inert = <const K extends string>(why: string, ...keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, { inert: why }])) as { readonly [P in K]: { readonly inert: string } };

const EDITING = inert('says how a cell is edited, and draws nothing',
  'aspect', 'editable', 'movable', 'resizable', 'rotatable', 'deletable', 'cloneable', 'connectable', 'pointerEvents', 'locked', 'autosize', 'autosizeText',
  'fixedWidth', 'resizeWidth', 'resizeHeight', 'resizeParent', 'resizeParentMax', 'resizeLast', 'recursiveResize', 'expand', 'foldable', 'collapsible',
  'dropTarget', 'part', 'treeFolding', 'treeMoving', 'childLayout', 'horizontalStack', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'stackFill',
  'allowArrows', 'snapToPoint', 'metaEdit', 'outlineConnect', 'bendable', 'fontSource', 'html5', 'convertToSvg', 'moveCells', 'points');
const WRAPPING = inert('says how text is fit to its cell, which a diagram does to every shape', 'whiteSpace', 'overflow', 'blockSpacing', 'labelWidth');
const ROUTING = inert('steers the router a draw app runs, where a diagram runs its own',
  'portConstraint', 'portConstraintRotation', 'sourcePortConstraint', 'targetPortConstraint', 'routingCenterX', 'routingCenterY', 'orthogonalLoop', 'orthogonal', 'jettySize', 'sourceJettySize',
  'targetJettySize', 'elbow', 'segment', 'noEdgeStyle', 'loopStyle', 'exitPerimeter', 'entryPerimeter', 'anchorPointDirection');

const OPACITY = lost('Transparent cells were drawn opaque.', '100');
const SPACING = lost('Room set around cells\' text was dropped.', '0');
const FACE = 'Boxes drawn behind text were left out.';
const WHITE = '#ffffff';
/** A color in the one spelling two of them compare in. */
const spelt = (color: string) => ({ white: WHITE, '#fff': WHITE })[color.toLowerCase()] ?? color.toLowerCase();
/** A box behind a cell's own text, which shows nothing where the text is on the cell and the cell is filled the same; a cell
 *  that names no fill is white. */
const ON_FILL = {
  lost: FACE,
  unless: (v: string, get: (key: string) => string | undefined) => v === 'none' || v === 'default'
    || (['', 'center'].includes(get('labelPosition') ?? '') && ['', 'middle'].includes(get('verticalLabelPosition') ?? '')
      && spelt(v) === (['', 'default'].includes(get('fillColor') ?? '') ? WHITE : spelt(get('fillColor')!))),
};
const EFFECTS = {
  opacity: OPACITY, fillOpacity: OPACITY, strokeOpacity: OPACITY, textOpacity: OPACITY,
  shadow: lost('Shadows were left out.', '0'), textShadow: lost('Shadows were left out.', '0'),
  sketch: lost('Cells drawn as if by hand were drawn plain.', '0'), comic: lost('Cells drawn as if by hand were drawn plain.', '0'),
  ...inert('says how a cell drawn by hand looks, which is reported', 'sketchStyle', 'jiggle', 'disableMultiStroke', 'disableMultiStrokeFill', 'curveFitting', 'simplification'),
} as const;
const TEXT = {
  align: lost('Text set to one side was centered.', 'center'),
  labelBackgroundColor: lost(FACE, 'none', 'default'), labelBorderColor: lost(FACE, 'none', 'default'),
  spacing: lost(SPACING.lost, '0', '2'), spacingTop: SPACING, spacingBottom: SPACING, spacingLeft: SPACING, spacingRight: SPACING,
  noLabel: lost('Labels their style hides were drawn.', '0'),
  labelPosition: lost('Text set beside its cell was drawn on it.', 'center'),
  textDirection: lost('Text directions were dropped; each line runs the way its letters do.', 'auto'),
} as const;
const COLORS = { fillColor: 'read', strokeColor: 'read', fontColor: 'read', strokeWidth: 'read', dashed: 'read' } as const;
const DASH = { dashPattern: 'read', fixDash: 'read' } as const;
const FILLS = {
  gradientColor: lost('Gradients were drawn as one color.', 'none', 'default'), gradientDirection: { inert: 'runs a gradient, which is reported' },
  fillStyle: lost('Hatched fills were drawn solid.', 'auto', 'solid'),
  ...inert('spaces a hatched fill, which is reported', 'fillWeight', 'hachureGap', 'hachureAngle', 'zigzagOffset', 'dashOffset', 'dashGap'),
  glass: lost('Glass effects were left out.', '0'),
} as const;
const PERIMETER = lost('Gaps between shapes and the connectors meeting them were closed.', '0');

/** A vocabulary, and the same one for a cell with no text, whose losses to text are none. */
type CellVocabulary<R extends Readonly<Record<string, KeyRule>>> = Vocabulary<R> & { readonly wordless: Vocabulary<R> };
const WORDS: ReadonlySet<string> = new Set([
  ...Object.keys(TEXT), 'textOpacity', 'textShadow', 'horizontal', 'fontSize', 'fontFamily', 'fontStyle', 'verticalAlign', 'verticalLabelPosition',
]);
function cellVocabulary<const R extends Readonly<Record<string, KeyRule>>>(rules: R): CellVocabulary<R> {
  const opts = { unset: (v: string) => v === '' };
  const wordless = Object.fromEntries(Object.entries(rules).map(([key, rule]) =>
    [key, WORDS.has(key) && typeof rule === 'object' && rule.lost !== undefined ? { inert: 'sets text the cell does not have' } : rule]));
  // Reads the same keys, so a reader may ask either for them.
  return { ...vocabulary(rules, opts), wordless: vocabulary(wordless as unknown as R, opts) };
}

/** What a cell's kind is told from, which every cell may be asked. */
export type StructureKey = 'shape' | 'container' | 'horizontal' | 'startSize' | 'html' | typeof ROLE_KEY;
const STRUCTURE = { shape: 'read', container: 'read', html: 'read' } as const;

export const VERTEX_KEYS = cellVocabulary({
  ...EDITING, ...WRAPPING, ...ROUTING, ...EFFECTS, ...TEXT, ...FILLS, ...STRUCTURE, ...COLORS, ...DASH,
  labelBackgroundColor: ON_FILL, rotation: 'read', direction: 'read', flipH: 'read', flipV: 'read', rounded: 'read', arcSize: 'read', absoluteArcSize: 'read',
  double: lost('Double outlines were drawn single.', '0'), outline: 'read', gwType: 'read', isLoopSub: 'read', size: 'read', verticalLabelPosition: 'read',
  fontSize: 'read', fontFamily: 'read', fontStyle: 'read', verticalAlign: 'read',
  horizontal: lost('Text turned on its side was drawn level.', '1'), startSize: { inert: 'a shape that is no swimlane has no header' },
  perimeter: { inert: 'where connectors meet a shape, which its outline says' }, perimeterSpacing: PERIMETER,
  symbol: {
    lost: 'Symbols inside BPMN figures were left out.',
    // An event-based gateway is drawn with it; an event is not.
    unless: (v: string, get: (key: string) => string | undefined) => v === 'general' || v === 'none' || (v === 'multiple' && get('shape') === 'mxgraph.bpmn.gateway2' && get('outline') === 'catching'),
  },
  image: lost('Images on cells were left out.'),
  ...inert('places an image, which is reported', 'imageWidth', 'imageHeight', 'imageAlign', 'imageVerticalAlign', 'imageAspect', 'imageBackground', 'imageBorder', 'imageFlipH', 'imageFlipV'),
  ...inert('a detail of the figure its shape names, which a diagram draws its own way',
    'fixedSize', 'boundedLbl', 'backgroundOutline', 'darkOpacity', 'darkOpacity2', 'tabPosition', 'tabWidth', 'tabHeight', 'base', 'bpmnShapeType', 'lid'),
  taskMarker: lost('Markers inside BPMN tasks were left out.', 'abstract'),
  ...inert('names the icon in a shape that is itself reported', 'resIcon', 'grIcon', 'prIcon'),
});

const TITLE = 'Fonts set on containers\' titles were dropped; a diagram sets them in its own.';
const HIDDEN = lost('Swimlanes were drawn whole; the head, body, or line their style hides was drawn.', '1');
export const REGION_KEYS = cellVocabulary({
  ...EDITING, ...WRAPPING, ...ROUTING, ...EFFECTS, ...TEXT, ...FILLS, ...STRUCTURE, ...COLORS, horizontal: 'read', startSize: 'read', [ROLE_KEY]: 'read',
  container: { inert: 'a swimlane holds its cells anyway' }, labelBackgroundColor: ON_FILL,
  swimlaneFillColor: 'read', ...inert('patterns a dash, which is reported', 'dashPattern', 'fixDash'), swimlaneHead: HIDDEN, swimlaneBody: HIDDEN, swimlaneLine: HIDDEN,
  separatorColor: lost('Lines between a swimlane\'s parts were left out.', 'none', 'default'),
  rounded: lost('Rounded containers were drawn square.', '0'), arcSize: { inert: 'rounds a corner, which is reported' }, absoluteArcSize: { inert: 'rounds a corner, which is reported' },
  rotation: lost('Rotated shapes were drawn unrotated.', '0', '360'),
  fontSize: lost(TITLE, '12'), fontFamily: lost(TITLE, 'Helvetica'), fontStyle: lost(TITLE, '0', '1'),
  verticalAlign: { inert: 'a container\'s title stands in its header' }, verticalLabelPosition: { inert: 'a container\'s title stands in its header' },
  perimeter: { inert: 'where connectors meet a container, which is its box' }, perimeterSpacing: PERIMETER,
});

const LABELS = 'Fonts set on connectors\' labels were dropped; a diagram sets them in its own.';
const LABEL_FACE = { fontSize: lost(LABELS, '11', '12'), fontFamily: lost(LABELS, 'Helvetica'), fontStyle: lost(LABELS, '0') } as const;
const BESIDE = lost('Text set to one side was centered.', 'middle');
const HEAD_SIZE = lost('Arrowheads were drawn at the diagram\'s own size.', '6');
export const EDGE_KEYS = cellVocabulary({
  ...EDITING, ...WRAPPING, ...ROUTING, ...EFFECTS, ...TEXT, ...LABEL_FACE, html: 'read',
  strokeColor: 'read', fontColor: 'read', strokeWidth: 'read', dashed: 'read', ...DASH, [DODGE_KEY]: 'read',
  edgeStyle: 'read', noEdgeStyle: 'read', curved: 'read', startArrow: 'read', startFill: 'read', endArrow: 'read', endFill: 'read',
  exitX: 'read', exitY: 'read', exitDx: 'read', exitDy: 'read', entryX: 'read', entryY: 'read', entryDx: 'read', entryDy: 'read',
  startSize: HEAD_SIZE, endSize: HEAD_SIZE,
  rounded: lost('Rounded bends in connectors were drawn square.', '0'), arcSize: { inert: 'rounds a bend, which is reported' },
  shape: lost('Connectors drawn as a figure were drawn as lines.', 'connector'), width: { inert: 'sizes a figure, which is reported' },
  fillColor: { inert: 'a line has no fill' }, jumpStyle: lost('Jumps where connectors cross were left out.', 'none'), jumpSize: { inert: 'sizes a jump, which is reported' },
  flowAnimation: lost('Moving connectors were drawn still.', '0'), verticalAlign: BESIDE, verticalLabelPosition: BESIDE,
  perimeterSpacing: PERIMETER, sourcePerimeterSpacing: PERIMETER, targetPerimeterSpacing: PERIMETER,
});

const BARE = lost('Boxes drawn around groups and connectors\' labels were left out.', 'none', 'default');
/** What a cell a draw app draws nothing for but its text says. */
const TEXT_CELL = {
  ...EDITING, ...WRAPPING, ...ROUTING, ...EFFECTS, ...TEXT, ...LABEL_FACE, html: 'read', fontColor: 'read',
  verticalAlign: BESIDE, verticalLabelPosition: BESIDE, rotation: lost('Rotated shapes were drawn unrotated.', '0', '360'),
  fillColor: BARE, strokeColor: BARE, ...inert('outlines a box, which is reported', 'strokeWidth', 'dashed', 'dashPattern', 'fixDash', 'rounded', 'arcSize'),
} as const;

/** A group, which is told by its `shape`. */
export const GROUP_KEYS = cellVocabulary({ ...TEXT_CELL, shape: 'read', container: { inert: 'a group holds its cells anyway' } });

const EDGE_LABEL = {
  ...TEXT_CELL, shape: lost('Connectors\' labels drawn as a figure were drawn as text.'),
  container: { inert: 'a connector\'s label holds no cells a diagram reads' },
} as const;
/** A connector's label in a cell of its own, along it. */
export const EDGE_LABEL_KEYS = cellVocabulary(EDGE_LABEL);
/** A label at a connector's source or target. The place the writer puts one, text set toward the line and above it, is
 *  that end's own; any other warns. */
export const END_LABEL_KEYS = {
  from: cellVocabulary({ ...EDGE_LABEL, align: lost(TEXT.align.lost, 'left'), verticalAlign: lost(BESIDE.lost, 'bottom') }),
  to: cellVocabulary({ ...EDGE_LABEL, align: lost(TEXT.align.lost, 'right'), verticalAlign: lost(BESIDE.lost, 'bottom') }),
};

type Rules<V> = V extends Vocabulary<infer R> ? R : never;
export type VertexStyle = CellStyle<ReadKey<Rules<typeof VERTEX_KEYS>>>;
export type RegionStyle = CellStyle<ReadKey<Rules<typeof REGION_KEYS>>>;
export type EdgeCellStyle = CellStyle<ReadKey<Rules<typeof EDGE_KEYS>>>;
/** The style both a shape and a region take their colors from. */
export type ColoredStyle = CellStyle<'shape' | keyof typeof COLORS>;

/** `cell`'s style as `keys` lets it be read, each key it drops reported, once for the cells in a row of one kind that share the style. */
export function styleAs<R extends Readonly<Record<string, KeyRule>>>(
  keys: CellVocabulary<R>, cell: Pick<RawCell, 'parsed' | 'lines'>, warnings: Warnings,
): CellStyle<ReadKey<R>> {
  const { parsed } = cell;
  const held = hasText(cell) ? keys : keys.wordless;
  if (parsed.checkedBy !== held) {
    bagOf(held, parsed.values, (v) => v, warnings, 'Draw-style XML style keys a diagram does not hold were dropped');
    parsed.checkedBy = held;
  }
  return parsed;
}
