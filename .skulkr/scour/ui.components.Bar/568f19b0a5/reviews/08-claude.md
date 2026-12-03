## A reorder's drop marker is drawn on the wrong side of an item turned upright along a curve
- where: packages/ui/src/components/Bar/Bar.module.css:315 (`:is(.cell, .unit)[data-bar-drop='before'|'after']`)
- scenario: a curved `Bar` (inside `Along`) with `onReorder`, on a run where some places are `turned` (e.g. a bottom arc, or the far end of a 45°–135° arc, where `placeOnRun` sets `--at-upright: 180deg`). Cmd-drag a unit so it would land before a turned sibling: `markDrop` sets `data-bar-drop="before"` on it, and the rule draws `box-shadow: -2px 0 0` in the item's own frame. `uprightOnRun` rotates that frame a further half turn, so the marker shows on the sibling's run-forward side, the side "after" means. The rule's comment ("each item is turned to the run, so its own inline sides are the run's") holds only for unturned places; the half turn isn't exposed to CSS (no attribute), so nothing can mirror it. Expected: the marker on the side of the sibling the unit lands on.
- evidence: read (Bar.module.css drop rules; Along/onRun.module.css `--upright`; Along/placeOnRun.ts `--at-upright: turned ? '180deg'`; placeOnRun.test.ts expects `180deg` at g=1)
- severity: medium
- fix: packages/ui/src/components/Bar/Bar.module.css, packages/ui/src/components/Bar/BarAlong.tsx (or barItems.tsx drawBarItem, to mark a turned place, e.g. `data-turned`)
- size: function
- cause: physical box-shadow side ignores the upright half turn
- confidence: likely

## A BarPopover disabled while open pops back open by itself when re-enabled
- where: packages/ui/src/components/Bar/BarPopover.tsx:37 (BarPopover)
- scenario: the popover is open (uncontrolled `DialogTrigger`, internal state `true`), and something turns its cell off: a change inside the popover that trips an `enableIf`, a remote state change, or a shortcut. `off` passes `isOpen: false`, so React Stately's `useControlledState` shows it closed but never writes its internal state, which stays `true`. When the cell turns back on, `isOpen` is dropped, the trigger goes back to uncontrolled, and it reads the stale `true`: the popover reopens with nobody pressing anything. Expected: it stays shut until pressed again.
- evidence: read (the conditional `isOpen` spread; `useControlledState` keeps `stateValue` untouched while controlled)
- severity: low
- fix: control `isOpen`/`onOpenChange` always (own state, forced false while off), or reset on `off`
- size: function
- cause: switching between controlled and uncontrolled open state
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
