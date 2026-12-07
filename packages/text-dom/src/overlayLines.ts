/**
 * How the overlay's DOM reads as source text: the one walk `domToRuns`, the caret-offset walkers, and `sourceText`
 * share, so all three count the same line breaks. It follows the block model `htmlToRuns` reads a paste with: a
 * block's opening and closing each end the current line only if it has text on it, and a `<br>` that ends its line
 * just before a block boundary stands for that boundary rather than adding a line.
 */

import { isHardLineBreak } from '@weasel-js/text';

/** Elements whose boundary ends a line. */
export const BLOCK_TAGS: ReadonlySet<string> = new Set(['DIV', 'P']);

/** The attribute a hard-break stand-in carries its break's code on, as hex. */
export const BREAK_ATTR = 'data-break';

/** What a CR that opens a CRLF stands in as: the LF breaks, and a CR would draw as a space. */
export const ZERO_WIDTH = '​';

export const isElement = (n: Node | null | undefined): n is Element => n?.nodeType === 1;
export const isText = (n: Node | null | undefined): n is Text => n?.nodeType === 3;
/** An HTML element of any window: `instanceof HTMLElement` fails for one made in an iframe. */
export const isHtmlElement = (n: Node | null | undefined): n is HTMLElement =>
  isElement(n) && n.namespaceURI === 'http://www.w3.org/1999/xhtml';

/** A line break with no text node of its own: a `<br>`, or a block's edge, `at` being where the next line starts. */
export type LineBreakAt = { br: Element } | { block: Element; at: { node: Node; offset: number } };

/** What a walk of the overlay reports, in document order. */
export interface OverlaySink {
  /** A text node, and the source text it reads as: its data, with a break stand-in's hard break restored. */
  text(node: Text, source: string): void;
  lineBreak(at: LineBreakAt): void;
  /** Every element, on the way in and out. */
  enter?(el: Element): void;
  leave?(el: Element): void;
}

/**
 * The line rule alone, for a walk that cannot use `walkOverlay`: it calls `emit` with each break that reads as a
 * line feed, once what follows it shows that it does.
 */
export interface LineRule<A> {
  /** Text about to be written; any break it shows to read is emitted first. */
  text(source: string): void;
  br(at: A): void;
  boundary(at: A): void;
  /** The walk's end: a `<br>` ending its last line still counts, since the text can end mid-block. */
  finish(): void;
}

export function createLineRule<A>(emit: (at: A) => void): LineRule<A> {
  /** Whether the current line has text on it. */
  let onLine = false;
  /** A `<br>` that ended a line of text, held until what follows says whether it ends its block. */
  let held: { at: A } | null = null;
  /** The latest block edge since the line with text on it, if one ended it. */
  let gap: { at: A } | null = null;
  const flush = (): void => {
    if (held) emit(held.at);
    else if (gap) emit(gap.at);
    held = null;
    gap = null;
  };
  return {
    text(source) {
      if (source.length === 0) return;
      flush();
      onLine = !isHardLineBreak(source.charCodeAt(source.length - 1));
    },
    br(at) {
      if (onLine) held = { at };
      else {
        flush();
        emit(at);
      }
      onLine = false;
    },
    boundary(at) {
      if (held) {
        held = null;
        onLine = true;
      }
      if (gap || onLine) gap = { at };
      onLine = false;
    },
    finish() {
      if (held) emit(held.at);
      held = null;
      gap = null;
    },
  };
}

const indexIn = (n: Node): number => Array.prototype.indexOf.call(n.parentNode!.childNodes, n);

/** A break stand-in's placeholder, while the walk is inside it and has not met it yet. */
interface StandIn { code: number; placeholder: string; placed: boolean }

function standInOf(el: Element): StandIn | null {
  const code = parseInt(el.getAttribute(BREAK_ATTR) ?? '', 16);
  if (!Number.isFinite(code)) return null;
  // Only a CR before an LF stands in as a zero-width space; any other break's is the line feed alone, so a
  // zero-width space typed beside it stays text.
  const placeholder = code === 13 && (el.textContent ?? '').includes(ZERO_WIDTH) ? ZERO_WIDTH : '\n';
  return { code, placeholder, placed: false };
}

/** Walk `nodes` in order, reporting their text and line breaks to `sink`. */
export function walkOverlayNodes(nodes: Iterable<Node>, sink: OverlaySink): void {
  const rule = createLineRule<LineBreakAt>((at) => sink.lineBreak(at));
  let standIn: StandIn | null = null;
  const visit = (node: Node): void => {
    if (isText(node)) {
      let source = node.data;
      if (source.length === 0) return;
      const open = standIn !== null && !standIn.placed ? standIn : null;
      const at = open ? source.indexOf(open.placeholder) : -1;
      if (open && at >= 0) {
        source = source.slice(0, at) + String.fromCharCode(open.code) + source.slice(at + 1);
        open.placed = true;
      }
      rule.text(source);
      sink.text(node, source);
      return;
    }
    if (!isElement(node)) return;
    sink.enter?.(node);
    if (node.tagName === 'BR') {
      rule.br({ br: node });
      sink.leave?.(node);
      return;
    }
    const outer = standIn;
    if (node.hasAttribute(BREAK_ATTR)) standIn = standInOf(node);
    const block = BLOCK_TAGS.has(node.tagName);
    if (block) rule.boundary({ block: node, at: { node, offset: 0 } });
    for (const child of Array.from(node.childNodes)) visit(child);
    if (block) rule.boundary({ block: node, at: { node: node.parentNode!, offset: indexIn(node) + 1 } });
    standIn = outer;
    sink.leave?.(node);
  };
  for (const n of Array.from(nodes)) visit(n);
  rule.finish();
}

/** `el`'s text as `domToRuns` reads it. */
export function sourceText(el: Element): string {
  return readSource(el.childNodes);
}

/** A break stand-in's source text: its hard break in place of the placeholder it holds, and anything an edit put in
 *  it before or after. */
export function restoreBreak(el: Element): string {
  return readSource([el]);
}

function readSource(nodes: Iterable<Node>): string {
  let out = '';
  walkOverlayNodes(nodes, {
    text: (_n, source) => { out += source; },
    lineBreak: () => { out += '\n'; },
  });
  return out;
}
