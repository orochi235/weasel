## Releasing selected nested effects can delete a selected effect's guide
- where: packages/path-tools/src/pathEffects/retarget.ts:101 (releasePathEffectAction)
- scenario: Select a Roughen and a hiding Repeat Along whose shape is that Roughen and whose guide is an independent visible-at-creation path, listing Roughen first. Release puts Repeat's ID in the covered set and skips its source handling, so the hidden-source deletion pass deletes the guide. With the selection order reversed the guide is restored instead. Both are explicitly selected for release.
- evidence: read
- severity: medium
- size: function
- cause: cascade deduplication also skips source release
- confidence: sure

## A poise drag amplifies movement when grabbed off center
- where: packages/path-tools/src/poise/poiseHandles.ts:106 (poiseHandlesAction)
- scenario: Use a shallow curve whose grip is 4 screen pixels from the chord midpoint, press the grip 2 pixels toward the chord and drag 2 pixels away from the chord. The projected factors are 0.5 and 1, so dividing doubles the handles and moves the grip 4 pixels. The grip should travel the projected 2 pixels and preserve the original grab offset. Pressing on the chord itself can even collapse the handles on the first small move.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/poiseHandles.ts
- size: function
- cause: ratio of clamped absolute projections used for a relative drag
- confidence: sure

## Enlarging the visible poise grip leaves its outer area ungrabbable
- where: packages/path-tools/src/poise/poiseMarks.ts:65 (createPoiseExtension)
- scenario: Make the grip accessible with gripRadiusPx set to 20 and press 15 pixels from its center on an otherwise clear part of the canvas. The ring paints out to 20 pixels but the part omits hitRadiusPx, so core still uses its ordinary anchor hit radius and the drag misses.
- evidence: read
- severity: low
- size: line
- cause: draw radius omitted from hit part
- confidence: sure

## Reach can extend a distant endpoint when the click is nowhere near an open end
- where: packages/path-tools/src/reach/reachToMeet.ts:64 (endNearPress)
- scenario: With the Reach tool, click the middle of a 200-pixel straight open stroke with a boundary beyond its nearer endpoint. The six-pixel reach check passes against the stroke even when both endpoints are roughly 100 pixels away. The nearer endpoint extends, despite the tool documenting a click near an open end. An unrelated open subpath can also be chosen when the click lands on a closed subpath of the same node.
- evidence: read
- severity: medium
- size: function
- cause: reach threshold checks the whole path instead of candidate endpoints
- confidence: sure

## Changing only Sand tolerance can also change which anchors the brush touched
- where: packages/path-tools/src/sand/sand.ts:136 (sandAction)
- scenario: Make a Sand stroke with a small radius, then enlarge the brush using its live options before finishing the stroke. Earlier samples gather at the small radius. Change only tolerance in the last-operation panel and replay gathers every sample with one radius, so either the early or late part of the stroke is reinterpreted even though the size field was untouched.
- evidence: read
- severity: medium
- size: function
- cause: sample history drops the live radius
- confidence: sure

## The settings form shows distance spacing for a tween that uses count spacing
- where: packages/path-tools/src/pathEffects/settingsForm.ts:61 (readPathEffectSettings)
- scenario: Load a typed tween with steps set to 4, spaceBy set to distance and distance absent. The renderer uses four count-spaced steps in this case. The form shows Distance with a value of 10 and hides Steps. A multi-selection with another tween explicitly using distance 10 will even show both as agreeing on the spacing.
- evidence: read
- severity: low
- size: function
- cause: form defaults resolved per field without applying the renderer's effective spacing mode
- confidence: sure

## Resampling can move a variable-width stroke's thick spot away from a retained corner
- where: packages/path-tools/src/resample/resample.ts:70 (resamplePathAction)
- scenario: Resample a pressure-painted path with Keep corners on. If spacing moves the number of sample anchors before a retained corner but leaves the total count unchanged, reshapeOps keeps the old vertexWidths array by length and the corner now gets the width for a different anchor. When the total count does change, the old widths are dropped instead of being resampled along the stroke. Vertex colors have the same problem.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/resamplePath.ts
- size: function
- cause: resampled geometry committed without point origins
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
packages/path-tools/src/shapeBuilder/index.ts

<!-- done: 7 findings, files read: 19 -->
