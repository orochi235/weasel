## A dope drag can replace a different track after a list reorder
- where: packages/ui/src/components/Timeline/Timeline.tsx:216 (bindLaneEdits)
- scenario: Start dragging a key on top-level track A at index 0, then have the parent insert track B before A. On release the session still edits A from its press snapshot, but grafts it to index 0 of the current list. B disappears and A is duplicated. The edit should follow A or abort if its identity cannot be resolved.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/keys.ts
- size: design
- cause: press-time path reused as track identity
- confidence: sure

## Deeply nested labels shift their tracks out of alignment with the ruler
- where: packages/ui/src/components/Timeline/Timeline.module.css:17 (.laneLabel)
- scenario: Expand a hierarchy until indentation plus inline padding exceeds the 120px label width. The label's content box bottoms out at zero and its padding still consumes space, putting that lane's time origin to the right of the ruler's. The label column should stay the same width at every depth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded padding on the fixed-width flex item
- confidence: sure

## Zoomed-out-of-view marks remain keyboard tab stops
- where: packages/ui/src/components/Timeline/Timeline.tsx:125 (Timeline)
- scenario: Zoom into the end of a long timeline and Tab through a lane with many earlier keys. Focus still lands on keys clipped outside the track, with no visible focus indicator, and arrow or Delete can edit them. Only visible marks should participate in ordinary tab navigation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneMarks.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx
- size: design
- cause: tab eligibility ignores the visible window
- confidence: sure

## The Graph switch cannot switch modes in the Graph and GraphBezier stories
- where: packages/ui/src/components/Timeline/Timeline.stories.tsx:24 (Harness)
- scenario: Open Graph or GraphBezier and click the checked Graph switch to see the dope sheet. The story supplies a controlled graph mode but never updates it when the switch requests dope mode, so the switch stays checked and the view never changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controlled mode wired without a state update
- confidence: sure

## Infinite-duration timelines send an invalid seek on a ruler press
- where: packages/ui/src/components/Timeline/Timeline.tsx:148 (Timeline)
- scenario: Render an AnimatedTimeline for an animator timeline with duration Infinity and no explicit window. Finite keys bunch at the origin, and pressing halfway along the ruler maps to Infinity and passes it to handle.seek, which rejects non-finite times. The editor needs a finite display window for an unbounded timeline.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: design
- cause: unbounded playback extent used as the default display extent
- confidence: sure

## At zero duration the playhead and the key at time zero are misaligned
- where: packages/ui/src/components/Timeline/Timeline.tsx:147 (Timeline)
- scenario: Render one sampled key at 0 on a timeline whose duration is 0, such as an AnimatedTimeline with only an initial key. The ruler's degenerate linear scale places the playhead at 50%, while the lane's degenerate span puts the key at 0%. Both marks represent the same time and should align.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/TimeRuler.tsx, packages/ui/src/components/Timeline/timeScale.ts
- size: function
- cause: inconsistent position for an empty time span
- confidence: sure

## Delete on an inner timeline can delete an outer timeline's key
- where: packages/ui/src/components/Timeline/Timeline.tsx:115 (Timeline)
- scenario: Render a read-only Timeline inside the outer Timeline's custom key editor. Focus an inner key on row 0 and press Delete. The inner timeline refuses the edit and the event bubbles, so the outer timeline resolves the inner mark's row key against its own row 0 and deletes its own key. The event should stay within the inner timeline's keyboard scope.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lane lookup accepts marks owned by another timeline
- confidence: sure

## Expanded retimed tracks supply snap points at the wrong playback times
- where: packages/ui/src/components/Timeline/Timeline.tsx:290 (snapTimesOf)
- scenario: Expand a nested track starting at 100ms with rate 2 and a local key at 200ms. Playback reaches the child key at parent time 200ms, but a drag on another row snaps to 300ms because the snap list only adds the start offset. The snap point should correspond to the key's playback time on the common ruler.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/lanes.ts, packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx
- size: design
- cause: offset-only conversion between nested and parent time
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 8 findings, files read: 4 -->
