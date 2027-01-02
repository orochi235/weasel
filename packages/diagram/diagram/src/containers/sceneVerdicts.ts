import type { AnyScene } from '@weasel-js/core';
import { createPart } from '@weasel-js/registry';

/** A yes-or-no answer per scene and key, judged once for each version of the scene. */
export function sceneVerdicts(): (scene: AnyScene, key: string, judge: () => boolean) => boolean {
  const heldBy = createPart((_scene: AnyScene): { version?: number; verdicts: Map<string, boolean> } => ({ verdicts: new Map() }));
  return (scene, key, judge) => {
    const held = heldBy(scene);
    const version = scene.getVersion();
    if (held.version !== version) {
      held.version = version;
      held.verdicts = new Map();
    }
    let verdict = held.verdicts.get(key);
    if (verdict === undefined) held.verdicts.set(key, verdict = judge());
    return verdict;
  };
}
