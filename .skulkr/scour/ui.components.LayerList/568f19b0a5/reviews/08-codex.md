## Visibility solo hides the containers of a required layer
- where: packages/ui/src/components/LayerList/layerSolo.ts:42 (soloLayer)
- scenario: The target depends on a layer nested in a different branch. Alt-clicking the target's visibility checkbox keeps the dependency checked but turns off its visible container, so the target's content is still hidden. The required layer's containers must also stay visible.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/layerSolo.ts
- size: function
- cause: dependency lookup omits ancestor paths
- confidence: sure

## Visibility solo hides indirect dependencies
- where: packages/ui/src/components/LayerList/layerSolo.ts:40 (soloLayer)
- scenario: A target depends on a parent displayed on another layer, and that row in turn depends on a grandparent displayed on a third layer. Alt-click keeps the parent checked but switches off the grandparent. Both must remain visible for the target to show.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/layerSolo.ts
- size: function
- cause: dependency traversal stops after one edge
- confidence: sure

## Alt-clicking a lone locked layer reports a change with no entries
- where: packages/ui/src/components/LayerList/RowParts.tsx:98 (LockToggle)
- scenario: In a list with one editable layer and a fixed background, lock the editable layer and Alt-click its lock. It is already the only eligible toggle and already on, so no state changes, but the callback receives an empty object. The equivalent visibility control skips the callback when the change map is empty.
- evidence: read
- severity: low
- fix: packages/ui/src/components/LayerList/RowParts.tsx
- size: line
- cause: missing empty-change check
- confidence: sure

## A row's context menu can override the rename field's text-editing menu
- where: packages/ui/src/components/LayerList/RowParts.tsx:63 (RenameField)
- scenario: Supply both onRename and onRowContextMenu, with a row menu that calls preventDefault as documented. Right-click inside the open rename textbox to paste a name. The contextmenu event bubbles to Tree's row handler, which opens the layer menu and prevents the browser's text-editing menu.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/RowParts.tsx
- size: line
- cause: missing context-menu propagation guard
- confidence: sure

## Reparenting a layer during a rename silently resets the draft
- where: packages/ui/src/components/LayerList/LayerList.tsx:65 (HeldLayerList)
- scenario: Begin renaming a child and type a new name. While the textbox is open, the owner applies an undo or a synchronized reorder that reparents the child under another open group. The id still passes the rename validity check, but Tree moves the row between React subtrees. The old RenameField unmounts and the new one opens with item.label, losing the typed draft while leaving the edit visibly open.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/LayerList.tsx, packages/ui/src/components/LayerList/RowParts.tsx
- size: design
- cause: rename identity is list-scoped but the draft is row-local
- confidence: sure

## An icon-only title can leave a layer row unnamed
- where: packages/ui/src/components/LayerList/RowParts.tsx:42 (RowLabel)
- scenario: Give a layer a label such as Background and an icon-only title using an aria-hidden swatch. Tree uses the rendered label span for aria-labelledby and the textValue only for type-ahead. The row loses its accessible layer name even though the caller supplied one.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/RowParts.tsx
- size: function
- cause: visual title replaces the only accessible label content
- confidence: sure

## moveLayers silently drops a requested child from the moved block
- where: packages/ui/src/components/LayerList/layerTree.ts:24 (moveLayers)
- scenario: Using the exported helper to apply a move from a multi-selection, pass ids ['group', 'child'] where child is inside group, and move them to the root. The move contract puts both ids in the same contiguous sibling block. The lift stops at group and never takes child, leaving it nested and silently placing only group.
- evidence: read
- severity: low
- fix: packages/ui/src/components/LayerList/layerTree.ts
- size: function
- cause: lifting a selected ancestor skips selected descendants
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
