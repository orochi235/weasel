## The editor can offer a contrast rule that immediately creates a cycle
- where: apps/theme-editor/src/theme/semantics.ts:135 (ruleKindProblem)
- scenario: An accent ramp has two steps and one is pinned to the semantic being edited. The other step and an independent solid surface keep Contrast enabled. Selecting Contrast creates a rule on that ramp, and derive reads every step, including the one pinned to the semantic itself.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast shares the step picker’s partial ramp eligibility
- confidence: sure

## The reference picker overlooks the destination of an offset
- where: apps/theme-editor/src/theme/semantics.ts:71 (readsOf)
- scenario: An offset semantic moves from accent-base to accent-strong, which is pinned to another semantic named highlight. While editing highlight, the reference picker offers the offset semantic because its only recorded dependency is the origin. Selecting it makes highlight resolve through accent-strong back to itself.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offset destination missing from dependency walk
- confidence: sure

## Rules in different axis branches incorrectly block safe references
- where: apps/theme-editor/src/theme/semantics.ts:115 (ruleTargets)
- scenario: Light-mode paper is independent, while dark-mode paper references ink. When editing only the light branch of ink, the reference picker excludes paper even though choosing it creates no cycle in either mode.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dependency graph unions mutually exclusive branches
- confidence: sure

## A pin can populate a scale step in a column where the step does not exist
- where: apps/theme-editor/src/theme/scales.ts:33 (scaleTable)
- scenario: A space scale declares xl only in comfortable density and the theme pins space-xl to 32px in both densities. The compact column displays 32px as a space scale step because its token has pin provenance, even though the compact scale never declares xl.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: union of declared steps reused for every column
- confidence: sure

## Default Offset can land on a step pinned to the semantic being edited
- where: apps/theme-editor/src/theme/semantics.ts:184 (defaultRule)
- scenario: A two-step accent ramp has a base semantic pointing to its first step. The second step is pinned to highlight. In the highlight drawer, choosing Offset starts one step away from base and creates the cycle highlight → second step → highlight, although a zero offset from base would be valid.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: design
- cause: offset defaults check the origin and ramp length but skip the landing step
- confidence: sure

## A fully opaque alias is omitted from contrast targets and measurements
- where: apps/theme-editor/src/theme/semantics.ts:106 (derivedColor)
- scenario: Set a white surface reference’s Alpha field to 1 and check black text against it. Derive treats the alias as opaque and measures 21:1. The editor tests the resolved rgba string with solidHex, so the check is unmeasured and the surface is unavailable as a default contrast target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: testing CSS serialization instead of the final authored color and alpha
- confidence: sure

## The dependency walk misses aliases supplied by seeds
- where: apps/theme-editor/src/theme/semantics.ts:69 (readsOf)
- scenario: A semantic named label has a literal value of {seeds.labelSource}, and the labelSource seed holds {ink}. Derive follows label to ink. While editing ink, the drawer treats label as independent because the dependency walk follows the name labelSource as a token. In a theme without ramps, switching ink to Reference can choose label and create a cycle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: alias dependencies collected before seed substitution
- confidence: sure

## Switching a branch to Literal can give it a different mode’s type
- where: apps/theme-editor/src/theme/semantics.ts:169 (defaultRule)
- scenario: A mode-varying semantic has untyped references to a dimension in the first shown mode and a color semantic in the second. In the second mode’s drawer, switch to Literal. The drawer passes the row’s first available type, so the new literal is typed as dimension and the field parses it as a dimension instead of a color.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/layers/SemanticDrawer.tsx, apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: row-wide type reused as the branch’s inferred type
- confidence: sure

## Opaque alpha pins suppress the ramp’s lightness measurements
- where: apps/theme-editor/src/theme/ramps.ts:90 (rampView)
- scenario: Pin a gray ramp step to an opaque hex with alpha 1. The resolved value is rgba with full opacity. The step still has the same OKLCH lightness, but the ramp shows no L for it, drops both adjacent ΔL values, and may change the spread.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opaque alpha serialization is rejected by the hex-only measurement
- confidence: sure

## Colliding step names make two entries display a single producer’s value
- where: apps/theme-editor/src/theme/ramps.ts:86 (rampView)
- scenario: A ramp named brand has step dark-soft, and a ramp named brand-dark has step soft. Both form brand-dark-soft, and derive reports the collision and keeps the first ramp’s value. Both ramp cards display that value as their own because provenance is checked only for the ramps layer. Two scales with those names and steps exhibit the same behavior in scaleTable.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/scales.ts, packages/theme/src/engine/tokenSink.ts, packages/theme/src/engine/types.ts
- size: design
- cause: provenance checks layer without producer identity
- confidence: sure

## An unbranched Offset can be offered from a token that only lands on a ramp at the displayed density
- where: apps/theme-editor/src/theme/semantics.ts:114 (ruleTargets)
- scenario: A source semantic references gray-500 at comfortable density and is a literal color at compact density. With comfortable selected, start an unbranched Offset from that source. The drawer supplies the displayed modes at comfortable density, so the new rule is accepted even though derive rejects its origin at compact density.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: visible selections substituted for the rule’s full scope
- confidence: sure

## Contrast can start on a ramp whose pinned colors cannot be measured
- where: apps/theme-editor/src/theme/semantics.ts:186 (defaultRule)
- scenario: Pin one step of the first ramp to a translucent color and keep an independent opaque semantic surface. Switching a rule to Contrast picks that ramp, since it has declared steps. Derive then rejects the rule because all ramp steps must be solid, even if a later ramp would have supported the new rule.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast ramp eligibility ignores whether its steps are measurable
- confidence: sure

## Files read

apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts

<!-- done: 12 findings, files read: 4 -->
