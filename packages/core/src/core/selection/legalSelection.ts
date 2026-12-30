import { useEffect } from 'react';
import type { NodeId } from 'core/scene/types';
import type { SelectionApi } from '@weasel-js/routing';
import { sameList } from '@weasel-js/registry';

/** `ids` as the scene's own selection would hold them (`Scene.selectable`). */
export type Selectable = (ids: readonly NodeId[]) => readonly NodeId[];

const views = new WeakMap<SelectionApi, WeakMap<Selectable, SelectionApi>>();

/** Write `selectable(api.get())` back to `api` when it drops anything: what the scene does to its
 *  own selection when an edit removes, hides or locks a selected node. */
export function settleSelection(api: SelectionApi, selectable: Selectable): void {
  const ids = api.get();
  const kept = selectable(ids);
  if (kept !== ids) api.set([...kept]);
}

/**
 * A view of `api` that reads and writes only what `selectable` keeps, so a selection kept off
 * the scene holds what the scene's own would: no locked, hidden or missing node, and none held
 * by a selected ancestor. `api` itself is untouched and still writes as it did; what it holds
 * past that is not read through the view.
 *
 * One view per `api` and `selectable`, so it is as stable a memo or effect dependency as `api`.
 */
export function legalSelection(api: SelectionApi, selectable: Selectable): SelectionApi {
  let byRule = views.get(api);
  if (!byRule) views.set(api, byRule = new WeakMap());
  const cached = byRule.get(selectable);
  if (cached) return cached;
  const narrow = (ids: readonly NodeId[]) => [...selectable(ids)];
  const settle = (): void => { settleSelection(api, selectable); };
  // Narrowed on every read, since a lock or removal changes what `selectable` keeps under an
  // unchanged `ids`; the last read comes back while it holds the same ids, for identity readers.
  let kept: NodeId[] = [];
  const read = (ids: readonly NodeId[]): NodeId[] => {
    const legal = selectable(ids);
    if (legal === ids) kept = ids as NodeId[];
    else if (!sameList(legal, kept)) kept = [...legal];
    return kept;
  };
  const get = () => read(api.get());
  // A write naming a node `selectable` never keeps would reach `api`'s subscribers before `settle` takes it back.
  const outOfReach = (id: NodeId) => selectable([id]).length === 0;
  const view: SelectionApi = {
    get current() { return get(); },
    get,
    contains: (id) => get().includes(id),
    set: (ids) => api.set(narrow(ids)),
    add(id) {
      if (outOfReach(id)) return;
      api.add(id);
      settle();
    },
    remove: (id) => api.remove(id),
    toggle(id) {
      if (!outOfReach(id)) api.toggle(id);
      else if (api.contains(id)) api.remove(id);
      settle();
    },
    clear: () => api.clear(),
    applyClick(id, modifiers, between, constrain) {
      const intent = outOfReach(id) ? api.intentOf(modifiers) : null;
      if (intent === 'replace' || intent === 'alone') api.set([]);
      else if (intent === 'toggle') { if (api.contains(id)) api.remove(id); }
      else {
        api.applyClick(id, modifiers, between, constrain ? (ids) => selectable(constrain(ids)) : selectable);
        return;
      }
      settle();
    },
    intentOf: (modifiers) => api.intentOf(modifiers),
    adapterMethods: {
      getSelection: () => read(api.adapterMethods.getSelection()),
      setSelection: (ids) => api.adapterMethods.setSelection(narrow(ids)),
    },
  };
  byRule.set(selectable, view);
  return view;
}

/** What {@link useLegalSelection} reads of a scene: its rule and its changes. */
export interface SelectionRules {
  selectable: Selectable;
  subscribe(listener: () => void): () => void;
}

/**
 * `api` kept to `rules` ({@link legalSelection}), and settled back to them on every change
 * `rules` reports ({@link settleSelection}), as the scene drops a node an edit removes, hides or
 * locks from its own selection. `api` itself, unwrapped, without `rules`.
 */
export function useLegalSelection(api: SelectionApi, rules: SelectionRules | undefined): SelectionApi {
  useEffect(() => {
    if (!rules) return undefined;
    const settle = () => { settleSelection(api, rules.selectable); };
    settle();
    return rules.subscribe(settle);
  }, [api, rules]);
  return rules ? legalSelection(api, rules.selectable) : api;
}
