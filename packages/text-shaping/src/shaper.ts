/**
 * HarfBuzz, behind the shaping contract `@weasel-js/text` declares: font
 * bytes and text in, glyph indices with em-space advances and offsets out,
 * and the outline of any glyph a shaping produced.
 *
 * HarfBuzz's JavaScript is imported only by {@link loadShaper}, which then
 * instantiates its WebAssembly: importing this package costs nothing until a
 * consumer asks for shaping. The JavaScript is harfbuzzjs's, vendored in
 * `./vendor/harfbuzzjs` because its published module instantiates with a
 * top-level `await`, which a bundle targeting below ES2022 cannot hold.
 */
/// <reference path="./wasm-url.d.ts" />
import { scriptPieces } from './scripts';
import wasmUrl from 'harfbuzzjs/dist/harfbuzz.wasm?url';

type HarfBuzz = typeof import('./vendor/harfbuzzjs/index');
type HbBuffer = InstanceType<HarfBuzz['Buffer']>;
type HbFont = InstanceType<HarfBuzz['Font']>;
type HbFeature = InstanceType<HarfBuzz['Feature']>;

/** One glyph a shaping produced. Every length is in ems of the face, and y
 *  grows downward. */
export interface ShapedGlyph {
  /** The glyph's index in the face. 0 is `.notdef`: the face has no glyph
   *  for its cluster. */
  gid: number;
  /** UTF-16 offset in the shaped text where its cluster starts. A cluster is
   *  the smallest stretch of text and glyphs that map onto each other: a
   *  ligature's cluster holds every character it joined. */
  cluster: number;
  /** How far the pen moves past it. */
  advance: number;
  /** Where it is drawn, from the pen. */
  dx: number;
  dy: number;
  /** Whether its piece of the text was shaped right to left, which also
   *  means HarfBuzz drew any mirrored character (a bracket) as its mirror. */
  rtl: boolean;
}

/** The text on either side of a stretch being shaped, which its letters join to and which is not shaped itself. */
export interface ShapingContext {
  /** What comes before it, in logical order. */
  before?: string;
  /** What comes after it. */
  after?: string;
}

/** A shaping engine for weasel's text layout: what `registerShaper` takes.
 *  Keep the bytes of each face buffer unchanged after first use. Pass a fresh
 *  buffer when the font bytes change. */
export interface TextShaper {
  /**
   * Shape `text` set in the face whose font file is `face` (an sfnt: TrueType
   * or OpenType, not WOFF), with the OpenType `features` turned on.
   *
   * `language` is a BCP 47 tag (`'sr'`, `'ur'`) and selects the face's forms
   * for that language: Serbian Cyrillic italics, Urdu digits. Absent, the
   * face's default forms are drawn. A tag is refused unless it is subtags of 1 to 8 ASCII letters or digits joined by
   * hyphens (`'en_US'`, `'sd,en'`, and `'sr-'` are refused), since HarfBuzz would read only the part before the odd
   * character; no registry of subtags is consulted, so a private-use tag (`'x-doc'`) is taken. HarfBuzz keeps each
   * distinct tag it is given for the life of the process, a few dozen bytes apiece, which no cache eviction frees.
   *
   * `context` is the text around `text`, for a stretch cut out of a longer one: a letter at either end takes the
   * form that joins it to its neighbor there. It adds no glyph, and `cluster` and a feature's range still count from
   * the start of `text`. The nearest 5 characters on each side are read, as many as HarfBuzz looks at.
   *
   * Glyphs come in logical order: clusters by ascending `cluster`, and a
   * cluster's own glyphs in the order they are drawn, left to right. The array
   * may be shared with later calls asking the same; never mutate it.
   */
  shape(
    face: ArrayBuffer, text: string, features?: readonly string[], language?: string, context?: ShapingContext,
  ): readonly ShapedGlyph[];
  /** Em-space SVG path data for glyph `gid` of `face`, moved by `(dx, dy)`
   *  ems; y grows downward and the origin is the pen on the baseline. Null for
   *  a missing glyph or a glyph with no contours. Throws a `RangeError` for
   *  a non-integer glyph ID or a non-finite offset. */
  glyphD(face: ArrayBuffer, gid: number, dx?: number, dy?: number): string | null;
  /** Whether `face` has the OpenType feature `tag` (`'smcp'`, `'liga'`) in its
   *  substitutions or positioning. */
  hasFeature(face: ArrayBuffer, tag: string): boolean;
}

