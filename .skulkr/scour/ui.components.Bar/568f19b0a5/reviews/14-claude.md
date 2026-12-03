## A `Bar.Item` with no `in` is marked as a top-level reorder unit, because the default parameter turns `undefined` into `''`
- where: packages/ui/src/components/Bar/barItems.tsx:68 (lineItems, `unit`)
- scenario: `<Bar onReorder={…}><Bar.Item id="zoom">…</Bar.Item>…</Bar>`. `BarItemProps.in` says "Unset, the item does not move", and `BarProps.onReorder` says only "each `Bar.Item` with an `in`" gets marked. But the `BarItem` branch calls `unit(key, p.id, p.in)` with `p.in === undefined`, and `container: string | undefined = ''` fills in the default for an explicit `undefined`. So `container !== undefined` holds, and the item gets `{ in: '' }`. drawBarItem then sets `data-bar-in=""` and `data-bar-unit`, a Cmd-drag or Alt+arrow moves it among the top-level units and writes its key into `order['']`, and it is given `aria-keyshortcuts`. It should not be marked at all. The guard `container !== undefined` can never be false, so it is dead code. (Plain keyed children call `unit(key, child.key)` with two arguments, and they do want `''`.)
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Bar/barItems.tsx
- size: line
- cause: default parameter swallows explicit undefined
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

<!-- done: 1 findings, files read: 41 -->
