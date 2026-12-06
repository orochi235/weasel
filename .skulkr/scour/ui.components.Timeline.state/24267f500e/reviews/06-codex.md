## Unmounting a dope-sheet lane strands its live key preview
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:116 (useKeyDrag)
- scenario: Echo onInput into the tracks and open a transaction on the first preview. Drag a key in an expanded nested lane, then collapse its parent using the keyboard while the pointer is still down. Unmount cancels the pointer session, but the gone flag suppresses both the restoring onInput and onCancel. Reopening the lane shows the uncommitted position and the transaction is still open. The edit protocol requires restoring the preview and reporting cancellation on unmount.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unmount suppresses the session's cancellation callbacks
- confidence: sure

## The lane press guard leaks listeners and can leave keyboard edits blocked
- where: packages/ui/src/components/Timeline/timelineState.ts:150 (useKeyEditsHeldByPress)
- scenario: Press a lane, switch focus to another window, and release there. The pointer session cancels on blur, but the guard keeps its pointer ID and its three window listeners until it happens to receive another matching event. Returning to the timeline and pressing Delete or an arrow key while the mouse remains still does nothing. Unmounting during the same sequence also leaves the listeners attached.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press guard lacks blur and unmount cleanup
- confidence: sure

## A key drag can replace an unrelated track after a sibling is inserted
- where: packages/ui/src/components/Timeline/keys.ts:56 (graftTrack)
- scenario: Start dragging a key in track B at path [1] in [A, B]. While holding the pointer, let the host insert X at the beginning. The release grafts the edited B onto index 1 in [X, A, B], replacing A and leaving the original B in place. The drag needs to follow B or cancel when its address no longer identifies B.
- evidence: read
- severity: high
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: graft trusts the press-time index in the current tree
- confidence: sure

## A move the consumer declines leaves the neighboring key selected
- where: packages/ui/src/components/Timeline/timelineState.ts:60 (useKeyAndSegment)
- scenario: With keys at 100 and 500 ms, drag the first past the second. A commit-only consumer declines the move and keeps its tracks prop. Timeline selects index 1 from the proposed result, and the sent.from exception accepts that index in the unchanged tracks. The inspector and root Delete now target the 500 ms key. The selection should keep identifying the original key or clear until the move is accepted.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: proposed key index is applied to unacknowledged tracks
- confidence: sure

## Selection survives replacement of its track by a same-timed sibling
- where: packages/ui/src/components/Timeline/timelineState.ts:129 (trackReading)
- scenario: Select a key on the first of two unlabeled sampled tracks with key times [0, 500]. Remove the first track externally. The remaining track now occupies the same path and has the same signature, so Delete can remove its key even though the user selected a key from the removed track.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: selection signature ignores track identity
- confidence: sure

## Retimed nested keys are drawn and moved in the wrong clock
- where: packages/ui/src/components/Timeline/lanes.ts:61 (buildLanes)
- scenario: Expand a nested timeline at 100 ms with rate 2, duration 1000 ms and a child key at local time 800 ms. The lane draws the key at 900 ms and shades its cutoff at 1100 ms, while playback reaches the key at 500 ms and ends the nested run at 600 ms. Dragging or inserting against the ruler also uses the unscaled offset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx, packages/ui/src/components/Timeline/useKeyDrag.ts, packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: child clock assumes offset-only mapping
- confidence: sure

## Nested playback windows are omitted from lane extents
- where: packages/ui/src/components/Timeline/lanes.ts:62 (buildLanes)
- scenario: Set a nested track at 0 with a 1000 ms duration and a parent-clock window of [200, 600]. The collapsed bar starts at 0 and extends to 1000, and the expanded child lane marks a key at 800 as inside playback. The animator hides and stops sampling the track at 600.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: design
- cause: lane bounds only read the child's declared duration
- confidence: sure

## An off-center grab changes a key even when the pointer returns to its starting pixel
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:109 (useKeyDrag)
- scenario: On a 500 px lane spanning 1000 ms, Alt-drag the 500 ms key by grabbing 3 px to the right of its center. Move away, then release back at the grab point. The hook commits 506 ms because it maps the pointer's absolute position to a key time. With no net displacement, the original time should be restored and no edit committed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag discards the initial pointer-to-key offset
- confidence: sure

## Setting a key's value and easing together can discard the value
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:53 (TimelineInspector)
- scenario: A custom key editor has an Apply button that calls commit with a changed value and then setEasing with a changed easing. A host that echoes onChange through React state receives two whole track arrays derived from the same render. The second array restores the old value when React batches the updates. Both requested field edits should survive Apply.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: both editor setters derive replacements from the render snapshot
- confidence: sure

## Removing an identically named sibling transfers its fold state
- where: packages/ui/src/components/Timeline/lanes.ts:47 (buildLanes)
- scenario: Open the second of two nested tracks labeled "Intro" and leave the first shut. The host removes the first. The surviving track's fold changes from Intro#1 to Intro, so its children disappear even though the caller only removed its sibling. The surviving track should keep its open state.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: duplicate fold identity depends on sibling ordinal
- confidence: sure

## Files read

packages/ui/src/components/Timeline/TimelineInspector.tsx
packages/ui/src/components/Timeline/index.ts
packages/ui/src/components/Timeline/keys.ts
packages/ui/src/components/Timeline/lanes.ts
packages/ui/src/components/Timeline/timeScale.ts
packages/ui/src/components/Timeline/timelineState.ts
packages/ui/src/components/Timeline/useKeyDrag.ts

<!-- done: 10 findings, files read: 7 -->
