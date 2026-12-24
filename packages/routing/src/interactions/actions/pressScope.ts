/**
 * What an ongoing action that outlives its press asks again later: the deps and the rule context of the view the
 * press was routed to, as they stand then. A gesture's `onEnd` is handed neither, and the bag its `start` got is
 * the press's.
 */
import type { RuleCtx } from '../../eligibility';
import type { Action } from './action';
import type { ActionDeps, InvocationCtx } from './invoker';

export interface PressScope {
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
