import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';
import { varReference } from './paddingSides';

type Padding = number | string | undefined;
const KEYS = ['padding', 'paddingBlock', 'paddingInline'] as const;

const sameValues = (a: ReadonlyMap<string, string>, b: ReadonlyMap<string, string>) =>
  a.size === b.size && [...a].every(([key, value]) => b.get(key) === value);

/**
 * The `padding` prop and `style` with each padding that is one `var()` replaced by what that property holds at
 * `root`, so it reaches the per-side properties a removable label's hit area and a shape's insets read. Until the
 * root has laid out, or where the property is empty with no fallback, the `var()` stays as given.
 */
export function useResolvedPadding(
  root: RefObject<HTMLElement | null>, padding: Padding, style: CSSProperties | undefined,
): { padding: Padding; style: CSSProperties | undefined } {
  const [resolved, setResolved] = useState<ReadonlyMap<string, string>>(() => new Map());
  const refs = [padding, ...KEYS.map((key) => style?.[key])].filter((v): v is string => varReference(v as Padding) !== null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- an ancestor can change the property with no prop here, so every commit rereads it
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const next = new Map<string, string>();
    const cs = refs.length > 0 ? getComputedStyle(el) : null;
    for (const ref of refs) {
      const { name, fallback } = varReference(ref)!;
      const value = cs!.getPropertyValue(name).trim() || fallback;
      if (value) next.set(ref, value);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a property's inherited value is only readable from a committed layout
    if (!sameValues(resolved, next)) setResolved(next);
  });
  if (refs.length === 0) return { padding, style };
  const sub = <T,>(value: T): T => (typeof value === 'string' ? (resolved.get(value) as T | undefined) ?? value : value);
  const own: CSSProperties = { ...style };
  for (const key of KEYS) if (own[key] !== undefined) own[key] = sub(own[key]) as never;
  return { padding: sub(padding), style: style && own };
}
