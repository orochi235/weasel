# Findings: ui.components.Bar

## A disabled BarMenu still opens its menu on click
- where: packages/ui/src/components/Bar/BarMenu.tsx:85 (BarMenu)
- scenario: `<Bar disabled>` (or a `Disabled` scope) holding a `BarMenu`; the reader clicks the button or presses Enter on it. `off` from `useDisabled()` gates only the `defaultOpen` effect. The `<button>` gets no `disabled`, `aria-disabled` or `data-disabled`, and `onClick` calls `trigger.click(e, resolve, side)` without checking it. `useMenuTrigger.click` (Menu/useMenuTrigger.tsx:72) does not check either, so the menu opens and its rows write through `onChange`. The docstring says "Disabled, it opens nothing". The button also never draws dimmed, because `.popTrigger:is([data-disabled], [data-held='disabled'])` never matches. BarPopover handles the same case through `useRacHold`. A menu already open when `off` turns true also stays open.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: disabled hold not applied to the trigger button
- confidence: sure

## A `Bar.Item` with no `in` is still made a reorder unit at the top level
- where: packages/ui/src/components/Bar/barItems.tsx:64 (lineItems, `unit`)
- scenario: `<Bar onReorder={...}><Bar.Item id="zoom">…</Bar.Item></Bar>` with no `in`. `unit(key, p.id, p.in)` passes `undefined` for `container`, and the default parameter `= ''` replaces it with `''`, so the `container !== undefined` check is never false. The item is marked `data-bar-in=""` and `data-bar-unit`, and a Cmd-drag or Alt+arrow on it moves it and writes its id into `order['']`. `BarItemProps.in` says "Unset, the item does not move", and `BarProps.onReorder` says only a `Bar.Item` with an `in` is marked.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: default parameter swallows undefined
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
