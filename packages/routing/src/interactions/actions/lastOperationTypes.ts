import type { History } from '@weasel-js/history';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import type { Action, Carried } from './action';
import type { InvocationOrigin, PressScope } from './pressScope';
import type { ActionTuning } from './tuning';

/** One operation that can still be adjusted. */
export interface LastOperation {
  id: string;
  /** Identifies one run, including all adjustments to it. */
  runId?: number;
  /** What a panel titles it: the form's name, else the action's label. */
  label: string;
  /** The action's `params` form. */
  schema: PrefGroup;
  /** What it ran with, one value per leaf of `schema`, by the leaf's path. */
  values: Readonly<Record<string, unknown>>;
}

/** The last operation of one actions tree, and the two things to do with it. */
export interface LastOperationStore {
  /** The operation, or `null` once anything else reached the history, or it was dismissed. */
  get(): LastOperation | null;
  subscribe(listener: () => void): () => void;
  /**
   * Undo the operation's entry, put back the selection it ran on, and run it again with `patch` laid over its
   * values (a gesture is replayed by its handle), keeping the entry that makes in place of the old one: the
   * history, or the journal open on it, still holds one entry for it. Each tuning that keeps the action's params
   * is handed the leaves `patch` sets, nested (`ActionTuning.keep`), so a value the panel did not touch is not
   * written over a newer one; for an action none keeps, the merged values become its params for the rest of the
   * session, over the tunings marked `under` and under every other. Returns whether it ran.
   */
  adjust(patch: Readonly<Record<string, unknown>>): boolean;
  /** Forget the operation; the scene and the history stay as they are. */
  dismiss(): void;
}

/** Every selection a host holds, captured: calling what `take` returns puts all of it back. */
export interface SelectionSnapshotDep {
  take(): () => void;
}

/** Where a gesture was offered, as the dispatcher's `enabled` gate read it at the press. */
export interface GestureWhere {
  at: { x: number; y: number } | undefined;
  carried: Carried | undefined;
  viewId: string | null | undefined;
  /** The scope of the view it was offered in, asked again when the operation reruns. */
  scope?: PressScope | undefined;
}

/** What the store reads from the scope an operation ran in. */
export interface LastOperationHost {
  history(origin?: InvocationOrigin): History | null;
  takeSelection(origin?: InvocationOrigin): (() => void) | null;
  /** The params a run of `id` handed `given` starts with: every tuning's, `given` laid over them. */
  paramsOf(id: string, given: Record<string, unknown> | undefined): Record<string, unknown>;
  /** Run the action live for `id` here with `params`, as `trigger` would, and say whether it ran: false when none
   *  is registered, its `eligible` rule or `enabled` refuses, or it passes. */
  rerun(id: string, params: Record<string, unknown>, origin?: InvocationOrigin): boolean;
  /** Whether the action live for `id` here would run with `params`: one is registered, and neither its `eligible`
   *  rule nor `enabled` refuses, asked at `where` a gesture was offered, else at the point `params` carry. */
  admits(id: string, params: Record<string, unknown>, where?: GestureWhere): boolean;
  /** The descriptor live for `id` here as it was registered, whose identity is its registration: a tuning leaves it,
   *  and an action registered in its place is another. */
  registered(id: string): Action | undefined;
  /** Hand `params`, which a panel change made `id`'s for the session, to each tuning of `id` that keeps them unbound
   *  to a run, and say whether any did. */
  keep(id: string, params: Readonly<Record<string, unknown>>, tunings?: readonly ActionTuning[]): boolean;
  /** The keeps `id`'s tunings bind for the run being held now (`ActionTuning.bindKeep`), as one call; `null` where
   *  none binds. */
  bindKeep(id: string, tunings?: readonly ActionTuning[]): ((params: Readonly<Record<string, unknown>>) => void) | null;
}

