## Nested lane times ignore the nested playback clock
- where: packages/ui/src/components/Timeline/lanes.ts:62 (buildLanes)
- scenario: Expand a nested timeline at 100ms with duration 400ms and rate 2. An event at local 200ms fires at ruler time 200ms, but its mark is drawn and edited at 300ms. The lane also marks the cutoff at 500ms instead of the end of the 200ms pass at ruler time 300ms. Nested loops, remaps, and parent-time visibility windows likewise have no effect on the lane's position or cutoff.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx, packages/ui/src/components/Timeline/Timeline.tsx, packages/ui/src/components/Timeline/useKeyDrag.ts
- size: design
- cause: nested time modeled as a fixed offset
- confidence: sure

## A dope-sheet drag can replace an unrelated track inserted ahead of its lane
- where: packages/ui/src/components/Timeline/keys.ts:54 (graftTrack)
- scenario: Start dragging a sampled key on track A at index 0. While the press is held, insert a new event track B at index 0 through a tracks prop update, moving A to index 1. The row at index 0 keeps its mounted Lane and pointer session. A move or release grafts the press-time sampled A into index 0 of the live array, overwriting B and leaving two versions of A. The drag should follow A or cancel safely.
- evidence: read
- severity: high
- fix: packages/ui/src/components/Timeline/Timeline.tsx, packages/ui/src/components/Timeline/useKeyDrag.ts
- size: design
- cause: stale positional track address used as identity
- confidence: sure

## A stale controlled selection comes back without a new selection prop
- where: packages/ui/src/components/Timeline/timelineState.ts:66 (useKeyAndSegment)
- scenario: Hold selection at track 0, key 1. Insert a key earlier in that track from outside the Timeline while keeping the selection prop fixed. The selection clears and reports null. Undo the insertion without changing the selection prop. The old track signature matches the untouched pin and the key selection and inspector return, although the selection is supposed to stay clear until the caller supplies another selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stale status is recomputed without a persistent invalidation
- confidence: sure

## A controlled key and an internal segment can both remain selected
- where: packages/ui/src/components/Timeline/timelineState.ts:89 (useKeyAndSegment)
- scenario: Pass a non-null controlled key selection without onSelectionChange, or keep that selection when onSelectionChange receives null. Click a segment on another row. The key remains selected while the segment is also selected and its easing picker replaces the key editor. The two selection types should be mutually exclusive even while the consumer keeps its controlled key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: segment is taken before the controlled key is cleared
- confidence: sure

## Leaving the browser during a lane press can strand the keyboard edit lock
- where: packages/ui/src/components/Timeline/timelineState.ts:144 (useKeyEditsHeldByPress)
- scenario: Press a key, switch windows while holding the mouse button, and release outside the browser. The drag session cancels on blur. The keyboard guard keeps the pointer ID because it only observes up, cancel, and buttonless moves. Return by keyboard and try Delete or an arrow with focus on the key. The edit stays blocked until a matching pointer event arrives.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press tracking has no blur recovery
- confidence: sure

## An unmounted Timeline leaves its press listeners registered
- where: packages/ui/src/components/Timeline/timelineState.ts:150 (useKeyEditsHeldByPress)
- scenario: A parent removes the timeline after a lane press, before release. Its three window listeners stay registered until a matching pointer event, which may never arrive if the user releases outside the window. Unmount should remove each listener immediately.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: press listeners have no component teardown
- confidence: sure

## A drag moves the key even when the pointer returns to its original press point
- where: packages/ui/src/components/Timeline/useKeyDrag.ts:108 (useKeyDrag)
- scenario: A key at 500ms is centered at x=250 on a 500px lane showing 0–1000ms. Hold Alt and grab its mark at x=252, move away, then release at x=252. The drag commits 504ms although the pointer returned to its press position. A horizontal drag should preserve the grab offset and returning to the press position should leave the original key time.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: absolute pointer position replaces key position
- confidence: sure

## A saved key editor callback can overwrite current tracks after editing has been disabled
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:53 (TimelineInspector)
- scenario: A consumer editor captures commit before asynchronous validation. While validation runs, the parent makes the timeline read-only and updates another track. Calling the captured commit uses the old editable flag and emits a replacement based on the old tracks, changing the locked timeline and discarding the unrelated edit. A delayed commit should respect the current hold and preserve current tracks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor callbacks close over render-time hold and track data
- confidence: sure


## Declining a key move can leave the selection on a different key
- where: packages/ui/src/components/Timeline/timelineState.ts:85 (useKeyAndSegment)
- scenario: Start with keys at 100ms and 200ms. Drag the first beyond the second, and have the consumer decline the onChange proposal by retaining its original tracks. selectKey installs index 1 from the proposed order, and readsOwn accepts the unchanged tracks as pending. The inspector now shows the 200ms key and Delete removes it. Until the proposed ordering appears, selection should continue to address the key the user moved in the displayed tracks.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: post-edit index applied to pre-edit tracks
- confidence: sure

## A lane press inside an iframe locks keyboard editing after the pointer is released
- where: packages/ui/src/components/Timeline/timelineState.ts:150 (useKeyEditsHeldByPress)
- scenario: Portal a Timeline from the main document into a same-origin iframe. Press and release a key inside the iframe. React handles the press, and the drag session observes release in the mark's ownerDocument, but the keyboard guard listens on the main window and never observes the release. Arrow steps and Delete remain blocked in the iframe.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release listeners use the module's window instead of the lane's window
- confidence: sure

## An endless timeline collapses finite key times onto one point and produces non-finite edit times
- where: packages/ui/src/components/Timeline/timelineState.ts:26 (useTimeWindow)
- scenario: Mount AnimatedTimeline on a handle with duration Infinity and finite keys at 100ms and 500ms, without passing a window. The default window is [0, Infinity], so both marks resolve to 0%. Dragging to an interior lane position with Alt yields Infinity through the span map and slider, which moveKey accepts. The editor needs a finite visible window for an endless playback duration.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/TimeRuler.tsx
- size: design
- cause: playback extent used as a finite display span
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
