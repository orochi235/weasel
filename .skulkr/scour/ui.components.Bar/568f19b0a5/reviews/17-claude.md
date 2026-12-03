# Findings: ui.components.Bar

## BarMenu opens its menu while disabled, against its doc ("Disabled, it opens nothing")
- where: packages/ui/src/components/Bar/BarMenu.tsx:84 (BarMenu)
- scenario: `<Bar disabled>` (or a `Disabled` scope, or a pref group whose `enableIf` fails and is drawn disabled) holding a `BarMenu`. `off = useDisabled().disabled` is read but used only to stop the `defaultOpen` retry. The `<button>` gets no `disabled`, `aria-disabled` or `data-held` attribute, and `onPointerDown={trigger.press}` / `onClick={… trigger.click(e, resolve, side)}` run unconditionally. `useMenuTrigger` never checks a hold either (no `disabled` anywhere in `Menu/useMenuTrigger.tsx`). So pressing the button opens the menu, its items run actions and write values, and the button is not drawn dimmed. Expected: the button is held, the way `BarPopover` holds its trigger through `useRacHold`, and opens nothing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: disabled hold read but never applied to the trigger
- confidence: sure

## A `Bar.Item` with no `in` becomes a reorder unit at the top level, against its doc ("Unset, the item does not move")
- where: packages/ui/src/components/Bar/barItems.tsx:68 (lineItems, `unit`)
- scenario: `unit = (key, wanted, container: string | undefined = '') => (mark && container !== undefined && …)`. The `Bar.Item` branch calls `unit(key, p.id, p.in)`. When `p.in` is `undefined`, the JS default parameter replaces it with `''`, so `container !== undefined` is always true. On a bar with `onReorder`, every `Bar.Item` without `in` is marked `data-bar-in=""` and `data-bar-unit=<last segment of id>`. A Cmd-drag or Alt+arrow then moves it among the top-level units, and `onReorder` gets `order['']` holding that key. For a walker item whose id is a dotted path, that writes a stray key into the top-level order. Expected: no `in` means no unit, as `BarItemProps.in` and `BarProps.onReorder` ("each `Bar.Item` with an `in`") both say.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: default parameter turns explicit undefined into ''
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
