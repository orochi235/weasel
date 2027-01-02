/**
 * The width each pane gets in `room`: the one it wants where there is room for them all, and otherwise no less than
 * its `min`. What the minimums leave goes to the panes `first` names, in that order, each up to what it wants, and
 * is then shared evenly among the rest, in whole pixels.
 */
export function fitPanes(room: number, panes: readonly { want: number; min: number }[], first: readonly number[] = []): number[] {
  const total = panes.reduce((sum, { want }) => sum + want, 0);
  if (total <= room) return panes.map(({ want }) => want);
  const widths = panes.map(({ min }) => min);
  let left = Math.max(0, Math.floor(room - widths.reduce((sum, min) => sum + min, 0)));
  const grow = (i: number, most: number) => {
    const by = Math.max(0, Math.min(most, left, panes[i]!.want - widths[i]!));
    widths[i]! += by;
    left -= by;
  };
  for (const i of first) grow(i, left);
  // Those wanting least first, so what one leaves of its share goes to the others.
  const rest = panes.map((_, i) => i).filter((i) => !first.includes(i))
    .sort((a, b) => (panes[a]!.want - panes[a]!.min) - (panes[b]!.want - panes[b]!.min));
  rest.forEach((i, nth) => grow(i, Math.floor(left / (rest.length - nth))));
  return widths;
}
