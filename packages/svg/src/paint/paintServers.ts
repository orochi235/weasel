import { fillsOpenSubpaths, pathToD, splitByClosure } from '@weasel-js/geom';
import { getPaintKind, nativeSvgKind } from '@weasel-js/paint-kinds';
import { getMarker, isPatternPaint, isSolidPaint, markerKeyOf, markerOf } from '@weasel-js/core';
import type { MarkerEntry, Paint, MarkerRef, Path, Stroke } from '@weasel-js/core';
import type { Matrix } from '../types';
import { trimNumber } from '../geometry/transform';
import { deepEqual, escapeAttr } from '@weasel-js/registry';
import { opaqueHexOfBytes, tryParseColor } from '@weasel-js/paint';
import { gradientXml, heldXml, usesRampAttrs } from './gradients';
import { exportedHref } from './bitmapHref';
import { patternXml } from '../references/patterns';
import { headShapes, markerDefOf, markerDefXml, markerDrawingKey, shortHash, unfadedMarkerOf, type HeadShape, type MarkerDef } from '../references/markerDefs';

function hasNativeSvgForm(paint: Paint): boolean {
  return nativeSvgKind(paint.kind ?? 'solid');
}

/**
 * Pre-pass that assigns stable serialization ids to the paint servers —
 * gradients and patterns — used by any leaf in the tree. We key on object
 * identity so two leaves sharing the exact same `Paint` reference reuse
 * one `<defs>` entry; structurally equal but distinct objects get separate
 * ids.
 */
export class PaintServerRegistry {
  private byPaint = new Map<Paint, string>();
  private order: Paint[] = [];
  // Ids no minted one may take: the nodes' own, then each minted.
  private taken: Set<string>;
  private counts = new Map<string, number>();
  // Each marker reference's def id, by its natural id and what it draws: other than the natural id where a node
  // holds that, or another drawing took it first.
  private markerRenames = new Map<string, string>();
  // What each marker def draws, by its `markerDrawingKey`.
  private markerDrawings = new Map<string, string>();

  /**
   * `nodeIds` are the ids the document's elements carry, as written, which no def may repeat;
   * `scope` begins every id the registry gives out (see `SerializeOptions.idPrefix`).
   */
  constructor(nodeIds: Iterable<string> = [], private readonly scope = '') {
    this.taken = new Set(nodeIds);
  }

  /** A fresh `<scope><prefix><n>` no node or def holds, `n` counting up per `series`. */
  mintId(prefix: string, series = prefix): string {
    let n = this.counts.get(series) ?? 0;
    let id = `${this.scope}${prefix}${n++}`;
    while (this.taken.has(id)) id = `${this.scope}${prefix}${n++}`;
    this.counts.set(series, n);
    this.taken.add(id);
    return id;
  }

  // Marker defs referenced by any stroke, by `<defs>` id in first-use order;
  // `markerDefOf` says what each id is.
  private markers = new Map<string, { def: MarkerDef; shapes: readonly HeadShape[] }>();
  // What each marker key written so far draws, and the reference's drawing where it carried one.
  private markerKeys = new Map<string, { entry: MarkerEntry; drawing: unknown }>();
  // Whether an element was written with a `wzl:` attribute of its own.
  private privateAttrs = false;

  // Clip paths, in first-use order. Identity, not value: two groups clipped by
  // equal outlines get a def each, which costs bytes and misleads nobody.
  private clips: Path[] = [];
  private clipIds = new Map<Path, string>();

  // Each image href: how many images draw it, and once one is written, what it is written as.
  private imageUses = new Map<string, { uses: number; written?: { href: string; id?: string } }>();

  // A held gradient's def per paint and the map it is held under (`SvgPaint.held`), and that map by def.
  private heldKeys = new Map<Paint, Map<string, Paint>>();
  private heldOf = new Map<Paint, Matrix>();

  /** The def `paint` is written as, under `held` where it is held: a def of its own per map it is held under, which
   *  its `gradientTransform` writes. */
  register(paint: Paint, held?: Matrix): string {
    if (held) return this.register(this.heldKeyOf(paint, held));
    const existing = this.byPaint.get(paint);
    if (existing) return existing;
    const id = this.mintId(isPatternPaint(paint) ? 'pat' : 'grad', 'paint');
    this.byPaint.set(paint, id);
    this.order.push(paint);
    return id;
  }

  /**
   * The `fill` / `stroke` attribute value referencing this paint server: a
   * `url(#id)` reference, plus the fallback paint SVG's own grammar allows
   * after one for any kind SVG cannot express. A renderer that cannot resolve
   * the reference takes the fallback instead of dropping the fill, which is
   * the difference between a flat shape and a vanished one.
   */
  ref(paint: Paint, held?: Matrix): string {
    const id = this.register(paint, held);
    if (hasNativeSvgForm(paint)) return `url(#${id})`;
    return `url(#${id}) ${paintFallback(paint)}`;
  }

  /** The paint kind of each registered paint, once, in first-use order. */
  paintKinds(): string[] {
    return [...new Set(this.order.map((paint) => paint.kind ?? 'solid'))];
  }

