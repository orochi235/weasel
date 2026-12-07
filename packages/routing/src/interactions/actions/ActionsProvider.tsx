/**
 * The React half of the actions registry: the context, the tree node that
 * owns each id → descriptor stack, the providers that mount nodes, and the two
 * hooks. The store contract it implements is in `registry.ts`.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { Action } from './action';
import { checkEnabled } from './actionEnabled';
import { isDev, useLatest } from '@weasel-js/react';
import { createReflectable } from '@weasel-js/registry';
import {
  useOptionalDepRegistry,
  type DepRegistry,
  type DepName,
} from './depRegistry';
import { createActionDeps } from './buildDeps';
import type { ActionDeps, WorldPoint } from './invoker';
import { dynamicActionId, type ActionParamsOf, type InvokeParams } from './actionIds';
import type { ImmediateParams } from '../dispatcher/inputFacts';
import type { Dispatcher } from '../dispatcher/dispatcher';
import { validateActionBindings, validateActionId, validateActionDefaultBinding, type ActionsRegistry, type UiOngoingControl } from './registry';
import { createMenuHost, menuHostView, sameMenuHost, type MenuHost } from '../../menus/menuHost';
import { MenuHostContext } from '../../menus/MenuHostContext';
import { pushOwner, ScopeNode } from './scopeNode';
import { dropKeysOf, holdsKeysNow, takeKeys } from './keyOrder';
import { bindKeeps, keepParams, keepsParams, tuneAction, tunedParams, underFirst, type ActionTuning } from './tuning';
import { overrideActionBindings, resolveBindingOverrides, withoutOwnerChannel, type BindingOverrides, type ResolvedBindingOverrides } from './bindingOverrides';
import { LastOperationKeeper, type LastOperationHost } from './lastOperation';
import { showPreview } from './showPreview';
import { heldActionId, holdingLive } from './holdPreview';
import { eligibleNow } from '../dispatcher/ranking';
import type { History } from '@weasel-js/history';

/** @internal Provided by `<ActionsProvider>`, `<InputScope>` and `<Yoke>`. */
export const ActionsContext = createContext<ActionsRegistry | null>(null);

/** The deps an action is invoked with: its declared `requires`, as the dispatcher builds them. */
function depsFor(a: Action, r: DepRegistry | null): ActionDeps {
  return r ? createActionDeps(a, r) : {};
}

/**
 * One node of the actions tree: the actions registered at it, over its
 * parent's. Each id holds a stack of registrants, newest live, so a displaced
 * registrant is restored when the one above it leaves. Every read the registry
 * answers — `list`, `trigger`, `begin` — starts at the node's leaf.
 */
export class ActionsNode extends ScopeNode<ActionsNode> {
  /** An id releasing its last registrant keeps its place in registration order until the tick ends, so a
   *  release followed at once by a register — what `useAction` does when its action object changes — keeps its slot. */
  private readonly actions = createReflectable<Action>({ name: 'actions', layered: true, holdPlace: true });
  private readonly muted = new Map<string, number>();
  private readonly tunings = new Map<string, ActionTuning[]>();
  private readonly overrides: BindingOverrides[] = [];
  private overrideCache: { version: number; resolved: ResolvedBindingOverrides } | null = null;
  private readonly dispatchers: Dispatcher[] = [];
  private cache: { version: number; leaf: ActionsNode; list: readonly Action[] } | null = null;
  private host: MenuHost | null = null;
  /** Called on `activate`, so a scope's dep and tool nodes move with it. */
  readonly onActivate: (() => void)[] = [];
  /** The tree's last operation, kept at its root. */
  readonly lastOperation: LastOperationKeeper;
  private opHost: LastOperationHost | null = null;
  /** The ids of the holds {@link live} is resolving, so one that holds itself through others ends. */
  private readonly holding = new Set<string>();

  constructor(
    parent: ActionsNode | null,
    descends: boolean,
    private readonly contextDeps: () => DepRegistry | null,
  ) {
    super(parent, descends);
    this.lastOperation = parent ? parent.lastOperation : new LastOperationKeeper(() => this.changed());
    this.actions.subscribe(() => this.changed());
    NODES.set(this.registry, this);
  }

  private resolve(id: string): Action | undefined {
    for (const n of this.chain()) {
      if (n.muted.has(id)) return undefined;
      const a = n.actions.get(id);
      if (a) return this.live(a);
    }
    return undefined;
  }

