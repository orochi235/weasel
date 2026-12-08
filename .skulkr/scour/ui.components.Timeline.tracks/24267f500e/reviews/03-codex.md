## Holding a graph lane mid-drag leaves its last preview applied
- where: packages/ui/src/components/Timeline/Lane.tsx:126 (Lane)
- scenario: Echo a graph key drag's onInput into tracks, then make the timeline read-only while the pointer is still down. The layer cancels, but Lane has already stripped onKeysInput. LaneGraph calls onCancel without returning the original keys, so the caller retains the uncommitted move.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/LaneGraph.tsx
- size: function
- cause: edit gating also gates preview rollback
- confidence: sure

## Timeline key and event buttons ignore click-only activation
- where: packages/ui/src/components/Timeline/LaneMarks.tsx:67 (KeyMarks)
- scenario: Activate a dope-sheet key through an assistive technology that dispatches a synthesized click. The role=button mark has pointer-down and keyboard handlers only, so selection and the inspector stay where they were. Segment buttons in the same row accept click activation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: function
- cause: button activation wired only to physical input
- confidence: sure

## Zoomed dope-sheet lanes tab to invisible keys and segments
- where: packages/ui/src/components/Timeline/LaneMarks.tsx:31 (SegmentMarks), packages/ui/src/components/Timeline/LaneMarks.tsx:67 (KeyMarks)
- scenario: Zoom to 4–5 seconds on a track with keys and complete segments at 0–3 seconds, then tab through the lane. The off-window marks keep tabIndex=0 even though the lane track clips them and cannot scroll them into view. Focus disappears for those stops.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx
- size: function
- cause: focusability ignores the displayed time window
- confidence: sure

## A large track list can make AnimatedTimeline edits throw
- where: packages/ui/src/components/Timeline/AnimatedTimeline.tsx:34 (AnimatedTimeline)
- scenario: Open a generated timeline with a few hundred thousand lightweight event tracks and edit a key. Spreading every replacement track into one splice call exceeds browser argument limits and rejects the edit. Replacing the array contents should work regardless of the engine's argument limit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: unbounded argument spread
- confidence: likely

## Nested timeline bars misstate the playback interval
- where: packages/ui/src/components/Timeline/Lane.tsx:223 (NestedBar)
- scenario: Give a nested track at 0 an own duration of 1000 ms and rate 2. With a 2000 ms parent window the bar ends at 1000 ms, but the child finishes at 500 ms. Finite loops and remaps also change the parent's elapsed time without changing the bar's input span. A track with a placement window can likewise show a bar where the animator has no active track.
- evidence: read
- severity: medium
- fix: packages/animator/src/index.ts, packages/ui/src/components/Timeline/lanes.ts
- size: design
- cause: uses child duration as parent playback interval
- confidence: sure

## Graph edits publish a re-sorted selection before the replacement tracks
- where: packages/ui/src/components/Timeline/LaneGraph.tsx:111 (onLayerChange)
- scenario: Move the selected graph key from index 0 past its neighbor at index 1. The layer publishes its final state through onInput before it calls onChange. LaneGraph forwards index 1 as a selection against the existing track, where that index still identifies the neighbor. Timeline then publishes the edited tracks and selects index 1 again. A selection callback that resolves the index against its current tracks receives the wrong key on the first notification.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: treats an edited index as a selection-only update
- confidence: sure

## The ruler playhead and lane keys disagree on a zero-length timeline
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:46 (TimeRuler)
- scenario: Open a timeline containing one key at time zero and no explicit duration. Its duration and playhead are both zero. The ruler's degenerate linear scale puts the playhead at 50% while the lane's spanFraction puts the key at 0%. Scrubbing returns zero everywhere but the playhead still appears away from the key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: different empty-span position conventions
- confidence: sure

## Scrubbing an endless timeline passes a non-finite time to the animator
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:51 (TimeRuler)
- scenario: Render AnimatedTimeline with a handle whose explicit duration is Infinity and leave the visible window uncontrolled. The ruler gets a window from 0 to Infinity. Pressing halfway across produces Infinity from spanMap, and handle.seek throws because it requires a finite time. The same window also has no ruler ticks.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/AnimatedTimeline.tsx, packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: uses an unbounded duration as the visible domain
- confidence: sure

## The first seek can open a pointer session after the ruler unmounts
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:62 (onPointerDown)
- scenario: Supply an onSeek callback that synchronously closes and unmounts the timeline via flushSync. The cleanup sees no session because onSeek runs first. The remainder of the pointer handler then registers listeners against the detached ruler's document, and a later pointer move can call the unmounted ruler's callback before the session ends.
- evidence: read
- severity: low
- fix:
- size: line
- cause: user callback runs before session is registered
- confidence: sure

## The playhead disappears at the visible window's right endpoint
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:109 (TimeRuler)
- scenario: Play a 1000 ms timeline to completion in its full window. RulerMark places the cursor's left edge at 100%, so its entire 1 px width falls beyond the ruler's overflow clip. The cursor should remain visible at the final time, as it does at the start.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.module.css, packages/ui/src/components/Ruler/Ruler.module.css
- size: line
- cause: cursor is positioned outside the clip at the endpoint
- confidence: sure

## Native touch panning can cancel a ruler scrub
- where: packages/ui/src/components/Timeline/TimeRuler.tsx:106 (TimeRuler)
- scenario: Drag horizontally to scrub the ruler in a horizontally scrollable touch layout. The ruler and its styles allow native touch panning, so the browser can take control of the drag and send pointercancel. The playhead stops following the finger while the container scrolls.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Timeline.module.css
- size: line
- cause: scrub surface leaves horizontal touch panning enabled
- confidence: likely

## Files read

packages/ui/src/components/Timeline/AnimatedTimeline.tsx
packages/ui/src/components/Timeline/Lane.tsx
packages/ui/src/components/Timeline/LaneGraph.tsx
packages/ui/src/components/Timeline/LaneMarks.tsx
packages/ui/src/components/Timeline/TimeRuler.stories.module.css
packages/ui/src/components/Timeline/TimeRuler.stories.tsx
packages/ui/src/components/Timeline/TimeRuler.tsx

<!-- done: 11 findings, files read: 7 -->
