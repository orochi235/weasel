import type { FaceEmbedding, FontStyle } from '@weasel-js/font';
import { glyphPathData, type GlyphReader, readGlyphs } from '@weasel-js/font/sfnt';
import { name, type PdfName, type PdfObjects, type PdfRef, text } from '../objects';
import type { PdfFontSource } from './fontSource';
import { checkTrueType, glyphCount, subsetTrueType } from './subset';
import { toUnicodeCMap } from './toUnicode';
import type { PdfSkip } from '../writePdf';

export interface EmbeddedFont {
  /** The font object; throws until `use` has returned a glyph, so a page names only faces it draws with. */
  readonly ref: PdfRef;
  /** The code that draws `cp`'s glyph and reads back as `cp`, recorded for `/W` and `/ToUnicode`;
   *  `null` when the face has no glyph for it. */
  use(cp: number): number | null;
  /**
   * The code that draws glyph `gid`, which a shaper chose, and reads back as `text`: `''` for a
   * glyph that stands for no text of its own. With `width`, in 1000/em, the code moves the pen
   * that far rather than the glyph's own advance. Each reading and width of a glyph takes a
   * code of its own, mapped to it. Null for `.notdef`, for an id past the face's last glyph, and for
   * a further reading once every two-byte code is taken.
   */
  useGlyph(gid: number, text: string, width?: number): number | null;
  /** Whether `useGlyph` can draw glyph `gid`: not `.notdef`, and not past the face's last glyph. */
  hasGlyph(gid: number): boolean;
  /** The text `/ToUnicode` reads code `code` back as: `''` for one that reads as nothing. */
  readsAs(code: number): string | undefined;
  /** A code's advance in 1000/em units. */
  widthOf(code: number): number;
  /** A glyph's advance in 1000/em units. */
  glyphWidth(gid: number): number;
  /** The contours code `code` draws in the embedded program, as em-space path data from the pen, y down: `''` for a
   *  blank glyph. Null for one built of more parts than a glyph can be. */
  outlineOf(code: number): string | null;
  /** Where its glyphs, codes and font object stand, for `rollback`. */
  mark(): FaceMark;
  /** Takes back every glyph, code and font object since `mark` answered `m`. */
  rollback(m: FaceMark): void;
}

const encoder = new TextEncoder();

/** The highest two-byte code. */
const MAX_CODE = 0xffff;

/** U+2060 WORD JOINER: format character, no width, no break. */
const NOTHING = '\u2060';

/** A font name with only the characters a PostScript name may hold: printable ASCII but `[](){}<>/%`
 *  (OpenType `name` ID 6). The PDF name writer escapes the rest of them, such as `#`, and reads them back. */
function baseFontName(e: FaceEmbedding, family: string, weight: number, style: FontStyle): string {
  const safe = (s: string) => s.replace(/[^\x21-\x7e]|[[\](){}<>/%]/g, '');
  return safe(e.postScriptName) || safe(`${family}-${weight}-${style}`);
}

/** Six capitals naming a subset, as ISO 32000 9.6.4 asks; the same font, glyphs, and `salt` always get the same tag. */
function subsetTag(baseFont: string, gids: Iterable<number>, salt: number): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < baseFont.length; i++) h = Math.imul(h ^ baseFont.charCodeAt(i), 0x01000193) >>> 0;
  for (const gid of [...gids].sort((a, b) => a - b)) h = Math.imul(h ^ gid, 0x01000193) >>> 0;
  h = Math.imul(h ^ salt, 0x01000193) >>> 0;
  let tag = '';
  for (let i = 0; i < 6; i++, h = Math.floor(h / 26)) tag += String.fromCharCode(65 + (h % 26));
  return tag;
}

export interface FaceMark {
  used: number;
  codes: number;
  spare: number;
  low: number;
  ref: PdfRef | undefined;
}

class Face implements EmbeddedFont {
  /** Every glyph drawn, for the subset. */
  readonly used = new Set<number>();
  /** Code to the glyph it draws, the text it reads back as, and the width it moves the pen, when
   *  not the glyph's own. */
  private readonly codes = new Map<number, { gid: number; text: string; width: number | undefined }>();
  /** `gid|width|text` to its code. */
  private readonly codeOf = new Map<string, number>();
  /** The code the next reading of an already-coded glyph takes: past every glyph id, so a
   *  glyph's first reading can keep its own id as its code. */
  private spare: number;
  /** Once `spare` passes the last two-byte code, where the search for a code no glyph's first
   *  reading has taken goes on downward from. */
  private low: number;
  /** How many glyphs the face has. */
  private readonly glyphs: number;
  private fontRef: PdfRef | undefined;
  private written = false;
  private reader: GlyphReader | null | undefined;
  /** Each glyph's path data, once read. */
  private readonly outlines = new Map<number, string | null>();

