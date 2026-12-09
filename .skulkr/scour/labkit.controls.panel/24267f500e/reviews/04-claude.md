## ControlPanel's panel fold ignores a held `collapsed['']`, where every other fold here treats held state as making it foldable
- where: packages/labkit/src/controls/ControlPanel.tsx:279 (PanelBody, `panelFolds`)
- scenario: a lab that remembers folds passes `collapsed={{ '': true }}` and `onCollapse`, as the `collapsible` doc says the root's state rides with the sections' under key `''`, but omits `collapsible` → `panelFolds = collapsible ?? defaultCollapsed !== undefined` is false, so the panel draws open with no twisty and the held `''` entry is silently dropped. Sections in the same panel become foldable from `collapsed`/`onCollapse` alone (`sectionFold`'s `folds`), and `useCollapse` (which ControlMatrix's frame uses) makes a container foldable from `collapsed`/`onCollapsedChange`. So "does held fold state make this foldable" gets two answers in one panel.
- evidence: read
- severity: low
- fix: packages/labkit/src/controls/ControlPanel.tsx
- size: line
- cause: fold-implied rule duplicated and diverged from useCollapse/sectionFold
- confidence: likely

## Files read
packages/labkit/src/controls/ControlMatrix.tsx
packages/labkit/src/controls/ControlPanel.less
packages/labkit/src/controls/ControlPanel.stories.tsx
packages/labkit/src/controls/ControlPanel.tsx

<!-- done: 1 findings, files read: 4 -->
