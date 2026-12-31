/**
 * `ModifierState` is declared in `@weasel-js/routing`, which is typed in it
 * throughout — the dispatcher, the invoker and the eligibility rules all read
 * one. Re-exported here so core's own call sites are unchanged.
 */
import type { ModifierState } from '@weasel-js/routing';

/** The modifier keys held now, and when they change. */
export interface HeldModifiers {
  /** The same object until a modifier changes. */
  get(): ModifierState;
  /** Called after a modifier goes down or up. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}
