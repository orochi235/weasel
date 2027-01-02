import { OUT_OF_SCOPE_ALPHA, type NodeScope } from '@weasel-js/modes';
import { createEmitter } from '@weasel-js/registry';
import { reachableInGroup, type EnteredGroupApi } from 'canvas/deps/enteredGroup';
import type { Scene } from 'core/scene/types';

/**
 * The entered group as a scope: everything outside its subtree dims and stops taking hits, and
 * so does the group itself, whose empty box is empty canvas while it is entered. With nothing
 * entered, consumed descendants still dim and stop taking hits. Compose `alphaFor` into `<SceneCanvas alphaFor>` and the
 * scope into `redrawOn` to show it.
 */
export function createEnteredGroupScope(opts: {
  entered: EnteredGroupApi;
  scene: Pick<Scene<unknown, string, unknown>, 'ancestorsOf' | 'get' | 'getVersion' | 'subscribe'>;
  /** Alpha for a node outside the entered group. Default `OUT_OF_SCOPE_ALPHA`. */
  dimAlpha?: number;
}): NodeScope {
  const { entered, scene } = opts;
  const dim = opts.dimAlpha ?? OUT_OF_SCOPE_ALPHA;
  const listeners = createEmitter();
  let version = 0;
  let seen = entered.get();
  let sceneVersion = scene.getVersion();
  let stop: (() => void) | null = null;
  const versionNow = (): number => {
    const group = entered.get();
    const nextSceneVersion = scene.getVersion();
    if (group !== seen || sceneVersion !== nextSceneVersion) version++;
    seen = group;
    sceneVersion = nextSceneVersion;
    return version;
  };

  return {
    alphaFor: (id) => {
      const group = entered.get();
      return id === group || reachableInGroup(scene, group, id) ? 1 : dim;
    },
    isPointerInteractive: (id) => reachableInGroup(scene, entered.get(), id),
    getVersion: versionNow,
    subscribe(fn) {
      if (stop === null) {
        let announced = versionNow();
        const changed = () => {
          const next = versionNow();
          if (next === announced) return;
          announced = next;
          listeners.emit();
        };
        const offEntered = entered.subscribe(changed);
        const offScene = scene.subscribe(changed);
        stop = () => { offEntered(); offScene(); };
      }
      const off = listeners.subscribe(fn);
      return () => {
        off();
        if (listeners.size === 0) { stop?.(); stop = null; }
      };
    },
  };
}
