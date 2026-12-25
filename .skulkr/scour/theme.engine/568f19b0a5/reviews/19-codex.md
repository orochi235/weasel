## Dependency scanning drops legal axis branches named description or describe
- where: packages/theme/src/engine/deps.ts:53 (scan)
- scenario: A mode value named description selects a pin alias to a density-varying token. The pin's dependency record includes mode but omits density because the branch key is skipped as metadata. The alias depends on both axes.
- evidence: read
- severity: medium
- size: function
- cause: recursive metadata filtering ignores object shape
- confidence: sure

## DTCG aliases retain the target type path from the default non-mode selection
- where: packages/theme/src/engine/emit/dtcg.ts:115 (toDtcg)
- scenario: An invariant alias points at a target that is a dimension in compact density and a number in roomy density. The exporter writes the target into the appropriate group in each density layer, but the alias keeps the compact group's path and points to the wrong group in roomy density. Alias overrides need to account for axes that change the exported path.
- evidence: read
- severity: medium
- size: function
- cause: alias target type variation checked for mode only
- confidence: sure

## A non-default theme's native color scheme is lost on a descendant mode stamp
- where: packages/theme/src/engine/emit/css.ts:206 (blocks)
- scenario: A child theme adds a mode value with scheme light, and a descendant stamps that value below the theme's dark root. The descendant does not match the theme-qualified selector, while the default theme has no block for the added value. Native widgets inherit dark despite the active mode specifying light.
- evidence: read
- severity: medium
- size: function
- cause: unscoped scheme declarations use only the default theme
- confidence: sure

## A descendant stamp on a child-only axis leaves tokens at the inherited selection
- where: packages/theme/src/engine/emit/css.ts:320 (emitCss)
- scenario: The root theme has no density axis and defines gap as 8px. Its child adds density and defines gap as 8px for roomy and 4px for compact. A compact stamp below an element that stamps the child theme leaves gap at 8px. Only the theme-qualified rule carries the compact declaration, so the descendant cannot select it.
- evidence: read
- severity: medium
- size: design
- cause: unscoped token blocks enumerate only default-theme axes and values
- confidence: sure

## A seed that supplies an alias hides its target's dependencies
- where: packages/theme/src/engine/deps.ts:241 (axisDependencies)
- scenario: A seed holds the string "{gap}", a pin or component uses that seed as its value, and gap varies with density. Derive resolves the seed to the alias, while dependency analysis collects axes from the seed but discards the edge to gap. Generated CSS omits the alias redeclaration at density stamps and it inherits the old gap.
- evidence: read
- severity: medium
- size: function
- cause: edges discovered while scanning seed values are discarded
- confidence: sure

## A partial child component suppresses the inherited producer even where it has no value
- where: packages/theme/src/engine/merge.ts:25 (ownTokens)
- scenario: A parent supplies badge with a pin and a child supplies badge with a component that has only a dark branch. Deriving the child in light mode drops the inherited pin and reports the absent component branch. The missing branch should allow the inherited producer to supply badge, as baking and runtime lookup already do for that selection.
- evidence: read
- severity: medium
- size: function
- cause: component and semantic names shadow without checking branch availability
- confidence: sure

## Ramp-based rules silently ignore the declared semantic type
- where: packages/theme/src/engine/semantics.ts:305 (atStep)
- scenario: A typed step, offset, or contrast rule supplies explicit type metadata. It always emits type color, while a typed reference to the same ramp step keeps the supplied type. The public rule type should either honor that field or exclude it from the variants that always produce colors.
- evidence: read
- severity: low
- fix: packages/theme/src/definition.ts
- size: design
- cause: shared semantic metadata includes a type ignored by ramp rules
- confidence: sure

## Contrast rules can select the more distant passing ramp step
- where: packages/theme/src/engine/semantics.ts:195 (deriveOne)
- scenario: Use an anchored ramp with steps #000000, #333333 and #dddddd, a #666666 surface, and minimum contrast 2. Both #333333 and #dddddd pass, and #333333 is nearer the surface. The brighter endpoint is farther from the surface in OKLCH lightness, so its side is searched first and #dddddd wins. The rule promises the nearest passing step.
- evidence: read
- severity: medium
- size: function
- cause: endpoint distance determines search priority across both sides
- confidence: sure

