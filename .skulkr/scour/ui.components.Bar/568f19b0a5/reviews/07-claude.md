## An overflowing bar that changes orientation keeps its folded items' lengths from the old axis, so the fit count goes wrong and can stay wrong
- where: packages/ui/src/components/Bar/useBarOverflow.ts:66 (useBarOverflow, measure)
- scenario: a `overflow="menu"` bar in a movable ToolbarDock is dragged from the top edge to a side edge, so `vertical` flips while some items sit in the More menu. `measure` remeasures only the items drawn on the line (`:scope > [data-bar-item]`); the folded ones keep the widths `sizes` recorded on the horizontal line, and `fitting`/`lineLength` now compare those widths against the column's height. A wide field (say 180px wide, 22px tall) counts as 180px down the column, so it and everything after it stay in the menu even with room to spare. It is never drawn on the line, so it is never remeasured, and the wrong count persists. `natural` (`--bar-natural`) is computed from the same stale lengths, so the bar also asks its host for the wrong length. Expected: lengths recorded along one axis are dropped when `vertical` changes.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts
- size: line
- cause: size cache not keyed by axis
- confidence: likely

## A duplicate child key logs its warning on every render, not once
- where: packages/ui/src/components/Bar/barItems.tsx:63 (lineItems, own)
- scenario: a Bar has two children with the same key, and its parent re-renders often (a status bar, or a bar re-rendered on every pointer move or value change). `lineItems` runs during render and calls `console.warn` every time, so the console fills with the same warning (doubled under StrictMode). Expected: warn once per key, or from an effect, as BarAlong does for its `framed`/`wrap` warning.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/barItems.tsx, packages/ui/src/components/Bar/Bar.tsx
- size: function
- cause: side effect during render
- confidence: sure

## Files read
packages/ui/src/components/Bar/Bar.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.module.css
packages/ui/src/components/Bar/Bar.overflow.stories.tsx
packages/ui/src/components/Bar/Bar.stories.module.css
packages/ui/src/components/Bar/Bar.stories.tsx
packages/ui/src/components/Bar/Bar.tsx
packages/ui/src/components/Bar/BarAlong.module.css
packages/ui/src/components/Bar/BarAlong.tsx
packages/ui/src/components/Bar/BarField.fixtures.tsx
packages/ui/src/components/Bar/BarField.stories.tsx
packages/ui/src/components/Bar/BarField.tsx
packages/ui/src/components/Bar/BarLine.tsx
packages/ui/src/components/Bar/BarMenu.stories.tsx
packages/ui/src/components/Bar/BarMenu.tsx
packages/ui/src/components/Bar/BarOverflow.tsx
packages/ui/src/components/Bar/BarPopover.stories.tsx
packages/ui/src/components/Bar/BarPopover.tsx
packages/ui/src/components/Bar/barFrames.module.css
packages/ui/src/components/Bar/barItems.tsx
packages/ui/src/components/Bar/barLabel.module.css
packages/ui/src/components/Bar/barLeadHandle.tsx
packages/ui/src/components/Bar/barLines.ts
packages/ui/src/components/Bar/barMenuRoot.ts
packages/ui/src/components/Bar/barOrder.ts
packages/ui/src/components/Bar/barParts.module.css
packages/ui/src/components/Bar/barParts.tsx
packages/ui/src/components/Bar/barSide.ts
packages/ui/src/components/Bar/barTurn.module.css
packages/ui/src/components/Bar/index.ts
packages/ui/src/components/Bar/lab/BarArc.stories.module.css
packages/ui/src/components/Bar/lab/BarArc.stories.tsx
packages/ui/src/components/Bar/lab/BarArcView.tsx
packages/ui/src/components/Bar/lab/barArcConfig.ts
packages/ui/src/components/Bar/lab/useBarMeasure.ts
packages/ui/src/components/Bar/popFace.tsx
packages/ui/src/components/Bar/renderBarLeaf.tsx
packages/ui/src/components/Bar/useBarOverflow.ts
packages/ui/src/components/Bar/useBarReorder.ts
packages/ui/src/components/Bar/useBarReorderKeys.ts
packages/ui/src/components/Bar/useMenuLeast.ts
packages/ui/src/components/Bar/useTurnToFit.ts

<!-- done: 2 findings, files read: 41 -->
