# ui.components.Bar — blind review findings

## A key the overflow bar has never measured puts every item back on the line for a render, closing an open More menu
- where: packages/ui/src/components/Bar/useBarOverflow.ts:112 (fitting); packages/ui/src/components/Bar/barItems.tsx:100 (tidyDividers)
- scenario: a `overflow="menu"` bar has cells in its More popover and the reader has it open. A control there (or anywhere) changes the bar's children: a `showIf` reveals a leaf, or any child ahead of a group appears or leaves. The new leaf's key has never been measured, and every divider after the change is re-keyed `divider:${i}` by its index in the pending list, so those keys are new too. `fitting` returns `Infinity` while any key is unmeasured, so `kept` becomes all items, `rest` is empty, and `BarLine` unmounts the More cell and its `DialogTrigger`. The layout effect re-measures and folds the cells back before paint, but the popover's open state is gone: the menu the reader was using closes. It should keep the last fit (treat unmeasured keys as long, or keep `kept` as is) instead of drawing everything, and dividers should be keyed by their neighbors rather than their index.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/useBarOverflow.ts, packages/ui/src/components/Bar/barItems.tsx, packages/ui/src/components/Bar/BarAlong.tsx
- size: function
- cause: unmeasured key resets the fit to "all"; index-based divider keys
- confidence: likely

## A bar menu in a vertical dock reports its width as its least length
- where: packages/ui/src/components/Bar/useMenuLeast.ts:17 (useMenuLeast)
- scenario: a `BarMenu` drawn as a bar of a `ToolbarDock` that runs down a side. The dock applies the reported least as `min-block-size` (ToolbarDock.module.css:160), but `useMenuLeast` always measures the horizontal span (`left`/`right`, `scrollWidth - clientWidth`) of the lead and the button. Stacked down a column, that span is about one control wide, far less than the lead's and the button's heights together, so a squeezed column cuts the menu bar's button off. `useBarOverflow` reports along the bar's orientation (`vertical ? box.height : box.width`); this hook should read the dock's axis the same way.
- evidence: read
- severity: medium
- size: function
- cause: orientation ignored, measures inline axis only
- confidence: likely

## BarPopover flips its DialogTrigger between controlled and uncontrolled, so a popover open when disabled reopens when re-enabled
- where: packages/ui/src/components/Bar/BarPopover.tsx:39 (BarPopover)
- scenario: a compound leaf or text-area popover is open; its `disabled` turns true (an `enableIf` from another value). `isOpen: false` is passed, hiding it, but nothing closes the trigger's internal state, which stays `true`. When `disabled` turns false the prop is dropped, react-stately's `useControlledState` falls back to its internal value, and the popover pops open again unasked; React Aria also logs a controlled/uncontrolled switch warning each time. It should hold its own `isOpen` state (closed on disable) or remount the trigger.
- evidence: read
- severity: low
- size: function
- cause: conditional `isOpen` prop
- confidence: likely

## A BarMenu that becomes disabled while open stays open and keeps writing
- where: packages/ui/src/components/Bar/BarMenu.tsx:58 (BarMenu)
- scenario: the menu is open when the bar or its group is disabled (a hold from the host, an `enableIf` flipped by a shortcut). `off` only guards the press and click that open it; the open menu is not closed, and `write` is still `onChange` (only read-only swaps in `ignore`), so its rows keep changing values of a control the bar says is disabled. Becoming `off` should close the trigger.
- evidence: read
- severity: low
- size: line
- cause: disabled state not applied to an already-open menu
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

<!-- done: 4 findings, files read: 41 -->
