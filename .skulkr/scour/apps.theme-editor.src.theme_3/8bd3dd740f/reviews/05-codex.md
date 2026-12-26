## An alias in one mode hides safe semantic targets in another
- where: apps/theme-editor/src/theme/semantics.ts:114 (ruleTargets)
- scenario: Give surface a light-mode rule that refers to text and a dark-mode rule that is a literal. In the dark branch of text, surface should be available as a reference or contrast surface. The cycle filter walks surface's light branch as well and removes it even though the two edges could never apply together. The same traversal removes ramp steps when a pin reads the edited semantic only outside the branch.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: design
- cause: cycle traversal combines edges across mutually exclusive axis selections
- confidence: sure

## The contrast picker offers ramps whose steps make the new rule recursive
- where: apps/theme-editor/src/theme/semantics.ts:185 (defaultRule)
- scenario: Define text as a literal, pin gray-900 to {text}, leave gray-50 unpinned, and define paper as a solid literal. The picker removes gray-900 but still offers gray for text's contrast rule and can choose it as the default. Derive measures every gray step, including gray-900, and recurses into text. A ramp with a cyclic candidate should be unavailable for contrast.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast availability uses the individually selectable steps even though contrast reads the entire ramp
- confidence: sure

## The contrast picker requires a common step name across all selections
- where: apps/theme-editor/src/theme/semantics.ts:140 (ruleKindProblem)
- scenario: Give gray the steps 50 and 900 in light mode and 100 and 800 in dark mode, and define paper as a solid literal. When editing a flat rule, the picker disables Contrast because the intersection of gray's step names is empty. A contrast rule names only the ramp and can successfully search each mode's own steps.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast availability reuses the common named-step constraint for step and reference rules
- confidence: sure

## The default offset can land on a step pinned to the rule being edited
- where: apps/theme-editor/src/theme/semantics.ts:183 (defaultRule)
- scenario: Define a two-step gray ramp, set origin to gray-50, set text to a literal, and pin gray-900 to {text}. When origin is the first offset target, changing text to Offset writes an offset of 1 away from origin. Derive emits text as an alias of gray-900, closing the cycle. Offset availability and defaults should account for the step the proposed rule lands on.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: offset defaults check the origin and ramp length but omit the destination dependency
- confidence: sure

## The cycle filter misses aliases supplied by seeds
- where: apps/theme-editor/src/theme/semantics.ts:68 (readsOf)
- scenario: In a theme with no ramps, define text as a literal and label as a literal with value {seeds.alias}, where alias is the string {text}. Derive settles label to an alias of text. The editor looks for a token called alias instead and offers label as the default Reference for text. Accepting it produces a reference cycle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reference edges are extracted before seed substitution
- confidence: sure

## The scale table shows pins as steps in modes where the scale omits them
- where: apps/theme-editor/src/theme/scales.ts:33 (scaleTable)
- scenario: Define space with steps sm and md in comfortable density and only sm in compact density. Give space-md a density-varying pin with a value in both densities. The compact column shows that pin as a scale value even though compact space has no md step. The compact cell should be empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: each column checks the union of declared steps and treats standalone pins as scale output
- confidence: sure

## A replaced step can still appear in its original ramp or scale
- where: apps/theme-editor/src/theme/ramps.ts:87 (rampView)
- scenario: A parent ramp named brand declares the step dark-soft. A child ramp named brand-dark declares soft. In the child, derive skips the parent's brand-dark-soft and produces that token from brand-dark. The editor still shows it in both ramps and includes the child's color in the parent's lightness gaps. The scale table has the same problem for two scale names that produce the same token.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/scales.ts, packages/theme/src/engine/derive.ts, packages/theme/src/engine/types.ts
- size: design
- cause: step ownership is inferred from the token name and layer without identifying the generating entry
- confidence: sure

## Contrast rows can measure a parent fallback that derivation could not measure
- where: apps/theme-editor/src/theme/semantics.ts:106 (derivedColor)
- scenario: Extend a parent with a black surface and a semantic alias of that surface. Break the child's surface rule by choosing an absent ramp step. A white semantic checked against the alias can show a passing ratio because the alias token exists and runtime resolves its target to the parent's black surface. Derive cannot follow that alias to a produced surface in the child, so the check should be unmeasured.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the measurement verifies only the first token in an alias chain before using inherited runtime colors
- confidence: sure

## Files read

apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts

<!-- done: 8 findings, files read: 4 -->
