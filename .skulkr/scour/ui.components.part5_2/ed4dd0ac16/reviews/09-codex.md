## Returning a shared mesh handle to its start can commit a geometry change
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:126 (handleEdit)
- scenario: Load adjoining patches whose seam corners differ slightly after decimal rounding, within the renderer's coincidence tolerance. Drag the shared corner away and back to its displayed start. moveMeshHandle assigns the representative position to every copy, so the other corner and its carried controls still differ from the starting array and the edit commits. A return to the start should restore all the original points.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement at the starting position still welds approximate copies
- confidence: sure

## Adding a mesh patch during a drag leaves new seam points outside the edit
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:67 (MeshHandles)
- scenario: Start dragging the right corner of a patch, then append a neighboring patch through the controlled value with a corner at the same position. All the original edit refs still exist, so the edit stays open and the frozen grouping excludes the newly shared corner. Continuing the drag moves only the original corner and tears the seam. The topology change should end the drag or reconcile the shared points.
- evidence: read
- severity: low
- fix:
- size: function
- cause: edit validity checks point indices without checking topology
- confidence: sure

## A held menu trigger still evaluates its entries factory
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:131 (MenuButton)
- scenario: Give a current MenuButton an entries factory that reads the currently selected document and place the button in a read-only scope. The trigger stays focusable, and Enter still calls build() before useMenuTrigger checks the hold in show(). The factory runs although the menu cannot open, contrary to the documented invocation timing.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: line
- cause: hold checked after eager factory evaluation
- confidence: sure

## Curved page tabs can navigate and reorder in opposite directions with the same arrow
- where: packages/ui/src/components/PageTabs/PageTabsAlong.tsx:44 (PageTabsAlong)
- scenario: In a left-to-right document, lay three tabs on the leftward stretch of an arc. On the middle tab, Right goes to the next tab in React Aria's logical order, which sits to its left. Alt+Right moves the page toward the preceding tab on its right because the reorder handler checks the tangent. Navigation and reorder should follow the same screen direction on that stretch.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/PageTabs/usePageTabs.tsx
- size: function
- cause: only reorder takes the run direction into account
- confidence: sure

## Switching between straight and curved page strips drops keyboard focus and rename drafts
- where: packages/ui/src/components/PageTabs/PageTabs.tsx:49 (PageTabs)
- scenario: Focus a tab or type a new page name, then change the enclosing Along shape from line to arc while keeping the same pages. The branch changes component type and remounts the strip, removing the focused element and discarding the active rename. A layout change should preserve the page's focus and pending rename.
- evidence: read
- severity: low
- fix: packages/ui/src/components/PageTabs/PageTabsAlong.tsx, packages/ui/src/components/PageTabs/usePageTabs.tsx
- size: design
- cause: shape switches remount the interaction owner
- confidence: likely

## A straight page tab's drop mark replaces its keyboard focus ring
- where: packages/ui/src/components/PageTabs/PageTabs.module.css:51 (dropBefore and dropAfter)
- scenario: Leave keyboard focus on a tab and drag a different tab toward its insertion edge while the focused tab remains in focus. The drop target's more specific box-shadow replaces the focus ring, and the normal focus outline is transparent. The drop mark and focus indicator should both remain visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: drop and focus paint through competing box shadows
- confidence: likely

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
