## A cancelled stencil carry leaves a pointer session behind after unmount
- where: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx:112 (StencilPalette)
- scenario: Start carrying a stencil, switch windows while holding the mouse button, release in the other window, and leave or unmount Stoat without another pointer event in its document. The blur callback opens a second session, but teardown only cancels carries still in the set. The replacement session retains the row and its document listeners until a matching pointer event arrives, which need never happen.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx
- size: function
- cause: unowned release watcher with blur recovery disabled
- confidence: sure

## A straight box drag commits a box with no area
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:48 (BoxInsert)
- scenario: With the Box tool, drag horizontally along a grid line and release on that same line. Both snapped endpoints have the same y coordinate. The insert preview rejects the zero-height rectangle, but BoxInsert creates the box and label, changes selection, and records an undo entry. A release with no drawable box should leave the scene and prior selection intact.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
- size: line
- cause: missing drawable-extent check in the custom insert commit
- confidence: sure

## Editing the last draw can put its box in a different container
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:52 (BoxInsert)
- scenario: Draw with the Box tool while inside the starting group, leave the group without a scene edit, then change the box label in the last-operation panel. Insert replay supplies the recorded group in ends.parent, but BoxInsert reads the current insertInto and resolves the original press on the page. The replay can replace the group's child with a page-level box instead of applying the label in place.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
- size: function
- cause: replay parent ignored by the custom insert dep
- confidence: likely

## Explicit no-paint styles fall back to the new-box preferences
- where: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx:60 (BoxInsert)
- scenario: A consumer of the chapter's box insert extension supplies style.fill or style.stroke as null, the documented InsertStyle value for painting none. The custom dep uses the saved preference color for that channel. The same style sent to the built-in insert dep leaves the channel unpainted.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
- size: line
- cause: nullish fallback collapses explicit none and omitted paint
- confidence: sure

## A new document can inherit the overview's pan and zoom
- where: apps/guide-stoat/src/steps/35-forge/Stoat.tsx:210 (StoatEditor)
- scenario: Pan or zoom the overview, then choose New while the default two-page run still has its original bounds. The main view resets, but the overview stays panned or zoomed because the memoized run and overview API are unchanged. The overview can open the new document showing only part of its pages or empty workspace.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/35-forge/Stoat.tsx
- size: line
- cause: overview fit keyed only on bounds and canvas identity
- confidence: sure

## The isolated inspector stories show paint editors that discard edits
- where: apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx:43 (InspectorStory)
- scenario: Open OneBox, open Fill, and choose a different paint. The story renders the inspector without a canvas or any registration of the setFill and setStroke actions. The controls open, but useActionEdit cannot start an action and the box's paint remains the same. The story should provide the editing context or present the controls as read-only.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx, apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
- size: function
- cause: interactive story omits paint-action providers
- confidence: sure

## The paint editor keeps the previous selection's paint memory
- where: apps/guide-stoat/src/steps/35-forge/StylePanel.tsx:31 (PaintRow)
- scenario: A caller of Inspector keeps the Fill editor open while updating its selection prop from Done, whose fill is a gradient, to Start, whose fill is solid. PaintField receives the new paint but no subject change. Choosing the gradient kind for Start restores Done's remembered gradient. The same missing subject lets a pending paint image read complete against a later selection.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
- size: function
- cause: selection identity is omitted from PaintField
- confidence: sure

## Files read

apps/guide-stoat/src/steps/35-forge/BoxInsert.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.css
apps/guide-stoat/src/steps/35-forge/Inspector.stories.tsx
apps/guide-stoat/src/steps/35-forge/Inspector.tsx
apps/guide-stoat/src/steps/35-forge/Panels.tsx
apps/guide-stoat/src/steps/35-forge/StencilPalette.tsx
apps/guide-stoat/src/steps/35-forge/Stoat.css
apps/guide-stoat/src/steps/35-forge/Stoat.tsx
apps/guide-stoat/src/steps/35-forge/StylePanel.tsx
apps/guide-stoat/src/steps/35-forge/commands.ts
apps/guide-stoat/src/steps/35-forge/connect.ts
apps/guide-stoat/src/steps/35-forge/document.ts
apps/guide-stoat/src/steps/35-forge/icons.ts
apps/guide-stoat/src/steps/35-forge/link.ts
apps/guide-stoat/src/steps/35-forge/menus.ts
apps/guide-stoat/src/steps/35-forge/prefs.ts
apps/guide-stoat/src/steps/35-forge/preset.ts
apps/guide-stoat/src/steps/35-forge/rulers.ts
apps/guide-stoat/src/steps/35-forge/sideFit.ts
apps/guide-stoat/src/steps/35-forge/toolbars.tsx

<!-- done: 7 findings, files read: 21 -->
