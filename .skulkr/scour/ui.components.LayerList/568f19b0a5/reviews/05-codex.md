## Folding a parent can reopen its child's abandoned rename
- where: packages/ui/src/components/LayerList/LayerList.tsx:64 (HeldLayerList)
- scenario: Start renaming a child, then collapse its parent via a controlled collapsedIds update. The input unmounts without a React blur, but the layer still exists and is renamable. Reopening the parent remounts a new rename input, discards the old draft, and takes focus even though the user only expanded a branch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/RowParts.tsx
- size: function
- cause: rename lifetime ignores ancestor expansion
- confidence: sure

## Blurring an untouched rename can overwrite an externally changed name
- where: packages/ui/src/components/LayerList/RowParts.tsx:56 (RenameField)
- scenario: Open the rename field for Alpha, leave it untouched, and have the parent update the same layer to Beta through undo or another editor. Blurring reports Alpha as a rename and can revert the external change. An untouched field should produce no rename.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: draft compared with the live label instead of its initial value
- confidence: sure

## Collapse overrides survive layer removal and accumulate
- where: packages/ui/src/components/LayerList/LayerList.tsx:46 (HeldLayerList)
- scenario: Collapse a group, remove it, then supply a replacement with the same id and defaultCollapsed false. It starts collapsed because the removed group's override is retained. Repeating add, collapse and remove with fresh ids grows the map throughout the lifetime of the list even when only one group remains.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: collapse overrides are merged without pruning removed ids
- confidence: sure

## A drop into a group bypasses a fixed wall at the group's level
- where: packages/ui/src/components/LayerList/layerTree.ts:117 (crossesWall)
- scenario: Arrange root layers as A, fixed Background, Group with a child. A cannot move to the root gap after Background, but dragging A into Group succeeds and places it on the far side of the same wall. The documented fixed-row restriction should also apply when the move crosses the wall by changing depth.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wall checks only inspect the destination's immediate siblings
- confidence: sure

## Moving a group also moves fixed and locked descendants
- where: packages/ui/src/components/LayerList/layerNodes.tsx:36 (layerNodes)
- scenario: Put a locked layer inside an unlocked group and drag the group to a different parent. Tree accepts the group as movable, and moveLayers carries the whole subtree to the new location. The same occurs for a fixed child. A move should preserve the position of layers the list promises cannot move.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/LayerList.tsx, packages/ui/src/components/LayerList/layerTree.ts
- size: design
- cause: movability checks cover drag roots only
- confidence: likely

## Alt-click on the only locked row locks the remaining editable rows
- where: packages/ui/src/components/LayerList/layerSolo.ts:32 (soloLayer)
- scenario: Start with Alpha locked and Beta unlocked, then Alt-click Alpha's lock. The shared helper detects that Alpha is already alone and emits { b: true }, locking Beta. The public onLockChange contract says this gesture locks Alpha alone, so Beta should stay unlocked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/layerListProps.ts
- size: function
- cause: visibility's second-click reset is shared with locking without a matching public contract
- confidence: sure

## The add palette overflows narrow layer panels
- where: packages/ui/src/components/LayerList/LayerList.module.css:27 (.palette)
- scenario: Render a 240px sidebar like the story container with the title Layers and addKinds of Rectangle, Ellipse and Polygon. The header puts the title and palette on one line and the palette cannot wrap its buttons, so their minimum widths can push the last add button outside the panel. All add buttons should stay reachable inside the sidebar.
- evidence: read
- severity: low
- fix:
- size: line
- cause: header and palette both force a single flex line
- confidence: likely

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
