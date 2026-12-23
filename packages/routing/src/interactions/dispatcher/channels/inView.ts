import type { DispatchCore } from '../dispatchCore';

/** Run `fn` routed to the view `id`, leaving the routed view as it was. */
export function inView<T>(core: Pick<DispatchCore, 'routedView' | 'setRoutedView'>, id: string | null, fn: () => T): T {
  const routed = core.routedView();
  core.setRoutedView(id);
  try {
    return fn();
  } finally {
    core.setRoutedView(routed);
  }
}
