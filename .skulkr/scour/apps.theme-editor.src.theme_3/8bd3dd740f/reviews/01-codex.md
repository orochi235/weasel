## An always-on pin fills scale cells where the step does not exist
- where: apps/theme-editor/src/theme/scales.ts:38 (scaleTable)
- scenario: Define a spacing scale with step `lg` only at density `comfortable`, then pin `space-lg` to `24px` at all densities. In `compact` derive produces a standalone pin, but the scale table fills a scale cell with it because it iterates the union of step names and accepts pins even where the scale does not declare that step. A pin can also hide the scale's density dependency from the table because the dependency scan describes final tokens.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: final token dependencies and ownership used for scale membership
- confidence: sure

## Colliding step names display another entry's value as their own
- where: apps/theme-editor/src/theme/ramps.ts:86 (rampView)
- scenario: Define a `brand` ramp with step `blue-soft` and a `brand-blue` ramp with step `soft`. Derive keeps the first `brand-blue-soft` and reports the collision. The second ramp still displays that winning swatch and offers pin controls for it because both producers have layer `ramps`. The same pattern on two scales puts the first scale's value into the second scale's table.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/scales.ts, packages/theme/src/engine/tokenSink.ts, packages/theme/src/engine/types.ts
- size: design
- cause: provenance checks layer without checking the producing entry
- confidence: sure

## Generated spread includes authored steps that have no generated color
- where: apps/theme-editor/src/theme/ramps.ts:93 (rampView)
- scenario: A parent defines a three-step ramp. The child replaces the middle step with a step rule that names a missing step, then supplies a pin for that token and overrides an outer step with a second pin. Derive leaves the middle token as a standalone pin and records a generated color under the outer pin. The Generated row marks the middle step as unavailable, while generated spread uses its authored color in both adjacent gaps. Neither gap has two generated values to compare.
- evidence: read
- severity: low
- fix: —
- size: line
- cause: fallback to final color for a pin-only step
- confidence: sure

## Changing a rule to Offset can create a reference cycle
- where: apps/theme-editor/src/theme/semantics.ts:118 (ruleTargets)
- scenario: Give `gray` steps `a` and `b`, define `origin` as a step rule on `a` and `edited` as a literal, and pin `gray-b` to `{edited}`. The drawer offers `origin` and switching `edited` to Offset writes an away offset of 1. The result is `edited → gray-b → edited`, so derivation throws. Checking the origin alone misses the destination.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: offset target validation ignores the landing step
- confidence: sure

## Changing a rule to Contrast can select a ramp that measures the rule itself
- where: apps/theme-editor/src/theme/semantics.ts:186 (defaultRule)
- scenario: With `gray-a` pinned to `{edited}`, an independent solid `surface`, and another step `gray-b`, switching the literal `edited` to Contrast picks `gray` because `b` survives the cycle filter. The engine measures every step, including `a`. Its read of `edited` during derivation of `edited` throws a semantic cycle.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticDrawer.tsx, apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: design
- cause: contrast eligibility uses a filter for rules that name one step
- confidence: sure

## The Contrast action is disabled for ramps with different step names per mode
- where: apps/theme-editor/src/theme/semantics.ts:137 (ruleKindProblem)
- scenario: A ramp has steps `paper` and `ink` in light mode and `coal` and `snow` in dark mode. With a solid `surface` in both modes, a single contrast rule can use the ramp across both modes because it names the ramp only. The drawer disables Contrast because the intersection of step names is empty.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast eligibility requires a shared step name
- confidence: sure

## A dependency in another mode rules out safe branch targets
- where: apps/theme-editor/src/theme/semantics.ts:115 (ruleTargets)
- scenario: Let `background` be black in dark mode and reference `foreground` in light mode. While editing the dark branch of `foreground`, `background` is a safe choice. The picker excludes it because the graph traverses the light branch too. The same unconditional reachability check hides a ramp step whose pin references `foreground` only in light mode.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: dependency traversal ignores the edited selection
- confidence: sure

## A seed holding a token alias bypasses cycle filtering
- where: apps/theme-editor/src/theme/semantics.ts:74 (readsOf)
- scenario: Define seed `paper` as `{edited}` and pin the first ramp step to `{seeds.paper}`, while `edited` is a literal. Switching `edited` to Step selects that first step because the graph treats the pin as a reference to a token named `paper`. The engine substitutes the seed and throws on the resulting cycle.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: dependency traversal reads seed expressions as token references
- confidence: sure

## A fully opaque alpha-1 reference is reported as unmeasurable
- where: apps/theme-editor/src/theme/semantics.ts:256 (semanticRows)
- scenario: Set foreground to a reference to a white token with the drawer's Alpha field set to 1, and give it a 4.5 contrast check against black. The engine measures 21:1 because alpha 1 is opaque. The editor checks the resolved `rgba(255, 255, 255, 1)` with a hex-only reader and reports the check unmeasured. The same conversion also hides such a token from contrast targets and makes ramp lightness unavailable for a hex pin with alpha 1.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/theme/ramps.ts, packages/theme/src/model/dtcg/color.ts
- size: function
- cause: CSS alpha serialization loses the hex representation used for measurement
- confidence: sure

## A contrast rule can default to a ramp the engine cannot measure
- where: apps/theme-editor/src/theme/semantics.ts:186 (defaultRule)
- scenario: Pin one step of the first ramp to a translucent color and leave a second ramp fully opaque. With another solid semantic available, changing a literal to Contrast selects the first ramp. Derive rejects the contrast rule because it needs solid colors at every step. The control can instead start on the second ramp, which is usable.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast ramp selection checks declarations without checking measured colors
- confidence: sure

## Files read

apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts
<!-- done: 10 findings, files read: 4 -->
