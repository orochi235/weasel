## A drag can overwrite a replacement key after its original key is removed
- where: packages/ui/src/components/Timeline/keyPart.ts:38 (copyIn)
- scenario: Start dragging the first of two keys. During the drag, the owner replaces that key with a new key in the same slot, keeping the track label and key count. The original and last-written objects are absent, but copyIn still returns the slot, so the next drag update writes to the new key. The edit should lose its target when the selected key is removed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: positional fallback accepts an unverified replacement
- confidence: sure

## A newly inserted nested lane inherits the open state of a deleted lane
- where: packages/ui/src/components/Timeline/lanes.ts:111 (foldsIn)
- scenario: Open the first of two nested tracks labeled Clip, leave the second closed, and delete the first. Insert a new Clip after the surviving one. The survivor retains Clip#1 and the new track gets Clip, which is still in the expanded set, so the new lane opens even though it neither survived nor replaced a track at its position.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: removed folds stay in the expanded set while their names are reused
- confidence: sure

## Reordering simultaneous events silently changes which event is selected
- where: packages/ui/src/components/Timeline/timelineState.ts:163 (trackReading)
- scenario: Select the first of two 500 ms crossings that fire different callbacks. The owner swaps the two event objects. The track still reads as the same label and times, so the selection stays at index zero and an arrow move operates on the other crossing. An external reorder that changes what a selection addresses should clear it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: event selection validation compares times alone
- confidence: sure

## An asynchronous inspector edit uses an obsolete change callback
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:56 (edit)
- scenario: A custom editor starts an asynchronous value lookup and retains commit. Before it completes, the owner rerenders with the same keys and a new onChange that uses current owner state, such as the currently selected save destination. The retained commit passes the key-identity and hold checks against the latest render but invokes the old callback, so the change can be sent to the old destination.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: track list and hold state are read live while the callback is captured
- confidence: sure

## A key on a nested window's exclusive out point is drawn as playable
- where: packages/ui/src/components/Timeline/lanes.ts:72 (buildLanes)
- scenario: Put a sampled key at 500 ms in a nested track starting at zero with window [100, 500]. The animator hides the child at 500 ms because the out point is exclusive. The lane records 500 as an inclusive end, so the mark and graph leave that key looking playable. Under a reversing ancestor, the exclusive endpoint maps to the lower edge instead.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/LaneMarks.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx
- size: design
- cause: lane bounds discard endpoint inclusion
- confidence: sure

## Files read

packages/ui/src/components/Timeline/TimelineInspector.tsx
packages/ui/src/components/Timeline/index.ts
packages/ui/src/components/Timeline/keyPart.ts
packages/ui/src/components/Timeline/keys.ts
packages/ui/src/components/Timeline/lanes.ts
packages/ui/src/components/Timeline/rulerMap.ts
packages/ui/src/components/Timeline/timeScale.ts
packages/ui/src/components/Timeline/timelineState.ts
packages/ui/src/components/Timeline/useKeyDrag.ts
packages/ui/src/components/Timeline/useLaneGraphEdits.ts
packages/ui/src/components/Timeline/useTrackEdits.ts

<!-- done: 5 findings, files read: 11 -->
