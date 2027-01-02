/**
 * @weasel-js/routing/internal — the cross-package seams core fills and no
 * consumer should. Not public API: it changes without notice.
 *
 * @packageDocumentation
 */
export type {
  DispatcherViewTarget,
  ViewIdResolver,
} from './interactions/dispatcher/useGestureDispatcher';
export { keySpecKeycaps } from './interactions/actions/actionShortcuts';
export { routedEntries } from './contributions/routedEntries';
export type { EntrySlot, EntrySources } from './contributions/routedEntries';
export { insetOf, pointFromBox } from './viewport/clientToCanvas';
export { landedNestedIn, pressedNestedIn } from './interactions/dispatcher/dispatchCore';
