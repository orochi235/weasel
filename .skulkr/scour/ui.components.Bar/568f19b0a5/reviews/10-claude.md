## A `Bar.Item` with no `in` is still marked as a movable top-level unit
- where: packages/ui/src/components/Bar/barItems.tsx:68 (lineItems, `unit`)
- scenario: `<Bar onReorder={…}><Bar.Item id="zoom">…</Bar.Item></Bar>` with no `in`. `unit(key, p.id, p.in)` is called with `p.in === undefined`, so the default parameter `container = ''` kicks in, and the item gets `in: ''`. It is then drawn with `data-bar-in=""` and `data-bar-unit`, so a Cmd-drag or an Alt+arrow moves it and writes it into `order['']`. `BarItemProps.in` says "Unset, the item does not move", and `BarProps.onReorder` says only "each `Bar.Item` with an `in`" is marked. The `container !== undefined` check inside `unit` can never be false, so it does nothing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: a default parameter swallows the explicit undefined
- confidence: sure

## A disabled `BarMenu` still opens on click
- where: packages/ui/src/components/Bar/BarMenu.tsx:84 (BarMenu, button onClick)
- scenario: a `BarMenu` inside a disabled `Bar` (or any `Disabled` scope). `off` is read but only stops the `defaultOpen` effect. The `<button>` has no `disabled` or `aria-disabled`, and `onClick` calls `trigger.click(e, resolve, side)` without checking anything. `useMenuTrigger.click` has no disabled check either, and `holdScope` only sets context. So clicking opens the menu and its rows still fire actions and `onChange`. The docstring says "Disabled, it opens nothing", and `BarPopover` does this right (`isOpen: false`, `isDisabled`).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: disabled state checked on one path only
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
