/**
 * How `serializeSvg` writes text (`SerializeOptions.text`): as live `<text>`,
 * as its glyph outlines, or as live text whose faces travel with the document
 * in `@font-face` rules.
 */
import { type FontStyle } from '@weasel-js/core';
import { bakeTextFit, resolveRunFace, resolveTextStyle, TextOutlinesError, toRuns } from '@weasel-js/text';
import { cachedFontVariant, cssString, fontFamilies, isGenericFamily, outlineFace, type FaceEmbedding } from '@weasel-js/font';
import { svgTextOutlines } from './textOutlines';
import type { SvgNode, SvgTextMode, SvgTextNode } from '../types';
import type { Warn } from '../write/strokeAttrs';

/** A face text is set in: the one its runs resolve to. */
export interface TextFace {
  family: string;
  weight: number;
  style: FontStyle;
}

/** A face the document embeds, and the bytes it embeds. */
export interface EmbeddedFace extends TextFace {
  embedding: FaceEmbedding;
}

const faceKey = (f: TextFace): string => `${f.family}|${f.weight}|${f.style}`;

/**
 * The face each of `node`'s runs is set in, as requested, deduplicated: only runs holding text, which draw in it,
 * unless `withEmpty`, for a reader that also measures the line an empty run sits on.
 */
export function requestedFaces(node: SvgTextNode, withEmpty = false): TextFace[] {
  const style = resolveTextStyle(node.style);
  const out = new Map<string, TextFace>();
  for (const run of toRuns(node.runs && node.runs.length > 0 ? node.runs : node.text)) {
    if (!withEmpty && run.text === '') continue;
    const f = resolveRunFace(run, style);
    const face = { family: f.fontFamily, weight: f.fontWeight, style: f.fontStyle };
    out.set(faceKey(face), face);
  }
  return [...out.values()];
}

/** A face a run requests, the face it renders in, and that face's embedding once its outlines have loaded. */
interface FoundFace {
  requested: TextFace;
  face: TextFace;
  embedding: FaceEmbedding | null;
}

/** The face text requested in `requested` renders in, whose outlines it is written as. */
export const renderedFace = (requested: TextFace): TextFace =>
  cachedFontVariant(requested.family, requested.weight, requested.style).resolved;

/** The face a requested one renders in, and its embedding once its outlines have loaded. */
function embeddingOf(requested: TextFace): FoundFace {
  const face = renderedFace(requested);
  const outline = outlineFace(face.family, face.weight, face.style)
    ?? outlineFace(requested.family, requested.weight, requested.style);
  return { requested, face, embedding: outline?.embedding?.() ?? null };
}

const faceName = (f: TextFace): string => `"${f.family}" ${f.weight} ${f.style}`;

/**
 * `nodes` with their text written as `mode` asks, the faces an `'embed'`
 * document carries, and the family list each family its live text is set in is
 * written as, so a reader reaches the embedded face first. The nodes keep the
 * families they name, which layout resolves one by one.
 *
 * A node that shrinks to fit is set at its fitted size in every mode. Under `'outline'` every text node is its
 * outlines; under `'embed'` a node set in a face that cannot be embedded is, and `warn` names the face. A node whose
 * outlines cannot be had stays live text, with a warning.
 */
export function withTextMode(
  nodes: readonly SvgNode[], mode: SvgTextMode, warn: Warn,
): { nodes: SvgNode[]; faces: EmbeddedFace[]; families: Map<string, string> } {
  const kept: FoundFace[] = [];

  const outlined = (node: SvgTextNode): SvgNode => {
    try {
      return svgTextOutlines(node);
    } catch (err) {
      if (!(err instanceof TextOutlinesError)) throw err;
      warn(`text set in a face with no outlines loaded is written as live text: ${err.message}`);
      return node;
    }
  };

  const embedded = (node: SvgTextNode): SvgNode => {
    const found = requestedFaces(node).map(embeddingOf);
    const missing = found.find((f) => !f.embedding?.embeddable);
    if (missing) {
      warn(missing.embedding
        ? `the face ${faceName(missing.face)} forbids embedding; text set in it is written as outlines`
        : `the face ${faceName(missing.face)} has no font file to embed; text set in it is written as outlines`);
      return outlined(node);
    }
    kept.push(...found);
    return node;
  };

  // Text written as outlines, which a text frame holding it is no longer one of.
  const lowered = new Set<SvgNode>();
  const walk = (list: readonly SvgNode[]): SvgNode[] => list.map((n): SvgNode => {
    if (n.kind === 'group') {
      const children = walk(n.children);
      if (!children.some((c) => lowered.has(c))) return { ...n, children };
      // Read back, a text frame is one text node; with its text outlined it is a group like any other.
      const { textFrame: _, ...rest } = n;
      const out = { ...rest, children };
      lowered.add(out);
      return out;
    }
    if (n.kind !== 'text') return n;
    if (n.fit === 'shrink') warn('text that shrinks to fit is written at its fitted size and no longer refits');
    const set = settled(n);
    const out = mode === 'outline' ? outlined(set) : mode === 'embed' ? embedded(set) : set;
    if (out.kind !== 'text') lowered.add(out);
    return out;
  });
  const out = walk(nodes);
  return { nodes: out, ...declaredFaces(kept) };
}

