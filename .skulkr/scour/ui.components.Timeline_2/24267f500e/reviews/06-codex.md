## The story frame does not constrain the Timeline's height
- where: packages/ui/src/components/Timeline/Timeline.stories.module.css:1 (.frame)
- scenario: Open Graph and expand the panel's contents by selecting a key. Two 72px graph lanes, the event lane, the ruler, the transport and the inspector can exceed 240px. The timeline is a normal block child of the fixed-height frame, so it grows past the frame and its lane scroller never receives a height limit.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed-height wrapper without child sizing
- confidence: sure

## Deeply indented labels shift their tracks away from the time ruler
- where: packages/ui/src/components/Timeline/Timeline.module.css:17 (.laneLabel)
- scenario: Expand several nested timelines with the default 120px gutter. Once the label's depth padding plus end padding exceeds 120px, its border-box cannot fit that padding into the flex basis. The track starts to the right of the ruler's time origin, so a key's visual position and pointer mapping disagree with the ruler.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: indentation on the fixed-width flex item
- confidence: sure

## Zoomed-out-of-view marks can still take presses in the label gutter
- where: packages/ui/src/components/Timeline/Timeline.module.css:49 (.laneTrack)
- scenario: Pan until a dope key's center is a few pixels to the left of the window, then press the exposed part over the label column. The clip margin preserves and hit-tests this portion of the off-window key, so it can select or start a drag from the gutter. The margin is intended to preserve keys centered at the window edge.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: function
- cause: overflow clip margin also admits off-window marks
- confidence: sure

## The graph stories' Graph switch cannot switch to dope mode
- where: packages/ui/src/components/Timeline/Timeline.stories.tsx:53 (Graph and GraphBezier)
- scenario: Click the enabled Graph switch in Graph or GraphBezier. The stories supply a controlled `mode: 'graph'`, and Harness provides no handler that changes it. The switch stays checked and the graph remains on screen.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controlled mode without a state update
- confidence: sure

## A dope drag can replace an unrelated track after a track is inserted
- where: packages/ui/src/components/Timeline/Timeline.tsx:215 (bindLaneEdits)
- scenario: Start dragging a key on track A at path [0]. Before releasing, have the parent insert track B before A. On release, `moved` still applies the drag to the original A and grafts that whole track into the current path [0], replacing B and leaving a second A at [1]. A canceled drag that has sent input can also overwrite B through the same stale path.
- evidence: read
- severity: high
- fix: packages/ui/src/components/Timeline/keys.ts
- size: design
- cause: press-time index path reused after structural edits
- confidence: sure

## A dope drag discards other changes to the track it edits
- where: packages/ui/src/components/Timeline/Timeline.tsx:215 (bindLaneEdits)
- scenario: Drag the first key while a host updates the value of the second key on the same track, keeping the track at the same path. Releasing sends the press-time track with only the first key moved, restoring the second key's old value. With live previews, Escape can also undo that unrelated update.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: whole-track replacement from the press snapshot
- confidence: sure

## Applying a hold during a graph drag leaves the preview in the caller's tracks
- where: packages/ui/src/components/Timeline/Timeline.tsx:173 (Timeline)
- scenario: Set `onInput={setTracks}`, drag a numeric graph key far enough to publish a preview, then set `readOnly` or `disabled` before release. The hold cancels the curve gesture, but the lane has already removed its `onKeysInput` callback. LaneGraph calls `onCancel` without returning the original keys, leaving the uncommitted position in the caller's state. The dope path still sends its revert under the same hold.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx
- size: function
- cause: hold gates the callback needed for rollback
- confidence: sure

## Delete in a nested read-only Timeline can delete a key from the outer Timeline
- where: packages/ui/src/components/Timeline/Timeline.tsx:198 (onTimeline)
- scenario: Render a read-only reference Timeline inside an editable Timeline's `renderKeyEditor`. Focus the inner Timeline's first key on row 0 and press Delete. The inner Timeline refuses the edit and lets the event bubble. The outer Timeline accepts any ancestor with `data-lane-key`, resolves the inner row key "0" against its own rows, and deletes its own first key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard ownership checks accept another timeline's marks
- confidence: sure

## A ruler press started under a hold can seek after the hold lifts
- where: packages/ui/src/components/Timeline/Timeline.tsx:151 (Timeline)
- scenario: Press the ruler while a read-only or disabled state is active, then let an external operation lift the hold while the pointer is still pressed. Moving the pointer now calls `onSeek` without a fresh press because the no-op callback allowed TimeRuler to open a scrub session and that session uses the latest callback.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/TimeRuler.tsx
- size: function
- cause: hold gates only the seek callback
- confidence: sure

## A zero-valued label bypasses the Timeline label wrapper
- where: packages/ui/src/components/Timeline/Timeline.tsx:135 (Timeline)
- scenario: Pass `label={0}` to identify the first timeline by number. The label prop accepts React nodes, but the truthiness test discards 0, so the label is missing. Other numeric labels render in the label slot.
- evidence: read
- severity: low
- fix:
- size: line
- cause: truthiness check on a React node
- confidence: sure

## Folding a lane during a dope drag leaves an uncommitted preview applied
- where: packages/ui/src/components/Timeline/Timeline.tsx:175 (Timeline)
- scenario: With `onInput={setTracks}`, drag a key in an expanded nested timeline, then fold its parent with a second touch or with the keyboard on a focused disclosure. The row unmounts while its track remains in the caller's data. The drag teardown suppresses rollback and `onCancel`, so reopening the fold shows the previewed position even though no edit was committed.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/useKeyDrag.ts, packages/ui/src/components/Timeline/timelineState.ts
- size: function
- cause: folding tears down the drag without settling its preview
- confidence: sure

## Lane press listeners survive Timeline teardown
- where: packages/ui/src/components/Timeline/Timeline.tsx:157 (Timeline)
- scenario: Press a lane, then remove the Timeline and switch windows before releasing the pointer. If the original window misses the release, the press guard's three capture listeners remain on it until that pointer ID produces a qualifying event. A touch ID that never recurs leaves the listeners and their captured state behind indefinitely.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: function
- cause: window listener lifetime depends entirely on pointer events
- confidence: sure

## Graph value labels disappear in right-to-left layouts
- where: packages/ui/src/components/Timeline/Timeline.module.css:122 (.lane[data-graph='true'] .laneLabel)
- scenario: Put a numeric graph lane inside a document with `dir="rtl"`. The flex row puts the label column to the right and reserves room there for value labels, while the graph's value labels still extend from its physical left edge. The lanes' horizontal overflow clips the labels at that edge, leaving the value axis unreadable.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/LaneGraph.tsx
- size: function
- cause: logical gutter placement paired with a physical left value axis
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 13 findings, files read: 4 -->
