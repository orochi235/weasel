import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactElement,
  type ReactNode,
} from 'react';
import { isDev, useLatest } from '@weasel-js/react';
import { MenuHostContext } from '../../menus/MenuHostContext';
import type { Action } from './action';
import { ActionsNode } from './actionsNode';
import { useOptionalDepRegistry, type DepRegistry } from './depRegistry';
import type { ActionsRegistry } from './registry';

export { ActionsNode, actionsNodeOf } from './actionsNode';

/** @internal Provided by `<ActionsProvider>`, `<InputScope>` and `<Yoke>`. */
export const ActionsContext = createContext<ActionsRegistry | null>(null);

/**
 * Mounts a root `ActionsRegistry` for its lifetime. Children call
 * `useActionsRegistry()` or `useAction()` to participate. Mounts no input
 * listener of its own — the gesture dispatcher owns input.
 */
export function ActionsProvider({ children }: { children: ReactNode }): ReactElement {
  return <ActionsScope isolate>{children}</ActionsScope>;
}

/** Hands down the actions registry and menu host in scope, or a root's of its own under `isolate` and where no
 *  registry is in scope. Its tree is the same element either way, so switching never remounts `children`. */
export function ActionsScope({ children, isolate = false }: { children: ReactNode; isolate?: boolean }): ReactElement {
  const outer = useContext(ActionsContext);
  const outerMenus = useContext(MenuHostContext);
  // `trigger` consults the dep registry in scope, so actions can be fired
  // imperatively from ActionBar / palette callers.
  const depReg = useOptionalDepRegistry();
  const depRegRef = useLatest<DepRegistry | null>(depReg);
  const node = useMemo(() => new ActionsNode(null, true, () => depRegRef.current), [depRegRef]);
  const owns = isolate || outer === null;
  const publishedDeps = useRef(depReg);
  useLayoutEffect(() => {
    if (publishedDeps.current === depReg) return;
    publishedDeps.current = depReg;
    if (owns) node.changed();
  }, [depReg, node, owns]);
  useEffect(() => (owns ? node.mount() : undefined), [node, owns]);
  return (
    <ActionsContext.Provider value={owns ? node.registry : outer}>
      <MenuHostContext.Provider value={owns ? node.menuHost() : outerMenus}>{children}</MenuHostContext.Provider>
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
