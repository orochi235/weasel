import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';
import { varReference } from './paddingSides';

type Padding = number | string | undefined;
const KEYS = ['padding', 'paddingBlock', 'paddingInline'] as const;

interface Read {
  vars: ReadonlyMap<string, string>;
  writingMode: string;
}

const sameRead = (a: Read, b: Read) =>
  a.writingMode === b.writingMode && a.vars.size === b.vars.size && [...a.vars].every(([key, value]) => b.vars.get(key) === value);

/**
 * The `padding` prop and `style` with each padding that is one `var()` replaced by what that property holds at
 * `root`, so it reaches the per-side properties a removable label's hit area and a shape's insets read. Until the
 * root has laid out, or where the property is empty with no fallback, the `var()` stays as given. Where `style`
 * pads by a logical axis, also the root's writing mode, which decides the physical sides that axis pads.
 */
export function useResolvedPadding(
  root: RefObject<HTMLElement | null>, padding: Padding, style: CSSProperties | undefined,
): { padding: Padding; style: CSSProperties | undefined; writingMode: string } {
  const [resolved, setResolved] = useState<Read>(() => ({ vars: new Map(), writingMode: 'horizontal-tb' }));
  const refs = [padding, ...KEYS.map((key) => style?.[key])].filter((v): v is string => varReference(v as Padding) !== null);
  const logical = style?.paddingBlock !== undefined || style?.paddingInline !== undefined;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- an ancestor can change the property with no prop here, so every commit rereads it
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const vars = new Map<string, string>();
    const cs = refs.length > 0 || logical ? getComputedStyle(el) : null;
    for (const ref of refs) {
      const { name, fallback } = varReference(ref)!;
      const value = cs!.getPropertyValue(name).trim() || fallback;
      if (value) vars.set(ref, value);
    }
    const next = { vars, writingMode: (logical && cs!.writingMode) || 'horizontal-tb' };
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a property's inherited value is only readable from a committed layout
    if (!sameRead(resolved, next)) setResolved(next);
  });
  const { writingMode } = resolved;
  if (refs.length === 0) return { padding, style, writingMode };
  const sub = <T,>(value: T): T => (typeof value === 'string' ? (resolved.vars.get(value) as T | undefined) ?? value : value);
  const own: CSSProperties = { ...style };
  for (const key of KEYS) if (own[key] !== undefined) own[key] = sub(own[key]) as never;
  return { padding: sub(padding), style: style && own, writingMode };
}
