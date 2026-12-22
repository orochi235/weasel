## Changing a patch from Coons to tensor during a corner drag misaligns its point snapshot
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:113 (handleEdit)
- scenario: Start dragging a corner shared by two Coons patches, then supply a new value that upgrades the first patch to a tensor patch while the pointer is down. The original edit stays valid because all its points are still present. The live placement rebuilds its refs with the first patch's new interior point inserted before the second patch's controls, then indexes the old snapshot with that expanded list. The commit uses the original refs, so the second patch can receive the first patch's interior point as an edge control. The drag should use a consistent point set or end when that set changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/GradientEditor/handleOverlay.tsx
- size: function
- cause: live placement and captured edit use different point layouts
- confidence: sure

## Opening a saved mesh with a missing patch list crashes the mesh editor
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:128 (MeshEditor)
- scenario: Open a document containing a mesh-gradient fill whose patch list is missing and select it in PaintInput. The mesh kind and renderer explicitly treat the missing list as empty, but PaintInput's mesh editor passes the fill through to MeshEditor, which calls value.patches.map and throws. The editor should show an empty mesh consistently with the renderer.
- evidence: read
- severity: medium
- size: function
- cause: patch list accessed without the document fallback
- confidence: sure

## The straight strip clips half of the selected tab indicator
- where: packages/ui/src/components/PageTabs/PageTabs.module.css:35 (.strip .tab[data-selected]::after)
- scenario: Select a tab on the straight strip. Its two-pixel indicator starts one pixel above the tab, but the list's overflow-x: auto also computes overflow-y to auto and clips the indicator at the list's top edge. The upper pixel cannot cover the strip border, leaving a one-pixel indicator separated from the panel by that border.
- evidence: read
- severity: low
- size: line
- cause: selected indicator extends outside its scroll container
- confidence: sure

## Wheel scrolling during a curved tab drag leaves the drop preview at the old destination
- where: packages/ui/src/components/PageTabs/PageTabsAlong.tsx:53 (PageTabsAlong)
- scenario: Drag a tab on an overflowing curved strip, hold the pointer still, and wheel-scroll enough to move another tab's midpoint past it. The run updates its slot positions, but the SVG marker is still drawn at the stored target index from the last pointer move. Release at that same pointer position and the reorder handler recalculates the destination from the scrolled rows, so the tab can land somewhere other than the gap shown before release.
- evidence: read
- severity: medium
- fix: packages/ui/src/useReorderDragList.ts
- size: function
- cause: drop preview is refreshed by pointer movement alone
- confidence: likely

## Switching between straight and curved layouts loses tab focus and a pending rename
- where: packages/ui/src/components/PageTabs/PageTabs.tsx:49 (PageTabs)
- scenario: Put PageTabs inside an Along whose shape can switch between a line and an arc. Focus a tab, or double-press and type a new name, then switch shape from the surrounding app while focus is still inside the strip. React replaces PageTabsLine with PageTabsAlong or vice versa. The focused element disappears and the local rename state and input are discarded without committing the typed text. Changing the track layout should preserve the active tab focus and edit.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PageTabs/PageTabsAlong.tsx, packages/ui/src/components/PageTabs/usePageTabs.tsx
- size: design
- cause: track layout switch remounts the interactive subtree
- confidence: sure

## Appending an unrelated mesh patch can leave a canceled corner preview in the paint
- where: packages/ui/src/components/MeshEditor/MeshEditor.tsx:30 (cornerPart)
- scenario: Preview a color change on the first patch using onInput, then append another patch to the latest paint while the color control is still editing. The first patch remains in place, but the count check makes its edit part disappear. The edit sends onCancel without restoring the first patch's original color, so a controlled caller that keeps the emitted paint retains the canceled preview. A surviving corner must either keep its edit or restore its starting color when the edit ends.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/MeshEditor/MeshEditor.tsx
- size: design
- cause: total patch count used as a corner-existence check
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

<!-- done: 6 findings, files read: 18 -->
