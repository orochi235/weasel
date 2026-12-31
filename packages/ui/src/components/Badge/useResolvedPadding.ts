import { getOwn, setOwn } from '@weasel-js/registry';
import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';
import { useLatest, useListenOn } from '@weasel-js/react';
import { varReference } from './paddingSides';
import { drawnParentOf } from '../../drawnParentOf';
import { watchStyled } from '../../watchStyled';

type Padding = number | string | undefined;
const SHORTHANDS = ['padding', 'paddingBlock', 'paddingInline'] as const;
const PHYSICAL = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const;
/** The logical paddings, whose physical sides the root's writing mode and direction decide. */
const LOGICAL = ['paddingBlock', 'paddingInline', 'paddingBlockStart', 'paddingBlockEnd', 'paddingInlineStart', 'paddingInlineEnd'] as const;
const KEYS = [...new Set([...SHORTHANDS, ...PHYSICAL, ...LOGICAL])];
type PaddingStyle = Partial<Record<typeof KEYS[number], Padding>>;

interface Read {
  vars: ReadonlyMap<string, string>;
  keywords: ReadonlyMap<string, string>;
  writingMode: string;
  direction: string;
  /** The root's computed `box-decoration-break`, or `undefined` where it was not read. */
  decorationBreak: string | undefined;
}

const sameValues = (a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>) =>
  a.size === b.size && [...a].every(([key, value]) => b.get(key) === value);

const sameRead = (a: Read, b: Read) =>
  a.writingMode === b.writingMode && a.direction === b.direction && a.decorationBreak === b.decorationBreak
  && sameValues(a.vars, b.vars) && sameValues(a.keywords, b.keywords);

/**
 * What the lone `var()` `ref` holds at `cs`: the property's computed value, else its fallback, followed while that
 * is itself one `var()`. A computed value is already substituted and each fallback is shorter than the reference
 * holding it, so this ends. `''` where the chain ends with nothing set.
 */
export function substitute(ref: string, cs: Pick<CSSStyleDeclaration, 'getPropertyValue'>): string {
  let value = ref;
  for (let at = varReference(value); at; at = varReference(value)) {
    value = cs.getPropertyValue(at.name).trim() || at.fallback;
    if (!value) return '';
  }
  return value;
}

/** What {@link useResolvedPadding} answers. */
export interface ResolvedPadding {
  padding: Padding;
  style: CSSProperties | undefined;
  override: CSSProperties | undefined;
  writingMode: string;
  direction: string;
  decorationBreak: string | undefined;
}

/**
 * The `padding` prop and `style` with each padding that is one `var()` replaced by what that property holds at
 * `root`, so it reaches the per-side properties a removable label's hit area and a shape's insets read. Until the
 * root has laid out, or where the property is empty with no fallback, the `var()` stays as given.
 *
 * Where `style` pads by a logical axis or a logical longhand, or `layout` asks (a split pill or plain badge, whose label's hit area maps
 * physical padding onto logical sides), also the root's computed writing mode, direction and
 * `box-decoration-break`, which decide the physical sides each axis pads and how the label closes at a break. They
 * are reread after every commit, and while there is something to read, also when an attribute of the root or an
 * ancestor changes (a theme, a class, an inline style, `dir`) and when the window resizes (a media query), so they
 * follow the live CSS as native padding would. An edit to a stylesheet's own rules shows at the next commit.
 */
