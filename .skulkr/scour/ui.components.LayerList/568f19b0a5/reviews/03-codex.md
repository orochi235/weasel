## A rename reopens after its ancestor is collapsed and expanded
- where: packages/ui/src/components/LayerList/LayerList.tsx:64 (HeldLayerList)
- scenario: Start renaming a child, then collapse its parent through the controlled collapsedIds prop, for example from a separate keyboard shortcut. The field unmounts while the child still passes the rename eligibility check. Expanding again mounts a fresh field, discards the draft and steals focus. The hidden field should end the rename session.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rename lifetime ignores row visibility
- confidence: sure

## Disabled lists still dispatch row context menus
- where: packages/ui/src/components/LayerList/LayerList.tsx:95 (HeldLayerList)
- scenario: Right-click a row in a disabled list with an onRowContextMenu handler that selects the row and opens a menu. Tree forwards context menus through its free-callback policy, so both actions can run although LayerList promises only focus while disabled.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unguarded context-menu callback
- confidence: sure

## Removed layers leave their fold overrides in memory
- where: packages/ui/src/components/LayerList/LayerList.tsx:46 (HeldLayerList)
- scenario: In a long-lived panel, repeatedly add a group, toggle it and delete it. Each new group ID leaves a map entry for the lifetime of the panel, and a later replacement reusing a deleted ID inherits the stale override over its defaultCollapsed value.
- evidence: read
- severity: low
- fix:
- size: function
- cause: fold overrides are merged without pruning removed IDs
- confidence: sure

## Read-only lock buttons are exposed as enabled
- where: packages/ui/src/components/LayerList/RowParts.tsx:84 (LockToggle)
- scenario: Tab to the lock button in a read-only list and press Space. The callback refuses the edit but the button has neither disabled nor aria-disabled, so assistive technology presents an available toggle that cannot act.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: native hold lacks the changes option
- confidence: sure

## Dropping into a group bypasses a fixed wall between top-level rows
- where: packages/ui/src/components/LayerList/layerTree.ts:117 (crossesWall)
- scenario: Start with a movable layer, a fixed background, and then a group, all at the top level. Drag the movable layer to the middle of the group row. Dropping next to the group is refused, while dropping inside it succeeds and carries the layer past the same fixed background. The wall should also constrain moves whose destination is nested across it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: wall lookup only checks the destination's immediate siblings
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
