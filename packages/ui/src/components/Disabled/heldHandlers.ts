const FOCUS_AND_HOVER = 'Focus|Blur|MouseEnter|MouseLeave|MouseOver|MouseOut|PointerEnter|PointerLeave|PointerOver|PointerOut';
const KEYS = 'KeyDown|KeyUp|KeyPress';
const reachable = (keys: boolean) => new RegExp(`^on(?:${FOCUS_AND_HOVER}${keys ? `|${KEYS}` : ''})(?:Capture)?$`);
const WITH_KEYS = reachable(true);
const WITHOUT_KEYS = reachable(false);

/** Every `on…` handler in `props` that a control held for a reason drops, each mapped to `undefined` to spread over
 *  them: every press, drag, touch, input and menu handler, capture phase included. Its focus and hover handlers stay,
 *  and its key handlers unless `keys: false`, for a control that refuses the caller's keys as well while held. */
export function droppedHeldHandlers(props: object, { keys = true }: { keys?: boolean } = {}): Record<string, undefined> {
  const kept = keys ? WITH_KEYS : WITHOUT_KEYS;
  return Object.fromEntries(Object.keys(props)
    .filter((key) => /^on[A-Z]/.test(key) && !kept.test(key))
    .map((key) => [key, undefined]));
}