export function useResolvedPadding(
  root: RefObject<HTMLElement | null>, padding: Padding, style: CSSProperties | undefined, layout = false, override?: CSSProperties,
): ResolvedPadding {
  const [resolved, setResolved] = useState<Read>(() => ({
    vars: new Map(), keywords: new Map(), writingMode: 'horizontal-tb', direction: 'ltr', decorationBreak: undefined,
  }));
  const labelPadding: PaddingStyle | undefined = style;
  const badgePadding: PaddingStyle | undefined = override;
  const values = [padding, ...KEYS.flatMap((key) => [getOwn(labelPadding, key), getOwn(badgePadding, key)])];
  const refs = values.filter((value): value is string => varReference(value) !== null);
  const hasKeywords = values.some((value) => paddingKeyword(value) !== undefined);
  const readMode = layout || LOGICAL.some((key) => getOwn(labelPadding, key) !== undefined || getOwn(badgePadding, key) !== undefined);
  const read = useLatest(() => {
    const el = root.current;
    if (!el) return;
    const vars = new Map<string, string>();
    const cs = refs.length > 0 || readMode || hasKeywords ? getComputedStyle(el) : null;
    for (const ref of refs) {
      const value = substitute(ref, cs!);
      if (value) vars.set(ref, value);
    }
    const next: Read = {
      vars,
      keywords: hasKeywords || [...vars.values()].some((value) => paddingKeyword(value) !== undefined)
        ? readKeywords(el, cs!, [...values, ...vars.values()]) : new Map(),
      writingMode: (readMode && cs!.writingMode) || 'horizontal-tb',
      direction: (readMode && cs!.direction) || 'ltr',
      decorationBreak: (readMode
        && (cs!.getPropertyValue('box-decoration-break') || cs!.getPropertyValue('-webkit-box-decoration-break')).trim())
        || undefined,
    };
    // The badge's own style write changes no read, so the guard ends the round it starts.
    setResolved((was) => (sameRead(was, next) ? was : next));
  });
  // An ancestor can change the property with no prop here, so every commit rereads it.
  useLayoutEffect(() => read.current());
  // Only while there is something to read, on the root as it is now, so a replaced root is followed.
  useListenOn(root, refs.length > 0 || readMode || hasKeywords ? (el) => {
    const reread = (): void => read.current();
    const unstyled = watchStyled(el, reread);
    const win = el.ownerDocument.defaultView;
    win?.addEventListener('resize', reread);
    return () => {
      unstyled();
      win?.removeEventListener('resize', reread);
    };
  } : null);
  const { writingMode, direction, decorationBreak } = resolved;
  const sub = (key: typeof KEYS[number], value: Padding): Padding => {
    const resolvedValue = typeof value === 'string' ? resolved.vars.get(value) ?? value : value;
    const word = paddingKeyword(resolvedValue);
    return word === 'revert-layer' ? word : word ? resolved.keywords.get(`${word}:${key}`) ?? resolvedValue : resolvedValue;
  };
  const resolve = (source: CSSProperties | undefined) => {
    if (!source || (!hasKeywords && refs.length === 0)) return source;
    const own = { ...source };
    for (const key of KEYS) {
      const value = getOwn(own, key);
      if (value !== undefined) setOwn(own, key, sub(key, value));
    }
    return own;
  };
  return { padding: sub('padding', padding), style: resolve(style), override: resolve(override), writingMode, direction, decorationBreak };
}

function paddingKeyword(value: Padding): 'inherit' | 'revert' | 'revert-layer' | undefined {
  const word = typeof value === 'string' ? value.trim().toLowerCase() : undefined;
  return word === 'inherit' || word === 'revert' || word === 'revert-layer' ? word : undefined;
}

function readKeywords(el: HTMLElement, style: CSSStyleDeclaration, values: readonly Padding[]): ReadonlyMap<string, string> {
  const result = new Map<string, string>();
  const save = (word: string, source: CSSStyleDeclaration | undefined) => {
    if (!source) return;
    for (const key of KEYS) {
      const property = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      const value = source.getPropertyValue(property).trim();
      if (value) result.set(`${word}:${key}`, value);
    }
  };
  const words = new Set(values.map(paddingKeyword));
  const parent = drawnParentOf(el);
  if (words.has('inherit') && parent) save('inherit', getComputedStyle(parent));
  if (words.has('revert') && parent) {
    const probe = el.ownerDocument.createElement(el.localName);
    probe.style.cssText = 'all: revert !important; position: fixed !important; visibility: hidden !important; pointer-events: none !important';
    probe.style.setProperty('padding', 'revert', 'important');
    probe.style.setProperty('writing-mode', style.writingMode, 'important');
    probe.style.setProperty('direction', style.direction, 'important');
    parent.append(probe);
    try {
      save('revert', getComputedStyle(probe));
    } finally {
      probe.remove();
    }
  }
  return result;
}
