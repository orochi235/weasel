import type { TestHookRefs, WeaselTestHook } from './types';

export function createTestHook(refs: TestHookRefs): WeaselTestHook {
  let resolveReady!: () => void;
  const ready = new Promise<void>((r) => { resolveReady = r; });
  const probes = refs.probes ?? new Map<string, () => unknown>();

  return {
    ready,
    getScene() {
      const s = refs.getScene();
      if (!s) throw new Error('weasel test hook: scene not mounted yet');
      return s.toJSON();
    },
    getSelection() {
      return [...refs.getSelectionIds()];
    },
    getView() {
      return refs.getView();
    },
    getActiveToolId() {
      return refs.getActiveToolId();
    },
    probe<T = unknown>(name: string): T | undefined {
      const fn = probes.get(name);
      return fn ? (fn() as T) : undefined;
    },
    registerProbe<T>(name: string, fn: () => T) {
      // A wrapper of its own, so disposing an earlier registration of the same getter leaves this one.
      const own = (): unknown => fn();
      probes.set(name, own);
      return () => {
        if (probes.get(name) === own) probes.delete(name);
      };
    },
    _markReady() {
      resolveReady();
    },
  };
}
