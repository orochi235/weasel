## A descendant's new axis value leaves inherited aliases stale in CSS
- where: packages/theme/src/engine/emit/css.ts:320 (emitCss)
- scenario: A child adds mode=dim, overrides a color there, and inherits a semantic alias to that color. Stamp the child theme on a container and mode=dim on an inner element. The child axis rule requires both attributes on the same element and the unscoped axis blocks only enumerate root values. The inner element keeps the child's default color and alias.
- evidence: read
- severity: high
- fix: packages/theme/src/engine/emit/css.ts
- size: function
- cause: unscoped axis enumeration uses only default axes
- confidence: sure

## A nested axis can apply the default theme's native color scheme inside a child theme
- where: packages/theme/src/engine/emit/css.ts:206 (blocks)
- scenario: A child theme overrides the scheme for a shared mode value, such as dim, from dark to light. A descendant stamped only with dim gets the default theme's unscoped color-scheme declaration. The child scheme is emitted only when the theme and mode attributes share an element.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/emit/css.ts
- size: design
- cause: scheme emission ignores the active outer theme
- confidence: sure

## Dependency analysis drops an inherited step where a grandchild's new axis value exposes it
- where: packages/theme/src/engine/merge.ts:117 (fold)
- scenario: The root has ramp a with step b-c and the child has ramp a-b with step c. The child's mode-dependent step list contains c in every mode it declares, and explicitly switches c to d for a future mode that the grandchild adds. Dependency analysis tests the child step list only on the intermediate axes, drops the node for a's b-c, and never picks up its dependencies for the new mode. Per-selection derivation uses the full selection and produces a-b-c from a there.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/merge.ts
- size: function
- cause: step reader uses intermediate axes
- confidence: likely

## Ramp step, offset and contrast rules silently discard their declared type
- where: packages/theme/src/engine/semantics.ts:303 (atStep)
- scenario: A caller assigns type: 'accentColor' to a step rule to group aliases under a custom DTCG type. The same field works on a ref rule to that step, while step, offset and contrast always emit color.
- evidence: read
- severity: low
- fix: packages/theme/src/definition.ts
- size: design
- cause: common rule type field is ignored by ramp rules
- confidence: sure

## Offsets cannot follow a literal semantic alias to a ramp step
- where: packages/theme/src/engine/semantics.ts:131 (deriveOne)
- scenario: Define base as { value: '{blue-500}' }, then define hover with from: 'base' and offset: 1. The base value resolves to the ramp color, but hover reports that base does not end on a ramp step. Changing base to { ref: 'blue-500' } makes hover work.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/semantics.ts
- size: function
- cause: literal semantic rules never acquire ramp position
- confidence: sure

## A ramp step's pin is skipped when an offset finds its starting position
- where: packages/theme/src/engine/semantics.ts:96 (positionAt)
- scenario: Pin blue-500 to {green-500} and derive hover with from: 'blue-500', offset: 1, dir: 'darker'. The alias color comes from green, but the offset starts on blue because ramp membership wins before the pin is examined.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/semantics.ts
- size: function
- cause: ramp lookup precedes pin traversal
- confidence: sure

## An identity alpha disqualifies solid colors from contrast rules and audits
- where: packages/theme/src/engine/semantics.ts:84 (solid), packages/theme/src/engine/semantics.ts:250 (checkSemantics)
- scenario: A ref rule with alpha: 1 points at an opaque hex surface. Resolution preserves full opacity, but using that surface in a contrast rule or check reports that it is not solid.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/semantics.ts
- size: line
- cause: alpha presence is treated as translucency
- confidence: sure

## Contrast chooses the farther passing step when both sides pass
- where: packages/theme/src/engine/semantics.ts:195 (deriveOne)
- scenario: Use mid-gray #808080 as the surface and a three-step ramp anchored at white, #202020 and black, with a 3:1 threshold. Both white and #202020 pass, and #202020 is nearer in OKLCH lightness. The farther endpoint selects the first direction and the rule returns white before trying the nearer passing candidate.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/semantics.ts
- size: function
- cause: direction priority precedes distance to the surfaces
- confidence: sure

## An axis value named description hides dependencies in its branch
- where: packages/theme/src/engine/deps.ts:49 (scan)
- scenario: A variant axis has values preview and description. A component's description branch contains an alias to a density-dependent token, while preview is a constant. The scanner ignores the description branch entirely, so CSS fails to recompute the component alias when a descendant stamps density.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/deps.ts
- size: function
- cause: metadata filtering also applies to axis branch keys
- confidence: sure

## A pin with no type can make its alias inherit the wrong type
- where: packages/theme/src/engine/semantics.ts:135 (deriveOne), packages/theme/src/engine/references.ts:43 (inferTypes)
- scenario: Define semantic edge as a ref to an explicitly color-typed component, then give edge a bare pin referencing a dimension token. Components are installed after the semantic rule runs, so the generated rule starts untyped. The first inference pass gives the final pin dimension. The generated pass discovers color, but leaves the pin dimension. Adding an explicit color type to the original rule changes the result.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/references.ts
- size: function
- cause: pin reference inference precedes generated type inheritance
- confidence: likely

## DTCG aliases keep the default type group across non-mode variants
- where: packages/theme/src/engine/emit/dtcg.ts:115 (toDtcg)
- scenario: A runtime theme has a target token typed as dimension in the default density and number in compact density. A constant alias to it exports once, pointing at the dimension group. Compact overrides export the target in the number group without rewriting the alias path for DTCG consumers that resolve type-qualified aliases.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/emit/dtcg.ts
- size: function
- cause: non-mode export axes are taken only from the alias's own branches
- confidence: sure

## A later literal anchor name can be taken by an earlier duplicate
- where: packages/theme/src/engine/color/hueNames.ts:17 (uniqueNames)
- scenario: A palette has anchors named brand, brand and brand-2 in declaration order. The second anchor takes brand-2 and the third becomes brand-2-2, even though the third anchor was the first to request brand-2. The duplicate suffix should avoid names explicitly claimed by other anchors.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/color/hueNames.ts
- size: function
- cause: generated suffixes are assigned before later explicit names are reserved
- confidence: sure

## A failed step list loses the concrete names supplied by seeds
- where: packages/theme/src/engine/derive.ts:47 (settleEntry), packages/theme/src/engine/tokenSink.ts:36 (failEntry)
- scenario: An editor drafts a ramp with steps ['{seeds.first}', '{seeds.next}'], where first resolves to '100' and next is still missing. An existing semantic ref to ramp-100 throws as dangling. The failed entry marks the raw string ramp-{seeds.first} rather than the concrete name it already settled, which prevents the draft from returning its reported seed issue normally.
- evidence: read
- severity: medium
- fix: packages/theme/src/engine/derive.ts, packages/theme/src/engine/tokenSink.ts
- size: function
- cause: partially settled step names are discarded
- confidence: sure

## A categorical ramp's fallback discards placements that came closest to the gates
- where: packages/theme/src/engine/color/generate.ts:178 (generate)
- scenario: Two fixed anchors cannot satisfy the requested hue gap and a third swatch is free to move. Every placement is infeasible because of the fixed pair, but free placements still differ in additional shortfalls. The search discards every repaired candidate and the ramp returns an even ring regardless of its shortfall, despite promising its best attempt.
- evidence: read
- severity: low
- fix: packages/theme/src/engine/color/hueSearch.ts
- size: function
- cause: search retains only feasible candidates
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

<!-- done: 14 findings, files read: 31 -->
