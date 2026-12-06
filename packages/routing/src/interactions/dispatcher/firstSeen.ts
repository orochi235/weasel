/** Once-only diagnostics' memory of what they already said, bounded: their keys are owner and action ids, which a
 *  host can mint per instance without end. */
export function createFirstSeen(cap = 256): (key: string) => boolean {
  const seen = new Set<string>();
  return (key) => {
    if (seen.has(key)) return false;
    seen.add(key);
    if (seen.size > cap) seen.delete(seen.values().next().value!);
    return true;
  };
}
