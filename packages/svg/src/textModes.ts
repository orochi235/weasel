/**
 * How `serializeSvg` writes text (`SerializeOptions.text`): as live `<text>`,
 * as its glyph outlines, or as live text whose faces travel with the document
 * in `@font-face` rules.
 */
import { type FontStyle } from '@weasel-js/core';
import { bakeTextFit, resolveRunFace, resolveTextStyle, TextOutlinesError, toRuns } from '@weasel-js/text';
import { cachedFontVariant, cssString, fontFamilies, isGenericFamily, outlineFace, type FaceEmbedding } from '@weasel-js/font';
import { svgTextOutlines } from './textOutlines';
import type { SvgNode, SvgTextMode, SvgTextNode } from './types';
import type { Warn } from './strokeAttrs';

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

/** The face each of `node`'s runs is set in, as requested, deduplicated. */
export function requestedFaces(node: SvgTextNode): TextFace[] {
  const style = resolveTextStyle(node.style);
  const out = new Map<string, TextFace>();
  for (const run of toRuns(node.runs && node.runs.length > 0 ? node.runs : node.text)) {
    const f = resolveRunFace(run, style);
    const face = { family: f.fontFamily, weight: f.fontWeight, style: f.fontStyle };
    out.set(faceKey(face), face);
  }
  return [...out.values()];
}

/** The face a requested one renders in, and its embedding once its outlines have loaded. */
function embeddingOf(requested: TextFace): { requested: TextFace; face: TextFace; embedding: FaceEmbedding | null } {
  const face = cachedFontVariant(requested.family, requested.weight, requested.style).resolved;
  const outline = outlineFace(face.family, face.weight, face.style)
    ?? outlineFace(requested.family, requested.weight, requested.style);
  return { requested, face, embedding: outline?.embedding?.() ?? null };
}

const faceName = (f: TextFace): string => `"${f.family}" ${f.weight} ${f.style}`;

/**
 * `nodes` with their text written as `mode` asks, and the faces an `'embed'`
 * document carries. A node that shrinks to fit is set at its fitted size in every mode. Under `'outline'` every text node is its outlines; under
 * `'embed'` a node set in a face that cannot be embedded is, and `warn` names
 * the face. A node whose outlines cannot be had stays live text, with a warning.
 */
export function withTextMode(
  nodes: readonly SvgNode[], mode: SvgTextMode, warn: Warn,
): { nodes: SvgNode[]; faces: EmbeddedFace[] } {
  const faces = new Map<string, EmbeddedFace>();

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
    // Declared under a family the text's list reaches first, holding the face the canvas draws, at that face's own
    // weight and style: a reader then synthesizes the bold or italic the canvas does over it.
    const written = new Map<string, string>();
    for (const { requested, face, embedding } of found) {
      const named = namedFamily(requested.family, face.family);
      const declared = { family: named.declared, weight: face.weight, style: face.style };
      faces.set(faceKey(declared), { ...declared, embedding: embedding! });
      written.set(requested.family, named.written);
    }
    return withFamilies(node, written);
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
    const set = settled(n);
    const out = mode === 'outline' ? outlined(set) : mode === 'embed' ? embedded(set) : set;
    if (out.kind !== 'text') lowered.add(out);
    return out;
  });
  return { nodes: walk(nodes), faces: [...faces.values()] };
}

/**
 * The family a face embedded for text set in `list` is declared under, and the list written for the text so a reader
 * reaches it first: the list's own first family, which then names the bytes the canvas drew, unless that is a generic
 * keyword, which never resolves to a declared face; then `drawn`, the face's own family, put at the list's head.
 */
function namedFamily(list: string, drawn: string): { declared: string; written: string } {
  const first = fontFamilies(list)[0];
  if (first !== undefined && !isGenericFamily(first)) return { declared: first, written: list };
  return { declared: drawn, written: `${cssString(drawn)}, ${list}` };
}

/** `node` with its own family and each run's written as `written` maps them. A reader sets text with no family in
 *  its own default face, never the embedded one, so the node's is always written. */
function withFamilies(node: SvgTextNode, written: ReadonlyMap<string, string>): SvgTextNode {
  const own = resolveTextStyle(node.style).fontFamily;
  const runs = node.runs?.map((r) => (r.fontFamily ? { ...r, fontFamily: written.get(r.fontFamily) ?? r.fontFamily } : r));
  return { ...node, style: { ...node.style, fontFamily: written.get(own) ?? own }, ...(runs ? { runs } : {}) };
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
