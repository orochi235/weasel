import { splitTopLevel } from '@weasel-js/svg';
import { heldStyle, stuckOffset, writeAll } from './captureMeasure';

/** Each child an element shows, with its copy. */
export type Shown = readonly (readonly [Node, Node])[];

/** The copied content, and what putting it where it was scrolled to adds to it. */
export interface ScrolledContent {
  /** Each child an element shows, with its copy, by element. */
  shownBy: Map<Element, Shown>;
  /** Boxes held in place by a scroller inside this one, which nothing further out moves. */
  held: Set<Element>;
  /** Writes `body` on `copy`'s `pseudo`, over any other rule for it. */
  rule: (copy: Element, pseudo: string, body: string) => void;
}

interface Offset {
  x: number;
  y: number;
}

/** An element of a scroller's content whose copy is moved, and so holds the boxes placed in it. */
interface Anchor {
  source: Element;
  inline: boolean;
}

/** What to do to the copy of one box of a scroller's content, for it to paint where the scroll offset left it. */
type Move =
  | { kind: 'text'; copy: Node; by: Offset }
  | { kind: 'pseudo'; source: Element; copy: Element; pseudo: string; by: Offset }
  | { kind: 'box' | 'inline'; source: Element; copy: HTMLElement; by: Offset; sticky: boolean }
  /** One the scroller does not move, inside one it does: held where it is in `anchor`. */
  | { kind: 'held'; source: Element; copy: HTMLElement; anchor: Anchor };

/** Where a walk through a scroller's content stands. */
interface Place {
  /** How far the boxes here still have to move; null inside a box that moves. */
  by: Offset | null;
  /** Whether something from the scroller in holds an absolute box here, and a fixed one. */
  absolute: boolean;
  fixed: boolean;
  /** Whether a sticky box here sticks to the scroller, rather than to one inside it. */
  sticks: boolean;
  anchor: Anchor | null;
}

/** Elements that are boxes of their own even where they are inline. */
const REPLACED = new Set(['audio', 'button', 'canvas', 'embed', 'iframe', 'img', 'input', 'meter', 'object', 'progress', 'select', 'svg', 'textarea', 'video']);

const TRANSFORMS = ['transform', 'translate', 'rotate', 'scale', 'perspective', 'filter', 'backdrop-filter'];

/** Whether a box is a run of its line, which takes no transform and holds no fixed box. */
const isInline = (el: Element, style: CSSStyleDeclaration) => style.display === 'inline' && !REPLACED.has(el.localName);

function holdsFixed(el: Element, style: CSSStyleDeclaration): boolean {
  if (isInline(el, style)) return false;
  const set = (name: string) => (style.getPropertyValue(name) || 'none') !== 'none';
  return (
    TRANSFORMS.some(set) ||
    /paint|layout|strict|content/.test(style.contain) ||
    style.getPropertyValue('content-visibility') === 'auto' ||
    style.transformStyle === 'preserve-3d' ||
    style.willChange.split(',').some((name) => name.trim() === 'contain' || TRANSFORMS.includes(name.trim()))
  );
}

const holdsAbsolute = (el: Element, style: CSSStyleDeclaration) => (style.position || 'static') !== 'static' || holdsFixed(el, style);

const isScroller = (style: CSSStyleDeclaration) => /auto|scroll|hidden/.test(`${style.overflowX} ${style.overflowY}`);

const escapes = (style: CSSStyleDeclaration, at: Place) =>
  (style.position === 'fixed' && !at.fixed) || (style.position === 'absolute' && !at.absolute);

/** The boxes `parent` generates before and after its children, which move as they do. */
function* pseudosOf(parent: Element, copy: Element, at: Place): Iterable<Move> {
  if (!at.by) return;
  for (const pseudo of ['::before', '::after']) {
    const style = getComputedStyle(parent, pseudo);
    const content = style.content || 'none';
    if (content === 'none' || content === 'normal' || escapes(style, at)) continue;
    yield { kind: 'pseudo', source: parent, copy, pseudo, by: at.by };
  }
}

