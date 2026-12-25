## Turning off drop motion leaves active reflow slides running
- where: packages/ui/src/components/Prefs/dropMotion.ts:57 (useDropMotion)
- scenario: Turn off drop motion while a row is sliding during a drag. The hook clears its snapshot and returns before finding or canceling the animations, so the rows keep moving until the slides finish.
- evidence: read
- severity: low
- size: function
- cause: motion-off return precedes animation cancellation
- confidence: sure

## Drop hit testing subtracts unscaled animation offsets from scaled client boxes
- where: packages/ui/src/components/Prefs/dropTarget.ts:89 (measure)
- scenario: Put a form under a CSS scale of 2 and move the pointer back through a home preview while a row is still sliding. A 10 CSS pixel slide moves its client rect 20 pixels, but rectOf subtracts only 10. The next frozen measurement can assign the pointer to the wrong row or insertion half.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/Prefs/dropMotion.ts
- size: function
- cause: mixing local animation translations with client coordinates
- confidence: sure

## Renaming a map entry through an occupied key discards a stored value
- where: packages/ui/src/components/Prefs/mapRows.ts:37 (mapRecordOf)
- scenario: A map has keys `foo` and `food` with different values. Edit `food` to `foos` by deleting its final letter first. The intermediate duplicate `foo` is immediately written with the later row winning, overwriting the original `foo` in the owner's record. Closing and reopening the editor during that intermediate state loses the original value. Keep the existing stored entry during a colliding draft.
- evidence: read
- severity: medium
- size: function
- cause: treating a colliding draft key as a committed rename
- confidence: sure

## A nested object in a union uses the first matching variant's original schema for tab identity
- where: packages/ui/src/components/Prefs/tabRun.ts:43 (leafInside)
- scenario: Two tagged variants both have a nested object named `appearance` with different tab layouts. In the second variant, hiding the first tab of one strip should retain the strip's key and open tab. The lookup takes `appearance` from the first variant regardless of the stored tag, so the key can instead change with the first visible tab and remount the strip.
- evidence: read
- severity: low
- size: function
- cause: schema descent searches union variants without consulting the selected tag
- confidence: sure

## Mixed union editing can write default-variant fields over other unknown tags
- where: packages/ui/src/components/Prefs/renderLeaf.tsx:143 (renderLeaf)
- scenario: Select two records saved with different retired camera tags. Both unknown tags map to the same undefined variant when computing split. UnionPicker then displays the default variant and its fields for the first record, but tagged updates pass the raw records through in mixed mode and can retag both with only the edited field changed, retaining fields from the retired variants instead of editing the displayed default.
- evidence: read
- severity: medium
- size: function
- cause: variant grouping, rendering and writes normalize unknown tags differently
- confidence: sure

## Files read

packages/ui/src/components/Prefs/UnionPicker.stories.tsx
packages/ui/src/components/Prefs/UnionPicker.tsx
packages/ui/src/components/Prefs/actionShortcutText.ts
packages/ui/src/components/Prefs/aliasDisabledAt.ts
packages/ui/src/components/Prefs/commitPolicy.ts
packages/ui/src/components/Prefs/compound.ts
packages/ui/src/components/Prefs/drop.ts
packages/ui/src/components/Prefs/dropMotion.ts
packages/ui/src/components/Prefs/dropTarget.ts
packages/ui/src/components/Prefs/entry.ts
packages/ui/src/components/Prefs/fragment.module.css
packages/ui/src/components/Prefs/frames.tsx
packages/ui/src/components/Prefs/groupHeading.tsx
packages/ui/src/components/Prefs/hidden.module.css
packages/ui/src/components/Prefs/hidden.tsx
packages/ui/src/components/Prefs/index.ts
packages/ui/src/components/Prefs/leafAtValues.ts
packages/ui/src/components/Prefs/leafField.ts
packages/ui/src/components/Prefs/mapRows.ts
packages/ui/src/components/Prefs/objectFieldContext.ts
packages/ui/src/components/Prefs/objectRows.tsx
packages/ui/src/components/Prefs/offTitle.module.css
packages/ui/src/components/Prefs/offTitle.tsx
packages/ui/src/components/Prefs/prefField.tsx
packages/ui/src/components/Prefs/prefLeaf.story.tsx
packages/ui/src/components/Prefs/prefNumberScale.ts
packages/ui/src/components/Prefs/railWidth.tsx
packages/ui/src/components/Prefs/readout.ts
packages/ui/src/components/Prefs/registeredActions.ts
packages/ui/src/components/Prefs/renderContext.ts
packages/ui/src/components/Prefs/renderLeaf.tsx
packages/ui/src/components/Prefs/reset.tsx
packages/ui/src/components/Prefs/schema.ts
packages/ui/src/components/Prefs/scrollbar.ts
packages/ui/src/components/Prefs/selection.css
packages/ui/src/components/Prefs/selection.ts
packages/ui/src/components/Prefs/splitRows.ts
packages/ui/src/components/Prefs/stuckHeading.ts
packages/ui/src/components/Prefs/surfaceControls.ts
packages/ui/src/components/Prefs/tabRun.ts
packages/ui/src/components/Prefs/unmatchedRenderers.ts
packages/ui/src/components/Prefs/useLeafAction.tsx
packages/ui/src/components/Prefs/useParamsPolicy.ts

<!-- done: 5 findings, files read: 43 -->
