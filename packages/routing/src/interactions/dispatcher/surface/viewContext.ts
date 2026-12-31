import { getOwn } from '@weasel-js/registry';
import type { DepName, DepSchema } from '../../../index';
import type { DepRegistry } from '../../actions/depRegistry';
import type { DispatcherContext } from '../contract/dispatcherApi';
import type { DispatcherViewTarget } from '../contract/gestureDispatcherOptions';

/** The dispatch context for a surface, with its live view-specific deps and rules. */
export function contextForView(
  base: () => DispatcherContext,
  target: () => DispatcherViewTarget,
  canvas: HTMLElement | null,
  toLocal: DispatcherContext['toLocal'],
): DispatcherContext {
  return {
    ...base(),
    depRegistry: withViewDeps(() => base().depRegistry, () => target().deps?.(), canvas),
    getRuleCtx: () => target().getRuleCtx?.(),
    viewId: target().id,
    ...(toLocal ? { toLocal } : {}),
  };
}

/**
 * The dispatch surface and the routed view's live deps, over the shared registry.
 */
function withViewDeps(
  base: () => DepRegistry,
  overlay: () => Partial<DepSchema> | undefined,
  canvas: HTMLElement | null = null,
): DepRegistry {
  return {
    register: (name, source, options) => base().register(name, source, options),
    get: <K extends DepName>(name: K): DepSchema[K] | undefined => {
      if (name === 'inputSurface' && canvas) return canvas as DepSchema[K];
      const own = getOwn(overlay(), name);
      if (own !== undefined) return own as DepSchema[K];
      return base().get(name);
    },
  };
}
