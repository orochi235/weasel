## Explicit normal spacing does not restore the default field height or title gap
- where: packages/ui/src/components/Properties/PropertyList.css:62 (.spacingNormal)
- scenario: Compare an unconfigured panel and list with a panel set to normal inside a tight panel. Under the base theme the unconfigured list's fields use the 24px control token, while the reset list uses 20px. The sheet title gap also changes from 8px to 12px. Resetting to normal should restore the same metrics as the unconfigured panel under the same theme.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hard-coded preset disagrees with the default metric fallbacks
- confidence: sure

## A color field requesting a full-width row still takes one cell in the default list
- where: packages/ui/src/components/Properties/PropertyList.css:34 (.listPairs > .span)
- scenario: Put `<PropertyField kind="color" span ... />` beside another color field in a default PropertyList. Both fields share a row because auto-color excludes color fields from the full-width rule and only the pairs selector honors the span class. The explicit span should take both columns.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: span selector restricted to pairs packing
- confidence: sure

## The open panel's keyboard disclosure can cover a header action
- where: packages/ui/src/components/Properties/PropertyPanel.css:35 (.foldTwistyTrailing.foldTwistyQuiet)
- scenario: Give a collapsible sheet panel `twisty="folded"` and a trailing button in `actions`. Tab to the quiet disclosure while the panel is open. It appears at the same trailing edge occupied by the action, so the two controls overlap and the disclosure can intercept a pointer click intended for the action while it is focused. Both header controls should have usable targets.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: absolute disclosure placement ignores the occupied actions slot
- confidence: likely

## A graded panel keeps the grade color on its title and border even with an explicit tint
- where: packages/ui/src/components/Properties/PropertyPanel.stance.css:321 (graded panel slot overrides)
- scenario: Render a sheet panel with `grade="danger"` and a green tint. The fill mixes in green, but the border and title still take the danger red directly. The appearance convention gives the explicit tint precedence over grade when resolving hue.
- evidence: read
- severity: medium
- fix: packages/ui/scripts/stanceCss.ts
- size: line
- cause: grade color slots bypass tint resolution
- confidence: sure

## The NoTitle story exposes a packing control that cannot change its list
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:95 (NoTitle)
- scenario: In NoTitle, change the shared Pack control to pairs. The lone slider still spans the entire grid because the render callback drops pack and the list falls back to auto-color. With pairs applied, the slider would occupy one cell.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shared pack arg omitted from the render callback
- confidence: sure

## TintList shows Bubbles parameters on cards of other kinds
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:587 (TintList)
- scenario: Open the initial Classic card or the Wavy card. The header and tint identify that kind, but the body initializes Shape to Bubbles and shows Bubbles controls. Changing Shape also leaves the header kind and tint unchanged. The card and editor should reflect the same kind.
- evidence: read
- severity: low
- fix:
- size: function
- cause: body ignores the item and keeps an independent shape state
- confidence: sure

## TintList discards parameter edits when a card closes
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:340 (TailBody)
- scenario: Edit the first tail's Angle from 115 to 150, open another card, then reopen the first. EffectList renders only the selected card's body, so TailBody remounts and restores Angle to 115. Closing a card should preserve its parameter values.
- evidence: read
- severity: low
- fix:
- size: design
- cause: tail parameters live only in the conditionally mounted body
- confidence: sure

## TintList initializes the Bubbles Gap between slider steps
- where: packages/ui/src/components/Properties/PropertyPanel.stories.tsx:348 (TailBody)
- scenario: Open the Bubbles parameters. The readout starts at 0.15, but the linear range from -1 to 1 with step 0.02 can only place the native thumb at 0.14 or 0.16. The starting value should be reachable on the track and agree with the thumb position.
- evidence: read
- severity: low
- fix:
- size: line
- cause: default value is off the native range's step grid
- confidence: sure

## Files read

packages/ui/src/components/Properties/PropertyList.css
packages/ui/src/components/Properties/PropertyList.stories.module.css
packages/ui/src/components/Properties/PropertyList.stories.tsx
packages/ui/src/components/Properties/PropertyList.tsx
packages/ui/src/components/Properties/PropertyNote.stories.tsx
packages/ui/src/components/Properties/PropertyPanel.css
packages/ui/src/components/Properties/PropertyPanel.stance.css
packages/ui/src/components/Properties/PropertyPanel.stories.module.css
packages/ui/src/components/Properties/PropertyPanel.stories.tsx

<!-- done: 8 findings, files read: 9 -->
