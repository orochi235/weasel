## The hover readout can keep showing a swatch after the pointer leaves it
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:41 (useSwatchReadout)
- scenario: In the theme editor's SwatchPanel, hover a color, then move into the gap between crayons. The readout update rerenders the panel, which rebuilds every option object. The leave handler supplies the replacement object for the same button, so the readout keeps the old hovered color instead of clearing or falling back to the focused color.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: pointer ownership compared by option object identity
- confidence: sure

## Adding a recent-colors store can make the preset palette disappear
- where: packages/ui/src/components/SwatchGrid/ringPlan.ts:100 (shareFoldedRings)
- scenario: Render a curved SwatchStrip with one preset row, no recent store, and a 15 px radius. After its one span is measured, supply a recent store. Both groups need the same physical ring, but the split receives only the one cached span and returns only one run. The preset group gets an empty slice, so its Ring never mounts to measure the missing span and its swatches stay gone.
- evidence: read
- severity: medium
- size: function
- cause: measured span count determines render count
- confidence: sure

## Arrow keys reverse direction at a clipped swatch on an RTL ring
- where: packages/ui/src/components/SwatchGrid/SwatchRings.tsx:264 (ringSpotOf)
- scenario: Put a six-column palette on a short upper arc in RTL so a neighbor falls fully past the run near its horizontal end. Press toward the clipped neighbor. ringStep uses the CSS rotation as the forward vector, but TrackRun's reading tangent in RTL is the negative of that vector. The key pointing toward the neighbor fails and the opposite key can focus it.
- evidence: read
- severity: medium
- size: function
- cause: visual rotation used as reading tangent
- confidence: sure

## Removing a focused swatch can leave its name in the readout indefinitely
- where: packages/ui/src/components/SwatchGrid/swatchReadout.ts:21 (useSwatchReadout)
- scenario: Focus a color with the keyboard, then remove it from the palette's options while the readout stays mounted. A browser that emits no blur on removal leaves state.focused pointing at the removed color. The readout continues showing that color instead of clearing or reporting the hovered swatch. The roving tab stop already accounts for this removal separately.
- evidence: read
- severity: medium
- fix: packages/ui/src/components/SwatchGrid/SwatchGrid.tsx, packages/ui/src/components/SwatchGrid/SwatchRings.tsx
- size: function
- cause: readout only releases focus from blur events
- confidence: sure

## Adjacent grid swatches can cover the keyboard focus outline
- where: packages/ui/src/components/SwatchGrid/SwatchGrid.module.css:48 (.swatch:focus-visible)
- scenario: Tab into the Default story with its gapless grid. The focus outline extends past the button into neighboring cells. Every swatch already has relative positioning, so the focus rule does not raise the focused button above the later siblings whose backgrounds can cover the outline on the right and below.
- evidence: read
- severity: low
- size: line
- cause: focused swatch shares sibling stacking order
- confidence: likely

## SwatchButton accepts native aria-pressed and silently overwrites it
- where: packages/ui/src/components/SwatchGrid/SwatchButton.tsx:124 (SwatchButtonProps)
- scenario: An app using the exported standalone SwatchButton supplies the standard native aria-pressed prop to expose its own pressed state. The prop type accepts it, but output always takes aria-pressed from toggle and current, so with no toggle prop the pressed state is lost. The component owns this attribute and its native-prop type should exclude it, as it does for aria-current.
- evidence: read
- severity: low
- size: design
- cause: owned ARIA attribute retained in pass-through type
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
<!-- done: 6 findings, files read: 10 -->
