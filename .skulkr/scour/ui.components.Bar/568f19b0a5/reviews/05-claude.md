## A disabled BarMenu still opens its menu on click
- where: packages/ui/src/components/Bar/BarMenu.tsx:93 (BarMenu, the trigger button's onPointerDown/onClick)
- scenario: a `PrefsBar`/`Bar` with `disabled` (or a `holdScope` that disables) holding a group drawn `as: 'menu'` → `useDisabled().disabled` is true, but `off` only gates the `defaultOpen` effect; the button carries no `disabled`/`aria-disabled`/`data-disabled`, and `onPointerDown={trigger.press}` / `onClick → trigger.click(e, resolve, side)` run unconditionally (useMenuTrigger has no disabled check), so the menu opens and its rows write through `onChange`. The doc says "Disabled, it opens nothing", and BarPopover (the sibling cell) does hold its trigger shut (`isOpen: false`, `isDisabled`). The button also draws undimmed, since `.popTrigger:is([data-disabled], [data-held='disabled'])` never matches.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: hold state read but not applied to the trigger
- confidence: sure

## A `Bar.Item` without `in` is still made a reorder unit at the top level
- where: packages/ui/src/components/Bar/barItems.tsx:66 (lineItems, `unit`)
- scenario: `<Bar onReorder={…}><Bar.Item id="zoom">…</Bar.Item></Bar>` with no `in` → `unit(key, p.id, p.in)` passes `undefined`, which the default parameter `container = ''` turns into `''`, so `container !== undefined` is always true and the item gets `in: ''`, `data-bar-unit`, `aria-keyshortcuts`, and moves on Cmd-drag / Alt+arrow. `BarItemProps.in` says "Unset, the item does not move", and `BarProps.onReorder` says only a `Bar.Item` *with an `in`* is marked. `PanelCells/panelSections.tsx:51` passes `BarItem` without `in`, so its cells become movable under any bar given `onReorder`. The default is meant for plain keyed children; the `Bar.Item` branch needs to pass its `in` through without it.
- evidence: read
- severity: medium
- size: line
- cause: default parameter swallows the explicit undefined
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
