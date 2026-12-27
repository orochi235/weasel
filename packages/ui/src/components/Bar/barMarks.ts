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
/** Marks the element a bar that folds draws one cell's content in, and moves between its line, its lane, and its menu. */
export const BAR_HOST = 'data-bar-host';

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
  const holds = (el: Element | null): boolean => el === root || (el?.parentElement === root && el.hasAttribute(BAR_LANE));
  const inBar = target instanceof Element && (holds(target) || (target.hasAttribute(BAR_ITEM) && holds(target.parentElement)));
  const part = (node: Node): boolean => node instanceof Element && [BAR_ITEM, BAR_MORE, BAR_LANE, BAR_HOST].some((mark) => node.hasAttribute(mark));
  return inBar && [...record.addedNodes, ...record.removedNodes].every(part);
}