  /** `a` as it runs from here: tuned, and a hold holding the action live here for its id, or none when that is gone
   *  or holds, through other holds, itself. */
  private live(a: Action): Action | undefined {
    const target = heldActionId(a);
    if (target === undefined) return this.tuned(a);
    if (this.holding.has(a.id)) return cyclicHold(a);
    this.holding.add(a.id);
    try {
      const held = this.resolve(target);
      return held ? this.tuned(holdingLive(a, held)) : undefined;
    } finally {
      this.holding.delete(a.id);
    }
  }

  /** Every tuning for `id` from the root down to here, root first. */
  private tuningsOf(id: string): ActionTuning[] {
    const tunings: ActionTuning[] = [];
    for (const n of this.chain()) {
      const stack = n.tunings.get(id);
      if (stack) tunings.unshift(...stack);
    }
    const session = keepsParams(tunings) ? null : this.lastOperation.sessionTuning(id);
    if (session) tunings.unshift(session);
    return underFirst(tunings);
  }

  /** `a` under every tuning for its id from the root down to here. */
  private tuned(a: Action): Action {
    const tunings = this.tuningsOf(a.id);
    const tuned = withoutOwnerChannel(overrideActionBindings(tunings.length ? tuneAction(a, tunings) : a, this.overridesHere(), a));
    return this.lastOperation.wrap(tuned, this.opHost ??= this.lastOperationHost());
  }

  /** How the last operation reads and reruns what ran in this scope. */
  private lastOperationHost(): LastOperationHost {
    return {
      history: () => (this.deps()?.get('history' as DepName) as History | undefined) ?? null,
      takeSelection: () => this.deps()?.get('selectionSnapshot')?.take() ?? null,
      paramsOf: (id, given) => tunedParams(this.tuningsOf(id), given),
      admits: (id, params) => {
        const a = this.resolve(id);
        if (!a?.invoker) return false;
        const r = this.deps();
        return eligibleNow(a, r?.get('ruleCtx')) && enabledFor(a, depsFor(a, r), params);
      },
      rerun: (id, params) => {
        const a = this.resolve(id);
        if (a?.invoker?.timing !== 'immediate' || !this.opHost?.admits(id, params)) return false;
        return a.invoker.run(depsFor(a, this.deps()), params) !== 'pass';
      },
      keep: (id, params) => keepParams(this.tuningsOf(id), params),
      bindKeep: (id) => bindKeeps(this.tuningsOf(id)),
    };
  }

  /** Every binding override from the root down to here, read into specs. */
  private overridesHere(): ResolvedBindingOverrides {
    const cached = this.overrideCache;
    if (cached && cached.version === this.tree.version) return cached.resolved;
    const maps: BindingOverrides[] = [];
    for (const n of this.chain()) maps.unshift(...n.overrides);
    const resolved = resolveBindingOverrides(maps);
    this.overrideCache = { version: this.tree.version, resolved };
    return resolved;
  }

  private snapshot(): readonly Action[] {
    const leaf = this.start();
    const cached = this.cache;
    if (cached && cached.version === this.tree.version && cached.leaf === leaf) return cached.list;
    const ids = new Set<string>();
    for (const n of leaf.chain()) for (const { key } of n.actions.entries()) ids.add(key);
    const out: Action[] = [];
    for (const id of ids) {
      const a = leaf.resolve(id);
      if (a) out.push(a);
    }
    const list = Object.freeze(out);
    this.cache = { version: this.tree.version, leaf, list };
    return list;
  }

  private deps(): DepRegistry | null {
    for (const n of this.chain()) {
      const r = n.contextDeps();
      if (r) return r;
    }
    return null;
  }

  /** The actions registered at this node itself, live, unmuted and tuned —
   *  none from the scopes below it. */
  ownActions(): readonly Action[] {
    const out: Action[] = [];
    for (const { key, value } of this.actions.entries()) {
      const a = this.muted.has(key) ? undefined : this.live(value);
      if (a) out.push(a);
    }
    return out;
  }

  /** The deps `a` is invoked with from here: the active scope's, which is
   *  what `trigger` and `begin` run it with. */
  depsOf(a: Action): ActionDeps {
    return depsFor(a, this.start().deps());
  }