/** The boxes in `parent` that `scroller`'s offset moves, or would wrongly carry along, at whatever depth. */
function* movesIn(parent: Element, parentCopy: Element, at: Place, scroller: Element, content: ScrolledContent): Iterable<Move> {
  yield* pseudosOf(parent, parentCopy, at);
  for (const [source, copy] of content.shownBy.get(parent) ?? []) {
    if (copy.nodeType === Node.TEXT_NODE) {
      if (at.by && copy.textContent?.trim()) yield { kind: 'text', copy, by: at.by };
      continue;
    }
    if (!(source instanceof Element) || !(copy instanceof Element) || !('style' in copy)) continue;
    const style = getComputedStyle(source);
    if (style.display === 'none') continue;
    if (style.display === 'contents') {
      yield* movesIn(source, copy, at, scroller, content);
      continue;
    }
    const next: Place = {
      by: null,
      absolute: at.absolute || holdsAbsolute(source, style),
      fixed: at.fixed || holdsFixed(source, style),
      sticks: at.sticks && !isScroller(style),
      anchor: at.anchor,
    };
    const inline = isInline(source, style);
    if (escapes(style, at)) {
      next.sticks = false;
      if (at.anchor && !content.held.has(source) && !(at.anchor.inline && style.position === 'fixed')) {
        content.held.add(source);
        yield { kind: 'held', source, copy: copy as HTMLElement, anchor: at.anchor };
      }
    } else {
      const sticky = at.sticks && style.position === 'sticky';
      if (at.by || sticky) {
        const stuck = sticky ? stuckOffset(source, scroller) : { x: 0, y: 0 };
        const by = { x: (at.by?.x ?? 0) + stuck.x, y: (at.by?.y ?? 0) + stuck.y };
        yield { kind: inline ? 'inline' : 'box', source, copy: copy as HTMLElement, by, sticky };
        next.anchor = { source, inline };
      }
    }
    // An SVG's shapes are laid out in it, and move with it.
    if (source.localName !== 'svg') yield* movesIn(source, copy, next, scroller, content);
  }
}

const px = (value: string) => parseFloat(value) || 0;

/** What moves a box of computed `style` by `by`, on top of any move of its own. */
function movedBy(style: CSSStyleDeclaration, by: Offset, inline: boolean): Record<string, string> {
  if (inline) {
    const own = style.position === 'relative' ? { x: px(style.left), y: px(style.top) } : { x: 0, y: 0 };
    return { position: 'relative', inset: `${own.y + by.y}px auto auto ${own.x + by.x}px` };
  }
  const own = style.translate;
  const [x = '0px', y = '0px', z] = own && own !== 'none' ? splitTopLevel(own, ' ').filter(Boolean) : [];
  return { translate: [`calc(${x} + ${by.x}px)`, `calc(${y} + ${by.y}px)`, ...(z ? [z] : [])].join(' ') };
}

function applyMove(move: Move, scroller: Element, content: ScrolledContent): void {
  switch (move.kind) {
    case 'text': {
      const { copy, by } = move;
      if (!copy.parentNode) return;
      const box = copy.ownerDocument!.createElement('fg-scrolled');
      box.setAttribute('style', `position:relative !important;left:${by.x}px !important;top:${by.y}px !important`);
      copy.parentNode.replaceChild(box, copy);
      box.append(copy);
      return;
    }
    case 'pseudo': {
      const style = getComputedStyle(move.source, move.pseudo);
      const body = Object.entries(movedBy(style, move.by, style.display === 'inline')).map(([name, value]) => `${name}:${value} !important;`);
      content.rule(move.copy, move.pseudo, body.join(''));
      return;
    }
    case 'held':
      writeAll(move.copy, heldStyle(move.source, move.anchor.source, scroller));
      return;
    default:
      // The copy's scroller stands at its start, where a box stuck to its far edge would stick again.
      if (move.sticky) writeAll(move.copy, { position: 'relative', inset: 'auto' });
      writeAll(move.copy, movedBy(getComputedStyle(move.source), move.by, move.kind === 'inline'));
  }
}

/** Applies every move of the content of `el`, copied as `out`, that starts moved `by`. */
function moveContent(el: Element, out: Element, content: ScrolledContent, by: Offset | null): void {
  const style = getComputedStyle(el);
  const start: Place = { by, absolute: holdsAbsolute(el, style), fixed: holdsFixed(el, style), sticks: true, anchor: null };
  for (const move of [...movesIn(el, out, start, el, content)]) applyMove(move, el, content);
}

/**
 * Shows `out`'s content, a copy of `el`'s, where `el`'s scroll offset left it, which markup cannot hold. A box is
 * translated back by the offset, on top of its own translate, a run of a line is offset the same way, and one stuck to
 * `el`, or held by something outside it, stays where it is. Layout is unchanged; only where the content paints moves,
 * as scrolling moves it. Everything inside `el` has its own scroll offsets kept first.
 */
export function keepScroll(el: Element, out: Element, content: ScrolledContent): void {
  if (!el.scrollLeft && !el.scrollTop) return;
  moveContent(el, out, content, { x: -el.scrollLeft, y: -el.scrollTop });
}

/**
 * Holds each box stuck to `el` where it stands in the content, for a copy `out` that is no scroller and has nothing for
 * one to stick to. The caller lays the content itself out where it was scrolled to.
 */
export function keepStuck(el: Element, out: Element, content: ScrolledContent): void {
  moveContent(el, out, content, null);
}