  /** Whether any registered paint serializes outside SVG's own vocabulary, so
   *  the root has to declare {@link WEASEL_NS}. */
  usesPrivateNamespace(): boolean {
    return this.order.some((paint) => !hasNativeSvgForm(paint) || usesRampAttrs(paint)) || this.heldOf.size > 0
      // A marker def is read back as a kit marker only from a document declaring the namespace.
      || this.privateAttrs || this.markers.size > 0;
  }

  /** Note that the body uses the private namespace for an attribute of its own. */
  usePrivateNamespace(): void {
    this.privateAttrs = true;
  }

  /** The `<defs>` id for a marker reference, `seated` for a start or end head
   *  the line was cut back for.
   *  `undefined` when `ref` carries no drawing and nothing is registered under
   *  its key, so a caller emits no attribute at all rather than a `url(#…)`
   *  pointing at a def that will never be written. */
  markerId(ref: MarkerRef, seated = false, stroke?: Stroke): string | undefined {
    const entry = markerOf(ref);
    if (entry === undefined) return undefined;
    const { id: natural, def: plain } = markerDefOf(ref, entry, seated, this.markerKey(ref, unfadedMarkerOf(ref) ?? entry));
    const def = stroke ? { ...plain, stroke } : plain;
    // A marker drawn from its stroke may draw differently for two strokes: each drawing is a def of its own.
    const drawing = markerDrawingKey(def);
    const name = `${natural}\n${drawing}`;
    const known = this.markerRenames.get(name);
    if (known !== undefined) return known;
    const own = `${this.scope}${natural}`;
    let id: string;
    if (this.markers.has(own) && this.markerDrawings.get(own) === drawing) id = own;
    else if (!this.taken.has(own)) {
      id = own;
      this.taken.add(own);
    } else {
      // A def whose id is not its key records the key, so a renamed one still reads back as its marker.
      id = this.mintId(`${natural}--`);
    }
    if (!this.markers.has(id)) {
      this.markers.set(id, { def, shapes: this.registeredShapes(def) });
      this.markerDrawings.set(id, drawing);
    }
    this.markerRenames.set(name, id);
    return id;
  }

  /** `def`'s elements, each paint server among their paints registered: a def is written before the markers' are. */
  private registeredShapes(def: MarkerDef): HeadShape[] {
    if (def.entry.toSvg) return [];
    const shapes = headShapes(def);
    for (const { fill, outline } of shapes) {
      for (const paint of [fill, outline]) if (typeof paint === 'object' && !isSolidPaint(paint)) this.register(paint);
    }
    return shapes;
  }

  /** The key `ref`'s def is written under: its own, or one telling it apart from a different marker the
   *  document already holds under that key, or from a registered one the parser would read in a drawing's place. */
  private markerKey(ref: MarkerRef, entry: MarkerEntry): string {
    const own = markerKeyOf(ref);
    const drawing = typeof ref === 'string' ? undefined : ref.drawing;
    let key = own;
    for (let n = 0; ; n++) {
      const held = this.markerKeys.get(key);
      if (held && (held.entry === entry || (drawing !== undefined && deepEqual(held.drawing, drawing)))) return key;
      if (!held && (drawing === undefined || getMarker(key) === undefined)) break;
      key = `${own}-${shortHash(`${JSON.stringify(drawing ?? null)}${n || ''}`)}`;
    }
    this.markerKeys.set(key, { entry, drawing });
    return key;
  }

  /** Mint (or recall) the `<defs>` id for a clip outline. */
  clipId(path: Path): string {
    const existing = this.clipIds.get(path);
    if (existing) return existing;
    const id = this.mintId('clip');
    this.clipIds.set(path, id);
    this.clips.push(path);
    return id;
  }

  /** Count an image drawing `href`, before any is written. */
  countImage(href: string): void {
    const known = this.imageUses.get(href);
    if (known) known.uses++;
    else this.imageUses.set(href, { uses: 1 });
  }

  /** `href` as a document can load it, encoded once, and where more than one image embeds its data, the id of the
   *  unit-square `<image>` def they share. */
  imageRef(href: string, warn: (m: string) => void): { href: string; id?: string } {
    const image = this.imageUses.get(href);
    if (image?.written) return image.written;
    const loadable = exportedHref(href, warn);
    const written = image && image.uses > 1 && /^data:/i.test(loadable) ? { href: loadable, id: this.mintId('img') } : { href: loadable };
    if (image) image.written = written;
    return written;
  }

  /** The key a held `paint` is registered under: one per paint and map, the same object each time it is asked. */
  private heldKeyOf(paint: Paint, held: Matrix): Paint {
    const byMap = this.heldKeys.get(paint) ?? this.heldKeys.set(paint, new Map()).get(paint)!;
    const at = held.join(' ');
    const known = byMap.get(at);
    if (known) return known;
    const key = { ...paint } as Paint;
    byMap.set(at, key);
    this.heldOf.set(key, held);
    return key;
  }