/** Path commands in font units, y up, as HarfBuzz draws them. */
interface Command { type: string; values: number[] }

interface FaceRecord {
  font: HbFont;
  upem: number;
  glyphCount: number;
  features: ReadonlySet<string>;
  paths: Map<number, readonly Command[]>;
  shapes: Map<string, readonly ShapedGlyph[]>;
  shapeCacheWeight: number;
}

/** Shapings held per face before they are dropped together. */
const SHAPE_CACHE_LIMIT = 512;
const SHAPE_CACHE_BUDGET = 2 * 1024 * 1024;
const GLYPH_CACHE_WEIGHT = 64;

/** Parsed feature settings held before they are dropped together. */
const FEATURE_CACHE_LIMIT = 256;
const FEATURE_CACHE_KEY_LIMIT = 1024;

/** Decimal places kept in path data: 1e-5 em, and never exponent notation,
 *  which an SVG path tokenizer would read as a command. */
const PRECISION = 1e5;

/** HarfBuzz reads these inputs as NUL-terminated ASCII. */
const ASCII = /^[\x01-\x7f]*$/;

/** The shape of a BCP 47 tag: hyphen-joined subtags of 1 to 8 ASCII letters or digits. HarfBuzz reads a language
 *  only up to the first character outside it, so anything else would select a prefix's forms. */
const LANGUAGE_TAG = /^[A-Za-z0-9]{1,8}(?:-[A-Za-z0-9]{1,8})*$/;

const fmt = (v: number): string => {
  const scaled = v * PRECISION;
  const r = Number.isFinite(scaled) ? Math.round(scaled) / PRECISION : v;
  // `String` switches to exponent notation from 1e21; a double that large is an integer, which BigInt spells out.
  return Math.abs(r) < 1e21 ? String(r) : BigInt(r).toString();
};

/** Characters of context HarfBuzz reads on each side. */
const CONTEXT_LIMIT = 5;

/** The {@link CONTEXT_LIMIT} characters of `text` nearest its end (`side` -1) or its start (1). */
function nearest(text: string, side: 1 | -1): string {
  const units = 2 * CONTEXT_LIMIT;
  const chars = [...(side === 1 ? text.slice(0, units) : text.slice(-units))];
  return (side === 1 ? chars.slice(0, CONTEXT_LIMIT) : chars.slice(-CONTEXT_LIMIT)).join('');
}

class HarfBuzzShaper implements TextShaper {
  readonly #hb: HarfBuzz;
  readonly #faces = new WeakMap<ArrayBuffer, FaceRecord>();
  readonly #features = new Map<string, HbFeature>();

  constructor(hb: HarfBuzz) {
    this.#hb = hb;
  }

