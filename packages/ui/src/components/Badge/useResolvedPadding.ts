import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';
import { varReference } from './paddingSides';

type Padding = number | string | undefined;
const KEYS = ['padding', 'paddingBlock', 'paddingInline'] as const;
/** The logical paddings, whose physical sides the root's writing mode and direction decide. */
const LOGICAL = ['paddingBlock', 'paddingInline', 'paddingBlockStart', 'paddingBlockEnd', 'paddingInlineStart', 'paddingInlineEnd'] as const;

interface Read {
  vars: ReadonlyMap<string, string>;
  writingMode: string;
  direction: string;
  /** The root's computed `box-decoration-break`, or `undefined` where it was not read. */
  decorationBreak: string | undefined;
}

const sameRead = (a: Read, b: Read) =>
  a.writingMode === b.writingMode && a.direction === b.direction && a.decorationBreak === b.decorationBreak
  && a.vars.size === b.vars.size && [...a.vars].every(([key, value]) => b.vars.get(key) === value);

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
 * are reread after every commit, so a change made only in CSS shows at the next render, not at once.
 */
export function useResolvedPadding(
  root: RefObject<HTMLElement | null>, padding: Padding, style: CSSProperties | undefined, layout = false,
): ResolvedPadding {
  const [resolved, setResolved] = useState<Read>(() => ({
    vars: new Map(), writingMode: 'horizontal-tb', direction: 'ltr', decorationBreak: undefined,
  }));
  const refs = [padding, ...KEYS.map((key) => style?.[key])].filter((v): v is string => varReference(v as Padding) !== null);
  const readMode = layout || LOGICAL.some((key) => style?.[key] !== undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- an ancestor can change the property with no prop here, so every commit rereads it
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const vars = new Map<string, string>();
    const cs = refs.length > 0 || readMode ? getComputedStyle(el) : null;
    for (const ref of refs) {
      const value = substitute(ref, cs!);
      if (value) vars.set(ref, value);
    }
    const next: Read = {
      vars,
      writingMode: (readMode && cs!.writingMode) || 'horizontal-tb',
      direction: (readMode && cs!.direction) || 'ltr',
      decorationBreak: (readMode
        && (cs!.getPropertyValue('box-decoration-break') || cs!.getPropertyValue('-webkit-box-decoration-break')).trim())
        || undefined,
    };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a property's inherited value is only readable from a committed layout
    if (!sameRead(resolved, next)) setResolved(next);
  });
  const { writingMode, direction, decorationBreak } = resolved;
  if (refs.length === 0) return { padding, style, writingMode, direction, decorationBreak };
  const sub = <T,>(value: T): T => (typeof value === 'string' ? (resolved.vars.get(value) as T | undefined) ?? value : value);
  const own: CSSProperties = { ...style };
  for (const key of KEYS) if (own[key] !== undefined) own[key] = sub(own[key]) as never;
  return { padding: sub(padding), style: style && own, writingMode, direction, decorationBreak };
}
