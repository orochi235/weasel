## Rig overlays read kit-setting dot radii each frame but never subscribe to the kit-settings store, so a changed radius doesn't repaint
- where: packages/rig/src/bone/useBoneTool.ts:80 (useBoneTool overlay), packages/rig/src/weight/useWeightTool.ts:66 (useWeightTool overlay)
- scenario: a prefs panel bound through `KitSettingsFromPrefs` changes `targets.boneJointRadiusPx` or `targets.weightPointRadiusPx` while the bone or weight tool is active. `KitSettingsProvider` keeps one store and calls `store.set(value)` (packages/react/src/useKitSetting.ts:19-23), so `useKitSettings()` returns the same object and the overlay memo is not rebuilt. The layer's `subscribe` is `env.listen` / `listenAll(state.listen, subscribe)`, and neither includes `kitSettings.subscribe`. The dots keep their old size until some unrelated change repaints the layer. They should resize at once, the way `snap/readoutLayer.ts:26` does by subscribing to its store.
- evidence: read
- severity: medium
- fix: packages/rig/src/bone/useBoneTool.ts, packages/rig/src/weight/useWeightTool.ts
- size: line
- cause: layer subscribe omits kitSettings.subscribe
- confidence: likely

## Deactivating the weight tool mid-stroke empties the painted weights, but the stroke keeps going and commits only what it paints afterward
- where: packages/rig/src/weight/useWeightTool.ts:96 (onDeactivate), packages/rig/src/weight/weightActions.ts:145-158 (weight.paint start/onEnd)
- scenario: during a weight drag the tool is switched (keyboard shortcut). `onDeactivate` calls `env.paint(null)`. If the dispatcher keeps the ongoing session, the next `onMove` calls `dab`, which rebuilds from `env.painted()` (now empty) and the stored skins. The release then commits only the part after the switch, as one undo entry, and silently drops the earlier part of the stroke. The stroke should either be canceled outright or committed whole. The bone tool has the same shape (`onDeactivate: env.show(null)`): its `onEnd` then reads `shown()` as null and treats a committed drag as a cancel, unless a later `onMove` showed a skeleton again.
- evidence: read
- severity: low
- fix: packages/rig/src/bone/useBoneTool.ts
- size: function
- cause: teardown clears state the live session still reads
- confidence: likely

## A bone drag from empty space that ends back at its press commits a zero-length bone
- where: packages/rig/src/bone/boneActions.ts:96-110 (shapeAction onMove/onEnd)
- scenario: with no joint under the press, `start` adds a joint (and a root first, when none is active) at the press. `moved` is overwritten on every move, so it reflects only the last one. The `!moved` guard applies only when `hit !== null`, so a drag that returns to the press still commits "Add bone": a joint coincident with its parent (and, with no joint active, a root and child stacked on one point). It should take the same no-op path a joint drag that didn't move takes.
- evidence: read
- severity: low
- size: line
- cause: no-move guard limited to the hit branch
- confidence: sure

## Files read
packages/rig/src/actionParamSchema.ts
packages/rig/src/bone/boneActions.ts
packages/rig/src/bone/boneOverlay.ts
packages/rig/src/bone/liveSubscribe.ts
packages/rig/src/bone/placedRig.ts
packages/rig/src/bone/rigEditState.ts
packages/rig/src/bone/useBoneTool.ts
packages/rig/src/icons.gen.ts
packages/rig/src/icons.table.ts
packages/rig/src/index.ts
packages/rig/src/kitSettings.ts
packages/rig/src/pbt.fixture.ts
packages/rig/src/toolSets.ts
packages/rig/src/useRigTools.ts
packages/rig/src/weight/useWeightTool.ts
packages/rig/src/weight/weightActions.ts
packages/rig/src/weight/weightOverlay.ts

<!-- done: 3 findings, files read: 17 -->
