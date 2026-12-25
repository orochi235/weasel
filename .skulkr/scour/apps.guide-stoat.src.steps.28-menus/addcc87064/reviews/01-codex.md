## Add box allows insertion into a locked lane
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:32 (canAddBox)
- scenario: Lock the empty Lane in Paint order, then activate Add box. Its capacity check still enables the action, and the scene rejects adding a child to the locked parent. The action should be disabled with a reason.
- evidence: read
- severity: medium
- size: line
- cause: capacity check omits effective lock
- confidence: sure

## Recolor fails for the entire document when any box is locked
- where: apps/guide-stoat/src/steps/28-menus/edits.ts:59 (recolor)
- scenario: Lock Work in Paint order and use Edit → Recolor. The action is offered and builds an update for Work along with all the other boxes. Scene data writes refuse the locked node, so the command fails instead of rotating the editable boxes or refusing up front.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/commands.ts, apps/guide-stoat/src/steps/28-menus/edits.ts
- size: function
- cause: unfiltered locked targets
- confidence: sure

## Start's color slider attempts to write through a lock
- where: apps/guide-stoat/src/steps/28-menus/Stoat.tsx:232 (StoatEditor)
- scenario: Lock Start or its page in Paint order, then move Start's color slider. The control is still enabled and forwards an update that the scene lock guard throws on. It should be unavailable while Start is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/Stoat.tsx, apps/guide-stoat/src/steps/28-menus/edits.ts
- size: line
- cause: control ignores effective lock
- confidence: sure

## Selecting a locked or hidden box in the list clears the current selection
- where: apps/guide-stoat/src/steps/28-menus/SelectionList.tsx:76 (SelectionList)
- scenario: Hide Work in Paint order, select Start, and click Work's still-activatable row in Boxes. The click policy replaces Start with Work, then the scene filters Work out and leaves nothing selected. An unreachable row should refuse activation and preserve Start.
- evidence: read
- severity: medium
- size: function
- cause: reachability checked only after replacement selection
- confidence: sure

## Drawn boxes and stencils ignore the entered group
- where: apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:31 (BoxInsert)
- scenario: Enter the opening group and draw a box inside it, or drop a stencil there. The custom insert only supplies the pointer to insertSite, so the new box is a sibling of the group under the page and stays behind when the group moves. The covered insert and keyboard paste both consult the entered container.
- evidence: read
- severity: medium
- size: function
- cause: custom insert omits insertInto and canDropInto
- confidence: sure

## Drawing and stencil insertion still accept input when the boxes layer is locked
- where: apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx:41 (BoxInsert)
- scenario: Lock the boxes layer in Paint order, then draw a box or click a stencil. Page placement can fall back to the root because the page is locked, but the commit still targets the locked boxes layer. The user can go through insertion without being offered a writable destination or a refusal before the edit.
- evidence: read
- severity: medium
- size: function
- cause: hardcoded layer bypasses insert site and layer eligibility
- confidence: sure

## A connector reverses direction when its boxes overlap
- where: apps/guide-stoat/src/steps/28-menus/link.ts:34 (endsOf)
- scenario: Connect two 120-unit-wide boxes on the same row, then move them until their centers are 90 units apart. Each center is outside the other box, but the source's facing edge lies 30 units beyond the destination's facing edge. The generated arrow points back toward the source through the overlap. The link should disappear when there is no gap between its endpoints.
- evidence: read
- severity: low
- size: function
- cause: independent edge checks omit endpoint ordering
- confidence: sure

## A slow earlier Open can overwrite the document opened by a later Open
- where: apps/guide-stoat/src/steps/28-menus/file.ts:29 (openFromFile)
- scenario: Choose a large saved Stoat document containing embedded images, then choose a small document before the large file's text read finishes. The picker releases its guard when a file is chosen, and both reads can be pending. If the large read finishes last, it replaces the small document and its history even though the small file was the last selection.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/28-menus/commands.ts, apps/guide-stoat/src/steps/28-menus/file.ts
- size: function
- cause: concurrent opens have no ordering guard
- confidence: sure

## Files read

apps/guide-stoat/src/steps/28-menus/ActionButton.tsx
apps/guide-stoat/src/steps/28-menus/BoxInsert.tsx
apps/guide-stoat/src/steps/28-menus/CommandDialogs.tsx
apps/guide-stoat/src/steps/28-menus/DispatchLog.tsx
apps/guide-stoat/src/steps/28-menus/GridField.tsx
apps/guide-stoat/src/steps/28-menus/HistoryPanel.tsx
apps/guide-stoat/src/steps/28-menus/PageCaption.tsx
apps/guide-stoat/src/steps/28-menus/Preferences.tsx
apps/guide-stoat/src/steps/28-menus/SelectionList.tsx
apps/guide-stoat/src/steps/28-menus/StencilPalette.tsx
apps/guide-stoat/src/steps/28-menus/Stoat.css
apps/guide-stoat/src/steps/28-menus/Stoat.tsx
apps/guide-stoat/src/steps/28-menus/StoatMenuBar.tsx
apps/guide-stoat/src/steps/28-menus/StylePanel.tsx
apps/guide-stoat/src/steps/28-menus/TreePanel.tsx
apps/guide-stoat/src/steps/28-menus/arrange.ts
apps/guide-stoat/src/steps/28-menus/centers.ts
apps/guide-stoat/src/steps/28-menus/clipboard.ts
apps/guide-stoat/src/steps/28-menus/commands.ts
apps/guide-stoat/src/steps/28-menus/connect.ts
apps/guide-stoat/src/steps/28-menus/document.ts
apps/guide-stoat/src/steps/28-menus/drawBox.ts
apps/guide-stoat/src/steps/28-menus/edits.ts
apps/guide-stoat/src/steps/28-menus/file.ts
apps/guide-stoat/src/steps/28-menus/fonts.ts
apps/guide-stoat/src/steps/28-menus/handle.ts
apps/guide-stoat/src/steps/28-menus/label.ts
apps/guide-stoat/src/steps/28-menus/lane.ts
apps/guide-stoat/src/steps/28-menus/link.ts
apps/guide-stoat/src/steps/28-menus/menus.ts
apps/guide-stoat/src/steps/28-menus/pages.ts
apps/guide-stoat/src/steps/28-menus/paint.ts
apps/guide-stoat/src/steps/28-menus/prefs.ts
apps/guide-stoat/src/steps/28-menus/preset.ts
apps/guide-stoat/src/steps/28-menus/properties.ts
apps/guide-stoat/src/steps/28-menus/rulers.ts
apps/guide-stoat/src/steps/28-menus/stencilDrop.ts
apps/guide-stoat/src/steps/28-menus/stencilHandler.ts
apps/guide-stoat/src/steps/28-menus/stencils.ts
apps/guide-stoat/src/steps/28-menus/tools.ts

<!-- done: 8 findings, files read: 40 -->
