## Ramp rows treat a standalone pin as an unpinned generated step
- where: apps/theme-editor/src/theme/ramps.ts:87 (rampView)
- scenario: Pin a gray step, then edit its ramp so it still declares that step but cannot generate it, such as by making its anchor refer to an absent seed. Derive retains the standalone pin with layer pins and pinned false. The ramp row includes its color as generated, reports pinned false, and includes it in generated gap measurements even though the generator produced no color there.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/RampsLayer.tsx
- size: function
- cause: standalone pin provenance interpreted as generation
- confidence: sure

## Scale columns show a pin as a scale value in modes where that scale step does not exist
- where: apps/theme-editor/src/theme/scales.ts:37 (scaleTable)
- scenario: Give a responsive spacing scale an xl step only in one density and add an unconditional pin for space-xl. In the other density derive can produce the pin as a standalone token. The scale table accepts its pins layer as proof the scale has an xl value in that density. A constant pin can also erase the density dependency used to choose columns. The table should show the pin over the scale step only at selections where the scale owns the step.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scale membership and axis selection inferred from the final token alone
- confidence: sure

## Reference picker offers an offset whose destination would close a cycle
- where: apps/theme-editor/src/theme/semantics.ts:72 (readsOf)
- scenario: On a two-step gray ramp, origin takes the first step, shifted offsets one step away from origin, and the second step is pinned to {paper}. Paper starts as a literal. The Reference picker for paper offers shifted because the walk sees origin but misses the destination. Selecting shifted creates paper → shifted → second step → paper and derive throws.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: offset dependencies omit their destination ramp steps
- confidence: sure

## A dependency in one mode hides a valid target in another mode
- where: apps/theme-editor/src/theme/semantics.ts:115 (ruleTargets)
- scenario: Set ink to refer to paper in dark mode and to a literal color in light mode. Edit paper's light branch. Ink is absent from the Reference and Contrast pickers even though light ink never reads paper and selecting it would create no cycle at any selection. The same branch-blind graph can hide a step pinned to paper only in dark mode.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: dependency walk unions branches outside the edited rule's scope
- confidence: sure

## Filtering individual steps still offers cyclic ramps for Contrast
- where: apps/theme-editor/src/theme/semantics.ts:137 (ruleKindProblem)
- scenario: On a two-step gray ramp, pin one step to {paper} while paper is a literal. Leave the other step independent and define a second solid semantic as the surface. The editor removes the cyclic step from its step list but offers Contrast on gray. Derive measures both steps, including the one that reads paper while paper is being derived, and throws a semantic cycle.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast eligibility uses the step picker’s filtered list
- confidence: sure

## Seed aliases are missed by the cycle guard
- where: apps/theme-editor/src/theme/semantics.ts:69 (readsOf)
- scenario: Define seed link as {paper} and semantic ink as a literal with value {seeds.link}. Paper initially holds a literal color. The Reference picker offers ink for paper because the guard looks for a token named link. Derive substitutes the seed before following aliases, so paper referring to ink makes a cycle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dependency scan reads seed expressions as token aliases
- confidence: sure

## Step picker offers inherited steps replaced by another layer
- where: apps/theme-editor/src/theme/semantics.ts:98 (rampStepsFor)
- scenario: Extend weasel and define a semantic called gray-50. The child takes ownership of that name, so derive skips the inherited step and rejects a Step rule selecting gray/50. The editor still offers 50 because it reads the inherited ramp's declared steps. Switching a semantic to Step can immediately choose that invalid first step.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticsLayer.tsx
- size: function
- cause: step eligibility uses declarations without checking the active producer
- confidence: sure

## Contrast is disabled when a ramp uses different step names in each mode
- where: apps/theme-editor/src/theme/semantics.ts:137 (ruleKindProblem)
- scenario: Define a gray ramp with nonempty light and dark step lists using disjoint names, plus a solid surface semantic in both modes. When editing a flat text semantic, the panel disables Contrast because no one step is common to both modes. A Contrast rule names the ramp and derives a step independently in each mode, so the rule is available in both.
- evidence: read
- severity: medium
- fix: apps/theme-editor/src/layers/SemanticDrawer.tsx
- size: design
- cause: contrast eligibility requires a shared named step
- confidence: sure

## A pin can make a failed Contrast rule show a passing ratio
- where: apps/theme-editor/src/theme/semantics.ts:257 (semanticRows)
- scenario: Put a white pin over a text semantic with a 4.5 Contrast rule against black. Pin one candidate ramp step to a translucent color. Derive rejects the Contrast rule because it requires every candidate to be solid, but still produces the white pin. The row marks the rule's request as 21:1 pass using that pin, even though no step was selected and no ratio was measured for the rule. A separate check on the final pinned value can still pass.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: rule-selection contrast and final-value checks are measured from the same final token
- confidence: sure

## Colliding ramp or scale steps appear under both entries
- where: apps/theme-editor/src/theme/ramps.ts:87 (rampView)
- scenario: Define ramps named brand and brand-muted with steps muted-base and base respectively. Both names generate brand-muted-base. Derive keeps the first producer and reports the other, but both editors show the winning swatch as their own. The scale table has the same problem with, for example, space/grid-sm and space-grid/sm.
- evidence: read
- severity: low
- fix: apps/theme-editor/src/theme/scales.ts, packages/theme/src/engine/tokenSink.ts, packages/theme/src/engine/types.ts
- size: design
- cause: provenance identifies the layer without identifying the producing entry
- confidence: sure

## Files read

apps/theme-editor/src/theme/ramps.ts
apps/theme-editor/src/theme/scales.ts
apps/theme-editor/src/theme/semantics.ts
apps/theme-editor/src/theme/starter.ts

<!-- done: 10 findings, files read: 4 -->
