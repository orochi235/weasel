## Adding after a deletion overlaps a surviving box
- where: apps/guide-stoat/src/steps/13-bindings/edits.ts:30 (addBox)
- scenario: Add Box 1 and Box 2, delete Box 1, then add again. The remaining count is one, so the new Box 2 occupies the surviving Box 2's position and repeats its label. The operation should fill the free slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: box count used as slot occupancy
- confidence: sure

## The color slider reports blue when Start has a gradient or another off-palette fill
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:187 (StoatEditor)
- scenario: Run Recolor once on the opening scene. Start gets Done's gradient and colorIndexOf returns -1, but the slider displays and announces the first blue swatch. It should represent the current fill as off-palette.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: off-palette sentinel clamped to a valid swatch
- confidence: sure

## The color slider stays enabled after deleting Start
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:184 (StoatEditor)
- scenario: Select Start and Delete. The slider still offers color edits, but setBoxColor returns immediately because its target is absent. The control should be unavailable while Start is absent.
- evidence: read
- severity: low
- fix:
- size: line
- cause: slider availability ignores its target
- confidence: sure

## A history restore failure reports that Open failed after replacing the document
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:24 (openFromFile)
- scenario: Open a structurally valid saved scene with matching paired history that refers to an unregistered operation. loadState replaces the current document and strict restorePairedHistory throws. The status says the file could not open even though the editor has switched documents. Preserve the current document on failure or report the successful scene load and separate history failure.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scene replacement and history restore share one failure report
- confidence: sure

## Deeply nested selection rows lose their indentation
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.css:85 (selection row indentation)
- scenario: Select Work in the list and invoke Group three times, using the newly selected group each time. The Group action accepts one operand and inserts a wrapper under the operand's original parent. Work now has four ancestors and data-depth="4", which falls back to root indentation. Indentation should continue to reflect depth.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/13-bindings/SelectionList.tsx
- size: function
- cause: indentation only defined for three depths
- confidence: likely

## Move group and Turn group stay enabled for a locked group
- where: apps/guide-stoat/src/steps/13-bindings/commands.ts:35 (commandsOf)
- scenario: Lock the opening group in Paint order and choose Move group or Turn group. The menu enables both commands because the group still exists, then scene.setPose throws on the locked node. The commands should be disabled with a lock reason.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: enablement tests existence only
- confidence: sure

## The color slider attempts to write a locked Start box
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:188 (StoatEditor)
- scenario: Lock Start or its layer in Paint order, then change the color slider. The handler reaches scene.update, which throws on the locked node. The slider should refuse edits while its target is locked.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/edits.ts
- size: function
- cause: color editing omits the scene lock check
- confidence: sure

## Recolor attempts to update locked boxes
- where: apps/guide-stoat/src/steps/13-bindings/edits.ts:47 (recolor)
- scenario: Lock Work and choose Recolor. The command still prepares a write to Work and the default commit adapter routes it through the lock-guarded scene.update. Recolor should refuse the rotation before submitting any writes or operate on an explicitly defined unlocked subset.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/commands.ts
- size: function
- cause: bulk edit ignores effective locks
- confidence: sure

## Add box stays enabled when its destination layer is locked
- where: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:132 (StoatEditor)
- scenario: Lock the boxes layer before adding any boxes. Add box remains enabled because the row count is below four. Running it attempts scene.add on the locked layer, which throws. The action should report that its destination is locked.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: add enablement checks capacity only
- confidence: sure

## Duplicate consumes Add box slots without occupying the row
- where: apps/guide-stoat/src/steps/13-bindings/edits.ts:25 (addedBoxesOf)
- scenario: Duplicate Start four times without using Add box. Every copy has a new id and a box role, so Add box reports a full row even though its four slots were never used. The row should count its own occupied slots.
- evidence: read
- severity: medium
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
- size: design
- cause: all boxes with non-opening ids are treated as row additions
- confidence: sure

## Open trusts the generic document schema as Stoat node data
- where: apps/guide-stoat/src/steps/13-bindings/file.ts:23 (openFromFile)
- scenario: Save from the chart step, which also downloads stoat.json and includes page nodes with undefined data, then open that file here. The generic decoder validates the scene envelope without validating Stoat node data. Once loaded, addedBoxesOf reads n.data.role on the page nodes and throws. Open should validate or migrate the app's data before replacing the live scene.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: type parameters substituted for runtime validation
- confidence: sure

## The history panel carries the previous document's last step across Open
- where: apps/guide-stoat/src/steps/13-bindings/HistoryPanel.tsx:15 (HistoryPanel)
- scenario: Recolor, undo, then open a saved document with empty history. The history list switches to the opened document, but Last step still says undo: Recolor. The observer does not emit a step for loading or restoring history, and the scene identity used by the effect stays the same. The readout should reset on replacement.
- evidence: read
- severity: low
- fix: apps/guide-stoat/src/steps/13-bindings/Stoat.tsx
- size: function
- cause: observer state follows scene identity across document replacement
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

<!-- done: 12 findings, files read: 15 -->
