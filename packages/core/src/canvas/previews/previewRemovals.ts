/** Whether a node or any of its containers is removed by the current previews. */
export function previewRemovedWithParent(
  removedIds: ReadonlySet<string>,
  parentOf: (id: string) => string | null | undefined,
): (id: string) => boolean {
  const gone = new Map<string, boolean>();
  const removed = (id: string): boolean => {
    if (removedIds.size === 0) return false;
    const known = gone.get(id);
    if (known !== undefined) return known;
    gone.set(id, false);
    const parent = parentOf(id);
    const answer = removedIds.has(id) || (parent != null && removed(parent));
    gone.set(id, answer);
    return answer;
  };
  return removed;
}
