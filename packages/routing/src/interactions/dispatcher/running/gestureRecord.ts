/** What one gesture carries of its own, in its slot exactly as long as its handle is. */
import type { DragSample, DragWatch } from '../../actions/invoker';
import type { GestureFacts } from './gestureFacts';
import type { KeymapRouted } from '../routes/keymapRoute';
import type { InputEvent } from '../routes/matcher';

/** One gesture. A callback may open another in the same slot, so whether a gesture is still the one in flight is asked
 *  of its record (`InFlightGestures.recordOf`), never of its id. */
export interface GestureRecord {
  readonly facts: GestureFacts;
  /** What a hand-off needs of a pointer drag; any other gesture has none. */
  readonly drag?: OpenedDrag;
}

/** A pointer drag's press, its action, and the actions that handed it off. */
export interface OpenedDrag {
  readonly event: InputEvent;
  readonly action: string;
  readonly passed: ReadonlySet<string>;
  /** The keymap pass the press was routed under and the keymap it reached, which a hand-off ranks the press under
   *  again, even once that keymap has closed. */
  readonly routed: KeymapRouted;
}

/** What a drag's taker goes on with: every action it is not to go back to, and the trail drawn so far. */
export interface PassedOn {
  readonly passed: ReadonlySet<string>;
  readonly trail: readonly DragSample[];
  /** The passing action's watch on the drag, which the taker's may go on from. */
  readonly watch?: DragWatch | undefined;
}