  #face(bytes: ArrayBuffer): FaceRecord {
    let rec = this.#faces.get(bytes);
    if (rec) return rec;
    const hb = this.#hb;
    const face = new hb.Face(new hb.Blob(bytes));
    rec = {
      font: new hb.Font(face),
      upem: face.upem,
      glyphCount: hb.faceGlyphCount(face),
      features: new Set([...face.getTableFeatureTags('GSUB'), ...face.getTableFeatureTags('GPOS')]),
      paths: new Map(),
      shapes: new Map(),
      shapeCacheWeight: 0,
    };
    this.#faces.set(bytes, rec);
    return rec;
  }

  #feature(tag: string): HbFeature {
    let f = this.#features.get(tag);
    if (!f) {
      const parsed = ASCII.test(tag) ? this.#hb.Feature.fromString(tag) : undefined;
      if (!parsed) throw new Error(`weasel shape: "${tag}" is not an OpenType feature setting; pass one per entry, a tag such as "smcp" or a setting such as "liga=0"`);
      f = parsed;
      if (tag.length <= FEATURE_CACHE_KEY_LIMIT) {
        if (this.#features.size >= FEATURE_CACHE_LIMIT) this.#features.clear();
        this.#features.set(tag, f);
      }
    }
    return f;
  }

  shape(
    bytes: ArrayBuffer, text: string, features: readonly string[] = [], language?: string, context?: ShapingContext,
  ): readonly ShapedGlyph[] {
    const rec = this.#face(bytes);
    const lang = language || undefined;
    if (lang !== undefined && !LANGUAGE_TAG.test(lang)) {
      throw new Error(`weasel shape: "${lang}" is not a BCP 47 language tag; a tag is ASCII letters, digits, and hyphens, such as "sr-Latn"`);
    }
    // Refused before the cache is read, so a bad setting is refused whatever was shaped before.
    let hbFeatures = features.map((tag) => this.#feature(tag));
    const before = nearest(context?.before ?? '', -1);
    const after = nearest(context?.after ?? '', 1);
    // Length-prefixed, so no feature, language, or text can run into the next and answer another's key.
    let key = before || after ? `c${before.length}:${before}${after.length}:${after}` : '';
    key += `${features.length};`;
    for (const f of [...features, lang ?? '']) key += `${f.length}:${f}`;
    key += text;
    const held = rec.shapes.get(key);
    if (held) return held;
    const out: ShapedGlyph[] = [];
    if (text.length > 0) {
      const whole = before + text + after;
      const from = before.length;
      const to = from + text.length;
      if (from > 0) hbFeatures = hbFeatures.map((f) => this.#shifted(f, from));
      this.#hb.withBuffer((buffer) => this.#hb.withBufferText(whole, (add) => {
        for (const piece of scriptPieces(whole)) {
          const start = Math.max(piece.start, from);
          const end = Math.min(piece.end, to);
          if (start >= end) continue;
          buffer.reset();
          add(buffer, start, end);
          this.#piece(buffer, rec, piece.rtl, piece.script, hbFeatures, lang, from, out);
        }
      }));
    }
    const weight = 2 * key.length + GLYPH_CACHE_WEIGHT * out.length;
    if (weight <= SHAPE_CACHE_BUDGET) {
      if (rec.shapes.size >= SHAPE_CACHE_LIMIT || rec.shapeCacheWeight + weight > SHAPE_CACHE_BUDGET) {
        rec.shapes.clear();
        rec.shapeCacheWeight = 0;
      }
      rec.shapes.set(key, out);
      rec.shapeCacheWeight += weight;
    }
    return out;
  }

  /** `f` with its range, which counts from the start of the text, moved past `by` units of context. */
  #shifted(f: HbFeature, by: number): HbFeature {
    const { Feature } = this.#hb;
    if (f.start === Feature.GLOBAL_START && f.end === Feature.GLOBAL_END) return f;
    return new Feature(f.tag, f.value, f.start + by, Math.min(f.end + by, Feature.GLOBAL_END));
  }

  /** Shape the buffered run and append its glyphs in logical order, their clusters counted from `from`. */
  #piece(
    buffer: HbBuffer, rec: FaceRecord, rtl: boolean, script: string | null, features: HbFeature[],
    lang: string | undefined, from: number, out: ShapedGlyph[],
  ): void {
    const hb = this.#hb;
    buffer.setDirection(rtl ? hb.Direction.RTL : hb.Direction.LTR);
    // Set rather than guessed: a piece a closing bracket opens may hold only shared characters, which name no script,
    // and the face's forms for the script and language (Urdu digits) would be lost.
    if (script !== null) buffer.setScript(script);
    if (lang !== undefined) buffer.setLanguage(lang);
    // Fills in the script when the text has none, and the language when none was set; what was set stands.
    buffer.guessSegmentProperties();
    // Marks keep clusters of their own, so each lands in the slot of the
    // character it was written as rather than merging into its base's.
    buffer.setClusterLevel(hb.ClusterLevel.MONOTONE_CHARACTERS);
    hb.shape(rec.font, buffer, features);
    const infos = buffer.getGlyphInfos();
    const positions = buffer.getGlyphPositions();
    const em = rec.upem;
    const glyphs: ShapedGlyph[] = infos.map((info, i) => ({
      gid: info.codepoint,
      cluster: info.cluster - from,
      advance: positions[i].xAdvance / em,
      dx: positions[i].xOffset / em,
      dy: -positions[i].yOffset / em,
      rtl,
    }));
    if (!rtl) {
      for (const g of glyphs) out.push(g);
      return;
    }
    // Right to left, HarfBuzz hands the glyphs over in visual order. Reverse
    // the clusters into logical order and keep each one's own glyphs as drawn.
    let hi = glyphs.length;
    while (hi > 0) {
      let lo = hi - 1;
      while (lo > 0 && glyphs[lo - 1].cluster === glyphs[hi - 1].cluster) lo--;
      for (let k = lo; k < hi; k++) out.push(glyphs[k]);
      hi = lo;
    }
  }

  glyphD(bytes: ArrayBuffer, gid: number, dx = 0, dy = 0): string | null {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) {
      throw new RangeError(`weasel glyphD: the offset (${dx}, ${dy}) is not finite; a glyph is drawn at a finite pen position`);
    }
    if (!Number.isInteger(gid)) {
      throw new RangeError(`weasel glyphD: the glyph ID (${gid}) is not an integer`);
    }
    const rec = this.#face(bytes);
    if (gid < 0 || gid >= rec.glyphCount) return null;
    let cmds = rec.paths.get(gid);
    if (cmds === undefined) {
      cmds = rec.font.glyphToJson(gid) as readonly Command[];
      rec.paths.set(gid, cmds);
    }
    if (cmds.length === 0) return null;
    const em = rec.upem;
    let d = '';
    for (const { type, values } of cmds) {
      d += type;
      for (let k = 0; k < values.length; k += 2) {
        d += `${k === 0 ? '' : ' '}${fmt(values[k] / em + dx)} ${fmt(-values[k + 1] / em + dy)}`;
      }
    }
    return d;
  }

  hasFeature(bytes: ArrayBuffer, tag: string): boolean {
    return this.#face(bytes).features.has(tag);
  }
}

