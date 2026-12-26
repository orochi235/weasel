/** Marks a bar's child as one of its items, by key, for the bar to measure. */
export const BAR_ITEM = 'data-bar-item';
/** Marks an item that only takes up slack, which has no length of its own. */
export const BAR_SPACER = 'data-bar-spacer';
/** Marks the bar's child that opens what did not fit. */
export const BAR_MORE = 'data-bar-more';
/** Marks the bar's name at the start of its line, which takes room from its items. */
export const BAR_LEAD = 'data-bar-lead';
/** Marks the bar's child that holds items off its line, out of sight, to be measured. */
export const BAR_LANE = 'data-bar-lane';

/**
 * Whether `record` only moves a bar's items about inside it, between its line and its lane, adds or takes away its
 * lane or More button, or changes what the More button holds, whose menu draws elsewhere: no item on the line or in the
 * lane changes length for it. `root` is the bar's element.
 */
export function foldMoved(record: MutationRecord, root: Element | null): boolean {
  if (root === null) return false;
  const target = record.target;
  const more = target instanceof Element ? target.closest(`[${BAR_MORE}]`) : target.parentElement?.closest(`[${BAR_MORE}]`);
  if (more != null && more.parentElement === root) return true;
  if (record.type !== 'childList') return false;
  const inBar = target === root || (target instanceof Element && target.parentElement === root && target.hasAttribute(BAR_LANE));
  const part = (node: Node): boolean => node instanceof Element && (node.hasAttribute(BAR_ITEM) || node.hasAttribute(BAR_MORE) || node.hasAttribute(BAR_LANE));
  return inBar && [...record.addedNodes, ...record.removedNodes].every(part);
}
