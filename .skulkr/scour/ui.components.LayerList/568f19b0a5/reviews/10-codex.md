## Solo visibility can hide the container of a required row
- where: packages/ui/src/components/LayerList/layerSolo.ts:38 (soloLayer)
- scenario: Put Box under Upper and its visibility dependency Group under Lower. Alt-click Show Box while all four rows are visible. The changes retain Box, Upper and Group but hide Lower, so Group and Box become effectively hidden. The solo should keep Lower visible too. If Lower is already hidden and fixed, the solo should leave the list alone.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/layerSolo.test.ts
- size: function
- cause: dependency rows are retained without their ancestors
- confidence: sure

## Solo visibility drops dependencies of retained dependency rows
- where: packages/ui/src/components/LayerList/layerSolo.ts:40 (soloLayer)
- scenario: In a scene with an object, its parent and its grandparent listed under separate layers, give the object's row a dependency on the parent row and the parent's row a dependency on the grandparent row. Alt-click Show on the object. The parent stays on but the grandparent is switched off, which hides all three objects. Rows required through a chain must remain visible for the selected object to show.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/layerSolo.test.ts
- size: function
- cause: dependency traversal stops after one hop
- confidence: sure

## Alt-clicking a lock can report an empty change
- where: packages/ui/src/components/LayerList/RowParts.tsx:98 (LockToggle)
- scenario: Render one locked layer with onLockChange and Alt-click its lock. The layer is already soloed and restoring all locks also leaves it locked, but the handler calls onLockChange with an empty record. The change callback should stay silent when no lock changes, as the visibility toggle does for the same case.
- evidence: read
- severity: low
- fix:
- size: line
- cause: lock toggle forwards empty solo results
- confidence: sure

## Right-clicking in the rename field opens the layer's menu
- where: packages/ui/src/components/LayerList/RowParts.tsx:78 (RenameField)
- scenario: In WeaselDraw's Layers panel, start renaming a layer, select text in the field and right-click to cut or paste. The event bubbles through TreeRow to the panel's onRowContextMenu, which opens the layer menu and suppresses the browser's text-editing menu. The input should keep its own context menu.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the field stops pointer-down and double-click propagation but lets contextmenu bubble
- confidence: sure

## Reparenting a layer during rename erases the draft
- where: packages/ui/src/components/LayerList/RowParts.tsx:48 (RenameField)
- scenario: Start editing a child's name, type a draft, then receive an items update moving that child to another expanded group, such as an update from a second view of the same document. HeldLayerList still recognizes the id as being renamed, but Tree remounts the row under the other parent. The new auto-focused field silently resets to item.label. Reparenting the same editable layer should preserve its active draft.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/LayerList.tsx, packages/ui/src/components/LayerList/layerNodes.tsx
- size: design
- cause: rename identity is list-scoped while its draft is row-scoped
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
<!-- done: 5 findings, files read: 11 -->
