# Findings: ui.components.Bar

## A top-level child whose React key contains a dot is marked with only its last segment as its unit key, so a reorder writes the wrong key and merges distinct children
- where: packages/ui/src/components/Bar/barItems.tsx:141 (drawBarItem)
- scenario: `<Bar onReorder={…}>{actions.map((a) => <ActionButton key={a.id} …/>)}</Bar>` with ids like `view.fit`, `view.actual`, `file.fit`. `lineItems` gives each `in: ''` and key `view.fit`. `drawBarItem` marks `data-bar-unit={barUnitKey('view.fit')}`, which is `fit`. In `containerUnits` (useBarReorder.ts), `view.fit` and `file.fit` collapse into one unit `fit` (found map keyed by unit key), and a drag or Alt+arrow moves both as one. `onReorder` receives `{'': ['fit', 'actual', …]}`, naming no key the bar drew, so the host can't apply the order. The last-segment rule is right for `Bar.Item` ids, which are documented as dotted paths within `in`. A plain child's or a `Bar.Group`'s React key is not a path, and dotted ids are this codebase's action-id convention.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx (carry the unit key on LineItem: the React key itself for plain children and groups, `barUnitKey(id)` for `Bar.Item`)
- size: function
- cause: path-segment rule applied to non-path keys
- confidence: sure

## A menu-overflow bar whose root element is replaced keeps measuring and observing the detached old element
- where: packages/ui/src/components/Bar/useBarOverflow.ts:59 (useBarOverflow effect deps)
- scenario: a `Bar overflow="menu"` whose `framed` changes to or from `'status'` makes `BarLine` swap its root between `<div>` and `<footer>` (`Root = root.status ? 'footer' : 'div'`). The effect's deps (`on, signature, kept, vertical, keysRef, lead, first`) don't change, so `watchResize` stays on the old, detached element and its children. The new root's resizes never call `measure`: `kept`, `--bar-natural` and `least` freeze at their old values. The bar no longer folds cells into More or takes them back as its host resizes, until a key or `kept` happens to change. The effect should key on the element itself.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/useBarOverflow.ts, packages/ui/src/components/Bar/BarLine.tsx
- size: function
- cause: effect keyed on a ref object, not the element
- confidence: likely

## A disabled BarMenu leaves an open menu open, where BarPopover shuts its popover
- where: packages/ui/src/components/Bar/BarMenu.tsx:59 (BarMenu)
- scenario: the menu is open, then the bar's group goes disabled (an `enableIf` turns false, or `disabled` is set on the Bar). `BarPopover` forces `isOpen: false` when held disabled. `BarMenu` only stops new presses and clicks (`onPointerDown`/`onClick` guarded by `off`) and never closes `trigger`'s open menu. Its rows stay live and keep writing through `onChange` while the bar reads as disabled. The two bar cells answer "what does disabling do to an open surface" differently.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Bar/BarMenu.tsx
- size: line
- cause: disable guards input only, not open state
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
