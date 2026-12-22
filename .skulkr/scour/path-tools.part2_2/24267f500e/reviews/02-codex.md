## Releasing nested selected effects depends on selection order
- where: packages/path-tools/src/pathEffects/retarget.ts:101 (releasePathEffectAction)
- scenario: Make an inner Bend that hides its shape and guide, then an outer effect that uses the Bend. Select both and release with the inner effect first. Its removal closure adds the outer effect to `taken`, so the outer effect is skipped and its other hidden source can be deleted with it. With the outer effect first, its sources are released before the inner effect is handled. Both explicitly selected effects should release their sources in either order.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: cascading deletion suppresses source release for explicitly selected effects
- confidence: sure

## Undoing a retarget can lose the old path's preexisting hidden status
- where: packages/path-tools/src/pathEffects/retarget.ts:66 (setEffectPathAction)
- scenario: An effect with Hide Sources took an already hidden guide, then Set Path replaces it with another already hidden guide. Undo restores the original dependency, but the inverse data op first restores the original positional marker while the replacement guide is still in that position. The inverse dependency op remaps the marker by source ID and drops it. Releasing the effect now shows the original guide even though it was hidden before creation. Set Spine has the same sequence.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/pathEffects/spine.ts, packages/path-tools/src/pathEffects/hiding.ts
- size: design
- cause: data undo restores positional metadata before inverse dependency remapping
- confidence: sure

## Poise rescales handles by the wrong amount after an off-center grab
- where: packages/path-tools/src/poise/poiseHandles.ts:106 (poiseHandlesAction)
- scenario: Take a shallow curve whose grip sits 4 screen pixels from the midpoint of its chord. Press 2 pixels toward the chord and drag 2 pixels away from it. The grip should follow the 2-pixel displacement, using factor 1.5. The projected factors are 0.5 at press and 1 at move, so the code uses factor 2 and moves the grip 4 pixels.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: divides projected positions instead of applying projected drag displacement
- confidence: sure

## A resized poise grip keeps the anchor hit radius
- where: packages/path-tools/src/poise/poiseMarks.ts:64 (createPoiseExtension)
- scenario: Set gripRadiusPx to 20 and press near the edge of the grip with ordinary anchor hit sizing. The visible grip extends beyond its hit area, so a press on it can fall through to another action. Path edit uses the anchor hit radius because the extension does not supply hitRadiusPx.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: custom radius reaches drawing only
- confidence: sure

## Reach redraws the extension after finding the crossing
- where: packages/path-tools/src/reach/reachToMeet.ts:99 (extendEnds)
- scenario: Reach a curved end in Eased mode toward a stroke it crosses partway through the eased curve. The geometry search splits the actual crossing cubic and returns that path. The action discards it and fits a new extension using the reported distance, so the new tip can miss the stroke it was meant to meet.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/reachPath.ts
- size: function
- cause: rebuilds a length-limited extension instead of applying the split crossing pieces
- confidence: likely

## Reach skips the hidden guide of an effect in path edit
- where: packages/path-tools/src/reach/reachToMeet.ts:118 (planExtend)
- scenario: Make a Bend with Hide Sources, then enter path edit on its guide via the effect. Select an open end with a visible boundary ahead and invoke Reach without a press. Path edit can open the hidden source through effectSourceFor, but scenePathNodes filters it out, so Reach has no subject and stays disabled. Its path-edit branch should extend the path that is open.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: discovery for visible click targets also filters the explicit edit target
- confidence: sure

## Reach can grab a stroke outside its configured screen radius
- where: packages/path-tools/src/reach/reachToMeet.ts:65 (endNearPress)
- scenario: With view scale x=4 and y=1 and 6 px Reach, click 5 world units horizontally from a vertical stroke with an open end and an extendable boundary. The stroke is 20 screen pixels away, but qualifies because pxReach converts the option to a circular 6-world-unit radius. It can also mask a nearer lower stroke.
- evidence: read
- severity: low
- fix: packages/path-tools/src/shared/scenePaths.ts
- size: function
- cause: scalar world tolerance used for a screen-space distance
- confidence: sure

## Sand omits the last span to the release point
- where: packages/path-tools/src/sand/sand.ts:129 (sandAction)
- scenario: Drag the brush along a path and release beyond the last delivered move, with simplifiable anchors covered only along the final span. The dispatcher supplies the release position to onEnd, but Sand commits only the anchors collected through onMove. Those final anchors are omitted both on commit and on replay.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: release position is never gathered
- confidence: sure

## Resampling can leave stroke widths attached to the wrong positions
- where: packages/path-tools/src/resample/resample.ts:70 (resamplePathAction)
- scenario: Resample a variable-width path with unevenly spaced anchors using its existing anchor count and Keep Corners off. An interior anchor carrying a width peak can move far along the path. reshapeOps keeps the width array because its length still fits, so the peak moves to the new anchor's position. With a different count the width array is discarded instead of being sampled along the new path.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/resamplePath.ts
- size: design
- cause: changed anchors have no provenance and data retention checks only array length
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

<!-- done: 9 findings, files read: 19 -->
