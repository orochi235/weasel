## A dope-sheet drag can replace a different track after a list insertion
- where: packages/ui/src/components/Timeline/Timeline.tsx:213 (bindLaneEdits)
- scenario: Start dragging a key on the second track, then let the host insert a new track before it while the pointer is down. The old lane remains mounted under its index-based React key. Releasing grafts the original second track onto the new second slot, overwriting the track now there and leaving the dragged track unchanged in its new slot. The drag should follow its original track or be canceled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/useKeyDrag.ts, packages/ui/src/components/Timeline/lanes.ts
- size: design
- cause: a press-time index path is reused against a structurally changed list
- confidence: sure

## Folding a nested row mid-drag strands the last preview in caller state
- where: packages/ui/src/components/Timeline/Timeline.tsx:161 (Timeline)
- scenario: Echo onInput into tracks, expand a nested timeline, and drag a child's key far enough to send a preview. While holding the pointer, fold the parent with its keyboard disclosure. The child is removed from rows and unmounts. The drag teardown suppresses onKeyRevert and onCancel, leaving the preview applied and any caller transaction open. The edit protocol requires restoring the preview and reporting cancellation.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/useKeyDrag.ts
- size: function
- cause: removing the active lane tears down its drag without reverting input
- confidence: sure

## The lane press guard leaves window listeners behind on unmount
- where: packages/ui/src/components/Timeline/Timeline.tsx:157 (Timeline)
- scenario: Press a lane and remove the timeline before the pointer is released, then release outside the browser window and leave without moving back over it. The capture handler has registered three window listeners for that pointer and unmount does not remove them. The listeners should be removed with the timeline.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: function
- cause: per-press window listeners have no lifecycle cleanup
- confidence: sure

## The fixed-height story frame does not constrain the timeline
- where: packages/ui/src/components/Timeline/Timeline.stories.module.css:3 (.frame)
- scenario: Open the Graph story and select a key to show the inspector. The frame is 240px tall, but its block child has auto height and its three lanes alone need 216px before adding the ruler, transport and inspector. The timeline overflows the frame instead of scrolling its lane list within it.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the wrapper height does not size its timeline child
- confidence: sure

## Keys at the right edge lose the outer half of their mark and focus ring
- where: packages/ui/src/components/Timeline/Timeline.module.css:182 (.lanes)
- scenario: With the full duration visible, tab to a key at exactly duration on the dope sheet. Its center is at the track's right edge. The track's clip margin permits overhang, but the enclosing lanes scrollport clips that half of the diamond and its focus ring. The edge key should be drawn whole as specified by the track's clip rule.
- evidence: read
- severity: low
- fix:
- size: function
- cause: an enclosing scrollport clips the track's allowed overhang
- confidence: sure

## Deep lane indentation moves keys out of alignment with the ruler
- where: packages/ui/src/components/Timeline/Timeline.module.css:25 (.laneLabel)
- scenario: Expand a deeply nested timeline until a row's depth-scaled start padding plus end padding exceeds the configured 120px label width. The label's border box grows to fit its padding even with border-box sizing. Its track then starts farther right than the fixed-width ruler gutter, so a key and its time tick no longer line up.
- evidence: read
- severity: low
- fix:
- size: line
- cause: uncapped padding can exceed the fixed label flex basis
- confidence: sure

## Losing the browser window during a drag can leave keyboard edits blocked
- where: packages/ui/src/components/Timeline/Timeline.tsx:132 (Timeline)
- scenario: While dragging a key, switch windows and release the mouse in the other window. The pointer session cancels on blur, but the root's separate press guard still holds the pointer ID. Return using the keyboard and press Delete or an arrow on a key without first moving the mouse. The guard swallows the key although the drag is over.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: function
- cause: the keyboard guard and pointer session disagree about when a press ends
- confidence: sure

## Returning a dragged key to its original time can reorder equal-time entries in the preview
- where: packages/ui/src/components/Timeline/Timeline.tsx:221 (bindLaneEdits)
- scenario: Give a sampled track two keys at 500 ms with values 1 and 2. Drag the first away, then snap it back to 500 ms and hold. onInput sends the equal-time keys in order 2, 1 because moveKey reinserts the moved key after the other. Releasing there restores the order 1, 2, since the commit path recognizes the original time as unchanged. The preview should also preserve the original order at that time.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the preview path skips the unchanged-time check used by commit
- confidence: sure

