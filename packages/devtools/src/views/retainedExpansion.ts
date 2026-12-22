export function retainedExpansion(
  expanded: ReadonlySet<string>,
  records: readonly { seq: number }[],
  extra?: string,
): ReadonlySet<string> {
  if (expanded.size === 0) return expanded;
  const retained = new Set(records.map(({ seq }) => String(seq)));
  if (extra !== undefined) retained.add(extra);
  const next = new Set([...expanded].filter((id) => retained.has(id)));
  return next.size === expanded.size ? expanded : next;
}
