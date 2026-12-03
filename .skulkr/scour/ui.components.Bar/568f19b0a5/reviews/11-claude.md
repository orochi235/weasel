## A `Bar.Item` with no `in` is still marked as a movable unit when the bar reorders
- where: packages/ui/src/components/Bar/barItems.tsx:68 (lineItems, `unit`)
- scenario: `<Bar onReorder={…}><Bar.Item id="x">…</Bar.Item></Bar>` with no `in`. `unit(key, p.id, p.in)` gets `p.in === undefined`, but the default parameter `container: string | undefined = ''` turns that into `''`, so the `container !== undefined` guard always passes. The item gets `in: ''`, is drawn with `data-bar-unit`/`data-bar-in=""`, and a Cmd-drag or Alt+arrow moves it at the top level and writes its id into `order['']`. `BarItemProps.in` says "Unset, the item does not move", so the item should be left unmarked.
- evidence: read
- severity: medium
- size: line
- cause: a default parameter swallows the undefined the guard tests for
- confidence: sure

## A disabled `BarMenu` still opens its menu on click
- where: packages/ui/src/components/Bar/BarMenu.tsx:91 (BarMenu, button onClick)
- scenario: a `BarMenu` inside `<Bar disabled>` (or any hold scope that disables it). `off` is read from `useDisabled()`, but it only stops `defaultOpen`. The `<button>` gets no `disabled`/`aria-disabled`, and its `onClick` always calls `trigger.click(e, resolve, side)`, which shows the menu (`useMenuTrigger.click` has no disabled check). So clicking or pressing Enter opens the menu, and its rows can trigger actions or write values. The docstring says "Disabled, it opens nothing", so the button should be held and the click ignored. The button also gets no dimmed or disabled styling, unlike `BarPopover`'s `data-held`/`isDisabled`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: the disabled state only reaches the defaultOpen effect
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
