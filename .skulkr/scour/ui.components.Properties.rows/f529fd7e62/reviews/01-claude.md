## A read-only number with an attaching unit (`°`, `%`) draws the glyph outside the readout's box, with no room reserved
- where: packages/ui/src/components/Properties/PropertyReadout.tsx:76 (NumberText)
- scenario: `<PropertyField kind="number" readOnly unit="deg" value={90} layout="inline" />` → the readout wraps `90` in `.unitHost` and renders `.unitAttached`, which is `position: absolute; inset-inline-start: 100%` (unitAttach.css). It sits out of flow past the `<output>`'s end edge. An inline row pushes its control to the trailing edge (`justify-content: space-between`), so the `°` hangs past the row's end into the panel padding, or gets clipped. The boxed field reserves `1ch` of end padding for the glyph (`.fieldUnitGroup.unitHost input`); the readout reserves nothing.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/PropertyReadout.module.css, packages/ui/src/components/Properties/unitAttach.css
- size: line
- cause: out-of-flow glyph with no reserved end space in the readout
- confidence: likely

## A nested row's focus opens the outer row's help as well
- where: packages/ui/src/components/Properties/rowHelp.ts:73 (useRowHelp, onFocus)
- scenario: a row whose control holds rows of its own (an object leaf; RowScope's docs say "a row nested in its control starts with none"), where both rows have a `description`. Keyboard focus lands on the inner row's control. `focusin` bubbles to the outer row's listener, and `own()` is false for it, so the outer help's timer fires too. Two tooltips open at once, and the outer one describes a control the user is not on. The outer row should ignore focus that lands inside a nested `[data-property-row]` (e.g. `target.closest(within) !== row`).
- evidence: read
- severity: low
- size: line
- cause: focusin listener not limited to the row's own subtree
- confidence: likely

## An untitled collapsible panel with `twisty="folded"` cannot be folded with the pointer
- where: packages/ui/src/components/Properties/PropertyPanel.tsx:66 (PropertyPanel)
- scenario: `<PropertyPanel collapsible twisty="folded">` with no `title`. While the panel is open, `fold.quiet` hides the twisty, and the title click target `foldTitle` would supply is skipped because `title == null`. Nothing visible folds the panel; only a keyboard user tabbing onto the hidden twisty can. When there is no title to stand in for it, the twisty should stay shown, i.e. `quiet` should require a title.
- evidence: read
- severity: low
- fix: packages/ui/src/components/Properties/collapse.ts
- size: line
- cause: quiet mode assumes a title exists to take the click
- confidence: likely

## Files read
packages/ui/src/components/Properties/PropertyPanel.tsx
packages/ui/src/components/Properties/PropertyReadout.module.css
packages/ui/src/components/Properties/PropertyReadout.stories.tsx
packages/ui/src/components/Properties/PropertyReadout.tsx
packages/ui/src/components/Properties/PropertyRow.auto.css
packages/ui/src/components/Properties/PropertyRow.css
packages/ui/src/components/Properties/PropertyRow.fit.css
packages/ui/src/components/Properties/PropertyRow.inline.css
packages/ui/src/components/Properties/PropertyRow.message.css
packages/ui/src/components/Properties/PropertyRow.stories.module.css
packages/ui/src/components/Properties/PropertyRow.stories.tsx
packages/ui/src/components/Properties/PropertyRow.tsx
packages/ui/src/components/Properties/PropertyRow.variants.css
packages/ui/src/components/Properties/ResetControl.css
packages/ui/src/components/Properties/ResetControl.tsx
packages/ui/src/components/Properties/RowScope.stories.tsx
packages/ui/src/components/Properties/Subpanel.css
packages/ui/src/components/Properties/Subpanel.stance.css
packages/ui/src/components/Properties/Subpanel.stories.module.css
packages/ui/src/components/Properties/Subpanel.stories.tsx
packages/ui/src/components/Properties/Subpanel.tsx
packages/ui/src/components/Properties/collapse.ts
packages/ui/src/components/Properties/family.css
packages/ui/src/components/Properties/fieldControls.tsx
packages/ui/src/components/Properties/fieldTypes.ts
packages/ui/src/components/Properties/index.ts
packages/ui/src/components/Properties/layouts.story.module.css
packages/ui/src/components/Properties/layouts.story.tsx
packages/ui/src/components/Properties/metrics.ts
packages/ui/src/components/Properties/nameOf.ts
packages/ui/src/components/Properties/rowHelp.ts
packages/ui/src/components/Properties/rowScope.tsx
packages/ui/src/components/Properties/sliderScale.ts
packages/ui/src/components/Properties/sliderStops.ts
packages/ui/src/components/Properties/unitAttach.css
packages/ui/src/components/Properties/unitSuffix.tsx

<!-- done: 3 findings, files read: 36 -->
