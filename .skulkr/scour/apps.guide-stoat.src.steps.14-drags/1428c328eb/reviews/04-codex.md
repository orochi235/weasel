## Stoat's custom move sends a rotated group's child away from the pointer
- where: apps/guide-stoat/src/steps/14-drags/move.ts:34 (movedPose)
- scenario: Choose Boxes' own move, turn the original group, select Work in the Boxes list, and drag it horizontally → both preview and commit add the horizontal world delta to the child's parent-local x, so Work travels diagonally instead of following the pointer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world delta applied in parent coordinates
- confidence: sure

## The panel resize range puts the panels outside the chapter's viewport
- where: apps/guide-stoat/src/steps/14-drags/Stoat.css:57 (sidebar sizing)
- scenario: Open the guide's 832px-wide Chapter 14 embed and widen Panels to 480px → the sidebar alone and the fixed 560px stage need 1040px before the handle and app padding. The host acquires horizontal overflow, so a substantial part of the sidebar requires scrolling sideways. Widening the sidebar should allocate space within the visible editor as the seam moves.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/14-drags/Stoat.tsx
- size: design
- cause: fixed canvas width and sidebar limits ignore available width
- confidence: sure

## Open installs box data that the editor cannot read
- where: apps/guide-stoat/src/steps/14-drags/file.ts:29 (openFromFile)
- scenario: Open a Stoat JSON whose Start node still has `data.role: "box"` but has lost its `fill` field during an external edit → the generic decoder accepts the scene because it checks the envelope and common node fields. Open replaces the live scene, then Start's color control reads `data.fill.paint` and throws. Open should report the invalid file and preserve the current document.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing validation of application node data
- confidence: sure

## Files read

apps/guide-stoat/src/steps/14-drags/ActionButton.tsx
apps/guide-stoat/src/steps/14-drags/DispatchLog.tsx
apps/guide-stoat/src/steps/14-drags/HistoryPanel.tsx
apps/guide-stoat/src/steps/14-drags/PageCaption.tsx
apps/guide-stoat/src/steps/14-drags/SelectionList.tsx
apps/guide-stoat/src/steps/14-drags/StartColor.tsx
apps/guide-stoat/src/steps/14-drags/Stoat.css
apps/guide-stoat/src/steps/14-drags/Stoat.tsx
apps/guide-stoat/src/steps/14-drags/TreePanel.tsx
apps/guide-stoat/src/steps/14-drags/bindings.ts
apps/guide-stoat/src/steps/14-drags/commands.ts
apps/guide-stoat/src/steps/14-drags/drawBox.ts
apps/guide-stoat/src/steps/14-drags/edits.ts
apps/guide-stoat/src/steps/14-drags/file.ts
apps/guide-stoat/src/steps/14-drags/menus.ts
apps/guide-stoat/src/steps/14-drags/move.ts
apps/guide-stoat/src/steps/14-drags/paint.ts

<!-- done: 3 findings, files read: 17 -->
