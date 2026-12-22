## Deleting a middle box makes Add box reuse an occupied slot
- where: apps/guide-stoat/src/steps/13-bindings/edits.ts:30 (addBox)
- scenario: Add three boxes, delete Box 2, then add again. The two survivors give slot index 2, so the new Box 3 covers the existing Box 3 and leaves slot 1 empty.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
- size: function
- cause: survivor count used as free slot index
- confidence: sure

## The Start color slider reports blue for the gradient
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:187 (StoatEditor)
- scenario: Run Recolor on the opening scene. Start receives Done's gradient and colorIndexOf returns -1, but the thumb and its accessible value report the blue swatch, which Start does not have.
- evidence: read
- severity: low
- fix:
- size: function
- cause: missing palette match clamped to blue
- confidence: sure

## Deeply grouped boxes lose their list indentation
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.css:85
- scenario: Add two boxes to the opening three, group two, then repeatedly group the resulting group with another box. A box with four ancestors gets data-depth="4" and jumps back to root indentation.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/13-bindings/SelectionList.tsx
- size: line
- cause: depth selectors stop at three
- confidence: sure

## Duplicating opening boxes consumes the Add box row's capacity
- where: apps/guide-stoat/src/steps/13-bindings/edits.ts:25 (addedBoxesOf)
- scenario: Duplicate Start four times without using Add box. The copies receive fresh IDs, so the Add box action reports “The row is full” even though no box was added to the row.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
- size: function
- cause: fresh IDs treated as proof of row membership
- confidence: sure

## Open reports failure after replacing the current scene
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:24 (openFromFile)
- scenario: Open a structurally valid document with matching paired history containing an unregistered operation, such as a saved document from an app version that registered that operation. Strict history restoration throws after loadState has installed the new scene. The status says “Could not open” even though the previous scene has already been replaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene installed before fallible history restoration
- confidence: sure

## The Start color slider stays enabled after deleting Start
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:184 (StoatEditor)
- scenario: Delete Start, then drag its color slider. The slider still offers the palette, but setBoxColor returns immediately and the controlled value remains at the fallback swatch. The control should indicate that its target is unavailable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing target availability check
- confidence: sure

## Files read

apps/guide-stoat/src/steps/13-bindings/ActionButton.tsx
apps/guide-stoat/src/steps/13-bindings/DispatchLog.tsx
apps/guide-stoat/src/steps/13-bindings/HistoryPanel.tsx
apps/guide-stoat/src/steps/13-bindings/PageCaption.tsx
apps/guide-stoat/src/steps/13-bindings/SelectionList.tsx
apps/guide-stoat/src/steps/13-bindings/Stoat.css
apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
apps/guide-stoat/src/steps/13-bindings/TreePanel.tsx
apps/guide-stoat/src/steps/13-bindings/bindings.ts
apps/guide-stoat/src/steps/13-bindings/commands.ts
apps/guide-stoat/src/steps/13-bindings/drawBox.ts
apps/guide-stoat/src/steps/13-bindings/edits.ts
apps/guide-stoat/src/steps/13-bindings/file.ts
apps/guide-stoat/src/steps/13-bindings/menus.ts
apps/guide-stoat/src/steps/13-bindings/paint.ts

<!-- done: 6 findings, files read: 15 -->
