## Add box attempts insertion into a locked lane
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:32 (canAddBox)
- scenario: Lock an empty lane and invoke Add box → the action remains enabled and attempts to add a child to a locked parent. It should refuse with a locked-lane reason.
- evidence: read
- severity: medium
- size: function
- cause: eligibility checks capacity and omits the parent lock
- confidence: sure

## Clicking a connection handle with a snap modifier leaves the claimed click unhandled
- where: apps/guide-stoat/src/steps/27-clipboard/connect.ts:116 (connectContribution)
- scenario: Hold Shift and press and release a selected box's connection handle without moving → the exclusive handle claims the pointer, but its no-op click binding requires an unmodified click. The modified click should be absorbed too.
- evidence: read
- severity: low
- size: line
- cause: click binding omits supported modifiers
- confidence: sure

## Overlapping boxes can draw the connection arrow backwards
- where: apps/guide-stoat/src/steps/27-clipboard/link.ts:30 (endsOf)
- scenario: Connect two 120-wide boxes on the same row and move the destination until its center is 90 units right of the source center → the source edge is 60 units right of its center and the destination's near edge is only 30 units right of that same center. Both edge checks pass and the path runs left, with the arrow pointing away from the destination center. A link with no forward gap should be suppressed or otherwise drawn in the intended direction.
- evidence: read
- severity: medium
- size: function
- cause: endpoint clipping omits a check for crossed endpoints
- confidence: sure

## A single locked box prevents Recolor from changing any box
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:60 (recolor)
- scenario: Lock Work in the Paint order panel and choose Recolor → the batch includes a data write to Work, the scene throws on the locked node, and the batch rolls back. The command should either cycle the editable boxes or refuse before starting.
- evidence: read
- severity: medium
- size: function
- cause: the operation includes locked targets
- confidence: sure

## The Start color slider attempts to update a locked box
- where: apps/guide-stoat/src/steps/27-clipboard/edits.ts:81 (setBoxColor)
- scenario: Lock Start in the Paint order panel, then move the Start color slider → scene.update throws from the input handler. The slider should be disabled and its write guarded.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/Stoat.tsx
- size: function
- cause: the slider checks the node role but ignores its lock
- confidence: sure

## Resizing an opening box leaves its label centered in the original rectangle
- where: apps/guide-stoat/src/steps/27-clipboard/document.ts:42 (label)
- scenario: Widen Start using its right-side resize handle → the box's width changes, but its label still lays out in the original 120-by-80 child pose. Its center and wrap width should track the box.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/27-clipboard/edits.ts, apps/guide-stoat/src/steps/27-clipboard/BoxInsert.tsx, apps/guide-stoat/src/steps/27-clipboard/label.ts
- size: design
- cause: label layout uses a fixed child pose
- confidence: sure

## Files read

apps/guide-stoat/src/steps/27-clipboard/clipboard.ts
apps/guide-stoat/src/steps/27-clipboard/commands.ts
apps/guide-stoat/src/steps/27-clipboard/connect.ts
apps/guide-stoat/src/steps/27-clipboard/document.ts
apps/guide-stoat/src/steps/27-clipboard/drawBox.ts
apps/guide-stoat/src/steps/27-clipboard/edits.ts
apps/guide-stoat/src/steps/27-clipboard/file.ts
apps/guide-stoat/src/steps/27-clipboard/fonts.ts
apps/guide-stoat/src/steps/27-clipboard/handle.ts
apps/guide-stoat/src/steps/27-clipboard/label.ts
apps/guide-stoat/src/steps/27-clipboard/lane.ts
apps/guide-stoat/src/steps/27-clipboard/link.ts
apps/guide-stoat/src/steps/27-clipboard/menus.ts
apps/guide-stoat/src/steps/27-clipboard/pages.ts
apps/guide-stoat/src/steps/27-clipboard/paint.ts
apps/guide-stoat/src/steps/27-clipboard/prefs.ts
apps/guide-stoat/src/steps/27-clipboard/preset.ts
apps/guide-stoat/src/steps/27-clipboard/properties.ts
apps/guide-stoat/src/steps/27-clipboard/rulers.ts
apps/guide-stoat/src/steps/27-clipboard/stencilDrop.ts
apps/guide-stoat/src/steps/27-clipboard/stencilHandler.ts
apps/guide-stoat/src/steps/27-clipboard/stencils.ts
apps/guide-stoat/src/steps/27-clipboard/tools.ts
<!-- done: 6 findings, files read: 23 -->
