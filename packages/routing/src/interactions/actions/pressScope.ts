/**
 * What an ongoing action that outlives its press asks again later: the deps and the rule context of the view the
 * press was routed to, as they stand then. A gesture's `onEnd` is handed neither, and the bag its `start` got is
 * the press's.
 */
import type { RuleCtx } from '../../eligibility';
import type { DepRegistry } from './depRegistry';
import type { GestureWhere } from './lastOperation';
import type { Action } from './action';
import type { ActionDeps, InvocationCtx } from './invoker';

/** What the view a press was routed to answers now, for a run that outlives the press or is run again after it. */
export interface PressScope {
  /** Reads one dep there now. */
  dep?: DepRegistry['get'];
  /** The deps `action` runs with there now. */
  depsOf(action: Action): ActionDeps;
  /** The rule context the dispatcher would gate an input there with now; `undefined` where no gate applies. */
  ruleCtx(): RuleCtx | undefined;
}

const SCOPE = Symbol('weasel.pressScope');

type Scoped = InvocationCtx & { [SCOPE]?: PressScope };

/** `ctx`, a `start`'s, answering `scope` to {@link pressScopeOf}, as does any copy spread from it. */
export function withPressScope(ctx: InvocationCtx, scope: PressScope | undefined): InvocationCtx {
  return scope ? { ...ctx, [SCOPE]: scope } as Scoped : ctx;
}

/** The scope of the press that started `ctx`, or `undefined` where no dispatcher routed one. */
export function pressScopeOf(ctx: InvocationCtx): PressScope | undefined {
  return (ctx as Scoped)[SCOPE];
}

/** Where an invocation came from: where its gesture was offered, and the scope of the view that took it. */
export interface InvocationOrigin extends GestureWhere {
  /** `undefined` where no dispatcher routed the press. */
  scope: PressScope | undefined;
  ownerId?: string | null;
  dispatcher?: object;
}

const ORIGIN = Symbol('weasel.invocationOrigin');
const IMMEDIATE_ORIGINS = new WeakMap<ActionDeps, InvocationOrigin>();

export function withOrigin(ctx: InvocationCtx, origin: InvocationOrigin): InvocationCtx {
  return { ...ctx, [ORIGIN]: origin } as InvocationCtx;
}

export function originOf(ctx: InvocationCtx): InvocationOrigin | undefined {
  return (ctx as InvocationCtx & { [ORIGIN]?: InvocationOrigin })[ORIGIN];
}

export function immediateOrigin(deps: ActionDeps): InvocationOrigin | undefined {
  return IMMEDIATE_ORIGINS.get(deps);
}

export function withImmediateOrigin<T>(deps: ActionDeps, origin: InvocationOrigin | undefined, run: () => T): T {
  if (!origin) return run();
  const previous = IMMEDIATE_ORIGINS.get(deps);
  IMMEDIATE_ORIGINS.set(deps, origin);
  try {
    return run();
  } finally {
    if (previous) IMMEDIATE_ORIGINS.set(deps, previous);
    else IMMEDIATE_ORIGINS.delete(deps);
  }
}
