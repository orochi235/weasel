/**
 * The two halves of `useStandardActions`, apart from the action list it
 * defaults to, so a canvas that names its own set never loads the kit's.
 */
import { useEffect, useRef } from 'react';
import type { Action, ActionsRegistry } from '@weasel-js/routing';
import { useActionsRegistry, useOptionalActiveToolContext, useOptionalDepRegistry } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { type DepName, type DepSchema } from '@weasel-js/routing';
// Reaches engineDeps.ts so tsup's per-entry dts compiler resolves `DepSchema['selection']`
// here; `tsc --noEmit` happens to pick it up via test files, tsup does not. It MUST be
// `import type` — a bare `import '../depTypes/depSchema'` makes esbuild emit a runtime import that it
// then drops under the package's `sideEffects: false`, warning on every build.
import type {} from '../depTypes/engineDeps';
import { compositeKey, createPart, getOwn } from '@weasel-js/registry';

/** The deps every standard action reads. */
export interface StandardDeps {
  /** Kit selection state — ids of currently selected nodes. */
  selection?: DepSchema['selection'];
  /** What edits act on. Absent: the `selection` dep the registry answers. */
  operands?: DepSchema['operands'];
  /** Current viewport — camera position + scale. */
  view?: DepSchema['view'];
  /** Scene tree — structural reads + undoable mutations. */
  scene?: DepSchema['scene'];
  /** Undo/redo history bound to the current scene. */
  history?: DepSchema['history'];
  /** Currently active tool id + hotkey-hold stack. */
  activeTool?: DepSchema['activeTool'];
}

/**
 * Publish each of `deps` as a live source in the nearest dep registry under
 * its canonical name; the source reads the latest value at invocation time.
 * A key `deps` leaves out reads the source beneath. `activeTool` falls back to
 * the active-tool context first, and `operands` to the registry's `selection`
 * last, whoever sources it. Whenever the scene or the history changes, or is
 * replaced, or the selection or the ids `operands` answers change (heard through
 * its `subscribe` where it has one, else at a render), it tells the registry, so chrome showing an action's `enabled` or `active` state reads it
 * again. A no-op with
 * no registry in scope.
 */
export function useStandardDeps(deps: StandardDeps): void {
  const depsRef = useLatest(deps);
  const activeToolCtx = useOptionalActiveToolContext();
  const activeToolCtxRef = useLatest(activeToolCtx);
  const depReg = useOptionalDepRegistry();

  useEffect(() => {
    if (!depReg) return;
    const unregisters: Array<() => void> = [];
    const keys = ['selection', 'view', 'scene', 'history'] as const;
    for (const key of keys) {
      unregisters.push(
        depReg.register(key as DepName, (below) => (depsRef.current[key] ?? below()) as DepSchema[DepName]),
      );
    }
    unregisters.push(
      depReg.register('operands', (below) =>
        (depsRef.current.operands ?? below() ?? depReg.get('selection')) as DepSchema['operands']),
    );
    unregisters.push(
      depReg.register('activeTool' as DepName, (below) =>
        (depsRef.current.activeTool ?? activeToolCtxRef.current ?? below()) as DepSchema[DepName],
      ),
    );
    return () => { for (const u of unregisters) u(); };
  }, [depReg, depsRef, activeToolCtxRef]);

  const { scene, history } = deps;
  useEffect(() => scene?.subscribe(() => depReg?.changed?.()), [scene, depReg]);
  useEffect(() => history?.subscribe(() => depReg?.changed?.()), [history, depReg]);
  const followOperands = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    if (!depReg) return;
    let current: DepSchema['operands'] | undefined;
    let stop: (() => void) | undefined;
    const follow = () => {
      const next = depReg.get('operands');
      if (next === current) return;
      stop?.();
      current = next;
      stop = next?.subscribe?.(() => depReg.changed?.());
    };
    const unsubscribe = depReg.subscribe?.(follow);
    followOperands.current = follow;
    return () => {
      followOperands.current = undefined;
      unsubscribe?.();
      stop?.();
    };
  }, [depReg]);
  useEffect(() => { followOperands.current?.(); });
  const selected = deps.selection?.current;
  // Operands key on the ids they answer, not the provider: a host may build one inline each render.
  const operandsKey = deps.operands === undefined ? NO_OPERANDS : compositeKey(deps.operands.get());
  useEffect(() => { depReg?.changed?.(); }, [selected, scene, history, operandsKey, depReg]);
}

