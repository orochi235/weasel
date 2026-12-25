## Inspector skips theme fallbacks behind custom properties set to initial
- where: apps/theme-editor/src/theme/inspect.ts:213 (tokensReadAt)
- scenario: Inspect a button whose variant resets --wzl-tint to initial and whose color reads var(--wzl-tint, var(--wzl-fg)). CSS uses the fallback because initial gives an unregistered custom property its guaranteed-invalid value. The inspector treats the declaration as set and omits fg.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: declaration presence used as variable validity
- confidence: sure

## Inspector includes declarations from disabled or media-inactive stylesheets
- where: apps/theme-editor/src/theme/inspect.ts:189 (visitSheet)
- scenario: Inspect a preview button while a later style sheet with media="print" sets the same selector's color to var(--wzl-accent). The print declaration can win the inspector's cascade on screen and hide the token used by the active declaration. A disabled sheet can do the same.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: sheet applicability unchecked
- confidence: sure

## Descendant pseudo-element selectors are matched against the ancestor selector
- where: apps/theme-editor/src/theme/inspect.ts:41 (pseudoSplit)
- scenario: Given .preview ::before { color: var(--wzl-accent) }, click a child of .preview. The browser selects the child's pseudo-element, but the inspector trims the descendant combinator and only tests whether the child itself matches .preview.
- evidence: read
- severity: low
- fix:
- size: line
- cause: whitespace combinator removed before host construction
- confidence: sure

## Inspector loses CSS layer precedence
- where: apps/theme-editor/src/theme/inspect.ts:74 (beats)
- scenario: A layered #button rule uses var(--wzl-accent) and an unlayered .button rule uses var(--wzl-fg). For a button matching both, the unlayered normal declaration wins in CSS, while the inspector reports accent because the ID has higher specificity.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: layer order absent from cascade rank
- confidence: sure

## Inspector skips nested selectors and can apply them outside their parent
- where: apps/theme-editor/src/theme/inspect.ts:184 (visit)
- scenario: With .card { & > button { color: var(--wzl-fg) } }, clicking a button in the card hides fg because Element.matches cannot resolve the parent selector. With .card { button { color: var(--wzl-fg) } }, a button outside the card can be credited with fg because the inspector tests the nested button selector by itself.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: style-rule recursion drops parent selector context
- confidence: sure

## Inspector ignores shorthand declarations when picking longhand winners
- where: apps/theme-editor/src/theme/inspect.ts:137 (tokensReadAt)
- scenario: A button starts with background-color: var(--wzl-surface), then a later matching rule sets background: var(--wzl-accent). The latter resets background-color in CSS, but the inspector reports both tokens because it stores the properties under different keys.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cascade keyed by declaration spelling
- confidence: sure

## Inspector misses uppercase VAR calls
- where: apps/theme-editor/src/theme/inspect.ts:104 (varsIn)
- scenario: A stylesheet sets color: VAR(--wzl-fg). CSS accepts the function name case-insensitively, while both the search and the anchored match require lowercase var.
- evidence: read
- severity: low
- fix:
- size: line
- cause: case-sensitive function matching
- confidence: sure

## DTCG download drops ramp order and tint metadata
- where: apps/theme-editor/src/theme/model.ts:99 (runtimeTheme)
- scenario: Download DTCG for a theme with ramps and a tint palette. bakeChain supplies ramps and tints, and toDtcg emits extensions when given those fields. The intermediate runtime theme discards both, so the download loses the ramp step order and tint palette.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: baked metadata omitted from runtime projection
- confidence: sure

## A partial child pin claims ownership of its parent's fallback
- where: apps/theme-editor/src/theme/model.ts:71 (layerNames)
- scenario: A parent pins surface in both modes and the child pins it only in dark mode. In light mode mergeChain fills the missing branch from the parent, but the Pins count treats its value as an applying own pin. jumpLayerFor also sends the light-mode token to Pins even though the inherited pin overlays a generated semantic.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin ownership inferred from key presence
- confidence: sure

## Ramp preview uses the order from a different axis selection
- where: apps/theme-editor/src/theme/ramps.ts:41 (rampView)
- scenario: A ramp uses steps [a,b,c] in light and [c,a,b] in dark. When the dark selection is shown and light is enumerated first, the preview still orders the swatches [a,b,c] and computes the a–b and b–c deltas instead of c–a and a–b.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/RampsLayer.tsx
- size: function
- cause: selection-wide step union used for a single preview
- confidence: sure

