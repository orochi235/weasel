## Reordering tracks during a drag can replace an unrelated track
- where: packages/ui/src/components/Timeline/keys.ts:54 (graftTrack)
- scenario: Start dragging a key on track A at index 0 with no live preview. An external track-list edit inserts B at index 0 before release. The graft overwrites B with the edited A and leaves the original A at index 1. It should update A if it can still identify it, or abandon the edit.
- evidence: read
- severity: high
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: index path used as persistent track identity
- confidence: sure

## Removing a sibling with the same label transfers expansion to a different timeline
- where: packages/ui/src/components/Timeline/lanes.ts:45 (buildLanes)
- scenario: Two nested timeline siblings called "Intro" are open and closed respectively. Remove the first externally. The second inherits the first's fold key and opens, despite the promised preservation of its folded state when a sibling is removed.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: fold identity depends on the ordinal among equal labels
- confidence: sure

## A deferred key reorder exposes the wrong key to the inspector
- where: packages/ui/src/components/Timeline/timelineState.ts:79 (useKeyAndSegment)
- scenario: Move the first of two keys past the second. The parent defers applying onChange, so the tracks still show the old order while the new index 1 is accepted immediately. The inspector now shows the second key and can edit it. It should show the moved key against the matching track version, or wait to enable editing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: committed selection index used before its track version arrives
- confidence: sure

## Replacing a track with one that shares its labels and times keeps its old selection
- where: packages/ui/src/components/Timeline/timelineState.ts:126 (trackReading)
- scenario: Select a key in one unlabeled numeric track, then replace the track with another unlabeled numeric track whose keys use the same times but animate a different property. The inspector remains selected on that unrelated property and Delete can remove its key. The replacement should invalidate the selection.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selection fingerprint ignores track identity
- confidence: sure

## A controlled key and a segment can both stay selected
- where: packages/ui/src/components/Timeline/timelineState.ts:89 (useKeyAndSegment)
- scenario: Render with a controlled key selection and omit onSelectionChange, then click a segment. The segment becomes selected while the controlled key remains selected, and the inspector switches to the segment. Delete from the Timeline root still targets the key. Taking a segment should either replace the key or leave the key as the sole selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment selection assumes the parent will clear the controlled key
- confidence: sure

## Lane press listeners survive an unmount or missed release
- where: packages/ui/src/components/Timeline/timelineState.ts:144 (useKeyEditsHeldByPress)
- scenario: Press a lane, then switch windows and release the pointer there, or unmount the Timeline during the press. The three window listeners remain until another qualifying event with that pointer ID reaches the same window. If the Timeline remains mounted, arrow and delete edits can be blocked after the drag canceled on blur. Press tracking should clean up on blur and unmount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global listeners have no blur or unmount cleanup
- confidence: sure

## Unmounting after a key preview leaves the caller's edit open
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:116 (useKeyDrag)
- scenario: The parent echoes onInput and opens an undo transaction when a dope-sheet key moves. Unmount the Timeline during the drag. Cleanup cancels the pointer session, but the gone guard skips the revert and onCancel, leaving the preview in parent state and the transaction open. The edit protocol calls for rolling back the preview and notifying the parent.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unmount guard suppresses cancellation callbacks
- confidence: sure

## A collapsed lane can commit a dragged key at the window start
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:57 (useKeyDrag)
- scenario: Start dragging a key, hide the still-mounted Timeline in a tab panel with display none, then release. The lane width is zero, so the missing geometry becomes fraction zero and the release commits a move to the window start or the row's lower bound. The drag should retain a real pointer position or cancel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unavailable geometry interpreted as a valid left-edge position
- confidence: sure

## A delayed key editor commit can overwrite a newer track list
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:53 (TimelineInspector)
- scenario: A consumer's key editor starts an asynchronous value calculation. While it is pending, the parent updates another track or puts the Timeline into read-only mode. Calling the supplied commit after the calculation uses the captured tracks and hold flag, restoring the other track's old state or editing despite the hold. It should check the current hold and apply to the current track tree only if the original key can still be identified.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor callbacks capture the render-time track list and hold
- confidence: sure

## An unbounded animation produces an unusable default time window
- where: packages/ui/src/components/Timeline/timelineState.ts:26 (useTimeWindow)
- scenario: Give AnimatedTimeline a valid animator handle with duration Infinity, finite keys at 100 and 200 ms, and no explicit window. The default window runs from zero to Infinity, so both keys map to 0% and interior pointer positions map to Infinity. A finite visible window should keep the finite keys separately positioned and editable.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: playback duration used directly as the visible extent
- confidence: sure

## A key drag can discard an inspector edit made during the press
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:53 (TimelineInspector)
- scenario: Start a dope-sheet drag while a consumer's editor for the selected key stays focused. Use the editor's keyboard shortcut to change the key value before releasing the pointer. The inspector accepts the change because the Timeline is writable, but release grafts the press-time track with the old value and discards the accepted edit. The inspector must gate edits during the drag or the drag must preserve them.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx, packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: inspector and drag can edit the same press-time track independently
- confidence: sure

## A vertical drag can change the key's time when snapping is bypassed
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:100 (useKeyDrag)
- scenario: Alt-press a key a few pixels to the right of its center and move vertically beyond the drag threshold without changing clientX. The ghost and final key move right to the time under the pointer even though there was no horizontal movement. Dragging should preserve the horizontal grab offset when snapping is bypassed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute pointer position used without the horizontal grab offset
- confidence: sure

## Files read

packages/ui/src/components/Timeline/TimelineInspector.tsx
packages/ui/src/components/Timeline/index.ts
packages/ui/src/components/Timeline/keys.ts
packages/ui/src/components/Timeline/lanes.ts
packages/ui/src/components/Timeline/timeScale.ts
packages/ui/src/components/Timeline/timelineState.ts
packages/ui/src/components/Timeline/useKeyDrag.ts

<!-- done: 12 findings, files read: 7 -->
