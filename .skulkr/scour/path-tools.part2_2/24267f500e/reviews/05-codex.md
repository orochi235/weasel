## Releasing an effect can delete its own source when a dependent also hides it
- where: packages/path-tools/src/pathEffects/retarget.ts:106 (releasePathEffectAction)
- scenario: Make a hidden-source effect E from A and B, then make a second hidden-source effect from E and A. Release E alone. The second effect is in E's removal closure, but releasedOps sees it as a remaining hider of A. A is omitted from shown and hiddenSourceDeleteOps deletes it because both readers are going. Release should preserve and show A, a direct source of E.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: visibility planning ignores cascading deletions
- confidence: sure

## Set Spine accepts a path with no measurable length and blanks the tween
- where: packages/path-tools/src/pathEffects/spine.ts:37 (spineTarget)
- scenario: Select a working distance-spaced tween and an imported SVG path with a zero-length segment, such as M 10 10 L 10 10. Set Spine enables and installs it because it is a mark with no dependency loop. The tween loses its steps because there is no positive distance along the new run. The command should reject the unusable spine before replacing the working derivation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target validation skips spine measurement
- confidence: likely

## A closed subpath can prevent Reach from finding a nearby open subpath
- where: packages/path-tools/src/reach/reachToMeet.ts:71 (endNearPress)
- scenario: On a compound path with a closed outline 1 px from the click and an open stroke 3 px from it, both are inside the default 6 px reach. The closed outline wins the distance search and yields no ends, so the tool ignores the open stroke even if its end could reach a boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: subpaths ranked before checking for eligible ends
- confidence: sure

## Explicitly specifying the default poise grip radius changes hit testing
- where: packages/path-tools/src/poise/poiseMarks.ts:67 (createPoiseExtension)
- scenario: createPoiseExtension() and createPoiseExtension({ gripRadiusPx: 4 }) both draw a 4 px grip. A mouse press 6 px from its center hits the first through the default 8 px anchor hit radius and misses the second. Supplying the documented default should preserve the same grip behavior.
- evidence: read
- severity: low
- fix:
- size: line
- cause: inconsistent defaults for drawing and hit testing
- confidence: sure

## Sand treats an explicit replay radius as variable if it matches the last sample
- where: packages/path-tools/src/sand/sand.ts:138 (sandAction replay)
- scenario: A live radius thunk starts at 30 px and ends at 12 px. Replay explicitly at 12 px. The action reuses the original gathered set, including anchors swept only by the 30 px portion, instead of applying 12 px to the full saved trail.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: comparing the override to only the final sample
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
