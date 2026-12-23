## An open key edit can switch to a replacement key at the same index
- where: packages/ui/src/components/Timeline/keyPart.ts:41 (copyIn)
- scenario: While a drag is open, a controlled owner replaces the dragged key with an unrelated key at the same index, retaining the track label and list lengths. The next drag update can move the replacement; cancel can restore the original key's time onto it.
- evidence: read
- severity: medium
- size: function
- cause: the copy fallback accepts a positional match without checking the last written entry
- confidence: sure

## Selecting a segment can reveal the previous key again when the segment is dropped
- where: packages/ui/src/components/Timeline/timelineState.ts:110 (selectSegment)
- scenario: A controlled owner keeps its selected key prop while the user selects an easing segment, as the hook explicitly supports. Folding the segment's lane clears the segment and immediately reveals the old key again, potentially on the folded lane. Taking the segment should give up the previous key until a new selection arrives.
- evidence: read
- severity: medium
- size: function
- cause: the given key is masked only while the segment exists
- confidence: sure

## Reopening a parent can expand the wrong same-named child
- where: packages/ui/src/components/Timeline/lanes.ts:52 (buildLanes)
- scenario: Open a parent and the second of two child timelines labeled Intro. Reorder the children while the parent is open, preserving their objects, so the now-first child keeps Intro#1. Close and reopen the parent. The closed build omits both children from foldsOf, so reopening assigns ordinals in the new order and opens the other child.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: hidden descendants lose their fold assignments while their expanded flags survive
- confidence: sure

## Reordering simultaneous event crossings silently retargets the selection
- where: packages/ui/src/components/Timeline/timelineState.ts:163 (trackReading)
- scenario: Select the first of two event crossings at 500 ms that fire different callbacks. Swap their order in the controlled tracks. The selected index now names the other callback, and a subsequent Delete-free edit such as moving the selected crossing operates on that other event. The external reorder should invalidate the selection, as it does when sampled keys with distinct values exchange indices at the same time.
- evidence: read
- severity: medium
- size: function
- cause: event selection signatures contain times without event identity
- confidence: sure

## A delayed inspector commit can overwrite newer tracks after the inspector unmounts
- where: packages/ui/src/components/Timeline/TimelineInspector.tsx:46 (edit)
- scenario: A consumer key editor saves commit for a delayed input. The host hides the Timeline while keeping its controlled tracks in parent state, then updates another lane. The delayed callback still passes the inspector's held and key checks against its last mounted tracks and can send a whole replacement list that discards the newer lane edit. A callback from the unmounted inspector should no longer publish.
- evidence: read
- severity: medium
- size: function
- cause: retained callbacks read the last mounted snapshot without a lifetime guard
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