/**
 * The `@font-face` rules for `found`, and the list each requested family list is written as. Each face is declared
 * under an alias its list reaches first ({@link aliasOf}), holding the face the canvas draws, at that face's own weight
 * and style: a reader then synthesizes the bold or italic the canvas does over it.
 */
function declaredFaces(found: readonly FoundFace[]): { faces: EmbeddedFace[]; families: Map<string, string> } {
  const byList = new Map<string, FoundFace[]>();
  for (const f of found) {
    const list = byList.get(f.requested.family);
    if (list) list.push(f);
    else byList.set(f.requested.family, [f]);
  }
  const faces = new Map<string, EmbeddedFace>();
  const held = new Map<string, string>();
  const owners = new Map<string, string>();
  const families = new Map<string, string>();
  for (const [list, entries] of byList) {
    const named = aliasOf(list, entries, held, owners);
    for (const { face, embedding } of entries) {
      const declared = { family: named.declared, weight: face.weight, style: face.style };
      faces.set(faceKey(declared), { ...declared, embedding: embedding! });
      held.set(faceKey(declared), faceKey(face));
    }
    if (named.written !== list) families.set(list, named.written);
  }
  return { faces: [...faces.values()], families };
}

/**
 * The alias `list`'s faces are declared under, and `list` as written so a reader reaches it first. An alias holds the
 * faces of lists drawing in one set of families only, so a reader matching a weight or style one list lacks never
 * lands on another list's face: the list's own first family while that holds, as {@link namedFamily} picks it, then
 * the family of the face it draws first, then that family numbered. `held` maps each declared face to the face it
 * holds, and `owners` each alias taken to the families its faces are drawn in, which this updates.
 */
function aliasOf(
  list: string, entries: readonly FoundFace[], held: ReadonlyMap<string, string>, owners: Map<string, string>,
): { declared: string; written: string } {
  const drawn = [...new Set(entries.map((e) => e.face.family))].sort().join('\n');
  const free = (alias: string): boolean => {
    const owner = owners.get(alias);
    if (owner !== undefined && owner !== drawn) return false;
    return entries.every(({ face }) => {
      const holding = held.get(faceKey({ family: alias, weight: face.weight, style: face.style }));
      return holding === undefined || holding === faceKey(face);
    });
  };
  const preferred = namedFamily(list, entries[0]!.face.family);
  let declared = preferred.declared;
  if (!free(declared)) {
    const base = entries[0]!.face.family;
    declared = base;
    for (let n = 2; !free(declared); n++) declared = `${base} ${n}`;
  }
  owners.set(declared, drawn);
  return { declared, written: declared === preferred.declared ? preferred.written : `${cssString(declared)}, ${list}` };
}

/**
 * The family a face embedded for text set in `list` is declared under, and the list written for the text so a reader
 * reaches it first: the list's own first family, which then names the bytes the canvas drew, unless that is a generic
 * keyword, which never resolves to a declared face; then `drawn`, the face's own family, put at the list's head.
 * Where another list's different faces already hold that name, {@link aliasOf} picks another.
 */
function namedFamily(list: string, drawn: string): { declared: string; written: string } {
  const first = fontFamilies(list)[0];
  if (first !== undefined && !isGenericFamily(first)) return { declared: first, written: list };
  return { declared: drawn, written: `${cssString(drawn)}, ${list}` };
}

/** `node` with the sizes its `fit` resolves to written out, which `<text>`
 *  needs: a reader sets the text at the size its attributes state. */
function settled(node: SvgTextNode): SvgTextNode {
  if (node.fit !== 'shrink') return node;
  const { fit: _, ...plain } = node;
  const { style, runs, stroke } = bakeTextFit(node);
  return { ...plain, style, ...(runs ? { runs } : {}), ...(stroke ? { stroke } : {}) };
}

/** One `@font-face` rule per face, each carrying its sfnt as a base64 data URL, in a `<style>`; `''` for none. */
export function fontFacesXml(faces: readonly EmbeddedFace[]): string {
  if (faces.length === 0) return '';
  const rules = faces.map((f) => {
    const cff = f.embedding.outlines === 'cff';
    const src = `url(data:font/${cff ? 'otf' : 'ttf'};base64,${base64(f.embedding.sfnt)}) format("${cff ? 'opentype' : 'truetype'}")`;
    return `@font-face{font-family:${cssStringInXml(f.family)};font-weight:${f.weight};font-style:${f.style};src:${src}}`;
  });
  return `<style>${rules.join('')}</style>`;
}

/** What XML character data cannot hold as it stands: markup, and the characters XML 1.0 has no place for. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching the control characters XML forbids is the point
const NOT_XML_DATA = /[<&>\u0000-\u0008\u000B\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** `s` as a CSS string, safe inside XML character data: each character XML cannot hold written as a CSS escape. */
function cssStringInXml(s: string): string {
  return cssString(s).replace(NOT_XML_DATA, (c) => `\\${c.charCodeAt(0).toString(16)} `);
}

function base64(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < view.length; i += CHUNK) {
    binary += String.fromCharCode(...view.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}
