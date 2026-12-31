/** Reading where a run's params say it happens. */
import type { ImmediateParams } from '../dispatcher/surface/inputFacts';
import type { WorldPoint } from './invoker';

/** The world point a trigger's params carry, if any. */
export function pointOf(params: Record<string, unknown> | undefined): WorldPoint | undefined {
  return (params as ImmediateParams | undefined)?.world;
}

/** The view a trigger's params name, if any. */
export function viewOf(params: Record<string, unknown> | undefined): string | null | undefined {
  return (params as ImmediateParams | undefined)?.viewId;
}
