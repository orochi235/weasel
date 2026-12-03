# Findings: ui.components.Bar

## A `Bar.Item` with no `in` is still marked as a top-level reorder unit
- where: packages/ui/src/components/Bar/barItems.tsx:62 (lineItems, `unit`)
- scenario: `<Bar onReorder={…}><Bar.Item id="zoom.fit">…</Bar.Item></Bar>`. The item has no `in`, and `BarItemProps.in` says "Unset, the item does not move". But `unit(key, p.id, p.in)` passes `undefined` into a parameter that defaults to `''`, and JS applies a default when the argument is `undefined`. So `container` becomes `''`, the `container !== undefined` guard never fails, and the item gets `in: ''`. It is drawn with `data-bar-in=""` and `data-bar-unit="fit"` (the last segment of its id). A Cmd-drag or Alt+arrow then moves it and writes `fit` into `order['']`, a key the top level does not have. The item should not be marked at all.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: a default parameter turns an explicit `undefined` into `''`
- confidence: sure

## A popover disabled while open reopens on its own once re-enabled
- where: packages/ui/src/components/Bar/BarPopover.tsx:39 (BarPopover)
- scenario: open a `BarPopover`, for example a compound leaf's popover or a text area's. While it is open, its hold turns disabled (an `enableIf` flips because the value changes from elsewhere). `DialogTrigger` switches from uncontrolled to controlled `isOpen: false`. react-stately's controlled state does not overwrite the internal value while controlled, so the internal `true` survives. When the hold lifts, `isOpen` is dropped, the trigger goes back to uncontrolled, and the popover reappears without being pressed. React Aria also warns about the controlled/uncontrolled switch. It should stay shut, either by keeping `isOpen` controlled throughout or by closing it when the hold starts.
- evidence: read (inferred from how react-stately's `useControlledState` behaves; not run)
- severity: low
- fix: packages/ui/src/components/Bar/BarPopover.tsx
- size: function
- cause: switches between controlled and uncontrolled `isOpen`
- confidence: likely

## A bar's reorder live region is absolutely positioned inside a bar with no positioning
- where: packages/ui/src/components/Bar/Bar.module.css:340 (`.status`), used at BarLine.tsx:50
- scenario: a straight `Bar` given `onReorder` draws the `.status` live region with `position: absolute`. Neither `.bar` nor `.framed` sets `position`, so the region's containing block is the nearest positioned ancestor or the viewport, not the bar. Inside a framed bar that scrolls (`overflow-x: auto`) or a pane that scrolls, the 1px box stays at its static position, outside the scrolling pane. It can then stretch the page, which is the trap root CLAUDE.md names for visually hidden React Aria inputs. The owner should take `position: relative`, as `.popTrigger[data-icon]` already does for `.popLabel`.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/Bar.module.css
- size: line
- cause: visually hidden absolute element with no positioned owner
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

<!-- done: 3 findings, files read: 41 -->