  /** Whether `a`'s `eligible` rule lets it run in the active scope now, read through its `ruleCtx` dep. */
  eligibleNow(a: Action): boolean {
    return eligibleNow(a, this.start().deps()?.get('ruleCtx'));
  }

  /** This scope's view of its tree's menu host, made by the root on first ask: the tree's menus, with rows that
   *  resolve and run against this scope's active node, as its registry's `trigger` does. */
  menuHost(): MenuHost {
    if (this.host) return this.host;
    const src = {
      actions: () => this.registry.list(),
      depsFor: (a: Action) => this.depsOf(a),
      eligible: (a: Action) => this.eligibleNow(a),
      trigger: (id: string, params?: Record<string, unknown>) => this.registry.trigger(dynamicActionId(id), params),
      activeTool: () => this.start().deps()?.get('activeTool')?.active ?? null,
    };
    const root = [...this.chain()].at(-1)!;
    return this.host = root === this ? createMenuHost(src) : menuHostView(root.menuHost(), src)!;
  }

  /** The menu host scopes under `outer` take: `outer` itself when it is another host's, this scope's view of its tree's otherwise. */
  menuHostUnder(outer: MenuHost | null): MenuHost {
    const own = this.menuHost();
    return outer && !sameMenuHost(outer, own) ? outer : own;
  }

  private dispatcher(): Dispatcher | null {
    for (const n of this.chain()) {
      const d = n.dispatchers.at(-1);
      if (d) return d;
    }
    return null;
  }

  override mount(): () => void {
    const leave = super.mount();
    return () => {
      dropKeysOf(this);
      if (this.opHost) this.lastOperation.hostLeft(this.opHost);
      leave();
    };
  }

  override activate(opts?: { keys?: boolean }): void {
    if (opts?.keys !== false) takeKeys(this);
    super.activate();
    for (const f of this.onActivate) f();
  }

  readonly registry: ActionsRegistry = {
    register: (action: Action) => {
      validateActionId(action.id);
      validateActionDefaultBinding(action);
      return this.actions.push(action.id, action);
    },
    unregister: (id: string) => {
      this.actions.delete(id);
    },
    mute: (id: string) => {
      this.muted.set(id, (this.muted.get(id) ?? 0) + 1);
      this.changed();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        const held = this.muted.get(id);
        if (held === undefined) return;
        if (held > 1) this.muted.set(id, held - 1);
        else this.muted.delete(id);
        this.changed();
      };
    },
    tune: (id: string, tuning: ActionTuning) => {
      if (tuning.bindings) validateActionBindings(id, tuning.bindings, 'tuning binding');
      let stack = this.tunings.get(id);
      if (!stack) this.tunings.set(id, (stack = []));
      const release = pushOwner(stack, tuning);
      this.changed();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        release();
        if (stack.length === 0) this.tunings.delete(id);
        this.changed();
      };
    },
    paramsOf: <Id extends string>(id: Id, given?: Partial<ActionParamsOf<Id>>) =>
      tunedParams(this.start().tuningsOf(id), given) as Partial<ActionParamsOf<Id>>,
    overrideBindings: (overrides: BindingOverrides) => {
      const release = pushOwner(this.overrides, overrides);
      this.changed();
      let released = false;
      return () => {
        if (released) return;
        released = true;
        release();
        this.changed();
      };
    },
    bindingOverrides: () => this.start().overridesHere(),
    list: () => this.snapshot(),
    trigger: <Id extends string>(id: Id, given?: InvokeParams<Id>) => {
      const params = given as Record<string, unknown> | undefined;
      const leaf = this.start();
      const a = leaf.resolve(id);
      if (!a?.invoker || a.invoker.timing !== 'immediate' || !leaf.eligibleNow(a)) return false;
      const deps = leaf.depsOf(a);
      if (!enabledFor(a, deps, params)) return false;
      try {
        if (a.invoker.run(deps, params) === 'pass') return false;
      } catch (err) {
        console.error(`weasel ActionsRegistry: action "${id}" threw`, err);
        return false;
      }
      return true;
    },
    preview: <Id extends string>(id: Id, given?: InvokeParams<Id>) => {
      const params = given as Record<string, unknown> | undefined;
      const leaf = this.start();
      const a = leaf.resolve(id);
      return showPreview(a && leaf.eligibleNow(a) ? a : undefined, (it) => leaf.depsOf(it), params, pointOf(params), viewOf(params));
    },
    subscribe: (listener: () => void) => this.tree.listeners.subscribe(listener),
    setDispatcher: (d: Dispatcher | null) => pushOwner(this.dispatchers, d),
    begin: <Id extends string>(id: Id, params?: InvokeParams<Id>) => {
      const leaf = this.start();
      const a = leaf.resolve(id);
      const disp = leaf.dispatcher();
      if (!a || !disp || !leaf.eligibleNow(a)) return null;
      const given = params as Record<string, unknown> | undefined;
      const deps = leaf.depsOf(a);
      if (!enabledFor(a, deps, given)) return null;
      return disp.beginUiOngoing(id, deps, given, a) as UiOngoingControl<InvokeParams<Id>> | null;
    },
    activate: (opts?: { keys?: boolean }) => this.activate(opts),
    isActive: () => this.isActive(),
    holdsKeys: () => holdsKeysNow(this),
    dropKeys: () => dropKeysOf(this),
    reflection: this.actions.reflection,
    outer: this.parent?.registry ?? null,
  };
}