## A press started on a held ruler can begin scrubbing once the hold lifts
- where: packages/ui/src/components/Timeline/Timeline.tsx:151 (Timeline)
- scenario: Press the ruler while readOnly or disabled, leave the pointer down, and let the host clear the hold. The no-op onSeek allowed TimeRuler to open a pointer session, and the next move calls the newly active onSeek through its latest callback. Scrubbing should require an eligible press after the hold lifts.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/TimeRuler.tsx
- size: function
- cause: hold gates the callback while leaving scrub session initiation active
- confidence: sure

## Expanding a sped-up nested timeline shows keys at the wrong ruler times
- where: packages/ui/src/components/Timeline/Timeline.tsx:290 (snapTimesOf)
- scenario: Expand a child timeline at 100 ms with rate 2 and a key at local time 400 ms. Playback reaches the key at parent time 300 ms. The timeline draws and snaps to it at 500 ms because lane positions and snap stops add the nesting offset without converting between clocks. Scrubbing to the displayed key does not sample its value there.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/lanes.ts, packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx, packages/ui/src/components/Timeline/useKeyDrag.ts
- size: design
- cause: nested local time is mapped onto parent time by translation alone
- confidence: sure

## An unlimited playback duration produces an unusable default time window
- where: packages/ui/src/components/Timeline/Timeline.tsx:82 (Timeline)
- scenario: Open an AnimatedTimeline on a handle with duration Infinity and ordinary finite keys at 0 and 500 ms. The default window is 0 to Infinity, so finite dope-sheet marks collapse to 0% and scrubbing inside the ruler maps to Infinity. The editor needs a finite visible window for the supported unlimited playback duration.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/timelineState.ts, packages/ui/src/components/Timeline/TimeRuler.tsx
- size: function
- cause: playback duration is used directly as the visible scale extent
- confidence: sure

## A zero-length window places the playhead away from keys at the same time
- where: packages/ui/src/components/Timeline/Timeline.tsx:148 (Timeline)
- scenario: Render a timeline of duration 0 with playhead 0 and a sampled key at 0. The ruler's equal-domain linear scale places the playhead halfway across, while the lane's equal-window spanFraction places the key on the left. The same time should have the same horizontal position.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/TimeRuler.tsx, packages/ui/src/components/Timeline/timeScale.ts
- size: function
- cause: the ruler and lanes use different mappings for an empty span
- confidence: sure

## Graph value labels can be clipped in a right-to-left timeline
- where: packages/ui/src/components/Timeline/Timeline.module.css:123 (.lane[data-graph='true'] .laneLabel)
- scenario: Render a numeric Graph lane under a dir="rtl" container. Flex puts the label column to the right and padding-inline-end reserves space there, but the plot still draws its outside value labels to the physical left of the track. That side meets the lane scrollport in RTL, so the labels are clipped instead of appearing in the reserved column.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/LaneGraph.tsx
- size: function
- cause: the gutter mirrors while the plot's outside axis stays on the physical left
- confidence: likely

## A pen eraser starts a drag without activating the keyboard edit guard
- where: packages/ui/src/components/Timeline/Timeline.tsx:157 (Timeline)
- scenario: Drag an already focused sampled key with the eraser end of a pen, then press Delete before releasing it. The lane's isPrimaryPress accepts the eraser button, but the capture guard records only button 0, so Delete changes the track mid-drag. Release can graft the press-time track back and restore the deleted key. The keyboard guard should cover every pointer button that starts a drag.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Timeline/timelineState.ts
- size: line
- cause: different definitions of a primary press
- confidence: sure

## Delete on a nested read-only timeline can remove a key from the outer timeline
- where: packages/ui/src/components/Timeline/Timeline.tsx:304 (markedKey)
- scenario: Render a secondary read-only Timeline inside the outer timeline's custom key editor. Focus key index 0 on inner lane 0 and press Delete. The inner timeline refuses the edit and lets the event bubble. The outer timeline accepts the inner mark's data-lane-key of 0 as its own row 0 and deletes its key index 0. Keyboard edits should resolve only marks owned by the receiving timeline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: DOM mark lookup does not check the nearest timeline root
- confidence: sure

## Files read
packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx
<!-- done: 15 findings, files read: 4 -->
