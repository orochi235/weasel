## Standalone swatches discard a caller's native pressed state

- where: packages/ui/src/components/SwatchGrid/SwatchButton.tsx:162 (SwatchButton)
- scenario: Render the exported SwatchButton with a native `aria-pressed={true}` and leave `toggle` at its default. The pressed state is removed from the button despite being accepted by the native-prop type. Assistive technology should receive the supplied state, or the prop contract should reserve it for the component.
- evidence: read
- severity: low
- fix:
- size: line
- cause: an unconditional prop overrides the native spread
- confidence: sure

## The pinning story disables a pinned swatch when its ID differs from its color

- where: packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx:79 (Pinned.render)
- scenario: Supply three color options with explicit IDs through the story args, as demonstrated by Glyphs. After clicking all three, the story stores their IDs, then compares their colors against the ID array. All three pressed swatches become disabled, so none can unpin itself even though the story promises that pinned swatches stay enabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the disabled check uses color instead of selection identity
- confidence: sure

## Adding a palette on an already measured tight curve can leave it permanently unrendered

- where: packages/ui/src/components/SwatchGrid/ringPlan.ts:100 (shareFoldedRings)
- scenario: On a 15 px radius arc, mount a SwatchStrip with a preset and no recent store, then supply a store. There are now two planned groups sharing the outer ring, but only the old single row has a span. Splitting from that one-element span slice returns one ring, so the recent group takes it and the preset group receives none. No preset row mounts to publish its span, so the preset stays missing. Each planned row needs a ring even before measurement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the split uses measured spans to determine the number of output rings
- confidence: sure

## A long curved row reverses its arrow direction at clipped swatches on mirrored runs

- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:264 (ringSpotOf)
- scenario: Place more swatches than fit along a shallow top arc in an RTL palette. The next swatch in option order lies to the left. When it is fully clipped, the arrow calculation substitutes the CSS placement angle, which points along the swatch's left-to-right axis, and treats it as increasing option order. Left stops advancing into the clipped swatch and Right can move into it instead. Navigation should keep the same reading direction across the clipping boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: placement angle is used in place of the run's reading tangent
- confidence: sure

## Hover can remain on a swatch after the pointer leaves it following a prop update

- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:41 (useSwatchReadout)
- scenario: Hover a color in Pinned, whose callback updates story state and rebuilds the options. With the pin limit reached, disabled swatches are cloned on each render. When the pointer moves from a disabled swatch onto an internal gap, its leave handler supplies the new object while the readout holds the previous one. The palette is still under the pointer, so the root receives no leave, and the readout keeps naming the swatch instead of falling back to focus or clearing.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: pointer ownership is tracked by option object identity
- confidence: sure

## Removing a focused color leaves the readout on that color

- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:51 (useSwatchReadout)
- scenario: Tab onto a swatch, then update a mounted grid's options to remove that swatch, as when a controlled palette drops an entry. Browsers that omit blur when the focused button is removed leave the readout's focused option intact. The tab-stop code handles this removal explicitly, while the readout keeps reporting the removed color, including after hovering another swatch and leaving it.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: focus state is cleared only on blur
- confidence: sure

## A fold can leave a palette on a ring too small to display even one swatch

- where: packages/ui/src/components/SwatchGrid/ringPlan.ts:84 (ringsOf)
- scenario: Put recent colors and a preset palette on a 30 px radius semicircle with 20 px swatches, a 4 px gap, and leads no thicker than the swatches. The viability check rejects the second ring, but the plan must retain one row per palette. Ring construction then accepts the second row at radius 6 because it has not geometrically folded. Its semicircle is shorter than one swatch, so the preset scrolls through a run that cannot show a whole swatch even though the outer ring has space to share. It should fold onto the last usable ring.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: mandatory rows use geometric collapse instead of the swatch clearance test
- confidence: sure

## Ring spacing can stay stale after a gap-only theme change

- where: packages/ui/src/components/SwatchGrid/swatchMetrics.ts:25 (readMetrics)
- scenario: Render two swatches with one column on a 100 px radius arc under the default 4 px gap, then override the theme's gap token to 2 px by changing an ancestor class without rerendering the palette. Individual swatches and their rows keep the same size and each row still reports a 20 px span. The ring plan keeps two rings using the old gap, although reevaluating its curvature test with the new gap would fold the second row. Ring planning should use the same updated gap as the row layout.
- evidence: read
- severity: low
- fix: packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: observing swatch and lead size misses computed gap changes
- confidence: sure

## An explicitly enabled swatch is styled as disabled

- where: packages/ui/src/components/SwatchGrid/SwatchGrid.module.css:111 (.swatch[aria-disabled])
- scenario: Render the exported SwatchButton with a native `aria-disabled={isDisabled}` prop while `isDisabled` is false and the option is enabled. React writes `aria-disabled="false"`, and the presence selector still dims the button and shows the disabled cursor even though the button applies on click. This state should look enabled.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the selectors check attribute presence instead of its true value
- confidence: sure

## Files read

packages/ui/src/components/SwatchGrid/SwatchButton.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.module.css
packages/ui/src/components/SwatchGrid/SwatchGrid.stories.tsx
packages/ui/src/components/SwatchGrid/SwatchGrid.tsx
packages/ui/src/components/SwatchGrid/SwatchRings.tsx
packages/ui/src/components/SwatchGrid/index.ts
packages/ui/src/components/SwatchGrid/ringFocus.ts
packages/ui/src/components/SwatchGrid/ringPlan.ts
packages/ui/src/components/SwatchGrid/swatchMetrics.ts
packages/ui/src/components/SwatchGrid/swatchReadout.ts

<!-- done: 9 findings, files read: 10 -->