  /** Emit `<defs>...</defs>` XML for every registered paint server, marker,
   *  clip path, and shared image. */
  toDefsXml(onWarn?: (m: string) => void): string {
    const images = [...this.imageUses.values()].flatMap(({ written }) => (written?.id === undefined ? [] : [written]));
    if (this.order.length === 0 && this.markers.size === 0 && this.clips.length === 0 && images.length === 0) {
      return '';
    }
    const parts: string[] = ['<defs>'];
    for (const paint of this.order) {
      parts.push(paintServerXml(this.byPaint.get(paint)!, paint, onWarn, this.heldOf.get(paint)));
    }
    for (const [id, { def, shapes }] of this.markers) {
      parts.push(def.entry.toSvg
        ? ownMarkerXml(id, def, def.entry.toSvg(id, def.entry), onWarn)
        : markerDefXml(id, def, shapes, (paint) => this.ref(paint)));
    }
    for (const path of this.clips) {
      const silhouette = path.kind === 'polygon' && !fillsOpenSubpaths(path) ? splitByClosure(path).closed : path;
      parts.push(
        `<clipPath id="${this.clipIds.get(path)!}">`
        + `<path d="${silhouette ? pathToD(silhouette) : ''}"${path.kind === 'polygon' && path.fillRule === 'evenodd' ? ' clip-rule="evenodd"' : ''}/>`
        + '</clipPath>',
      );
    }
    for (const { id, href } of images) {
      parts.push(`<image id="${id}" href="${escapeAttr(href)}" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/>`);
    }
    parts.push('</defs>');
    return parts.join('');
  }
}

/** `xml`, the def a marker's own `toSvg` wrote, with what a reader needs to know its key and opacity by; `onWarn` hears what of
 *  the reference it leaves out. */
function ownMarkerXml(id: string, { key, entry, size, fade }: MarkerDef, xml: string, onWarn?: (m: string) => void): string {
  if (size !== undefined) onWarn?.(`marker "${key}" writes its own <marker> def, which cannot carry a reference's size; written at its own size`);
  if (fade && entry.toSvg!(id, fade.of) === xml) onWarn?.(`marker "${key}" writes its own <marker> def in paints other than the entry's; a reference's opacity leaves them as they are`);
  if (id === key) return xml;
  return xml.replace(/<marker(?=[\s>])(?:[^"'<>]|"[^"]*"|'[^']*')*>/, (tag) => {
    const has = (name: string): boolean => new RegExp(`\\swzl:${name}\\s*=`).test(tag);
    const attrs = (has('key') ? '' : ` wzl:key="${escapeAttr(key)}"`) + (!fade || has('opacity') ? '' : ` wzl:opacity="${trimNumber(fade.opacity)}"`);
    return tag.replace('<marker', `<marker${attrs}`);
  });
}

/** One paint server's `<defs>` entry: the kind's own `toSvg`, else the
 *  built-in mapping, else nothing plus a warning. `toSvg` comes first so an
 *  override of a built-in kind exports as it renders. The referencing element
 *  already carries `fill="url(#id)"`, so a silent omission is a dangling
 *  reference and the shape vanishes in a viewer. */
function paintServerXml(id: string, paint: Paint, onWarn?: (m: string) => void, held?: Matrix): string {
  const kind = getPaintKind(paint.kind);
  const custom = kind?.toSvg?.(id, paint);
  if (custom) return held ? heldXml(custom, id, held, onWarn) : custom;
  if (isPatternPaint(paint)) return patternXml(id, paint, onWarn);
  const builtin = gradientXml(id, paint, held, onWarn);
  if (builtin) return builtin;
  onWarn?.(kind
    ? `${paint.kind} fill has no vector form — omitted from <defs>`
    : `${paint.kind} fill is not registered — omitted from <defs>; a kind loaded on demand needs \`await warmSvg(nodes)\` before a synchronous export`);
  return '';
}

/**
 * The color a renderer that cannot resolve the reference should paint: the
 * kind's own color, or where that is fully transparent, the first stop in
 * drawn order that is not, written opaque. A renderer that needs the fallback
 * may predate 8-digit hex and alpha in a paint, so a translucent stop goes out
 * in six digits rather than lose the color it names. `none` when the paint has
 * no color to name, or every one is fully transparent: nothing painted is at
 * least honest, where an invented black is not.
 */
function paintFallback(paint: Paint): string {
  const kind = getPaintKind(paint.kind);
  const own = kind?.colorOf(paint);
  const stops = kind?.stopsOf?.(paint).map((s, i) => ({ s, i })).sort((a, b) => a.s.offset - b.s.offset || a.i - b.i) ?? [];
  for (const color of [own, ...stops.map(({ s }) => s.color)]) {
    if (!color) continue;
    const rgba = tryParseColor(color);
    // A color the parser cannot read (a `var()`) goes out as written.
    if (!rgba) return color;
    const opaque = opaqueHexOfBytes(rgba.map((c) => Math.round(c * 255)));
    if (opaque) return opaque;
  }
  return 'none';
}
