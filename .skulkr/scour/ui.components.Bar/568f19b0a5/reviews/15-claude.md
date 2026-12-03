## A `Bar.Item` with no `in` is still marked as a reorder unit at the top level
- where: packages/ui/src/components/Bar/barItems.tsx:66 (lineItems, `unit`)
- scenario: `<Bar onReorder={…}><Bar.Item id="x">…</Bar.Item></Bar>` with `in` unset. `unit(key, p.id, p.in)` passes `undefined`, so the default parameter `container = ''` applies, `container !== undefined` is always true, and the item gets `in: ''`. It is drawn with `data-bar-in=""` and `data-bar-unit`, Cmd-drag and Alt+arrows move it, and `aria-keyshortcuts` is set on it. `BarItemProps.in` says "Unset, the item does not move", and `LineItem.in` says it is set only where the bar marks its units, so it should stay unmarked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: default parameter swallows the explicit undefined
- confidence: sure

## A disabled `BarMenu` still opens its menu on click
- where: packages/ui/src/components/Bar/BarMenu.tsx:88 (BarMenu, button onClick / onPointerDown)
- scenario: a `BarMenu` inside a disabled bar or a `Disabled` scope. `off` is read but only gates the `defaultOpen` effect. The `<button>` gets no `disabled` / `aria-disabled`, and `onPointerDown={trigger.press}` and `onClick` → `trigger.click(e, resolve, side)` run regardless (useMenuTrigger has no notion of disabled), so the menu opens and its rows can trigger actions. The docstring says "Disabled, it opens nothing", which is how `BarPopover` behaves (`isOpen: false`, `isDisabled`).
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: disabled state never applied to the trigger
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
