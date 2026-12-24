## Folding an ancestor leaves its child's rename session armed
- where: packages/ui/src/components/LayerList/LayerList.tsx:64 (HeldLayerList)
- scenario: Start renaming a child, then fold its parent through controlled collapsedIds. The field unmounts and loses its draft. Reopen the parent and the field remounts and autofocuses, although the user only asked to unfold a group.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rename invalidation checks existence and permissions but omits visibility
- confidence: sure

## Deleted layers leave permanent entries in uncontrolled collapse state
- where: packages/ui/src/components/LayerList/LayerList.tsx:46 (HeldLayerList)
- scenario: In a persistent layer panel, collapse a group, delete it, and repeat with newly created groups. Each deleted group's ID remains in the map for the panel's lifetime. If a document is replaced with a new group at a reused ID, it inherits the old group's toggle instead of its own defaultCollapsed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: toggled entries are merged and never retired
- confidence: sure

## Read-only lock buttons announce themselves as actionable
- where: packages/ui/src/components/LayerList/RowParts.tsx:84 (LockToggle)
- scenario: Give a LayerList onLockChange and make it read-only. A reasonless lock toggle still renders as an enabled button without aria-disabled, and pressing it never calls the handler. Assistive technology should receive the button's unavailable state.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: native hold configured without changes
- confidence: sure

## Moving a group also moves the fixed layers it contains
- where: packages/ui/src/components/LayerList/layerNodes.tsx:36 (layerNodes)
- scenario: Put a fixed Background inside a Page group and move Page before another page. The reorder callback accepts Page and moveLayers lifts the entire subtree, moving Background with it. The fixed layer should stay in place.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/LayerList.tsx, packages/ui/src/components/LayerList/layerTree.ts
- size: function
- cause: movability considers only the row and inherited lock state
- confidence: sure

## An untouched rename field can overwrite an external label update
- where: packages/ui/src/components/LayerList/RowParts.tsx:56 (RenameField)
- scenario: Open a rename on Alpha, leave the field untouched, and update the same row's label to Beta through items, for example from undo or a remote edit. Tab out and the field reports Alpha as a new name. Leaving a field untouched should preserve Beta.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: edit detection compares the initial draft to the latest prop
- confidence: sure

## A layer list enables selection with only the callback
- where: packages/ui/src/components/LayerList/LayerList.tsx:90 (HeldLayerList)
- scenario: Supply onSelectionChange without selectedIds. Each row becomes selectable and clicks invoke the handler, but the controlled selection remains empty, so clicking never highlights a row and Cmd-click never builds on an existing selection. The props contract requires both fields before enabling selection.
- evidence: read
- severity: low
- fix: packages/ui/src/components/LayerList/layerListProps.ts
- size: line
- cause: selection gate ignores selectedIds
- confidence: sure

## Visibility solo can hide other layers while leaving its target hidden
- where: packages/ui/src/components/LayerList/layerSolo.ts:23 (soloLayer)
- scenario: In a layer panel with an externally hidden group whose hideable flag is false, Alt-click its child's Show checkbox. The algorithm leaves the group hidden while hiding visible siblings outside it. The requested child remains effectively hidden and the user can lose the rest of the view.
- evidence: read
- severity: low
- fix:
- size: function
- cause: required ancestors omitted from visibility changes without checking whether they are hidden
- confidence: sure

## Files read

packages/ui/src/components/LayerList/LayerList.module.css
packages/ui/src/components/LayerList/LayerList.stories.module.css
packages/ui/src/components/LayerList/LayerList.stories.tsx
packages/ui/src/components/LayerList/LayerList.tsx
packages/ui/src/components/LayerList/RowParts.tsx
packages/ui/src/components/LayerList/index.ts
packages/ui/src/components/LayerList/layerList.fixture.tsx
packages/ui/src/components/LayerList/layerListProps.ts
packages/ui/src/components/LayerList/layerNodes.tsx
packages/ui/src/components/LayerList/layerSolo.ts
packages/ui/src/components/LayerList/layerTree.ts

<!-- done: 7 findings, files read: 11 -->
