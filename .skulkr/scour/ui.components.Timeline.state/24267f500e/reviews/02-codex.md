## Removing an earlier same-named timeline transfers expansion to its sibling
- where: packages/ui/src/components/Timeline/lanes.ts:45 (buildLanes)
- scenario: Render three nested timelines all labeled "Intro". Open the middle one, whose fold is Intro#1, then remove the first timeline via the tracks prop while retaining the other track objects. The previously open timeline closes and the formerly third timeline opens. The surviving tracks should retain their disclosure state.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fold identity depends on the ordinal among same-named siblings
- confidence: sure

## Undoing a Timeline edit can leave the selection on the wrong key
- where: packages/ui/src/components/Timeline/timelineState.ts:60 (useKeyAndSegment)
- scenario: Drag key A at 100 ms past key B at 200 ms to 300 ms, and echo the committed tracks into the Timeline. The selection follows A to index 1. Undo by restoring the original immutable tracks array. Because that array is still sent.from, readsOwn accepts it as a pending response and pins index 1 to B. Subsequent Delete can remove B. The selection should clear when the external undo changes the meaning of the index.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a sent edit stays pending after acknowledgment
- confidence: sure

## Unmounting a pressed Timeline leaves its window listeners registered
- where: packages/ui/src/components/Timeline/timelineState.ts:150 (useKeyEditsHeldByPress)
- scenario: Press a lane and close the editor or switch tabs before releasing the mouse. If the release happens outside the window and the pointer never returns with the same ID, the three capture listeners retain the press state indefinitely. Even with the Timeline still mounted, a missed touch release can block keyboard key edits after refocus. Teardown and window blur should clear the corresponding press tracking.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: window listeners only clean up on matching pointer events
- confidence: sure

## Retimed nested keys are drawn at the wrong parent time
- where: packages/ui/src/components/Timeline/lanes.ts:61 (buildLanes)
- scenario: Expand a nested timeline starting at 100 ms with rate 2 and a key at child time 400 ms. The key is drawn at 500 ms, but the animator reaches it at parent time 300 ms. The same offset-only mapping feeds the snap stops and editing coordinates, and a declared 1000 ms child duration produces a cutoff at 1100 ms instead of 600 ms.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx, packages/ui/src/components/Timeline/Timeline.tsx, packages/ui/src/components/Timeline/useKeyDrag.ts
- size: design
- cause: nested lane coordinates assume every child clock runs at the parent rate
- confidence: sure

## Reordering tracks during a key drag can overwrite a different track
- where: packages/ui/src/components/Timeline/keys.ts:54 (graftTrack)
- scenario: Start dragging a key in track B at index 1 of [A, B, C]. While the pointer is down, let an external edit remove A and supply [B, C]. Index 1 still exists, so on release graftTrack replaces C with the edited press-time B, yielding two B tracks and losing C. The edit should follow B or abort if the original lane can no longer be identified.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: graft validates path existence without validating track identity
- confidence: sure

## A controlled key and a segment can remain selected simultaneously
- where: packages/ui/src/components/Timeline/timelineState.ts:89 (useKeyAndSegment)
- scenario: Pass a controlled selection of key 2 with no onSelectionChange, then click the segment into key 1. The hook stores the segment and requests a key clear through useHeld, which cannot clear the controlled value. Both marks remain current, and the inspector switches to the segment. The selection should resolve to a single target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment selection assumes the controlled key clears on request
- confidence: sure

## A vertical move can change a key's time when grabbed off center
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:89 (useKeyDrag)
- scenario: In dope mode, Alt-press a diamond several pixels to the right of its center, then move and release vertically at the same clientX. The two-axis threshold activates a drag and the release converts the grab point's absolute x to time, committing several extra milliseconds even though there was no horizontal movement. A horizontal drag should retain the press offset and commit nothing for this move.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absolute pointer mapping discards the horizontal grab offset
- confidence: sure

## The inspector can commit a value that the active drag then erases
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:53 (TimelineInspector)
- scenario: A custom key editor schedules a debounced value commit. Start dragging that same dope-sheet key before the debounce fires, with a commit-only drag consumer. The inspector lets the pending commit through while the drag is active. On release, the drag commits from its press-time keys and publishes the old value at the new time, erasing the inspector's completed edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx, packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: lane press protection is absent from inspector callbacks
- confidence: likely

## At zero duration the ruler and lane disagree on where time zero sits
- where: packages/ui/src/components/Timeline/timeScale.ts:22 (toPercent)
- scenario: Mount a Timeline with duration 0, playhead 0 and a key at 0. The empty span maps the key to 0% of the lane, while TimeRuler uses a degenerate linear scale that maps the playhead to 50% of the ruler. The two marks for time zero should align.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/TimeRuler.tsx
- size: line
- cause: empty spans and degenerate scales use different positions
- confidence: sure

## Equal-time key reordering can silently redirect the selected index
- where: packages/ui/src/components/Timeline/timelineState.ts:126 (trackReading)
- scenario: A sampled track contains distinct key objects A and B at the same time, which the animator explicitly supports. Select B at index 1, then have the host reverse those two objects without changing any times. The track signature is identical, so index 1 stays selected and the inspector or root Delete now acts on A. The selection should be cleared or follow B when the index changes meaning.
- evidence: read
- severity: low
- fix:
- size: design
- cause: track fingerprint cannot distinguish permutations of equal-time keys
- confidence: sure

## Nested tracks' out points are absent from lane playback bounds
- where: packages/ui/src/components/Timeline/lanes.ts:62 (buildLanes)
- scenario: A nested track starts at 0, declares a duration of 1000 ms, and has a parent-time window of [0, 500]. Expand it with a key at 750 ms. The lane marks the key as inside the playable region because its end is 1000 ms, even though the animator never samples the track at 750 ms. The lane should indicate the out point and show this key as outside playback.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: function
- cause: lane playback bounds only consider timeline durations
- confidence: sure

## Files read
packages/ui/src/components/Timeline/TimelineInspector.tsx
packages/ui/src/components/Timeline/index.ts
packages/ui/src/components/Timeline/keys.ts
packages/ui/src/components/Timeline/lanes.ts
packages/ui/src/components/Timeline/timeScale.ts
packages/ui/src/components/Timeline/timelineState.ts
packages/ui/src/components/Timeline/useKeyDrag.ts
<!-- done: 11 findings, files read: 7 -->
