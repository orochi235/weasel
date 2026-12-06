## Deeply nested labels push their tracks out of alignment with the ruler

- where: packages/ui/src/components/Timeline/Timeline.module.css:25 (.laneLabel)
- scenario: Expand enough nested timelines that the label's indentation plus end padding exceeds the 120px gutter. The border-box label cannot shrink its padding, so the track starts farther right than the ruler and the same time has different horizontal positions. Graph labels reach this threshold sooner because they reserve additional end padding.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unbounded indentation inside fixed-width flex item
- confidence: sure

## The story's fixed frame does not constrain the Timeline's height

- where: packages/ui/src/components/Timeline/Timeline.stories.module.css:3 (.frame)
- scenario: Open Graph or GraphBezier in the 240px frame. The three rows alone require at least 216px, before the ruler and transport. The Timeline root has an automatic height and the frame uses normal block layout, so the root grows past the frame instead of giving the lanes a bounded area to scroll.
- evidence: read
- severity: low
- fix:
- size: line
- cause: fixed height applied only to a block parent
- confidence: sure

## The Graph switch cannot change either graph story back to the dope sheet

- where: packages/ui/src/components/Timeline/Timeline.stories.tsx:24 (Harness)
- scenario: Click Graph in Graph or GraphBezier. The story passes a controlled mode of graph and supplies no onModeChange handler, so the switch stays on and the lane view never changes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: controlled mode without state feedback
- confidence: sure

## Changing the playhead in the story controls leaves the displayed playhead where it was

- where: packages/ui/src/components/Timeline/Timeline.stories.tsx:18 (Harness)
- scenario: After opening Dope, change its playhead arg from 0 to 500 in the Forge controls. The harness uses that arg only to initialize state and then overrides it on every render, so the ruler and readout keep showing the old value until scrubbed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: story arg only seeds local state
- confidence: sure

## Off-window keys and segments stay in the tab order after zooming

- where: packages/ui/src/components/Timeline/Timeline.tsx:125 (Timeline)
- scenario: Zoom to 1000–2000 ms with a sampled track whose first two keys are at 0 and 500 ms. Tab from the transport into the lanes. The early keys and the segment between them are clipped out of view but still receive focus and can be selected or edited from the keyboard, leaving the user with no visible focus indicator.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneMarks.tsx
- size: function
- cause: mark tab stops ignore the visible window
- confidence: sure

## Graph value labels are clipped in right-to-left layouts

- where: packages/ui/src/components/Timeline/Timeline.module.css:123 (.lane[data-graph='true'] .laneLabel)
- scenario: Render a numeric graph lane under dir="rtl". Flex puts the label column on the right and logical end padding reserves room there, while LaneGraph still draws its outside y-axis labels to the physical left. On a normal overlay-scrollbar layout those labels sit outside the lanes box and are clipped instead of appearing beside the track.
- evidence: read
- severity: low
- fix:
- size: function
- cause: mirrored flex layout with physical left-hand graph labels
- confidence: sure

## Reordering tracks during a dope drag lets release overwrite a different track

- where: packages/ui/src/components/Timeline/Timeline.tsx:216 (bindLaneEdits)
- scenario: Start dragging the first of two sampled tracks, then insert another sampled track at index 0 through the consumer. The lane's React key is the same index path, so its drag stays active. Releasing grafts the old first track into index 0 of the new list and overwrites the inserted track. Escape after a preview can do the same via onKeyRevert.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/keys.ts, packages/ui/src/components/Timeline/lanes.ts
- size: design
- cause: press-time track grafted onto an unvalidated index path
- confidence: sure

## Folding a lane during a dope drag leaves the last preview applied

- where: packages/ui/src/components/Timeline/Timeline.tsx:171 (Timeline)
- scenario: With onInput echoed into tracks, drag a key on an expanded nested lane. While holding the pointer, use the keyboard to activate its parent's disclosure. Folding unmounts the lane and useKeyDrag cancels silently, so the caller keeps the previewed time and receives no onCancel to close the edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/useKeyDrag.ts
- size: function
- cause: fold unmounts an active lane before preview rollback
- confidence: sure

## An outer Timeline can delete its own key when Delete is pressed on an inner Timeline's event

- where: packages/ui/src/components/Timeline/Timeline.tsx:198 (onTimeline)
- scenario: Render a Timeline inside another Timeline's label or custom key editor. Give the outer Timeline a sampled key at row 0, index 0, and the inner one an event mark at that address. Press Delete on the inner event. The inner Timeline declines event deletion, but the outer handler accepts the descendant lane and resolves its attributes against the outer rows, deleting the outer key.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lane lookup crosses Timeline root boundaries
- confidence: sure

## Applying a hold during a graph drag leaves the preview committed in caller state

- where: packages/ui/src/components/Timeline/Timeline.tsx:170 (Timeline)
- scenario: In Graph mode, echo onInput into tracks, drag a key, then set readOnly before releasing the pointer. The hold causes Lane to remove onKeysInput before the curve editor's cancellation effect runs. LaneGraph still calls onCancel, but can no longer send back the original keys. The caller keeps the previewed keys and the next render shows them even though the edit was canceled.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Timeline/Lane.tsx, packages/ui/src/components/Timeline/LaneGraph.tsx
- size: function
- cause: one callback gates both new previews and rollback
- confidence: sure

## Files read

packages/ui/src/components/Timeline/Timeline.module.css
packages/ui/src/components/Timeline/Timeline.stories.module.css
packages/ui/src/components/Timeline/Timeline.stories.tsx
packages/ui/src/components/Timeline/Timeline.tsx

<!-- done: 10 findings, files read: 4 -->
