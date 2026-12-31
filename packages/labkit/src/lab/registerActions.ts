import type { Action, ActionsRegistry } from '@weasel-js/routing';

/** Registers every one of `actions` on `registry`, or none: when one fails to register, the ones before it come off
 *  again and the error goes on. Returns the function that takes them all off. */
export function registerActions(
  registry: Pick<ActionsRegistry, 'register'>,
  actions: Iterable<Action>,
): () => void {
  const offs: (() => void)[] = [];
  const off = () => {
    for (const o of offs.splice(0)) o();
  };
  try {
    for (const a of actions) offs.push(registry.register(a));
  } catch (error) {
    off();
    throw error;
  }
  return off;
}
