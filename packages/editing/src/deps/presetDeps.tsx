import { useMemo } from 'react';
import type { PresetComponentProps } from '@weasel-js/core';
import { useLiveOperands } from '@weasel-js/core';
import { useDepSource } from '@weasel-js/routing/react';
import { areaSelectDep } from './areaSelect';
import { createSceneBooleansAdapter } from './sceneLeaves';
import { useLiveInsertDepSource } from './insert';
import { lassoSelectDep } from './lassoSelect';
import { resizePolicyOf, resizePolicyOptions } from './resizePolicy';

/** Publishes the `areaSelect` and `lassoSelect` deps over the canvas's scene, selection and pickers. */
export function RegionSelectDeps({ canvas }: PresetComponentProps) {
  const { pick } = canvas;
  const inputs = (): Parameters<typeof areaSelectDep> =>
    [canvas.scene(), canvas.selection(), canvas.poseDescriptor(), pick.alphaOf(), pick.reachable, pick.targetOf, pick.lodFor];
  useDepSource('areaSelect', () => areaSelectDep(...inputs()));
  useDepSource('lassoSelect', () => lassoSelectDep(...inputs()));
  return null;
}

/** Publishes the `insert` dep, minting into the canvas's scene with its insert factories. */
export function InsertDeps({ canvas }: PresetComponentProps) {
  useLiveInsertDepSource(() => ({ scene: canvas.scene(), adapter: canvas.adapter(), factories: canvas.insertNodeFactories() }));
  return null;
}

/** Publishes the `resizePolicy` dep: `<SceneCanvas selectTool.resize>`, or where it is not given the source this one
 *  covers, with the presets' `resizeBehaviors` after its constraints. */
export function ResizePolicyDeps({ canvas }: PresetComponentProps) {
  // Read as a resize asks, not in this render, which would see the canvas's last committed props.
  useDepSource('resizePolicy', (below) => {
    const { resize } = canvas.selectTool();
    const own = resize ? resizePolicyOf(resizePolicyOptions(resize)) : below();
    const added = canvas.resizeBehaviors();
    if (added.length === 0) return own;
    const policy = own ?? resizePolicyOf({});
    return { ...policy, constraints: [...policy.constraints, ...added] };
  });
  return null;
}

/** Publishes the `booleansAdapter` dep over the canvas's path leaves, acting on `operands`. */
export function BooleansDeps({ canvas }: PresetComponentProps) {
  const operands = useLiveOperands();
  const adapter = useMemo(() => createSceneBooleansAdapter({
    scene: canvas.scene, operands: () => operands, applier: canvas.adapter, poseDescriptor: canvas.poseDescriptor,
  }), [canvas, operands]);
  useDepSource('booleansAdapter', () => adapter);
  return null;
}
