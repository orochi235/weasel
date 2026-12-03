## A `Bar.Item` with no `in` is still marked as a movable unit
- where: packages/ui/src/components/Bar/barItems.tsx:66 (lineItems, `unit`)
- scenario: `<Bar onReorder={fn}><Bar.Item id="zoom">…</Bar.Item></Bar>` with no `in`. `unit(key, p.id, p.in)` passes `undefined`, which the default parameter `container: string | undefined = ''` turns into `''`. The `container !== undefined` test can then never fail, so the item gets `in: ''` and is drawn with `data-bar-in=""` / `data-bar-unit`. A Cmd-drag or Alt+arrow moves it, and `onReorder` writes it into the top-level order. What should happen, per `BarItemProps.in` ("Unset, the item does not move") and `BarProps.onReorder` ("each `Bar.Item` with an `in`"): the item gets no marks and does not move.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: a default parameter swallows an explicit undefined
- confidence: sure

## A disabled `BarMenu` still opens its menu on click
- where: packages/ui/src/components/Bar/BarMenu.tsx:84 (BarMenu, the button's onClick and onPointerDown)
- scenario: a `BarMenu` inside a disabled `Bar`, a `disabled` `Bar.Group` or any `holdScope`. `off` (from `useDisabled()`) is checked only by the `defaultOpen` effect. The `<button>` has no `disabled`, `data-disabled` or `data-held` attribute, and `onClick` calls `trigger.click(e, resolve, side)` unconditionally (`useMenuTrigger.click` never checks for a hold). So a click opens the full live menu, and its rows' `onChange` still writes. The button is also drawn undimmed, because the `.popTrigger:is([data-disabled], [data-held='disabled'])` rule never matches. A menu already open when the bar becomes disabled stays open. What should happen, per the docstring ("Disabled, it opens nothing"): it opens nothing, like `BarPopover`, which forces `isOpen: false` and disables its trigger.
- evidence: read (BarMenu.tsx, Menu/useMenuTrigger.tsx)
- severity: medium
- size: function
- cause: hold state read but never applied to the trigger
- confidence: sure

## `BarPopover` switches its `DialogTrigger` between controlled and uncontrolled as it is disabled and re-enabled
- where: packages/ui/src/components/Bar/BarPopover.tsx:39 (BarPopover)
- scenario: a `BarPopover` whose hold toggles (an `enableIf` flips, or a `disabled` group is re-enabled). `<DialogTrigger {...(off ? { isOpen: false } : {})}>` gives `isOpen` only while it is off. Each toggle moves react-aria's `useControlledState` between controlled and uncontrolled, which logs a warning on every change and drops the uncontrolled open state. What should happen: one mode throughout, for example controlled state that is forced to false while off.
- evidence: read
- severity: low
- size: function
- cause: conditional `isOpen` prop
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
