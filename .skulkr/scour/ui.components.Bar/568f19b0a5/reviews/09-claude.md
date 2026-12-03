## A `Bar.Item` with no `in` is still marked as a reorderable unit at the top level
- where: packages/ui/src/components/Bar/barItems.tsx:68 (lineItems, `unit`)
- scenario: `<Bar onReorder={…}><Bar.Item id="zoom">…</Bar.Item></Bar>` with no `in`. `unit(key, p.id, p.in)` is called with `p.in === undefined`, so the default parameter `container = ''` applies. The `container !== undefined` guard is then always true, and the item gets `in: ''`. `drawBarItem` marks it `data-bar-unit`/`data-bar-in=""`, and a Cmd-drag or Alt+arrow moves it and writes it into `order['']`. `BarItemProps.in` says "Unset, the item does not move", and `BarProps.onReorder` says only "each `Bar.Item` with an `in`" is marked.
- evidence: read (JS default parameters apply to an explicit `undefined`)
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: default parameter swallows the undefined it guards against
- confidence: sure

## A disabled `BarMenu` still opens its menu on press and click
- where: packages/ui/src/components/Bar/BarMenu.tsx:84 (BarMenu, button `onPointerDown` / `onClick`)
- scenario: a `BarMenu` inside `<Bar disabled>` (or any hold scope that disables it). `off` is read from `useDisabled()` but only gates the `defaultOpen` effect. The `<button>` has no `disabled`/`aria-disabled`, and `trigger.press` / `trigger.click(e, resolve, side)` run unconditionally (`useMenuTrigger` has no disabled handling). So pressing it opens the menu, against the docstring's "Disabled, it opens nothing". It also never tells assistive tech that it is disabled.
- evidence: read (grep of Menu/useMenuTrigger finds no disabled handling)
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: hold state read but not applied to the trigger
- confidence: likely

## `BarPopover`'s DialogTrigger switches between controlled and uncontrolled as `disabled` toggles
- where: packages/ui/src/components/Bar/BarPopover.tsx:39 (BarPopover)
- scenario: the cell's hold changes from disabled to enabled, for example when an `enableIf` flips. `DialogTrigger` goes from `isOpen={false}` to no `isOpen`, so react-aria's `useControlledState` changes from controlled to uncontrolled and warns. The open state it falls back to is whatever the uncontrolled state last held, not a deliberate default.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarPopover.tsx
- size: function
- cause: conditional `isOpen` prop
- confidence: likely

## The reorder live region is absolutely positioned inside a bar with no positioned ancestor
- where: packages/ui/src/components/Bar/Bar.module.css:349 (`.status`); used at packages/ui/src/components/Bar/BarLine.tsx:51
- scenario: a straight bar with `onReorder` sits inside a scrolling pane. `.bar` has no `position`, so the `position: absolute` status span takes its containing block from the nearest positioned ancestor, often the root. It is laid out at its static position and is not clipped by the pane. When the pane is scrolled so the bar sits below the fold, the span adds to the root's scrollable overflow and the page scrolls. The repo rule on visually hidden absolute elements (the owning control takes `position: relative`) is not met.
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

<!-- done: 4 findings, files read: 41 -->
