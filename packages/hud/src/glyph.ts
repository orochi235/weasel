import type { DrawCommand, GroupDrawCommand, PathDrawCommand } from '@weasel-js/core/renderer';
import { mat3, rectPath, type Affine } from '@weasel-js/geom';
import { ICON_FRAME, iconParts, layerMarkup, type IconGlyph, type IconRegistry, type IconSpec } from '@weasel-js/icons';
import { glyphNodes, markLayers, type GlyphChild, type GlyphNode } from '@weasel-js/icons/mark';
import { solidFill } from '@weasel-js/paint';

/** What a glyph is drawn in the place of `currentColor` with, and where. */
export interface GlyphPlacement {
  x: number;
  y: number;
  /** Width and height; the glyph's `ICON_FRAME`-square viewBox scales to it. */
  size: number;
  color: string;
}

const isIdentity = ([a, b, c, d, e, f]: Affine) => a === 1 && b === 0 && c === 0 && d === 1 && e === 0 && f === 0;

/** Whether `cmds` paint no pixel twice, so an alpha above them can go to each as it is drawn. */
const paintsOnce = (cmds: readonly DrawCommand[]): boolean =>
  cmds.length === 1 && (cmds[0]!.kind !== 'group' || cmds[0]!.isolate === true || paintsOnce(cmds[0]!.children));

/** `children` faded as one surface, as SVG applies `opacity`: where two overlap, the lower does not show through. */
const faded = (alpha: number, children: readonly DrawCommand[]): Pick<GroupDrawCommand, 'alpha' | 'isolate'> =>
  (alpha === 1 ? {} : { alpha, ...(paintsOnce(children) ? {} : { isolate: true }) });

/** One part's fill and stroke, each at its own opacity, in the order it paints them. */
function partCommands(part: GlyphNode & { kind: 'part' }, color: string): DrawCommand[] {
  const { path, paint } = part;
  if (!path) return [];
  const inked = (c: string) => (/^currentcolor$/i.test(c) ? color : c);
  const at = (alpha: number, cmd: PathDrawCommand): DrawCommand => (alpha < 1 ? { kind: 'group', alpha, children: [cmd] } : cmd);
  const out: DrawCommand[] = [];
  if (paint.fills) {
    const filled = paint.fillRule === 'evenodd' ? { ...path, fillRule: paint.fillRule } : path;
    out.push(at(paint.fillOpacity, { kind: 'path', path: filled, fill: solidFill(inked(paint.fill)) }));
  }
  if (paint.strokes) {
    const { width, cap, join, miterLimit, dash, dashOffset } = paint;
    out.push(at(paint.strokeOpacity, {
      kind: 'path', path,
      stroke: {
        paint: { kind: 'solid', color: inked(paint.stroke) }, width, cap, join, miterLimit,
        ...(dash ? { dash, dashOffset } : {}),
      },
    }));
  }
  return paint.strokeFirst ? out.reverse() : out;
}

function nodeCommands(node: GlyphChild, color: string): DrawCommand[] {
  if (typeof node === 'string') return [];
  let children = node.kind === 'part' ? partCommands(node, color) : node.children.flatMap((n) => nodeCommands(n, color));
  if (!children.length) return [];
  if (node.kind === 'viewport' && !isIdentity(node.content)) {
    children = [{ kind: 'group', transform: mat3.fromAffine(node.content), children }];
  }
  const clip = node.kind === 'viewport' && node.clips ? rectPath(node.box.x, node.box.y, node.box.w, node.box.h) : undefined;
  if (!clip && node.opacity === 1 && isIdentity(node.transform)) return children;
  return [{
    kind: 'group',
    ...(isIdentity(node.transform) ? {} : { transform: mat3.fromAffine(node.transform) }),
    ...(clip ? { clip } : {}),
    ...faded(node.opacity, children),
    children,
  }];
}

/**
 * A glyph as draw commands, placed in a square and drawn in `color` wherever it says
 * `currentColor`, as `<Icon>` draws it in the DOM. Reads the elements the icon tables use — `path`,
 * `rect`, `circle`, `ellipse`, `line`, `polygon`, `polyline`, `g` and a nested `svg` — with their
 * presentation attributes, styles, and transforms. `defs` and what they hold are skipped, so a `clip-path`
 * pointing into them does not clip.
 */
export function glyphCommands(glyph: Pick<IconGlyph, 'body'>, at: GlyphPlacement): DrawCommand[] {
  const k = at.size / ICON_FRAME;
  return [{
    kind: 'group',
    transform: mat3.fromAffine([k, 0, 0, k, at.x, at.y]),
    children: glyphNodes(glyph.body).flatMap((n) => nodeCommands(n, at.color)),
  }];
}

/** Where `iconCommands` finds the glyphs a spec names. */
export type GlyphSource = Pick<IconRegistry, 'get'>;

/** The glyphs {@link iconCommands} draws `spec` from: what a widget drawing it lists among its `deps`, always as many. */
export function iconDeps(icons: GlyphSource | undefined, spec: IconSpec | undefined): readonly unknown[] {
  const parts = iconParts(spec);
  return [parts && icons?.get(parts.name), parts?.mark && icons?.get(parts.mark)];
}

/**
 * The commands for an icon spec, as `<Icon>` draws it: the subject, and a mark set in its corner with the
 * subject erased under it. Nothing when the registry lacks the subject; the subject alone when it lacks the mark.
 */
export function iconCommands(icons: GlyphSource, spec: IconSpec | undefined, at: GlyphPlacement): DrawCommand[] {
  const parts = iconParts(spec);
  const subject = parts && icons.get(parts.name);
  if (!subject) return [];
  const markGlyph = parts.mark ? icons.get(parts.mark) : undefined;
  if (!markGlyph) return glyphCommands(subject, at);
  const { box, mark, cut } = markLayers(markGlyph.body);
  const k = at.size / ICON_FRAME;
  const slot: GlyphPlacement = { x: at.x + box.x * k, y: at.y + box.y * k, size: box.size * k, color: at.color };
  return [
    {
      kind: 'group',
      isolate: true,
      children: [
        ...glyphCommands(subject, at),
        { kind: 'group', composite: 'destination-out', children: glyphCommands({ body: layerMarkup(cut) }, { ...slot, color: '#000' }) },
      ],
    },
    ...glyphCommands({ body: layerMarkup(mark) }, slot),
  ];
}
