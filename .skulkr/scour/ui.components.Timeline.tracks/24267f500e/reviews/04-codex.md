## An unreachable snap stop pulls a graph key to the lane boundary
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:81 (LaneGraph)
- scenario: In a nested numeric lane starting at ruler time 1000 ms, a sibling key at 999 ms is just outside the lane's allowed times. Drag a key to just inside the allowed start, with the sibling stop within snap reach but the lane start absent from the stop list. The key snaps to 999 ms and then clamps to 1000 ms, manufacturing a snap target that the caller never supplied. Dope-sheet mode discards the unreachable stop and leaves the key at the pointer time.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unreachable snap stops passed to the graph layer
- confidence: sure

## Switching a graph lane to read-only leaves its drag preview in the consumer's tracks
- where: packages/ui/src/components/Timeline/Lane.tsx:126 (Lane)
- scenario: Supply Timeline with an onInput that stores the preview tracks, drag a graph key, then switch the timeline to read-only before releasing. Lane removes onKeysInput in that render. LayeredCurveEditor then cancels the active drag, and LaneGraph clears its saved keys and calls onCancel without returning the original keys through onInput. The preview remains applied even though the drag was canceled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/LaneGraph.tsx
- size: function
- cause: cancellation depends on the current preview callback
- confidence: sure

## Releasing a scrub at a new position leaves the playhead at the last move
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:67 (TimeRuler)
- scenario: Press at 200 ms and release at 600 ms with the last delivered move at 550 ms. The release coordinates never reach onSeek, so the playhead stays at 550 ms. The same loss occurs when openPointerSession detects a missed release from a move reporting no held buttons.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: release only clears the pointer session
- confidence: sure

## A zero-duration timeline centers its playhead while drawing its keys at the left edge
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:46 (TimeRuler)
- scenario: Mount a timeline at duration 0 with a sampled key at time 0 and the playhead at time 0. The ruler scale positions every value at the midpoint of a degenerate domain, while Lane uses spanFraction and positions the key at 0%. The playhead and the key representing the same time are separated by half the track.
- evidence: read
- severity: low
- fix:
- size: line
- cause: different degenerate-window position mappings
- confidence: sure

## Virtual clicks do not activate dope-sheet key and event buttons
- where: packages/ui/src/components/Timeline/LaneMarks.tsx:66 (KeyMarks)
- scenario: Activate a dope-sheet key with assistive technology that invokes the button's click without a pointerdown or keydown. The mark advertises role button, but it has no click handler and selection stays on the old key. Segment buttons on the same lane respond to click.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: function
- cause: button activation wired only to pointer and keyboard events
- confidence: sure

## An endless animated timeline opens with an unusable time scale
- where: packages/ui/src/components/Timeline/AnimatedTimeline.tsx:42 (AnimatedTimeline)
- scenario: Render an AnimatedTimeline for a handle with the animator's supported duration Infinity and a key at 500 ms, without a controlled window. Timeline takes the whole duration as the window. Finite keys collapse at the left edge, and scrubbing at the midpoint maps to Infinity instead of a usable finite time. An endless handle needs a finite visible span even though its duration is unbounded.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: default visible extent copies an unbounded duration
- confidence: sure

## Reordering a graph key reports its new index against the old key list
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:111 (LaneGraph)
- scenario: In a commit-only Timeline, drag key 0 past key 1 and release. The curve editor publishes the sorted final state through onLayerChange before calling onLayerCommit. LaneGraph immediately calls onSelect(1), so Timeline reports selection of index 1 while the consumer still has the old tracks, where that index identifies the other key. The commit then sends the reordered tracks and reports index 1 again. The same ordering occurs on an arrow step across a neighbor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: final edit states handled as selection-only input
- confidence: sure

## Double-clicking within a graph key's hit area can insert a second key
- where: packages/ui/src/components/Timeline/Lane.tsx:109 (Lane)
- scenario: Set the graph key hit radius to 20 px and double-click 12 px to the right of a diamond, at a point whose DOM target is the bare SVG. The curve editor's geometric hit test claims both presses as presses on the existing key. Lane checks only DOM ancestors for the double-click and inserts a new key at that same position, although the presses landed on a key.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/LaneGraph.tsx
- size: function
- cause: DOM target check disagrees with graph hit testing
- confidence: sure

## Focus stays on a different graph key after a drag reorders the keys
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:142 (LaneGraph)
- scenario: Focus graph key 0, then drag it past key 1. The key marks are keyed by index, so after commit the focused SVG node at index 0 represents the other key while the dragged key is selected at index 1. Pressing an arrow immediately afterward edits the other key. Dope-sheet drags and graph arrow steps both move focus when the edited key changes index.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: function
- cause: graph pointer commits omit focus transfer
- confidence: sure

## Files read

packages/ui/src/components/Timeline/AnimatedTimeline.tsx
packages/ui/src/components/Timeline/Lane.tsx
packages/ui/src/components/Timeline/LaneGraph.tsx
packages/ui/src/components/Timeline/LaneMarks.tsx
packages/ui/src/components/Timeline/TimeRuler.stories.module.css
packages/ui/src/components/Timeline/TimeRuler.stories.tsx
packages/ui/src/components/Timeline/TimeRuler.tsx

<!-- done: 9 findings, files read: 7 -->
