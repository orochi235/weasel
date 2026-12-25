## Canceling a Start color drag can replace a custom fill
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:103 (HistoryBar)
- scenario: Paint Start with a custom color outside BOX_COLORS, drag its history slider, and cancel. Slider rolls back through onInput with the initial index 0, which writes palette blue over the original custom fill. Cancel should restore the exact original fill.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rollback uses a lossy palette index as the original fill
- confidence: sure

## The Start color slider stays actionable after Start is deleted
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:90 (HistoryBar)
- scenario: Delete Start or delete its page. The slider still shows blue and accepts pointer and keyboard input, while setBoxColor returns without changing anything. The control should be unavailable when there is no target.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target is treated as palette index zero
- confidence: sure

## A canceled color drag leaves the coalescing entry unsealed
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:104 (HistoryBar)
- scenario: Drag Start's slider, cancel it, then start and commit another drag. The first drag writes history on input and rolls back through input, while Slider skips onChange on cancel. The next drag can fold into the previous gesture's open entry. A canceled gesture should leave no committed color edit or open coalescing entry.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/32-editor/edits.ts
- size: function
- cause: history is written on preview and sealed only on commit
- confidence: sure

## Links can point backward when their boxes overlap
- where: apps/guide-stoat/src/steps/32-editor/link.ts:32 (endsOf)
- scenario: Connect two 120-wide boxes at the same Y, then move their centers to 90 units apart horizontally. Each center stays outside the other box, but the source's right edge lies 30 units beyond the target's left edge. The segment and arrow reverse direction inside the overlap. The link should be suppressed when the edge crossings leave no segment between the boxes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edge intersections are checked independently
- confidence: sure

## Duplicate can grow a full lane past four boxes
- where: apps/guide-stoat/src/steps/32-editor/lane.ts:27 (LaneDrops)
- scenario: Fill the lane with four boxes, select a child box, and invoke Duplicate from the editor. The copy operation inserts under the source parent without asking canDropInto, producing a fifth lane child although dragging another box in or using Add box refuses the same capacity change.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/edit/duplicate.ts
- size: design
- cause: lane capacity is enforced on drops and Add box only
- confidence: sure

## Add box can reuse a label still present in the lane
- where: apps/guide-stoat/src/steps/32-editor/edits.ts:43 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The surviving Box 2 contributes one to the count, so the new box is also labeled Box 2. The default name should distinguish the new box from the surviving one.
- evidence: read
- severity: low
- fix:
- size: function
- cause: current box count doubles as the next label number
- confidence: sure

## A pending file read can replace a newer document
- where: apps/guide-stoat/src/steps/32-editor/file.ts:35 (openFromFile)
- scenario: Select a large Stoat file in Open, then invoke New or open a smaller file while the first File.text promise is pending. When the first read finally completes it unconditionally loads its scene and history over the later document. The most recent document command should control which scene remains open.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/32-editor/commands.ts
- size: function
- cause: asynchronous Open has no document request identity
- confidence: likely

## Files read

apps/guide-stoat/src/steps/32-editor/edits.ts
apps/guide-stoat/src/steps/32-editor/file.ts
apps/guide-stoat/src/steps/32-editor/fonts.ts
apps/guide-stoat/src/steps/32-editor/handle.ts
apps/guide-stoat/src/steps/32-editor/label.ts
apps/guide-stoat/src/steps/32-editor/lane.ts
apps/guide-stoat/src/steps/32-editor/link.ts
apps/guide-stoat/src/steps/32-editor/menus.ts
apps/guide-stoat/src/steps/32-editor/paint.ts
apps/guide-stoat/src/steps/32-editor/prefs.ts
apps/guide-stoat/src/steps/32-editor/preset.ts
apps/guide-stoat/src/steps/32-editor/properties.ts
apps/guide-stoat/src/steps/32-editor/rulers.ts
apps/guide-stoat/src/steps/32-editor/shell.ts
apps/guide-stoat/src/steps/32-editor/stencilDrop.ts
apps/guide-stoat/src/steps/32-editor/stencilHandler.ts
apps/guide-stoat/src/steps/32-editor/stencils.ts
apps/guide-stoat/src/steps/32-editor/theme.ts
apps/guide-stoat/src/steps/32-editor/toolbars.tsx
apps/guide-stoat/src/steps/32-editor/tools.ts

<!-- done: 7 findings, files read: 20 -->
