## Scrubbing ignores the release position
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:67 (TimeRuler)
- scenario: Press at 200 ms, move to 400 ms, then release at 450 ms before another pointermove is delivered → the playhead stays at 400 ms instead of seeking to the release position.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release only clears the pointer session
- confidence: sure

## Dope-sheet key buttons ignore synthesized activation clicks
- where: packages/ui/src/components/Timeline/LaneMarks.tsx:76 (KeyMarks)
- scenario: Activate a key through an assistive technology that invokes the button via a synthesized click → the key remains unselected. Pointer activation and Enter or Space select it, as does click activation for the adjacent dope-sheet segment buttons.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: function
- cause: key marks have no click activation
- confidence: sure

## Switching handles during a graph drag can write the old handle's keys into the new handle
- where: packages/ui/src/components/Timeline/AnimatedTimeline.tsx:39 (AnimatedTimeline)
- scenario: Begin moving a graph key on handle A, then switch to handle B with a numeric track at the same row path before releasing → reconciliation retains the lane and its in-flight key list from A, while the latest graph commit callback calls B's edit with that key list. Switching the handle should end A's edit without changing B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editor gesture state survives a handle change
- confidence: sure

## Making a graph lane read-only drops the callback needed to roll back its preview
- where: packages/ui/src/components/Timeline/Lane.tsx:126 (Lane)
- scenario: Echo a graph drag's onInput back into tracks, then set readOnly while the drag is active → the curve editor cancels the gesture, but Lane has removed the input callback that LaneGraph uses to restore the original keys. The canceled position remains in the tracks even though onCancel fires.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: preview and rollback share a callback that the hold removes
- confidence: sure

## An unreachable graph snap stop can win over a reachable stop
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:81 (LaneGraph)
- scenario: On a nested lane starting at 600 ms, drag toward 601 ms with ruler stops at 598 and 606 ms within the snap radius → graph mode picks 598 and clamps to 600, while the dope sheet excludes 598 and snaps to 606. The reachable stop should win in either mode.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snap candidates are not filtered to the editable interval
- confidence: sure

## A graph edit can report the new selection against the old keys
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:110 (LaneGraph.onLayerChange)
- scenario: Select key 0 and step it to the right past key 1 → the layer publishes the reordered keys and LaneGraph immediately reports index 1 while the consumer still has its original key list. The following commit publishes the keys and reports index 1 again. A consumer resolving the first callback sees the other key.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final edit states use the selection-only input path before commit
- confidence: sure

## A seek that synchronously unmounts the ruler leaves a pointer session behind
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:62 (TimeRuler.onPointerDown)
- scenario: Use a ruler in a popover whose onSeek selects a time and synchronously closes the popover with flushSync → cleanup runs before any session exists, then the press handler installs document listeners for the removed ruler. A later pointermove can call the removed ruler's onSeek again.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the first seek runs before the pointer session is registered
- confidence: sure

## Touch scrolling can take over a ruler scrub
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:100 (TimeRuler)
- scenario: Drag horizontally on the ruler with a finger inside a horizontally scrollable editor or page → the browser can claim the gesture for scrolling and send pointercancel, ending the scrub after its initial seek. The ruler needs to reserve the horizontal gesture so the scrub can continue.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: line
- cause: the ruler leaves native horizontal touch panning enabled
- confidence: likely

## Focus can stay on the old graph key index after a drag reorders the keys
- where: packages/ui/src/components/Timeline/Lane.tsx:127 (Lane)
- scenario: Focus the first graph key, then drag it past the second and release → the selection follows the moved key, but the focused SVG mark is reused for the original index, which now represents the other key. Pressing Delete then targets that other key. The dope-sheet drag sets the lane's focus-follow flag for this case.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: graph commits bypass the lane's focus-follow path
- confidence: likely

## Files read

packages/ui/src/components/Timeline/AnimatedTimeline.tsx
packages/ui/src/components/Timeline/Lane.tsx
packages/ui/src/components/Timeline/LaneGraph.tsx
packages/ui/src/components/Timeline/LaneMarks.tsx
packages/ui/src/components/Timeline/TimeRuler.stories.module.css
packages/ui/src/components/Timeline/TimeRuler.stories.tsx
packages/ui/src/components/Timeline/TimeRuler.tsx

<!-- done: 9 findings, files read: 7 -->
