## Reach skips an eligible open subpath when a closed contour is closer
- where: packages/path-tools/src/reach/reachToMeet.ts:72 (endNearPress)
- scenario: Click a compound stroke with a closed contour 1 px away and an open contour 4 px away with the default reach. The closed contour wins the distance comparison, yields no open ends, and the entire node is skipped. Reach should choose from the open contours within range.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/reach/reachToMeet.ts
- size: function
- cause: proximity ranking precedes eligibility filtering
- confidence: sure

## Sand reuses mixed brush coverage when replay requests the final radius
- where: packages/path-tools/src/sand/sand.ts:138 (replay)
- scenario: Start a stroke at radius 24, use the Sand size control to finish at radius 12, and replay with an explicit radius of 12. Anchors that only the wider early samples covered remain in the refit because the radius matches the final sample. An explicit replay radius should apply along the whole trail.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/sand/sand.ts
- size: line
- cause: reuse checks only the final sample
- confidence: sure

## Release deletes a direct source shared with a dependent effect
- where: packages/path-tools/src/pathEffects/retarget.ts:106 (releasePathEffectAction)
- scenario: A hidden-source Bend effect A uses path P, and a hidden-source Repeat effect B uses A and P. Release only A. The visibility pass treats B as staying, so it leaves P hidden and omits it from the keep set. Deleting A cascades to B, and the hidden-source deletion then also takes P. P is a direct source of the explicitly released effect and should be returned.
- evidence: read
- severity: high
- fix: packages/path-tools/src/pathEffects/retarget.ts
- size: function
- cause: source release checks selected effects instead of the removal closure
- confidence: sure

## Reverse Path enables a command its optional adapter cannot commit
- where: packages/path-tools/src/pathStructure/pathStructure.ts:123 (reversePathAction)
- scenario: A host supplies an EditAnchorsDep with getEditablePath and applyEdit but no optional editOps, as the interface permits. Select an asymmetric open path outside path edit. Reverse Path is enabled, but clicking it returns immediately at line 106. The batch command should be disabled when the adapter cannot produce its ops.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathStructure/pathStructure.ts
- size: line
- cause: enablement omits the batch operation capability
- confidence: sure

## The path property assertion accepts a repeated close command
- where: packages/path-tools/src/pbt.fixture.ts:62 (checkPath)
- scenario: An operation under property test emits commands M L Z Z with matching finite coordinates. The second close consumes no coordinates and passes the assertion because drawn remains true from L. The checker should reject a second close that closes no newly drawn subpath.
- evidence: read
- severity: low
- fix: packages/path-tools/src/pbt.fixture.ts
- size: line
- cause: close leaves subpath drawing state set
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

<!-- done: 5 findings, files read: 18 -->
