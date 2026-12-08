## Making a timeline read-only during a graph drag strands its preview
- where: packages/ui/src/components/Timeline/Lane.tsx:126 (Lane)
- scenario: Echo a numeric key drag's onInput back into tracks, then set readOnly before release. The curve editor cancels the gesture and the timeline reports onCancel, but the consumer keeps the previewed keys and preview selection instead of receiving the original keys.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the hold removes the callback used to restore the preview
- confidence: sure

## A nested bar shows the child's duration in place of its playback span
- where: packages/ui/src/components/Timeline/Lane.tsx:223 (NestedBar)
- scenario: In a 2,000 ms parent, place a 1,000 ms child at 200 ms with rate 2. The bar ends at 1,200 ms, although the animator's parent-time extent ends at 700 ms. Loop counts and remap lengths are also ignored, and a track gated by a parent-time window paints outside that window.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/lanes.ts, packages/animator/src/index.ts, packages/animator/src/timeline/index.ts
- size: function
- cause: the bar bypasses parent-time extent and window calculations
- confidence: sure

## Expanded nested keys use child times even when playback retimes them
- where: packages/ui/src/components/Timeline/Lane.tsx:83 (Lane)
- scenario: Expand a child placed at 200 ms with rate 2 and a key at child time 800 ms. The lane labels and draws it at 1,000 ms, so scrubbing directly above it reads the child at 1,600 ms instead of 800 ms. Dragging or inserting at the desired parent time also writes a child time using only the offset.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/lanes.ts, packages/ui/src/components/Timeline/useKeyDrag.ts, packages/ui/src/components/Timeline/LaneGraph.tsx, packages/ui/src/components/Timeline/LaneMarks.tsx, packages/ui/src/components/Timeline/Timeline.tsx
- size: design
- cause: child-to-parent time conversion assumes unit rate and a single pass
- confidence: sure

## A graph reorder publishes a selection against the old key list
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:111 (onLayerChange)
- scenario: Drag index 0 past index 1 or use an arrow nudge that crosses a neighbor. The layer publishes the final state to onLayerChange before calling onLayerCommit. The timeline's onSelectionChange receives index 1 while that index still names the neighbor in the committed list, then receives index 1 again after onChange. A consumer tracking selection against its committed tracks observes the wrong key transiently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection-only routing also processes key edits before their commit
- confidence: sure

## Pointer focus stays on the wrong graph key after reordering
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:142 (onLayerCommit)
- scenario: Press a graph key and drag it past its neighbor. The focused SVG diamond keeps its index, while the selection follows the moved key to a different index. Pressing Delete then deletes the neighbor because Timeline resolves Delete from the focused mark. Dope-sheet drags explicitly refocus after a reorder, and graph arrow nudges do so in the keyframe layer.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: function
- cause: graph pointer commits do not request focus to follow the selected index
- confidence: sure

## Graph snapping can pull a key to a boundary with no snap stop there
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:81 (LaneGraph)
- scenario: A nested row starts at 600 ms, a different lane supplies a stop at 598 ms, and no stop sits at 600 ms. Drag just inside the row to ruler time 602 ms with a snap reach of at least 4 ms. The keyframe layer attracts to the unreachable stop and then clamps to 600 ms, while the dope sheet filters the stop out and lands at 602 ms.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: graph snap candidates are not filtered to the reachable range
- confidence: sure

## A graph lane stops flagging keys that its parent timeline never plays
- where: packages/ui/src/components/Timeline/Lane.tsx:115 (Lane)
- scenario: Give a nested timeline a 500 ms duration and a numeric key at 700 ms. In the dope sheet the key is dimmed as past the end. Switch to graph mode and the same key looks like a playable one, because LaneGraph receives neither the row end nor the per-key status.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/LaneGraph.tsx, packages/ui/src/components/CurveEditor/keyframeMarks.tsx
- size: design
- cause: playback cutoff styling is dropped on the graph path
- confidence: sure

## Zooming leaves clipped dope-sheet marks in the tab order
- where: packages/ui/src/components/Timeline/LaneMarks.tsx:68 (KeyMarks), packages/ui/src/components/Timeline/LaneMarks.tsx:31 (SegmentMarks)
- scenario: Zoom a 10-second timeline to the final second and Tab through a lane with keys in its first five seconds. The clipped keys and segments still have tabIndex 0, so keyboard focus can disappear into off-window marks and edits can act on an invisible key.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx, packages/ui/src/components/CurveEditor/keyframeMarks.tsx
- size: function
- cause: mark focusability is independent of the visible window
- confidence: sure

