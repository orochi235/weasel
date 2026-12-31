let nextPointerId = 1_000_000_000;

export function replayPointerIds(): (recorded: number) => number {
  const ids = new Map<number, number>();
  return (recorded) => {
    const existing = ids.get(recorded);
    if (existing !== undefined) return existing;
    const id = nextPointerId++;
    ids.set(recorded, id);
    return id;
  };
}
