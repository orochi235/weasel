## Release can delete an explicit source when a cascading effect also hides it
- where: packages/path-tools/src/pathEffects/retarget.ts:106 (releasePathEffectAction)
- scenario: Roughen path S with source hiding, producing A. Create a source-hiding Bend Along effect B that uses S and A, then release A. Removing A cascades to B. The visibility check counts B as staying, so S is omitted from the keep set and the hidden-source cleanup deletes it. S is a direct source of the effect the user released and should survive and be shown.
- evidence: read
- severity: high
- fix:
- size: function
- cause: visibility calculation excludes explicitly selected effects but includes effects that the same batch removes
- confidence: sure

## A closed contour can block Reach from finding an eligible open contour in the same path
- where: packages/path-tools/src/reach/reachToMeet.ts:72 (endNearPress)
- scenario: In a compound path, place a closed contour's edge under the click and an open line 2 screen pixels away, with a boundary ahead of its nearest end. The closest-contour search picks the closed contour, then finds no eligible ends for that node. The nearby open line should be considered within the default 6-pixel reach.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: nearest subpath chosen before checking whether it has open ends
- confidence: sure

## Poise commits the last move even when a length lock is active at release
- where: packages/path-tools/src/poise/poiseHandles.ts:113 (poiseHandlesAction)
- scenario: Move a poise grip with Mod up, press Mod while the pointer stays still, and release the pointer with Mod held. If there was no intervening move sample, the action commits the unlocked factor even though the release context carries the length lock. With a move while holding Mod, the same release makes no edit.
- evidence: read
- severity: low
- fix:
- size: function
- cause: commit uses cached move state without evaluating the release context
- confidence: sure

## Files read

packages/path-tools/src/pathEffects/retarget.ts
packages/path-tools/src/pathEffects/settingsForm.ts
packages/path-tools/src/pathEffects/spine.ts
packages/path-tools/src/pathStructure/directionMarks.ts
packages/path-tools/src/pathStructure/pathStructure.ts
packages/path-tools/src/pathsPreset.ts
packages/path-tools/src/pbt.fixture.ts
packages/path-tools/src/pencil/usePencilTool.tsx
packages/path-tools/src/poise/poiseHandles.ts
packages/path-tools/src/poise/poiseMarks.ts
packages/path-tools/src/presets.ts
packages/path-tools/src/reach/reachToMeet.ts
packages/path-tools/src/reach/useReachTool.ts
packages/path-tools/src/resample/resample.ts
packages/path-tools/src/sand/sand.ts
packages/path-tools/src/sand/useSandTool.ts
packages/path-tools/src/segmentType/convertSegments.ts
packages/path-tools/src/settingsFields.ts

<!-- done: 3 findings, files read: 18 -->
