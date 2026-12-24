## Releasing nested selected effects depends on selection order
- where: packages/path-tools/src/pathEffects/retarget.ts:101 (releasePathEffectAction)
- scenario: Create a Bend Along effect, then use it as the guide for Text Along Path, as in the existing Release test. Invoke Release with both effects as operands and the Bend first. Its removal closure marks Text Along Path as taken, so the action skips explicitly releasing its text source and deletes it. With the Text Along Path first, the text is restored. Both selected effects should release their surviving sources in either order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cascading removal skips explicit source release
- confidence: sure

## Off-center poise grabs change the drag sensitivity and can collapse shallow curves
- where: packages/path-tools/src/poise/poiseHandles.ts:106 (poiseHandlesAction)
- scenario: At 1x zoom, use a shallow curved segment whose grip lies two pixels above the chord midpoint. Press one pixel below the grip, within its four-pixel radius, and drag up one pixel. The projected factors go from 0.5 to 1, and their ratio doubles the handles, moving the grip two pixels for one pixel of drag. Starting on the chord instead gives a zero press factor, and the first tiny move can nearly retract both handles. The grip should move by the projected drag displacement from its original position.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/poiseHandles.ts
- size: function
- cause: ratio of clamped absolute projections instead of projected displacement
- confidence: sure

## Reach can extend an unrelated subpath of a compound stroke
- where: packages/path-tools/src/reach/reachToMeet.ts:65 (endNearPress)
- scenario: Put a closed contour and an open line elsewhere into one compound path, and place a separate stroke in the line end's continuation. Click the closed contour with Reach. The contour qualifies the whole node as within reach, then the action extends the distant line. A closed contour under the press has no applicable end.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hit test spans all subpaths while endpoint choice ignores the hit subpath
- confidence: sure

## Sand omits the final span to the pointer-up position
- where: packages/path-tools/src/sand/sand.ts:129 (sandAction)
- scenario: Sweep over a dense curve and release with the pointer past the last delivered move, over more removable anchors. The release span is skipped during commit and absent from the replay trail. Anchors covered by the brush before release should participate in both.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: commit ignores the release sample
- confidence: sure

## Enlarging the poise grip leaves part of the visible grip ungrabbable
- where: packages/path-tools/src/poise/poiseMarks.ts:64 (createPoiseExtension)
- scenario: Configure a 16-pixel grip with the ordinary smaller anchor hit radius and drag from ten pixels off its center. The press is inside the painted grip but the extension uses the anchor hit radius and misses it. The visible grip should be grabbable throughout.
- evidence: read
- severity: low
- fix:
- size: line
- cause: rendered grip radius omitted from the hit part
- confidence: sure

## Resampling a pressure stroke keeps widths at the wrong positions when anchor count stays the same
- where: packages/path-tools/src/resample/resample.ts:70 (resamplePathAction)
- scenario: Create an open three-anchor collinear path with smooth handles at the middle anchor near the start and a wide stroke value at that anchor, as a pressure-sensitive pencil consumer can supply. Resample to three anchors. The middle anchor moves to the arc-length midpoint, but the width array passes the length check unchanged, shifting the pressure peak from near the start to the center. The new anchors should sample widths from their positions along the original path.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/resamplePath.ts
- size: design
- cause: resampling discards anchor provenance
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

<!-- done: 6 findings, files read: 19 -->