/** The world point a trigger's params carry, if any. */
function pointOf(params: Record<string, unknown> | undefined): WorldPoint | undefined {
  return (params as ImmediateParams | undefined)?.world;
}

/** The view a trigger's params name, if any. */
function viewOf(params: Record<string, unknown> | undefined): string | null | undefined {
  return (params as ImmediateParams | undefined)?.viewId;
}

/** Whether `a`'s `enabled` allows a run with `params`, at the point and in the view they carry, as the dispatcher asks it. */
function enabledFor(a: Action, deps: ActionDeps, params: Record<string, unknown> | undefined): boolean {
  return checkEnabled(a, deps, pointOf(params), params, viewOf(params)).enabled;
}

const NODES = new WeakMap<ActionsRegistry, ActionsNode>();

const warnedCycles = new WeakSet<Action>();

/** A hold that holds itself through other holds resolves as absent, warned of once per descriptor in dev. */
function cyclicHold(a: Action): undefined {
  if (IS_DEV && !warnedCycles.has(a)) {
    warnedCycles.add(a);
    console.warn(`weasel ActionsRegistry: the hold "${a.id}" holds itself through other holds, so it resolves as absent.`);
  }
  return undefined;
}

/** The tree node behind `registry`, when it is one of ours. */
export function actionsNodeOf(registry: ActionsRegistry | null): ActionsNode | null {
  return registry ? (NODES.get(registry) ?? null) : null;
}

/**
 * Mounts a root `ActionsRegistry` for its lifetime. Children call
 * `useActionsRegistry()` or `useAction()` to participate. Mounts no input
 * listener of its own — the gesture dispatcher owns input.
 */
export function ActionsProvider({ children }: { children: ReactNode }): ReactElement {
  // `trigger` consults the dep registry in scope, so actions can be fired
  // imperatively from ActionBar / palette callers.
  const depReg = useOptionalDepRegistry();
  const depRegRef = useLatest<DepRegistry | null>(depReg);
  const node = useMemo(() => new ActionsNode(null, true, () => depRegRef.current), [depRegRef]);
  useEffect(() => node.mount(), [node]);
  return (
    <ActionsContext.Provider value={node.registry}>
      <MenuHostContext.Provider value={node.menuHost()}>{children}</MenuHostContext.Provider>
    </ActionsContext.Provider>
  );
}

const IS_DEV = isDev();

/**
 * Returns the `ActionsRegistry` in scope, or `null` when there is none.
 */
export function useActionsRegistry(): ActionsRegistry | null {
  return useContext(ActionsContext);
}

/**
 * Register an `Action` for the lifetime of the calling component. No-op (with
 * a dev-only warning) when no `ActionsProvider` is in scope. Re-registers on
 * `action` reference change (consumers should memoize stable identities to
 * avoid churn).
 */
export function useAction(action: Action): void {
  const reg = useActionsRegistry();
  useEffect(() => {
    if (!reg) {
      if (IS_DEV) {
        console.warn(
          `useAction("${action.id}"): no <ActionsProvider> is in scope, so the action was not registered and its bindings will never fire.`,
        );
      }
      return;
    }
    return reg.register(action);
  }, [reg, action]);
}
