import { useLayoutEffect, useState, type CSSProperties, type RefObject } from 'react';
import { varReference } from './paddingSides';

type Padding = number | string | undefined;
const KEYS = ['padding', 'paddingBlock', 'paddingInline'] as const;

const sameValues = (a: Record<string, string>, b: Record<string, string>) =>
  Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((key) => a[key] === b[key]);

/**
 * The `padding` prop and `style` with each padding that is one `var()` replaced by what that property holds at
 * `root`, so it reaches the per-side properties a removable label's hit area and a shape's insets read. Until the
 * root has laid out, or where the property is empty with no fallback, the `var()` stays as given.
 */
export function useResolvedPadding(
  root: RefObject<HTMLElement | null>, padding: Padding, style: CSSProperties | undefined,
): { padding: Padding; style: CSSProperties | undefined } {
  const [resolved, setResolved] = useState<Record<string, string>>({});
  const refs = [padding, ...KEYS.map((key) => style?.[key])].filter((v): v is string => varReference(v as Padding) !== null);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const next: Record<string, string> = {};
    const cs = refs.length > 0 ? getComputedStyle(el) : null;
    for (const ref of refs) {
      const { name, fallback } = varReference(ref)!;
      const value = cs!.getPropertyValue(name).trim() || fallback;
      if (value) next[ref] = value;
    }
    if (!sameValues(resolved, next)) setResolved(next);
  });
  const sub = <T,>(value: T): T => (typeof value === 'string' && resolved[value] !== undefined ? resolved[value] as T : value);
  if (refs.length === 0) return { padding, style };
  const own: CSSProperties = { ...style };
  for (const key of KEYS) if (own[key] !== undefined) own[key] = sub(own[key]) as never;
  return { padding: sub(padding), style: style && own };
}
