## Release can delete a source of the effect being released
- where: packages/path-tools/src/pathEffects/retarget.ts:106 (releasePathEffectAction)
- scenario: Make a hiding effect A from path P. Make a hiding effect B that uses both A and P, then release A alone. The show pass treats B as a remaining owner of P, so P stays hidden. Deleting A cascades to B, and hiddenSourceDeleteOps then deletes P. P is a direct source of the explicitly released A and should survive and be shown once both owners are gone.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEffects/hiding.ts
- size: function
- cause: source visibility checks exclude selected effects but omit their removal cascade
- confidence: sure

## Reach skips an open stroke near a closed contour of the same path
- where: packages/path-tools/src/reach/reachToMeet.ts:62 (endNearPress)
- scenario: In a compound path with a closed contour and an open line, click 1 px from the closed contour and 3 px from the open line with the default 6 px reach. Even if the line's nearest end can meet a boundary, the action ignores it because the nearest subpath is closed. The open line is within reach and should be considered before falling through to lower nodes or doing nothing.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/reach/reachToMeet.ts
- size: function
- cause: nearest subpath chosen before checking it has a usable end
- confidence: sure

## Resample's anchor count field promises an exact result even when corners force a higher count
- where: packages/path-tools/src/resample/resample.ts:31 (RESAMPLE_PARAMS)
- scenario: Select a four-corner rectangle, leave Keep corners enabled, and set Anchors to 3. The form says this is how many anchors the result has, but the allocator must keep all four fixed corners and returns four. Explain the minimum imposed by retained corners and required endpoints in the form and parameter docs.
- evidence: read
- severity: low
- fix: packages/path-tools/src/resample/resample.ts
- size: line
- cause: requested count documented as an unconditional result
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
