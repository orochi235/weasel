import type { TextPoseLayout } from '@weasel-js/text';
import type { NamespaceMeta, SvgTextNode } from '../types';
import type { Rect } from '@weasel-js/geom';

/**
 * How {@link serializeSvg} writes a text node. `'live'` is a `<text>` element
 * naming its `font-family`, which another renderer sets in whatever face it
 * has. `'outline'` is the glyphs as filled paths, one per paint, exactly as
 * the canvas sets them; the text is no longer text. `'embed'` keeps `<text>`
 * and carries each face it is set in as an `@font-face` rule holding the
 * font file, so a reader sets it in that face; a node set in a face whose
 * license forbids embedding, or that has no font file behind it, is written
 * as outlines instead, with a warning naming the face.
 */
export type SvgTextMode = 'live' | 'outline' | 'embed';

/** Options for {@link serializeSvg}. */
export interface SerializeOptions {
  /**
   * How text is written; see {@link SvgTextMode}. Default `'live'`.
   * `'outline'` and `'embed'` read the outlines of every face the text is set
   * in, which `warmSvg(nodes, { text })` loads; a node whose outlines have not
   * loaded is written as live text, with a warning.
   */
  text?: SvgTextMode;
  /**
   * The root `viewBox`. Default: a tight bounding box around the nodes, which leaves out whatever
   * `decorate` adds or moves; a caller whose decoration moves artwork passes one that holds it. The
   * animated writers' default also holds what their clip moves. The default frame accounts for
   * screen-sized ink at the requested output width and height.
   */
  viewBox?: Rect;
  /**
   * Called for what the document cannot carry the way weasel draws it: a
   * paint SVG cannot express (a pattern carrying a `TextureHandle` instead of
   * a `TilePatternSpec`), a stroke aligned off its edge, text that wraps or
   * sits lower than the top of its box. Each message is said once per call.
   * Without this the loss is silent.
   */
  onWarn?: (message: string) => void;
  /** Emit `width="..."` on the root `<svg>`. */
  width?: number;
  /** Emit `height="..."` on the root `<svg>`. */
  height?: number;
  /** Emit `<title>` as the first child of the root `<svg>`. Empty strings are skipped. */
  title?: string;
  /**
   * Map of prefix → URI for XML namespaces to declare on the root `<svg>`.
   * The private `wzl` prefix is reserved. A custom URI assigned to it is written under a free prefix in metadata.
   * Raw decoration markup must use a different prefix for custom XML.
   * Only `documentMeta` and `node.meta` entries under a declared prefix are written.
   */
  namespaces?: Record<string, string>;
  /**
   * Per-document namespaced extras: `attrs` go on the root `<svg>`, and
   * `elements` become children placed immediately before any geometry.
   */
  documentMeta?: NamespaceMeta;
  /**
   * Indent the contents of SVG structural containers and Weasel paint definitions
   * two spaces per level. Preserve whitespace inside other elements, including
   * text and foreign metadata, and respect `xml:space="preserve"`.
   */
  pretty?: boolean;
  /**
   * The lines a text node lays out into — pass `@weasel-js/text`'s `layoutTextPose`, the
   * layout the renderer draws with. With it, each line is written as a
   * `<tspan>` at the layout's own `x` and baseline `y`, a justified line
   * gives each word its own `x`, and a line holding a larger run is pitched
   * as the renderer pitches it, so a reader that cannot wrap draws the lines
   * where weasel does. A node it returns nothing for, or lays out to zero
   * width because no face could measure it, is written without it: one line
   * per hard break, at the node's own pitch. Fonts it reads must have loaded;
   * `warmSvg(nodes, { textLayout })` loads them.
   */
  textLayout?: (node: SvgTextNode) => TextPoseLayout | null | undefined;
  /**
   * Begins every id the document writes: each node's, and each the writer
   * mints for a gradient, pattern, clip path, marker, or cut. Give each
   * document inlined in one page a prefix of its own, so their ids, and the
   * keyframe names and `#id` selectors of a CSS-animated one, stay apart.
   * The document reads back with its ids so prefixed; `decorate` is still
   * asked by each node's own id. It must start with a letter or `_` and hold
   * only letters, digits, `_`, `-` and `.`, else `serializeSvg` throws a
   * `RangeError`. Default: none.
   */
  idPrefix?: string;
  /**
   * Extra content for an animated document, none of it measured for the default `viewBox`: a `<style>` body for the root, and
   * per node id, attributes to add to its outermost element and children to
   * write inside it. `style` is escaped as text, and `childrenOf` is raw
   * markup the caller is responsible for; attribute values are escaped. A node's id names all it
   * draws: a path whose stroke other elements draw (a nib, per-vertex widths, an inner or outer
   * stroke) is written with them in a `<g>` that has the id and the path's fill, and those elements
   * state the stroke themselves. A node without an id is never asked. An `id` from `attrsOf` is left out, with a warning where it
   * differs: the node keeps its own, which its animations refer to. A node of a copy (`copyOf`) asked by its own id and
   * given nothing takes what its source is given.
   */
  decorate?: {
    style?: string;
    attrsOf?(id: string): Readonly<Record<string, string>> | undefined;
    childrenOf?(id: string): string | undefined;
    /**
     * Per group id, the paint properties (`stroke-linecap`, `fill-opacity`, …) an animation sets on its `<g>`. SVG
     * cascades an animated value into every child that does not state its own, so each child that does not take its
     * group's paint (`inherits`) states these at its own value or SVG's initial one, as it does those the group sets.
     */
    paintedOf?(id: string): readonly string[] | undefined;
  };
}