let loading: Promise<TextShaper> | null = null;

/**
 * Load HarfBuzz (about 450 kB of WebAssembly) and resolve with a shaper over
 * it. Once per process: every call answers the same shaper. A load that
 * fails rejects, and the next call tries again.
 *
 * ```ts
 * import { loadShaper } from '@weasel-js/text-shaping';
 * import { registerShaper } from '@weasel-js/text';
 *
 * registerShaper(await loadShaper());
 * ```
 */
export function loadShaper(): Promise<TextShaper> {
  if (loading) return loading;
  const load = Promise.all([import('./vendor/harfbuzzjs/index'), import('./vendor/harfbuzzjs/harfbuzz')])
    .then(async ([hb, { default: createHarfBuzz }]) => {
      hb.init(await createHarfBuzz(wasmLocation()));
      return new HarfBuzzShaper(hb);
    });
  // A fetch of the WebAssembly that failed once may not fail again.
  load.catch(() => { if (loading === load) loading = null; });
  loading = load;
  return load;
}

/**
 * Where the WebAssembly is read from. Node reads harfbuzzjs's own copy; anywhere
 * else it is fetched from `wasmUrl`, which vite resolves from source and the
 * package build points at the copy it writes beside the built JavaScript.
 */
function wasmLocation(): { locateFile: () => string } {
  const node = isNodeRuntime(typeof process === 'object' ? process : undefined);
  return { locateFile: () => (node ? import.meta.resolve('harfbuzzjs/dist/harfbuzz.wasm') : wasmUrl) };
}

/** Whether harfbuzzjs's loader reads its WebAssembly from disk here, by the loader's own test: an Electron
 *  renderer has Node's `process` but loads as a web page. */
export function isNodeRuntime(proc: { versions?: { node?: string }; type?: string } | undefined): boolean {
  return !!proc?.versions?.node && proc.type !== 'renderer';
}
