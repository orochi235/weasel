## An open menu can still invoke a row after the caller disables or removes it
- where: packages/ui/src/components/MenuButton/MenuButton.tsx:96 (MenuButton)
- scenario: Open a flat menu with an enabled Export row, then let the parent disable Export while the menu is open. The trigger keeps the original entries, including the enabled Export row and its action closure. Choosing Export still calls the latest onAction with that value. The displayed row and its activation should respect the current availability.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Menu/useMenuTrigger.tsx
- size: design
- cause: open menu snapshots row availability but dispatches to the live action
- confidence: sure

## Inserting a patch can leave an in-progress geometry drag editing the wrong patch
- where: packages/ui/src/components/MeshEditor/MeshHandles.tsx:113 (handleEdit)
- scenario: Start dragging a corner in the second patch, then insert a patch before it in the controlled mesh while the pointer is held. Every captured point index is still readable, so the edit stays open and the next move writes to the patch now second. A topology change should terminate the captured edit when its target can no longer be identified.
- evidence: read
- severity: medium
- size: function
- cause: indexed edit membership is validated by point existence alone
- confidence: sure

## Straight page tabs compute drag destinations backward in RTL
- where: packages/ui/src/components/PageTabs/PageTabs.tsx:53 (PageTabsLine)
- scenario: Put three movable pages in a right-to-left strip and drag the rightmost page toward the left. The default horizontal reorder line supplies increasing screen x as the pointer coordinate, but its midpoints are collected in DOM order from right to left. The midpoint search expects the opposite ordering, so it can choose an end gap when the pointer is over an intermediate gap. Alt+arrow already treats the strip as RTL.
- evidence: read
- severity: medium
- size: function
- cause: straight strip uses a physical x coordinate with logical tab order
- confidence: sure

## Curved tabs can navigate and reorder in opposite directions on the same stretch
- where: packages/ui/src/components/PageTabs/PageTabsAlong.tsx:44 (PageTabsAlong)
- scenario: In an LTR strip on the leftward stretch of a curved run, Alt+Left moves the focused page later in the order because the local tangent points left. Plain Left is still handled by the horizontal React Aria tab list, which goes earlier in the LTR collection. On that stretch it moves focus physically right, opposite the key and the reorder behavior.
- evidence: read
- severity: low
- size: function
- cause: local tangent only governs reorder keys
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

<!-- done: 4 findings, files read: 18 -->
