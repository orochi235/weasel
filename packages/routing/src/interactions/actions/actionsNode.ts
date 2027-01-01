import type { Action } from './action';
import { isDev } from '@weasel-js/react';
import { createClaims, createHolds, createReflectable } from '@weasel-js/registry';
import type { DepRegistry } from './depNode';
import type { ActionDeps } from './invoker';
import { dynamicActionId, type ActionParamsOf, type InvokeParams } from './actionIds';
import type { ResolvedUiStart } from '../dispatcher/surface/uiOngoing';
import type { Dispatcher, UiOngoingStart } from '../dispatcher/dispatcher';
import { validateActionBindings, validateActionId, validateActionDefaultBinding, type ActionsRegistry, type UiOngoingControl } from './registry';
import { createMenuHost, menuHostView, sameMenuHost, type MenuHost } from '../../menus/menuHost';
import { ScopeNode } from './scopeNode';
import { dropKeysOf, holdsKeysNow, takeKeys } from './keyOrder';
import { keepsParams, tuneAction, tunedParams, underFirst, type ActionTuning } from './tuning';
import { overrideActionBindings, resolveBindingOverrides, withoutOwnerChannel, type BindingOverrides, type ResolvedBindingOverrides } from './bindingOverrides';
import { LastOperationKeeper, type LastOperationHost } from './lastOperation';
import { showPreview } from './showPreview';
import { heldActionId, holdingLive } from './holdPreview';
import { eligibleNow } from '../dispatcher/routes/ranking';
import { createScopeOperationHost, depsFor } from './scopeOperationHost';
import type { ActionEnabledResult } from './actionEnabled';
import { eligibleViewFor, enabledFor, withRunParams } from './runGates';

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
  private readonly muted = createHolds<string>(() => {
    this.changed();
    return () => this.changed();
  });
  private readonly tunings = createReflectable<ActionTuning>({ layered: true });
  private readonly overrides = createClaims<BindingOverrides>();
  private overrideCache: { version: number; resolved: ResolvedBindingOverrides } | null = null;
  private readonly dispatchers = createClaims<Dispatcher>();
  private cache: { version: number; leaf: ActionsNode; list: readonly Action[] } | null = null;
  private host: MenuHost | null = null;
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
    for (const store of [this.actions, this.tunings, this.overrides, this.dispatchers]) store.subscribe(() => this.changed());
    NODES.set(this.registry, this);
  }

  private resolve(id: string): Action | undefined {
    const a = this.registrant(id);
    return a && this.live(a);
  }

  /** The descriptor live for `id` here as it was registered, before any tuning or wrapping. */
  private registrant(id: string): Action | undefined {
    for (const n of this.chain()) {
      if (n.muted.has(id)) return undefined;
      const a = n.actions.get(id);
      if (a) return a;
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
      if (!held) return undefined;
      return this.tuned(holdingLive(a, held, {
        resolve: () => this.resolve(target),
        scopeFor: () => ({ depsOf: (it) => depsFor(it, this.deps()), ruleCtx: () => this.deps()?.get('ruleCtx')?.() }),
      }));
    } finally {
      this.holding.delete(a.id);
    }
  }

  /** Every tuning for `id` from the root down to here, root first. */
  private tuningsOf(id: string): ActionTuning[] {
    const tunings: ActionTuning[] = [];
    for (const n of this.chain()) tunings.unshift(...n.tunings.stack(id).map((t) => t.value));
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

  /** Rerun the descriptor from this node with the active scope's deps. */
  private lastOperationHost(): LastOperationHost {
    return createScopeOperationHost({
      deps: () => this.start().deps(),
      resolve: (id) => this.resolve(id),
      registrant: (id) => this.registrant(id),
      tuningsOf: (id) => this.tuningsOf(id),
    });
  }

  /** Every binding override from the root down to here, read into specs. */
  private overridesHere(): ResolvedBindingOverrides {
    const cached = this.overrideCache;
    if (cached && cached.version === this.tree.version) return cached.resolved;
    const maps: BindingOverrides[] = [];
    for (const n of this.chain()) maps.unshift(...n.overrides.all());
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

  /** Whether `a`'s `eligible` rule lets it run in the active scope now, in the view `viewId` where given, read through
   *  its `ruleCtx` dep. */
  eligibleNow(a: Action, viewId?: string | null): boolean {
    return eligibleNow(a, this.start().deps()?.get('ruleCtx'), viewId);
  }

  /** The active scope's node, which `trigger` and `begin` run from. */
  target(): object {
    return this.start();
  }

  /** Hear that the deps the active scope answers may have changed: its dep registry's notices, which follow it to
   *  another registry when another scope turns active, and the tree's own changes, that turning included. */
  subscribe(listener: () => void): () => void {
    let deps = this.start().deps();
    let offDeps = deps?.subscribe?.(listener);
    const offTree = this.tree.listeners.subscribe(() => {
      const now = this.start().deps();
      if (now !== deps) {
        offDeps?.();
        deps = now;
        offDeps = deps?.subscribe?.(listener);
      }
      listener();
    });
    return () => {
      offTree();
      offDeps?.();
    };
  }

  /** This scope's view of its tree's menu host, made by the root on first ask: the tree's menus, with rows that
   *  resolve and run against this scope's active node, as its registry's `trigger` does. */
  menuHost(): MenuHost {
    if (this.host) return this.host;
    const src = {
      actions: () => this.registry.list(),
      depsFor: (a: Action) => this.depsOf(a),
      runState: (a: Action, params?: Readonly<Record<string, unknown>>) => this.runState(a, params),
      trigger: (id: string, params?: Record<string, unknown>) => this.registry.trigger(dynamicActionId(id), params),
      begin: (id: string, params?: Record<string, unknown>) => this.registry.begin(dynamicActionId(id), params),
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
      const d = n.dispatchers.current();
      if (d) return d;
    }
    return null;
  }

  runState(action: Action, params?: Readonly<Record<string, unknown>>): ActionEnabledResult & { ineligible?: true } {
    try {
      return withRunParams(action, params, (resolved) => this.start().readRun(action, resolved).state);
    } catch (err) {
      console.error(`weasel ActionsRegistry: action "${action.id}" threw during admission`, err);
      return { enabled: false };
    }
  }

  private readRun(action: Action, params?: Readonly<Record<string, unknown>>, preview = false): {
    state: ActionEnabledResult & { ineligible?: true };
    deps?: ActionDeps;
    dispatcher?: Dispatcher | null;
  } {
    if (!this.eligibleNow(action, eligibleViewFor(action, params))) return { state: { enabled: false, ineligible: true } };
    const dispatcher = !preview && action.invoker?.timing === 'ongoing' ? this.dispatcher() : undefined;
    if (dispatcher === null) return { state: { enabled: false } };
    const deps = this.depsOf(action);
    return { state: enabledFor(action, deps, params), deps, dispatcher };
  }

  private admission(id: string, params: Record<string, unknown> | undefined): (ResolvedUiStart & { dispatcher: Dispatcher }) | null {
    const leaf = this.start();
    try {
      const action = leaf.resolve(id);
      if (action?.invoker?.timing !== 'ongoing') return null;
      return withRunParams(action, params, (resolved) => {
        const { state, deps, dispatcher } = leaf.readRun(action, resolved);
        return state.enabled && deps && dispatcher ? { action, deps, dispatcher, params: resolved } : null;
      });
    } catch (err) {
      console.error(`weasel ActionsRegistry: action "${id}" threw during admission`, err);
      return null;
    }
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
    mute: (id: string) => this.muted.hold(id),
    tune: (id: string, tuning: ActionTuning) => {
      if (tuning.bindings) validateActionBindings(id, tuning.bindings, 'tuning binding');
      return this.tunings.push(id, tuning);
    },
    paramsOf: <Id extends string>(id: Id, given?: Partial<ActionParamsOf<Id>>) =>
      tunedParams(this.start().tuningsOf(id), given) as Partial<ActionParamsOf<Id>>,
    overrideBindings: (overrides: BindingOverrides) => this.overrides.claim(overrides).release,
    bindingOverrides: () => this.start().overridesHere(),
    list: () => this.snapshot(),
    trigger: <Id extends string>(id: Id, given?: InvokeParams<Id>) => {
      const params = given as Record<string, unknown> | undefined;
      const leaf = this.start();
      try {
        const a = leaf.resolve(id);
        const invoker = a?.invoker;
        if (!a || invoker?.timing !== 'immediate') return false;
        return withRunParams(a, params, (resolved) => {
          const { state, deps } = leaf.readRun(a, resolved);
          return state.enabled && deps !== undefined && invoker.run(deps, resolved) !== 'pass';
        });
      } catch (err) {
        console.error(`weasel ActionsRegistry: action "${id}" threw`, err);
        return false;
      }
    },
    preview: <Id extends string>(id: Id, given?: InvokeParams<Id>) => {
      const params = given as Record<string, unknown> | undefined;
      const leaf = this.start();
      try {
        const action = leaf.resolve(id);
        if (!action?.preview) return () => {};
        return withRunParams(action, params, (resolved) => showPreview(action, () => {
          const { state, deps } = leaf.readRun(action, resolved, true);
          return state.enabled ? deps ?? null : null;
        }, resolved));
      } catch (err) {
        console.error(`weasel ActionsRegistry: preview of "${id}" threw`, err);
        return () => {};
      }
    },
    subscribe: (listener: () => void) => this.tree.listeners.subscribe(listener),
    setDispatcher: (d: Dispatcher | null) => (d ? this.dispatchers.claim(d).release : () => {}),
    begin: <Id extends string>(id: Id, params?: InvokeParams<Id>) => {
      const given = params as Record<string, unknown> | undefined;
      const first = this.admission(id, given);
      if (!first) return null;
      let moved = false;
      // Resolved afresh once the action's prior handle has committed, against what that commit left.
      const admit = (): UiOngoingStart | null => {
        const now = this.admission(id, given);
        moved = now !== null && now.dispatcher !== first.dispatcher;
        return moved ? null : now;
      };
      const control = first.dispatcher.beginUiOngoing(id, first.deps, given, first.action, admit);
      // That commit made another scope the active one, whose dispatcher runs the edit.
      if (moved) return this.registry.begin(id, params);
      return control as UiOngoingControl<InvokeParams<Id>> | null;
    },
    activate: (opts?: { keys?: boolean }) => this.activate(opts),
    isActive: () => this.isActive(),
    holdsKeys: () => holdsKeysNow(this),
    dropKeys: () => dropKeysOf(this),
    reflection: this.actions.reflection,
    outer: this.parent?.registry ?? null,
  };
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

const IS_DEV = isDev();
