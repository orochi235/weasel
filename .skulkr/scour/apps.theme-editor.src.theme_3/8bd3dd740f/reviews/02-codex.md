## A contrast rule can be offered on a ramp with a step that aliases the rule itself
- where: apps/theme-editor/src/theme/semantics.ts:137 (ruleKindProblem)
- scenario: A two-step ramp has one step pinned to `{ink}`, where `ink` is currently a literal. When editing ink, the filtered ramp still has its other step and Contrast is enabled. Switching to Contrast makes derive read every step of the original ramp, including the pin back to ink, and throws a cycle. The ramp should be unavailable for Contrast while that dependency exists.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast shares a filtered step list with single-step rules
- confidence: sure

## An offset target can be offered even when its next step aliases the edited token
- where: apps/theme-editor/src/theme/semantics.ts:118 (ruleTargets)
- scenario: On a two-step ramp, `surface` takes the first step and the second step is pinned to `{ink}`, where ink is a literal. Ink's Offset picker accepts surface because surface's current value does not read ink. The default one-step offset then lands on the second step, closing a reference cycle. Enabling Offset should account for where the proposed offset lands.
- evidence: read
- severity: medium
- size: function
- cause: offset target eligibility checks only the origin
- confidence: sure

## An aliasing offset can hide a cycle from the reference picker
- where: apps/theme-editor/src/theme/semantics.ts:71 (readsOf)
- scenario: A ramp has light steps a and b and dark steps c and d. Semantic edge offsets one step away from a in light mode and c in dark mode. Pin b to `{ink}` and leave ink a flat literal. No ramp step is available in both modes, so switching ink to Reference defaults to edge as the only eligible semantic. Derive throws on the light-mode cycle ink → edge → b → ink. The dependency check follows the offset origins and misses its destinations.
- evidence: read
- severity: medium
- size: function
- cause: offset dependency traversal omits the destination
- confidence: sure

## A pin in one mode blocks a valid rule edit in another mode
- where: apps/theme-editor/src/theme/semantics.ts:100 (rampStepsFor)
- scenario: A ramp step is pinned to `{ink}` only in dark mode. When editing only ink's light branch, the step is removed from the picker even though light derives the unpinned step and the dark rule stays unchanged. The same cross-branch filtering in ruleTargets rejects semantic targets that read ink only in an unaffected mode.
- evidence: read
- severity: medium
- size: function
- cause: cycle traversal unions branches outside the edited selection
- confidence: sure

## Seed-backed aliases bypass the semantic cycle filter
- where: apps/theme-editor/src/theme/semantics.ts:69 (readsOf)
- scenario: Define seed `alias` as `'{ink}'` and semantic `edge` as `{ value: '{seeds.alias}' }`, with ink a literal. Derive settles edge to an alias for ink. The picker reads the raw source as an edge to a token named alias, so edge remains an eligible target for ink. Choosing it creates a cycle. Seed references in pins and components have the same problem at line 76.
- evidence: read
- severity: medium
- size: function
- cause: dependency extraction parses aliases before settling seeds
- confidence: sure

## The contrast picker enables ramps with an unmeasurable swatch
- where: apps/theme-editor/src/theme/semantics.ts:137 (ruleKindProblem)
- scenario: Pin one swatch of the only ramp to a translucent hex such as `#ffffff80` and keep another semantic as an opaque surface. The editor enables the Contrast kind and selects that ramp by default. Derive rejects the new rule because it requires every swatch to have a solid color. The kind should be disabled when no ramp can be measured.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx, apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast ramp eligibility checks only for a step name
- confidence: sure

## The scale table shows variant-specific steps in modes that never declare them
- where: apps/theme-editor/src/theme/scales.ts:33 (scaleTable)
- scenario: Define a space scale with `sm` in both modes and `lg` only in dark mode, vary the scale base by mode, and give `space-lg` a flat pin. The table builds a light column because sm varies, then fills lg in that column from the standalone pin even though lg is no light-mode scale step. It should leave that cell blank.
- evidence: read
- severity: medium
- size: function
- cause: table uses the union of declared steps to populate each selection
- confidence: sure

## Flat pins can hide the axis that changes a scale's step list
- where: apps/theme-editor/src/theme/scales.ts:24 (scaleTable)
- scenario: A space scale declares only `sm` in light mode and only `lg` in dark mode, with a flat pin for each name. The dependency graph gives both final values no axis dependency because the pins supply them everywhere. The table collapses to a single value column even though the scale has different steps in each mode. The table needs the scale's shape dependencies as well as its final value dependencies.
- evidence: read
- severity: medium
- size: function
- cause: column axes are selected solely from final-token dependencies
- confidence: sure

## A child ramp's replacement swatch is attributed to the inherited ramp
- where: apps/theme-editor/src/theme/ramps.ts:87 (rampView)
- scenario: The parent has a brand ramp with a warm-soft step. The child defines a brand-warm ramp with a soft step, replacing the same brand-warm-soft token. Both entries remain in the merged definition. The inherited brand ramp displays the child's swatch and includes it in its lightness spacing because provenance still says ramps. It should omit the step that the child ramp replaced.
- evidence: read
- severity: medium
- size: function
- cause: producer layer is tested without checking producer entry
- confidence: sure

## A child scale's replacement value is attributed to the inherited scale
- where: apps/theme-editor/src/theme/scales.ts:38 (scaleTable)
- scenario: A parent type scale has a body-sm step and its child defines a type-body scale with an sm step. The child replaces type-body-sm, but the inherited type scale still displays the child's value in its body-sm row since the token provenance reports scales. The inherited table should omit the replaced cell.
- evidence: read
- severity: medium
- size: function
- cause: producer layer is tested without checking producer entry
- confidence: sure

## A semantic's shadowed alias blocks a valid reference to its pinned value
- where: apps/theme-editor/src/theme/semantics.ts:65 (readsOf)
- scenario: In a theme with no ramps, ink is a literal, edge is defined as a reference to ink, and edge is pinned to an opaque literal. A new reference from ink to edge would resolve through edge's pin and terminate. The picker disables Reference for ink because its dependency walk still follows the shadowed rule and excludes edge, the only target.
- evidence: read
- severity: medium
- size: function
- cause: the dependency walk treats shadowed rules as active producers
- confidence: sure

## Files read

apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts

<!-- done: 11 findings, files read: 4 -->
