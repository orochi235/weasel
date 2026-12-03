## A `Bar.Item` with no `in` is still marked as a reorder unit at the top level
- where: packages/ui/src/components/Bar/barItems.tsx:66 (lineItems, `unit`)
- scenario: `<Bar onReorder={…}><Bar.Item id="zoom">…</Bar.Item></Bar>`. `unit(key, p.id, p.in)` is called with `p.in === undefined`, and a JS default parameter fires on an explicit `undefined`, so `container` becomes `''`. The `container !== undefined` guard never fails, and the item gets `in: ''`, `data-bar-in=""` and `data-bar-unit`, which makes it Cmd-draggable and Alt+arrow-movable. `BarItemProps.in` says "Unset, the item does not move", and `BarProps.onReorder` says only "each `Bar.Item` with an `in`" is marked. It should stay unmarked. The existing test (barItems.test.tsx:35) only covers `in=""`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: default parameter swallows explicit undefined
- confidence: sure

## BarMenu tells a vertical dock its least *width*, where the dock reads a length down the column
- where: packages/ui/src/components/Bar/useMenuLeast.ts:17 (useMenuLeast, measure)
- scenario: a group drawn `as: 'menu'` in a bar docked on a left or right edge (ToolbarDock draws those bars vertical). `useMenuLeast` always measures horizontal extents: `right - left` of the button and lead, plus `scrollWidth - clientWidth`. Down a column the lead sits above the button, so the figure is the column's width, not the lead's and button's combined height. `useBarOverflow` measures heights for a vertical bar, so the two answer one question two ways, and the dock can squeeze a vertical menu bar below the height of its lead plus its button.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/useMenuLeast.ts, packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: axis hard-wired to horizontal
- confidence: likely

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
