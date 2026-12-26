## A pending file picker can replace a document created by New
- where: apps/guide-stoat/src/steps/32-editor/file.ts:40 (openFromFile)
- scenario: Open a file whose picker reports the selection after focus returns, then run New before the input's change event arrives. New calls dropOpens, but the older Open acquires its token only after the picker resolves, so it replaces the new document. New should invalidate pending picker responses as well as pending file reads.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: invalidation starts after the picker settles
- confidence: sure

## A connection handle can take the selection's resize handle
- where: apps/guide-stoat/src/steps/32-editor/handle.ts:35 (connectAffordance)
- scenario: At 100% zoom, select two equal-height boxes aligned vertically with their right edges 20 pixels apart. The left box's connection handle lands exactly on the selection's right-middle resize handle. The exclusive layer is hit-tested before the selection chrome, so dragging that resize handle starts a connection from the left box instead of resizing the selection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: standoff clears the box edge only
- confidence: sure

## File feedback disappears into More on a narrow toolbar
- where: apps/guide-stoat/src/steps/32-editor/toolbars.tsx:129 (FileBar)
- scenario: Narrow the workspace until the File toolbar's trailing readout folds into More, then open an invalid JSON file from the File menu. The error is written only into an output in the folded region, whose closed measurement lane is inert and aria-hidden. The user gets no visible or accessible result unless they open More.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: operation feedback is a foldable toolbar cell
- confidence: sure

## Files read
apps/guide-stoat/src/steps/32-editor/file.ts
apps/guide-stoat/src/steps/32-editor/handle.ts
apps/guide-stoat/src/steps/32-editor/menus.ts
apps/guide-stoat/src/steps/32-editor/prefs.ts
apps/guide-stoat/src/steps/32-editor/preset.ts
apps/guide-stoat/src/steps/32-editor/shell.ts
apps/guide-stoat/src/steps/32-editor/toolbars.tsx
apps/guide-stoat/src/steps/32-editor/tools.ts
<!-- done: 3 findings, files read: 8 -->