  constructor(
    private readonly objects: PdfObjects,
    private readonly emb: FaceEmbedding,
    private readonly baseFont: string,
    private readonly subset: boolean,
  ) {
    this.glyphs = glyphCount(emb.sfnt);
    this.spare = this.glyphs;
    this.low = this.glyphs - 1;
  }

  get ref(): PdfRef {
    if (!this.fontRef) throw new Error('pdf: font ref read before any glyph was used');
    return this.fontRef;
  }

  use(cp: number): number | null {
    const gid = this.emb.glyphIndexOf(cp);
    return gid === null ? null : this.useGlyph(gid, String.fromCodePoint(cp));
  }

  hasGlyph(gid: number): boolean {
    return gid !== 0 && gid < this.glyphs;
  }

  useGlyph(gid: number, text: string, width?: number): number | null {
    if (!this.hasGlyph(gid)) return null;
    if (width === this.glyphWidth(gid)) width = undefined;
    const key = `${gid}|${width ?? ''}|${text}`;
    let code = this.codeOf.get(key);
    if (code === undefined) {
      const free = this.codes.has(gid) ? this.spareCode() : gid;
      if (free === null) return null;
      code = free;
      this.codes.set(code, { gid, text, width });
      this.codeOf.set(key, code);
    }
    this.used.add(gid);
    this.fontRef ??= this.objects.alloc();
    return code;
  }

  /** A code for a further reading: past every glyph id while one is left, then the highest free one
   *  below them. A glyph whose own id is taken that way takes a spare code for its first reading. */
  private spareCode(): number | null {
    if (this.spare <= MAX_CODE) return this.spare++;
    while (this.low > 0 && this.codes.has(this.low)) this.low--;
    return this.low > 0 ? this.low-- : null;
  }

  /** Where its glyphs, codes and font object stand, for `rollback`. */
  mark(): FaceMark {
    return { used: this.used.size, codes: this.codes.size, spare: this.spare, low: this.low, ref: this.fontRef };
  }

  /** Takes back every glyph, code and font object since `mark` answered `m`, or since it loaded. */
  rollback(m: FaceMark = { used: 0, codes: 0, spare: this.glyphs, low: this.glyphs - 1, ref: undefined }): void {
    for (const gid of [...this.used].slice(m.used)) this.used.delete(gid);
    const gone = new Set([...this.codes.keys()].slice(m.codes));
    for (const code of gone) this.codes.delete(code);
    for (const [key, code] of this.codeOf) if (gone.has(code)) this.codeOf.delete(key);
    this.spare = m.spare;
    this.low = m.low;
    this.fontRef = m.ref;
  }

  readsAs(code: number): string | undefined {
    return this.codes.get(code)?.text;
  }

  /** What `/ToUnicode` maps each code to. One that reads as nothing maps to a word joiner:
   *  invisible, and skipped by readers (pdf.js) that otherwise take an unmapped code for a
   *  code point. */
  private readings(): Map<number, string> {
    const out = new Map<number, string>();
    for (const [code, { text }] of this.codes) out.set(code, text || NOTHING);
    return out;
  }

  widthOf(code: number): number {
    const coded = this.codes.get(code);
    return coded?.width ?? this.glyphWidth(coded?.gid ?? code);
  }

  glyphWidth(gid: number): number {
    return Math.round((this.emb.advanceOfGlyph(gid) * 1000) / this.emb.unitsPerEm);
  }

  outlineOf(code: number): string | null {
    const gid = this.codes.get(code)?.gid ?? code;
    let d = this.outlines.get(gid);
    if (d === undefined) {
      this.reader ??= readGlyphs(this.emb.sfnt);
      d = this.reader && glyphPathData(this.reader, gid, this.emb.unitsPerEm);
      this.outlines.set(gid, d);
    }
    return d;
  }

  /** A tag no other subset in the document has: PDF requires distinct subsets to differ. */
  private claimTag(tags: Set<string>): string {
    let tag = subsetTag(this.baseFont, this.used, 0);
    for (let salt = 1; tags.has(tag); salt++) tag = subsetTag(this.baseFont, this.used, salt);
    tags.add(tag);
    return tag;
  }

  /** `/Identity` while every code is its own glyph id, else a stream mapping each code to its glyph. */
  private cidToGid(): PdfRef | PdfName {
    let top = -1;
    for (const [code, { gid }] of this.codes) if (code !== gid) top = Math.max(top, code);
    if (top < 0) return name('Identity');
    const map = new Uint8Array((top + 1) * 2);
    const view = new DataView(map.buffer);
    for (const [code, { gid }] of this.codes) if (code <= top) view.setUint16(code * 2, gid);
    const ref = this.objects.alloc();
    this.objects.streamDeflated(ref, {}, map);
    return ref;
  }

