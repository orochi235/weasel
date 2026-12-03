## A `Bar.Item` with no `in` is still marked as a top-level reorder unit
- where: packages/ui/src/components/Bar/barItems.tsx:75 (lineItems, `unit`)
- scenario: `<Bar onReorder={…}><Bar.Item id="zoom">…</Bar.Item></Bar>`. `unit(key, p.id, p.in)` is called with `p.in === undefined`, so the default parameter `container = ''` takes over, the `container !== undefined` guard never fails, and the item gets `in: ''`. It is drawn with `data-bar-in=""` / `data-bar-unit`, so a Cmd-drag or Alt+arrow moves it and `onReorder` writes it into `order['']`. `BarItemProps.in` says "Unset, the item does not move", and `BarProps.onReorder` says only "each `Bar.Item` with an `in`" is marked. PanelCells' `panelSections.tsx:51` draws `Bar.Item`s with no `in`, so it would hit this as soon as that bar is given `onReorder`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: a default parameter swallows the explicit `undefined` the guard checks for
- confidence: sure

## A disabled `BarMenu` still opens its menu on click
- where: packages/ui/src/components/Bar/BarMenu.tsx:85 (BarMenu, the trigger `<button>`)
- scenario: a `BarMenu` inside a `Bar disabled` (or a `Bar.Group disabled`, or under any disabled hold). `off = useDisabled().disabled` only gates the `defaultOpen` effect. The button gets no `disabled`, `aria-disabled` or `data-held`, and its `onPointerDown`/`onClick` call `trigger.press`/`trigger.click` unconditionally. `useMenuTrigger.click` (Menu/useMenuTrigger.tsx:72) has no disabled check either, so the click opens the menu, and its rows stay live (`write` is only replaced for read-only). The docstring says "Disabled, it opens nothing". `BarPopover` does honor the hold through `useRacHold`.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: function
- cause: hold read but never applied to the trigger
- confidence: likely

## The Bar-on-an-arc lab reads whichever overlay on the page has a placement as the bar's popover
- where: packages/ui/src/components/Bar/lab/useBarMeasure.ts:52 (read)
- scenario: a field or More popover is open from the bar while another `[data-weasel-overlay][data-placement]` element is in the document (a tooltip or another popover that opened first). `document.querySelector` returns the first one in document order, so "popover opened on" reports that overlay's placement against the open trigger's outward side and can flag a correct placement as bad, or a wrong one as good. It should take the overlay that belongs to the expanded trigger (for example the one `aria-controls` names, or the one labelled by the trigger).
- evidence: read
- severity: low
- size: line
- cause: global selector instead of the trigger's own overlay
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