## Ramp spread hides identical adjacent colors
- where: apps/theme-editor/src/theme/ramps.ts:34 (spreadOf)
- scenario: Pin two adjacent steps to the same color in a ramp with several other measurable gaps. The zero ΔL is omitted and the reported largest-to-smallest ratio remains finite, disguising the collapsed interval.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero gaps excluded from the minimum
- confidence: sure

## Ramp preview shows replacement tokens as generated steps of an inherited ramp
- where: apps/theme-editor/src/theme/ramps.ts:43 (rampView)
- scenario: A child defines a literal semantic gray-500, replacing that step from its parent's gray ramp. The preview still uses the semantic value for gray-500 and calculates adjacent ramp deltas across it because it finds the token by name without checking its provenance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: token name used as step producer identity
- confidence: sure

## Offset default can choose a semantic with no ramp position
- where: apps/theme-editor/src/theme/semantics.ts:82 (defaultRule)
- scenario: Edit a semantic in a theme where the first other semantic is a literal color and a later semantic references a ramp. Choosing Offset immediately writes an offset from the literal, which derive rejects because it has no ramp position. If every other semantic is a literal, the picker still advertises Offset as available.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: candidate selection ignores ramp position
- confidence: sure

## Reference default writes a dangling token in a rampless theme
- where: apps/theme-editor/src/theme/semantics.ts:85 (defaultRule)
- scenario: In a root theme with two literal semantics and no ramps, change one rule to Reference. The picker writes ref: "gray-" and derivation throws even though the other semantic is available as a reference target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: hard-coded ramp fallback
- confidence: sure

## Semantic contrast verdict omits modes that could not produce a token
- where: apps/theme-editor/src/theme/semantics.ts:131 (semanticRows)
- scenario: A by-mode contrast rule measures successfully in light mode but has no usable color for its against token in dark mode. The dark rule produces no token and the row omits all of its requested checks. The surviving light check can give the row a passing result instead of recording the dark check as unmeasured.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checks collected only from produced cells
- confidence: sure

## Semantic rows mislabel pin-only output as generated
- where: apps/theme-editor/src/theme/semantics.ts:148 (semanticRows)
- scenario: A semantic rule provides a light branch only and a pin provides the dark value. derive marks the dark output with layer pins and pinned false because it replaced no generated value. The row reports that value as produced, omits its pin marker, and can hide a revert action if the pin applies only in dark mode.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pin-only provenance ignored
- confidence: sure

## Semantic contrast readout rejects opaque shorthand hex that the engine measures
- where: apps/theme-editor/src/theme/semantics.ts:142 (semanticRows)
- scenario: A literal semantic uses #fff and checks against #000. The engine normalizes both through solidHex and measures 21:1, but the row's six-digit-only test reports the check as unmeasured.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: different solid-color parsing in engine and view
- confidence: sure

## Ramp lightness readout drops measurements for opaque shorthand hex pins
- where: apps/theme-editor/src/theme/ramps.ts:31 (lightnessOf)
- scenario: Pin a ramp step to #fff. The swatch is white and the engine accepts the color, but the preview stores NaN for lightness and loses the two adjacent ΔL measurements.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: six-digit-only color gate
- confidence: sure

## Scale table shows alias syntax in place of effective values
- where: apps/theme-editor/src/theme/scales.ts:28 (scaleTable)
- scenario: Pin space-sm to {space-md} in a density-dependent spacing scale. The preview applies the resolved space-md value for each density, but the scale table prints the same {space-md} text in both columns because it reads the raw derived token.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: raw token value displayed without reference resolution
- confidence: sure

## Inspector misses aliases defined on the preview root
- where: apps/theme-editor/src/theme/inspect.ts:133 (tokensReadAt)
- scenario: Set --control-fg: var(--wzl-fg) on the preview root, then style a child button with color: var(--control-fg). The child inherits the alias and renders with fg, but the inspector excludes the root from variable lookup and finds no theme token.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: property inspection boundary reused for custom-property inheritance
- confidence: sure

## Files read

apps/theme-editor/src/theme/exportFiles.ts
apps/theme-editor/src/theme/fixtures.ts
apps/theme-editor/src/theme/inspect.ts
apps/theme-editor/src/theme/issues.ts
apps/theme-editor/src/theme/model.ts
apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts
apps/theme-editor/src/useFlash.ts
apps/theme-editor/src/useLabHistory.ts
apps/theme-editor/src/usePrefsHistory.ts

<!-- done: 20 findings, files read: 12 -->