  /** Writes the face's objects, its subset tagged apart from every tag in `tags`, which it joins. */
  write(tags: Set<string>): void {
    if (this.written || !this.fontRef) return;
    this.written = true;
    const { objects, emb } = this;
    const k = 1000 / emb.unitsPerEm;
    const file = objects.alloc();
    const descriptor = objects.alloc();
    const cid = objects.alloc();
    const toUnicode = objects.alloc();
    const program = this.subset ? subsetTrueType(emb.sfnt, this.used) : new Uint8Array(emb.sfnt);
    const fontName = this.subset ? `${this.claimTag(tags)}+${this.baseFont}` : this.baseFont;
    objects.streamDeflated(file, { Length1: program.byteLength }, program);
    objects.streamDeflated(toUnicode, {}, encoder.encode(toUnicodeCMap(this.readings())));
    objects.set(descriptor, {
      Type: name('FontDescriptor'),
      FontName: name(fontName),
      Flags: 4,
      FontBBox: emb.bbox.map((v, i) => (i < 2 ? Math.floor(v * k) : Math.ceil(v * k))),
      ItalicAngle: emb.italicAngle,
      Ascent: Math.round(emb.ascent * k),
      Descent: Math.round(emb.descent * k),
      CapHeight: Math.round(emb.capHeight * k),
      StemV: 80, // required by the spec, advisory for TrueType
      FontFile2: file,
    });
    const widths: (number | number[])[] = [];
    for (const code of [...this.codes.keys()].sort((a, b) => a - b)) widths.push(code, [this.widthOf(code)]);
    objects.set(cid, {
      Type: name('Font'),
      Subtype: name('CIDFontType2'),
      BaseFont: name(fontName),
      CIDSystemInfo: { Registry: text('Adobe'), Ordering: text('Identity'), Supplement: 0 },
      FontDescriptor: descriptor,
      CIDToGIDMap: this.cidToGid(),
      W: widths,
    });
    objects.set(this.fontRef, {
      Type: name('Font'),
      Subtype: name('Type0'),
      BaseFont: name(fontName),
      Encoding: name('Identity-H'),
      DescendantFonts: [cid],
      ToUnicode: toUnicode,
    });
  }
}

/** One document's embedded fonts: each face is written once, its program, `/W` and `/ToUnicode` covering the glyphs used. */
export class DocumentFonts {
  private readonly faces = new Map<string, Promise<Face | null>>();
  /** The faces loaded so far, for a rollback that cannot wait on `faces`. */
  private readonly loaded: Face[] = [];

  constructor(
    private readonly objects: PdfObjects,
    private readonly source: PdfFontSource,
    /** False embeds each face whole. */
    private readonly subset = true,
    /** Hears each face that failed to embed and is drawn as outlines instead. */
    private readonly skipped: PdfSkip[] = [],
  ) {}

  /** The embedded font for a face, or null to draw its glyphs as outlines. */
  face(family: string, weight: number, style: FontStyle): Promise<EmbeddedFont | null> {
    const key = JSON.stringify([family, weight, style]);
    let p = this.faces.get(key);
    if (!p) {
      p = this.load(family, weight, style);
      this.faces.set(key, p);
    }
    return p;
  }

  private async load(family: string, weight: number, style: FontStyle): Promise<Face | null> {
    let emb: FaceEmbedding | null;
    const skip = (why: string, err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      this.skipped.push({ kind: 'font', detail: `${family} ${weight} ${style} ${why} (${message}); its text is drawn as outlines` });
      return null;
    };
    try {
      emb = await this.source.embedding(family, weight, style);
    } catch (err) {
      return skip('could not be read for embedding', err);
    }
    if (!emb || emb.outlines !== 'truetype' || !emb.embeddable) return null;
    const subset = this.subset && emb.subsettable !== false;
    try {
      checkTrueType(emb.sfnt, !subset);
    } catch (err) {
      return skip('is not a well-formed TrueType font', err);
    }
    const face = new Face(this.objects, emb, baseFontName(emb, family, weight, style), subset);
    this.loaded.push(face);
    return face;
  }

  /** Where every loaded face stands, for `rollback`. */
  mark(): Map<Face, FaceMark> {
    return new Map(this.loaded.map((face) => [face, face.mark()]));
  }

  /** Takes back what every face drew since `mark` answered `at`, a face loaded since then whole. */
  rollback(at: ReadonlyMap<Face, FaceMark>): void {
    for (const face of this.loaded) face.rollback(at.get(face));
  }

  /** Writes every face's objects; call before `PdfObjects.settle`. */
  async finish(): Promise<void> {
    const tags = new Set<string>();
    for (const p of this.faces.values()) (await p)?.write(tags);
  }
}