## A zero-step offset fails when both ramp ends have the same lightness
- where: packages/theme/src/engine/semantics.ts:168 (deriveOne)
- scenario: A lighter offset of zero from the single step of a one-step brand ramp fails with a direction issue. Zero steps must return the source step regardless of which end is lighter.
- evidence: read
- severity: low
- size: line
- cause: direction lookup runs before the zero-offset case
- confidence: sure

## A generated alias can fail contrast selection solely because its reference chain is long
- where: packages/theme/src/engine/semantics.ts:77 (deriveSemantics)
- scenario: A shared surface hex is exposed through more than 32 token aliases in a composed design system. A contrast rule rejects the surface as lacking a solid color. A check on the same surface walks the entire chain successfully.
- evidence: read
- severity: low
- size: function
- cause: fixed depth limit substitutes for cycle tracking
- confidence: sure

## A failed step list containing a seed can turn a reported issue into a dangling-reference throw
- where: packages/theme/src/engine/steps.ts:84 (listedSteps)
- scenario: A ramp's step list in dark mode is ["{seeds.mid}"], with mid resolving to "500". In light mode the step list has no branch. A ref to ramp-500 in light mode throws because the failed entry reserves the raw name ramp-{seeds.mid} instead of ramp-500. The absent branch is already reported as an issue and the token should be recognized as a failed producer.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/tokenSink.ts, packages/theme/src/engine/derive.ts
- size: function
- cause: failed-entry name collection skips seed substitution
- confidence: sure

## Offset position lookup mistakes a scale token for a failed ramp's step
- where: packages/theme/src/engine/semantics.ts:87 (rampStep)
- scenario: A ramp named brand has steps soft and strong but fails to resolve its hue in the active mode. A scale named brand emits dimensions brand-soft and brand-strong. An away offset by one from brand-soft emits a color reference to brand-strong, even though its source and destination both came from the dimension scale. Only actual ramp steps should supply ramp positions.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/derive.ts
- size: function
- cause: step position inferred from token name and declared steps without checking its producer
- confidence: sure

## A semantic alias to a literal alias loses its ramp position
- where: packages/theme/src/engine/semantics.ts:106 (positionAt)
- scenario: A literal semantic with value "{blue-500}" resolves to the ramp color and is inferred as color, but an offset from that semantic reports it does not end on a ramp step. The equivalent ref rule works because it stores a position. A literal alias should follow the same target when looking up position.
- evidence: read
- severity: medium
- size: function
- cause: semantic positions use stored metadata without following literal references
- confidence: sure

## Files read
packages/theme/src/engine/axisIssues.ts
packages/theme/src/engine/bake.ts
packages/theme/src/engine/color/generate.ts
packages/theme/src/engine/color/hueNames.ts
packages/theme/src/engine/color/hueSearch.ts
packages/theme/src/engine/color/oklch.ts
packages/theme/src/engine/color/paletteStats.ts
packages/theme/src/engine/color/placement.ts
packages/theme/src/engine/definition.fixture.ts
packages/theme/src/engine/deps.ts
packages/theme/src/engine/derive.ts
packages/theme/src/engine/emit/cascade.fixture.ts
packages/theme/src/engine/emit/contexts.ts
packages/theme/src/engine/emit/css.ts
packages/theme/src/engine/emit/dtcg.ts
packages/theme/src/engine/emit/e.tokens.css
packages/theme/src/engine/emit/manifest.ts
packages/theme/src/engine/emit/themes.ts
packages/theme/src/engine/emit/tokens.ts
packages/theme/src/engine/entries.ts
packages/theme/src/engine/merge.ts
packages/theme/src/engine/pinValues.ts
packages/theme/src/engine/ramps.ts
packages/theme/src/engine/references.ts
packages/theme/src/engine/ruleShape.ts
packages/theme/src/engine/safeNames.ts
packages/theme/src/engine/scales.ts
packages/theme/src/engine/semantics.ts
packages/theme/src/engine/steps.ts
packages/theme/src/engine/tokenSink.ts
packages/theme/src/engine/types.ts

<!-- done: 13 findings, files read: 31 -->
