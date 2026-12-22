## Dragging a merged mesh handle back to its start can still change the mesh
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:126 (handleEdit)
- scenario: Two independently positioned patches meet with corners within the renderer's merge tolerance but with slightly different coordinates. Drag the shared corner away and back to its original displayed center. The placement assigns that center to both copies and translates the second copy's controls, committing a change where returning to the start should restore every captured point exactly.
- evidence: read
- severity: low
- fix: packages/ui/src/components/MeshEditor/MeshHandles.tsx
- size: function
- cause: start position is recomputed through seam snapping
- confidence: sure

## Removing the dragged mesh patch can redirect the edit to a surviving patch
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:113 (handleEdit)
- scenario: Start dragging a corner of patch 1 in a two-patch mesh. While the pointer is captured, the controlled value removes patch 1 and retains patch 2. The saved refs still resolve at index 0, and frozen handles keep the same keys, so moving or canceling the gesture can write patch 1's coordinates into the surviving patch. Removing the target should end the edit without writing those coordinates.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MeshEditor/MeshHandles.tsx
- size: function
- cause: edit validates point existence without checking patch-list shape
- confidence: sure

## An open MenuButton can invoke a row after the caller disables it
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:96 (MenuButton)
- scenario: Open a static items menu while Export is enabled, then update items to disable Export while background work runs. The open menu retains its enabled entry and choosing it still invokes the latest onAction for Export, even though the current item says it cannot be chosen.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MenuButton/MenuButton.tsx, packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: function
- cause: menu snapshots item permissions while dispatching the current callback
- confidence: sure

## The straight page strip clips half of its selected-tab indicator
- where: packages/ui/src/components/PageTabs/PageTabs.module.css:34 (.strip .tab[data-selected]::after)
- scenario: In the ManyPages story, the scrollable tab list clips vertical overflow because overflow-x is auto. The tab is flush with the top of that list, so the two-pixel selected indicator at top -1px draws only its inner pixel and cannot cover the strip's border as positioned.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PageTabs/PageTabs.module.css
- size: line
- cause: indicator protrudes outside the horizontal scrollport
- confidence: sure

## Read-only opacity keeps the visual affordance of an editable slider
- where: packages/ui/src/components/OpacityRange/OpacityRange.module.css:19 (.range:is(:disabled, [data-disabled]))
- scenario: Set readOnly in the OpacityRange story. InlineRange refuses edits and marks the slider aria-readonly, but the opacity styling only matches disabled attributes, leaving the accent fill, thumb and pointer cursor visible on a track the user cannot move.
- evidence: read
- severity: low
- fix: packages/ui/src/components/OpacityRange/OpacityRange.module.css
- size: function
- cause: inert-track selectors omit the read-only state
- confidence: sure

## Files read

packages/ui/src/components/MenuButton/MenuButton.tsx
packages/ui/src/components/MenuButton/index.ts
packages/ui/src/components/MeshEditor/MeshEditor.module.css
packages/ui/src/components/MeshEditor/MeshEditor.stories.tsx
packages/ui/src/components/MeshEditor/MeshEditor.tsx
packages/ui/src/components/MeshEditor/MeshHandles.stories.module.css
packages/ui/src/components/MeshEditor/MeshHandles.stories.tsx
packages/ui/src/components/MeshEditor/MeshHandles.tsx
packages/ui/src/components/MeshEditor/index.ts
packages/ui/src/components/OpacityRange/OpacityRange.module.css
packages/ui/src/components/OpacityRange/OpacityRange.stories.tsx
packages/ui/src/components/OpacityRange/OpacityRange.tsx
packages/ui/src/components/OpacityRange/index.ts
packages/ui/src/components/PageTabs/PageTabs.module.css
packages/ui/src/components/PageTabs/PageTabs.stories.module.css
packages/ui/src/components/PageTabs/PageTabs.stories.tsx
packages/ui/src/components/PageTabs/PageTabs.tsx
packages/ui/src/components/PageTabs/PageTabsAlong.tsx
<!-- done: 5 findings, files read: 18 -->