/** {@link useStandardDeps}'s operands key while the caller gives none: no id list's key, which always has a length. */
const NO_OPERANDS = '-';

/**
 * Kit-standard actions that stay unregistered while another one is
 * registered in the same scope, by any caller, because that one binds the same gesture and does everything
 * this one does: both answering it would act twice. Keyed by the action that
 * yields.
 */
const YIELDS_TO: Readonly<Record<string, string>> = {
  'clipboard.pasteEvent': 'ingest',
};

let nextIdentity = 0;
const identityOf = createPart((_action: Action): number => nextIdentity++);

/** A key for `actions` that changes exactly when {@link useActionSet} re-registers them. */
export function actionSetKeyOf(actions: readonly Action[]): string {
  return actions.map(identityOf).join(' ');
}

/**
 * Register `actions` into the nearest `<ActionsProvider>`, in order, leaving
 * out the ids in `exclude`; a no-op without both an actions and a dep
 * registry in scope. The set is keyed by its actions' identities, so a fresh
 * array of the same actions does not re-register, and an action rebuilt under
 * the same id replaces the one before it.
 */
export function useActionSet(actions: readonly Action[], exclude?: Iterable<string>): void {
  const reg = useActionsRegistry();
  const depReg = useOptionalDepRegistry();
  const actionsRef = useLatest(actions);
  const excluded = exclude ? [...exclude] : [];
  const excludedRef = useLatest(excluded);
  const excludeKey = compositeKey(excluded);
  const actionsKey = actionSetKeyOf(actions);

  useEffect(() => {
    if (!reg || !depReg) return;
    const out = new Set(excludedRef.current);
    const live = actionsRef.current.filter((a) => !out.has(a.id));
    const yielding = new Map<string, Action>();
    for (const a of live) if (getOwn(YIELDS_TO, a.id) !== undefined) yielding.set(a.id, a);
    const unregisters: Array<() => void> = [];
    let stopYielding = () => {};
    try {
      for (const a of live) if (!yielding.has(a.id)) unregisters.push(reg.register(a));
      if (yielding.size > 0) stopYielding = yieldWhileRegistered(reg, [...yielding.values()]);
    } catch (error) {
      // A rejected action throws before React has a cleanup to call: release what went in ahead of it.
      for (const u of unregisters) u();
      throw error;
    }
    return () => {
      stopYielding();
      for (const u of unregisters) u();
    };
  }, [reg, depReg, excludeKey, actionsKey, actionsRef, excludedRef]);
}

/** Whether an id is registered in `reg`'s own scope or one enclosing it, which also answer there; never in a scope
 *  below, which answers only while it is active. A hand-built registry without `reflection` and `outer` answers from
 *  its `list()`. */
function registeredAbove(reg: ActionsRegistry): (id: string) => boolean {
  if (reg.reflection === undefined || reg.outer === undefined) {
    const listed = new Set(reg.list().map((a) => a.id));
    return (id) => listed.has(id);
  }
  return (id) => {
    for (let at: ActionsRegistry | null | undefined = reg; at; at = at.outer) {
      if (at.reflection === undefined) return at.list().some((a) => a.id === id);
      if (at.reflection.has(id)) return true;
    }
    return false;
  };
}

/** Keep each of `yielding` registered exactly while the action it yields to is not, in this scope or one enclosing
 *  it, wherever that one was registered from. Returns the release of every registration it holds. */
function yieldWhileRegistered(reg: ActionsRegistry, yielding: readonly Action[]): () => void {
  const held = new Map<string, () => void>();
  let busy = false;
  let again = false;
  const step = () => {
    const present = registeredAbove(reg);
    for (const a of yielding) {
      const yields = present(getOwn(YIELDS_TO, a.id)!);
      const release = held.get(a.id);
      if (yields && release) {
        held.delete(a.id);
        release();
      } else if (!yields && !release) {
        held.set(a.id, reg.register(a));
      }
    }
  };
  // A registration notifies listeners at once, this one included.
  const sync = () => {
    if (busy) { again = true; return; }
    busy = true;
    try {
      do { again = false; step(); } while (again);
    } finally {
      busy = false;
    }
  };
  sync();
  const unsubscribe = reg.subscribe(sync);
  return () => {
    unsubscribe();
    for (const release of held.values()) release();
    held.clear();
  };
}