## Distinct fractional key times collapse to the same accessible name
- where: packages/ui/src/components/Timeline/LaneMarks.tsx:68 (KeyMarks)
- scenario: Zoom to 1,000–1,001 ms with keys at 1,000.1 and 1,000.4 ms. The marks are visually separated and the ruler distinguishes fractional ticks, but both buttons are named as keys at 1s. Segments and graph keys use the same rounding helper.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/timeScale.ts, packages/ui/src/components/Timeline/LaneGraph.tsx
- size: function
- cause: mark names round to whole milliseconds regardless of zoom
- confidence: sure

## The playhead disappears at the ruler's right endpoint
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:109 (TimeRuler)
- scenario: Play to the end of a 1,000 ms timeline with its full window shown. The cursor is a one-pixel strip whose left edge is at 100%, entirely outside the ruler's clipped box. The stopped playhead should remain visible at the end.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Ruler/Ruler.module.css
- size: line
- cause: the end cursor has no inward alignment
- confidence: sure

## A zero-length window places the playhead away from its keys
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:46 (TimeRuler)
- scenario: Show a zero-duration timeline with a key and playhead both at 0 ms. The linear scale puts the playhead in the middle, while the lane's spanFraction puts the key at the left edge for the same time.
- evidence: read
- severity: low
- fix:
- size: line
- cause: ruler and lane use different mappings for a zero-width domain
- confidence: sure

## Scrubbing an endless AnimatedTimeline can throw
- where: packages/ui/src/components/Timeline/AnimatedTimeline.tsx:42 (AnimatedTimeline)
- scenario: Bind a handle created with duration Infinity and omit window. Timeline defaults the visible window to [0, Infinity]. A click halfway across the ruler sends Infinity to handle.seek, which rejects all non-finite times, instead of scrubbing within a finite visible window.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts, packages/ui/src/components/Timeline/TimeRuler.tsx
- size: function
- cause: an unbounded duration is used as the visible scale
- confidence: sure

## Scrubbing ignores the final pointer position
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:67 (TimeRuler)
- scenario: Press at 200 ms, move to 500 ms, then release at 700 ms with no intervening pointermove, as can happen when motion events are coalesced. The session ends at 500 ms because the end callback only clears the session, although the release supplies its own coordinates.
- evidence: read
- severity: low
- fix:
- size: line
- cause: release coordinates are discarded
- confidence: sure

## Touch scrubs can be canceled by native panning
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:60 (TimeRuler)
- scenario: Drag the ruler horizontally with a finger in a page that allows native panning. The ruler has no touch-action restriction, so the browser can take over the gesture and send pointercancel, ending the scrub as soon as it recognizes the pan.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: line
- cause: the scrub surface does not reserve its drag axis
- confidence: likely

## Removing a graphed track during a drag can bring it back
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:132 (onLayerCancel)
- scenario: Echo onInput into tracks, begin dragging the last numeric lane, then remove that track externally. Unmounting its curve editor cancels the gesture. LaneGraph replays the old keys through the lane's last onKeysInput, whose captured tracks still contain the removed track, so echoing that callback restores the deleted lane. The dope-sheet teardown explicitly suppresses this stale revert.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.tsx
- size: function
- cause: unmount cancellation restores a preview through an obsolete track list
- confidence: sure

## Replacing an animation handle leaves the old key drag able to commit
- where: packages/ui/src/components/Timeline/AnimatedTimeline.tsx:39 (AnimatedTimeline)
- scenario: Begin a dope-sheet drag on handle A, then replace the handle prop with handle B while retaining the same lane index. The lane and pointer session survive. On release, the press-time callback writes to A, and graftTrack can use B's currently displayed list as the base, transferring unrelated tracks from B into A. The gesture should end when the bound handle changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/useKeyDrag.ts, packages/ui/src/components/Timeline/Timeline.tsx
- size: function
- cause: gesture lifetime is independent of handle identity
- confidence: sure

## Files read

packages/ui/src/components/Timeline/AnimatedTimeline.tsx
packages/ui/src/components/Timeline/Lane.tsx
packages/ui/src/components/Timeline/LaneGraph.tsx
packages/ui/src/components/Timeline/LaneMarks.tsx
packages/ui/src/components/Timeline/TimeRuler.stories.module.css
packages/ui/src/components/Timeline/TimeRuler.stories.tsx
packages/ui/src/components/Timeline/TimeRuler.tsx

<!-- done: 16 findings, files read: 7 -->
