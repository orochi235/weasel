## Right-to-left layout reserves edge clearance at the wrong end of the time axis
- where: packages/ui/src/components/Timeline/Timeline.module.css:202 (.lanes)
- scenario: Render the Dope story under a right-to-left parent. Its x and opacity tracks both have keys at 0, and time still increases from physical left to right. The end inset moves to the physical left in RTL, but the scrollbar gutter also occupies that side with classic scrollbars. At the other edge, the keys at the end of the window extend into the label column. Their focus rings and pointer targets can overlap the labels because the lane track deliberately paints beyond its box. The timeline should reserve space at the physical end of the time axis in both directions.
- evidence: read
- severity: low
- fix:
- size: line
- cause: logical inset on a physical time axis
- confidence: likely

## Deep nesting clips the controls needed to expand another timeline
- where: packages/ui/src/components/Timeline/Timeline.module.css:31 (.laneLabel)
- scenario: Expand several levels of nested timeline tracks until their accumulated indentation hits the label column's width cap. The padding cap subtracts only the end padding, so at the cap the label has zero content width. Its nonshrinking disclosure sits in the remaining padding and is clipped in part or entirely by overflow hidden. Reserve room for the disclosure so users can see and operate it even after indentation reaches the cap.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: indentation cap leaves no room for the disclosure
- confidence: sure

## The Timeline stories extend past a narrow preview viewport
- where: packages/ui/src/components/Timeline/Timeline.stories.module.css:2 (.frame)
- scenario: Open any Timeline story in a 400px-wide preview. The wrapper still lays out at 640px, so the last 240px or more of its ruler and lanes lie outside the viewport. Allow the fixture to shrink with the preview while keeping the 640px width on larger screens.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed width with no container width cap
- confidence: sure

## Dragging near the window edge snaps to a key outside the visible window
- where: packages/ui/src/components/Timeline/Timeline.tsx:255 (snapTimesOf)
- scenario: Zoom a 2-second dope sheet to 500–1000 ms and leave a key on another visible lane just beyond 1000 ms, within the pixel snap radius of the right edge. Drag a key up to the right edge. The marks suppress interaction with the off-window key, but the drag accepts its time as a snap stop because it is within the full 2-second reach. Releasing inside the ruler can place the key outside the window, where its mark stops accepting presses and leaves the tab order. An off-window key should not pull an in-window drop out of view.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: snap candidates are filtered by row visibility rather than time-window visibility
- confidence: sure

## A supplied transport can seek beyond the end of its timeline
- where: packages/ui/src/components/Timeline/Timeline.tsx:67 (TimelineProps.transport)
- scenario: Pass duration 2000, playhead 0, and a transport with start 500 and onSeek wired to the same handler as the ruler. The transport initially displays 500 ms and its position slider's End seeks to 2500 ms. The ruler shows the actual playhead at 0 and its End seeks to 2000 ms. Both controls should use the same timeline bounds, or the type should refuse a separate transport start.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the transport independently offsets a shared duration
- confidence: sure

## Pointer and keyboard scrubbing disagree when the controlled window outlasts a shortened timeline
- where: packages/ui/src/components/Timeline/Timeline.tsx:161 (Timeline)
- scenario: A caller controls the window at 500–1500 ms and shortens duration from 2000 to 1000 before updating the window. Clicking at the right edge sends onSeek(1500), since the pointer is bounded by the supplied window. Pressing End on the same ruler sends onSeek(1000), since the keyboard is bounded by the duration. Scrubbing should honor the current timeline bounds through either input.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/TimeRuler.tsx
- size: line
- cause: scrubbing uses different bounds for pointer and keyboard
- confidence: sure

## Held key marks still block touch scrolling
- where: packages/ui/src/components/Timeline/Timeline.module.css:81 (.key, .eventMark)
- scenario: Open a timeline with enough rows to scroll, mark it read-only or disabled, and start a vertical swipe over a key. The hold prevents the key from moving, but touch-action none still prevents the browser from scrolling the lanes. The same swipe over adjacent track space scrolls. Held marks should allow the vertical pan because they cannot start a drag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: drag touch-action applies while edits are held
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 7 findings, files read: 4 -->
