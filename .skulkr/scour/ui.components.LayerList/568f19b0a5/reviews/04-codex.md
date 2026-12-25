## Folding an ancestor can reopen a dismissed rename
- where: packages/ui/src/components/LayerList/LayerList.tsx:64 (HeldLayerList)
- scenario: Start renaming One inside Group, then have the owner add Group to controlled collapsedIds while the field is focused. Tree removes the field without a React blur, but findLayer still finds One and the rename ID survives. Expanding Group mounts a fresh rename field that steals focus and has lost the draft. A rename interrupted by hiding its row should close.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rename invalidation checks existence and permission but omits row visibility
- confidence: sure

## Removed layers leave their uncontrolled fold overrides behind
- where: packages/ui/src/components/LayerList/LayerList.tsx:30 (HeldLayerList)
- scenario: In a long-lived panel, collapse newly created groups and then delete them. Each deleted group's ID stays in toggled indefinitely. A later group using a recycled ID also inherits the old toggle instead of starting at its own defaultCollapsed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fold overrides accumulate without pruning removed IDs
- confidence: sure

## Confirming an untouched rename can overwrite a newer label
- where: packages/ui/src/components/LayerList/RowParts.tsx:56 (RenameField)
- scenario: Open Alpha's rename field, leave its text untouched, and let the owner update that same layer's label to Beta through document undo or an external edit. Press Enter. The field compares its original Alpha draft to the current Beta prop, treats it as user input and calls onRename with Alpha. Confirming an untouched field should preserve Beta.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dirty check compares the initial draft to the live prop
- confidence: sure

## A rename-only list embeds a textbox in an ARIA treeitem
- where: packages/ui/src/components/LayerList/layerNodes.tsx:20 (layerNodes)
- scenario: Supply onRename as the only editing callback and press F2. Tree chooses role tree because it sees no controls, then RowLabel inserts a focusable textbox inside the treeitem. Tree's own semantics contract forbids interactive descendants in its plain tree presentation. The rename editor needs a presentation that supports interactive row content.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/LayerList/RowParts.tsx
- size: design
- cause: presentation choice ignores the inline rename control
- confidence: sure

## Visibility solo can hide every eligible layer while its target stays invisible
- where: packages/ui/src/components/LayerList/layerSolo.ts:23 (soloLayer)
- scenario: Render a hidden group whose visibility is owner-controlled (visible false and hideable false), with a visible child that has a checkbox and a visible sibling outside the group. Alt-click the child's checkbox. The group is excluded from changes, so the child stays effectively invisible while the outside sibling is hidden. Solo should preserve the current scene when the target cannot be shown.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: solo applies sibling changes without checking whether required ancestors can be shown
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
