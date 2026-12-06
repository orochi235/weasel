## Graph stories cannot switch back to the dope sheet
- where: packages/ui/src/components/Timeline/Timeline.stories.tsx:54 (Graph)
- scenario: Open Graph or GraphBezier and activate the Graph switch. The switch stays checked because Harness passes the story's controlled mode through without updating it after the switch reports a change. The switch should show the dope sheet.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fixed controlled mode
- confidence: sure

## The story frame does not constrain the timeline's height
- where: packages/ui/src/components/Timeline/Timeline.stories.module.css:3 (.frame)
- scenario: Open Nested, expand blink, and switch to Graph. Five lanes at a minimum of 72px already exceed the 240px frame before the ruler and transport. The frame has a height, but its block child still sizes to its content, so the timeline spills out of the frame instead of scrolling its lanes.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unconstrained flex container inside fixed-height block
- confidence: sure

## A dope-sheet drag can replace a different track
- where: packages/ui/src/components/Timeline/Timeline.tsx:214 (bindLaneEdits)
- scenario: Start dragging a key on track B at index 1 in [A, B]. While the pointer is down, an external update inserts X at index 0, yielding [X, A, B]. Releasing the drag grafts the press-time B into index 1 and emits [X, edited B, B], deleting A. The edit should follow B or be canceled if B can no longer be identified. The same graft on Escape can replace A with the original B if the drag sent a preview.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: press-time index reused against a changed track list
- confidence: sure

## Holding the timeline during a graph drag leaves its preview applied
- where: packages/ui/src/components/Timeline/Timeline.tsx:234 (bindLaneEdits)
- scenario: In graph mode, echo onInput into tracks, drag a numeric key, then set readOnly while the pointer is down. The curve editor cancels, but Lane has already removed onKeysInput and LaneGraph cannot return the original keys. onCancel still fires, leaving the caller's tracks at the preview. Cancellation should restore the original keys before notifying the caller.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx
- size: function
- cause: graph rollback shares the live callback removed by the hold
- confidence: sure

## Zoomed-out-of-view marks stay in the keyboard tab order
- where: packages/ui/src/components/Timeline/Timeline.tsx:125 (Timeline)
- scenario: Show a dope sheet with keys at 100 and 900 ms through a window of 800 to 1000 ms. Tab into the lanes. The 100 ms key and any wholly offscreen segments remain tabbable even though the lane clips them. A keyboard user can land on an invisible control and move or delete a key they cannot see.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/LaneMarks.tsx
- size: function
- cause: mark reachability ignores the visible time window
- confidence: sure

## A right-to-left container puts graph value labels outside the timeline
- where: packages/ui/src/components/Timeline/Timeline.module.css:10 (.lane)
- scenario: Open a numeric graph lane under an Arabic or Hebrew page's dir="rtl". The flex row moves the label column to the right, but the graph still draws its value labels off the physical left edge of the track. The lanes container clips those values and the padding reserved for them is on the other side.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inherited flex direction conflicts with a left-origin plot
- confidence: sure

## The default window collapses finite keys for an endless timeline
- where: packages/ui/src/components/Timeline/Timeline.tsx:82 (Timeline)
- scenario: Pass duration={Infinity}, as supported by an animator timeline, with distinct keys at 100 and 1000 ms and omit window. The default window is [0, Infinity], so both finite times map to 0% and the ruler emits no ticks. The editor needs a finite visible window to show and scrub an endless timeline.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: unbounded duration used as the viewport
- confidence: sure

## Folding a lane during a dope-sheet drag leaves its preview applied
- where: packages/ui/src/components/Timeline/Timeline.tsx:158 (Timeline)
- scenario: Echo onInput into tracks, expand a nested timeline, and drag a child key with one finger. Activate the parent's disclosure with another finger before releasing the first. Timeline removes the child's Lane. The lane's teardown cancels the pointer session but suppresses both the revert and onCancel, so the caller keeps the draft and receives no close for any preview transaction. Folding should cancel the edit and restore its preview.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/useKeyDrag.ts
- size: function
- cause: removing a folded lane suppresses drag rollback
- confidence: sure

## Deeply nested lanes shift their keys away from the ruler
- where: packages/ui/src/components/Timeline/Timeline.module.css:25 (.laneLabel)
- scenario: Expand a timeline chain to a numeric lane ten levels deep and show Graph. The 120px indent alone uses the full default gutter, and the start and end padding add more. A flex item's border box cannot shrink below its padding, so this lane's plot starts to the right of the ruler's zero and places keys at different horizontal positions from their ruler times.
- evidence: read
- severity: low
- fix:
- size: line
- cause: depth padding exceeds the fixed gutter width
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 9 findings, files read: 4 -->
