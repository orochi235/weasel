## Removing a same-labeled nested sibling transfers its disclosure state
- where: packages/ui/src/components/Timeline/lanes.ts:47 (buildLanes)
- scenario: Open the first of two nested timelines both labeled Position, leave the second closed, then remove the first through the host. The surviving timeline becomes the first occurrence of Position and opens. Its disclosure should stay closed when its sibling is removed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: fold identity uses a sibling occurrence number that changes on deletion
- confidence: sure

## Expanded keys and collapsed bars use the wrong ruler times for rate-scaled timelines
- where: packages/ui/src/components/Timeline/lanes.ts:62 (buildLanes)
- scenario: Nest a 1000ms track at 0 with rate 2, then add an unrelated 1000ms track so the whole range is visible. A child key at local 800ms appears and contributes a snap stop at ruler 800ms, and the collapsed bar spans 1000ms. Playback reaches the key at ruler 400ms and the nested run spans 500ms. Scrubbing or dragging at the displayed times therefore addresses a different point in playback.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/Timeline.tsx, packages/ui/src/components/Timeline/useKeyDrag.ts
- size: design
- cause: the lane time model only carries an additive offset
- confidence: sure

## A nested timeline's visibility window is ignored in its lanes
- where: packages/ui/src/components/Timeline/lanes.ts:62 (buildLanes)
- scenario: A nested timeline at 0 with local duration 1000ms has a parent-time window of [200, 600). Its keys at 100ms and 800ms are drawn in the same active region as a key at 400ms, and its collapsed bar covers the full 1000ms. Playback samples the nested timeline only from 200ms up to 600ms, so the bar and active region should reflect those boundaries.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: design
- cause: lane bounds account for explicit duration but omit visibility windows
- confidence: sure

## A lane press can leave keyboard editing blocked after the window loses focus
- where: packages/ui/src/components/Timeline/timelineState.ts:143 (useKeyEditsHeldByPress)
- scenario: Press a key, switch applications while the button is held, release there, then switch back and press Delete without moving the pointer. The drag session cancels on blur but the press guard still blocks Delete and arrow edits. Unmounting after such a press also leaves three capture listeners attached until another matching pointer event arrives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press listeners have no blur or unmount cleanup
- confidence: sure

## Pen eraser drags bypass the keyboard edit guard
- where: packages/ui/src/components/Timeline/timelineState.ts:141 (useKeyEditsHeldByPress)
- scenario: Start a drag with a pen eraser, which the lane treats as a primary press, then press Delete while the key is held. The capture guard ignores pen button 5, so the deletion can commit and the drag release can overwrite it with the press-time key list. Pen eraser drags should block those edits as pen tip drags do.
- evidence: read
- severity: low
- fix:
- size: line
- cause: raw button check differs from the drag's primary-press predicate
- confidence: sure

## A path reused during a drag can cause the drag to overwrite a different track
- where: packages/ui/src/components/Timeline/keys.ts:54 (graftTrack)
- scenario: Start dragging the first track's key with commit-only callbacks, then have the host prepend a new track while the pointer is down. The existing lane instance still uses the old press session at path [0]. Releasing replaces the newly inserted track with an edited copy of the original first track, which also remains at path [1]. The drag should follow its original track or cancel.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx, packages/ui/src/components/Timeline/useKeyDrag.ts
- size: design
- cause: grafting treats a historical index path as stable track identity
- confidence: sure

## Previewing a move at the original timestamp reorders coincident keys or events
- where: packages/ui/src/components/Timeline/keys.ts:84 (moveKey)
- scenario: On a track with two different-valued keys at 100ms, drag the earlier array entry and snap back to 100ms before releasing. The preview puts the dragged key last among the equal-time entries, changing the sampled value at 100ms even though the key is back at its original time. Coincident events likewise switch firing order in the preview. Returning to the original time should restore the original order.
- evidence: read
- severity: low
- fix:
- size: function
- cause: remove and reinsert after all ties even for an unchanged time
- confidence: sure

## Replacing a selected track with one that has the same times preserves the wrong selection
- where: packages/ui/src/components/Timeline/timelineState.ts:126 (trackReading)
- scenario: Select the second key of the first unlabeled sampled track, then have the host remove that track. If the next unlabeled sampled track has the same key times, it inherits selection at [0] and pressing Delete deletes its key. Selection should be cleared when the selected track is removed.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the selection fingerprint conflates distinct tracks with the same label and times
- confidence: sure

## Folding away a dragged lane leaves its preview applied
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:116 (useKeyDrag)
- scenario: Preview a nested key move with a host that echoes onInput. While the pointer stays held, use the keyboard or a second pointer to collapse its parent. The lane unmounts and cancels the session, but the host retains the previewed time and receives no onCancel to close its edit transaction. Unmount is a cancellation under the edit callback convention and should restore the preview and notify the host.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unmount suppresses both revert and cancellation callbacks
- confidence: sure

## Escape cancels a commit-only drag without notifying the caller
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:116 (useKeyDrag)
- scenario: Supply onChange and onCancel with no onInput, move a key far enough to display a ghost, then press Escape. The ghost disappears and nothing commits, but onCancel never fires. A canceled edit should notify onCancel even if no external preview needs restoring.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the presence of an external preview is used to decide whether an edit was canceled
- confidence: sure

## An inspector value and easing change in one edit saves only the last write
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:53 (TimelineInspector)
- scenario: A consumer's key editor implements Apply Preset by calling commit with the preset value and setEasing with the preset easing in the same click. A host applying onChange with React state receives two snapshots based on the original tracks. The second overwrites the first, so the easing is saved but the value reverts.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: both inspector setters replace the track list from the same render snapshot
- confidence: sure

## A nearby snap stop can make the start of a nested track unreachable by dragging left
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:71 (useKeyDrag)
- scenario: A nested row starts at ruler 500ms with a snap stop at 505ms inside the snap radius and no stop at 500ms. Drag a later key far to the left of the row start. The pointer value is clamped to 500ms before measuring snap distance, so it always lands at local 5ms. Once the pointer is outside the stop's radius, it should reach local 0ms without requiring Alt.
- evidence: read
- severity: low
- fix:
- size: function
- cause: snap distance is measured from the clamped value
- confidence: sure

## An off-center grab can commit a key move on a vertical drag
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:108 (useKeyDrag)
- scenario: Alt-drag a wide key mark from a few pixels to the right of its center, move straight up beyond the drag threshold, and release at the original horizontal coordinate. The lane commits a later time corresponding to the mark's right edge, even though the pointer never moved horizontally. The time should remain unchanged.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drag position is computed from the absolute pointer x without retaining the grab offset
- confidence: sure

## A controlled key and a segment can both remain selected
- where: packages/ui/src/components/Timeline/timelineState.ts:89 (useKeyAndSegment)
- scenario: Supply a fixed selection for a sampled key and omit onSelectionChange. Select a segment. The segment inspector opens but the controlled key is still selected, and Delete from the timeline root deletes that key while the segment is selected. The two selections should be mutually exclusive.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the segment is accepted even when the controlled key selection does not clear
- confidence: sure

## Files read

packages/ui/src/components/Timeline/TimelineInspector.tsx
packages/ui/src/components/Timeline/index.ts
packages/ui/src/components/Timeline/keys.ts
packages/ui/src/components/Timeline/lanes.ts
packages/ui/src/components/Timeline/timeScale.ts
packages/ui/src/components/Timeline/timelineState.ts
packages/ui/src/components/Timeline/useKeyDrag.ts

<!-- done: 14 findings, files read: 7 -->
