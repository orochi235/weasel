# apps.theme-editor.src.theme_3: saturation

Repeated blind reviews of the area `apps.theme-editor.src.theme_3` (4 files, 563 lines) at the frozen commit
`8bd3dd740f`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D17 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.20. `skulkr scour report apps.theme-editor.src.theme_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |  10 |       10 |  10 |   0 |          – |      – |        – | $0.47 |    $0.05 |     3.0 |
|   2 | codex  |       11 |   5 |       15 |   9 |   6 |       18.4 |    3.4 |    18.4% | $0.51 |    $0.07 |     3.6 |
|   3 | codex  |       10 |   3 |       18 |   8 |   6 |       21.6 |    3.6 |    14.3% | $0.45 |    $0.08 |     3.0 |
|   4 | codex  |       12 |   3 |       21 |  10 |   3 |       33.5 |   12.5 |    18.9% | $0.45 |    $0.09 |     3.1 |
|   5 | codex  |        8 |   1 |       22 |   9 |   4 |       30.1 |    8.1 |    13.9% | $0.43 |    $0.11 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         5 |       14 |       17.3 |    3.3 |    11.0% |       – |
| codex       | Chao2     |         5 |       22 |       30.1 |    8.1 |    13.9% |       – |
| all sources | Chao2     |        10 |       36 |        5.0 |   12.6 |    14.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                                                                       | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A pinned semantic with no generated value shows `undefined` as its "Rule produced" text                                      | apps/theme-editor/src/theme/semantics.ts:107 (semanticRows)                                                 |     – |     0 | low      |
| D2  | Dragging a lightness slider on a ramp with no `lightness` writes an object instead of the two-number tuple                   | apps/theme-editor/src/theme/ramps.ts:84 (writeParam)                                                        |     – |     0 | low      |
| D3  | `themeNameProblem` accepts `list`, a name the theme store can never save                                                     | apps/theme-editor/src/theme/starter.ts:5 (themeNameProblem)                                                 |     – |     0 | medium   |
| D4  | `readsOf` misses literal aliases, ramp steps and group-qualified refs, so the drawer offers targets that close a cycle       | apps/theme-editor/src/theme/semantics.ts:61 (readsOf)                                                       |     – |     0 | medium   |
| D5  | A new Step, Contrast or Reference rule can start on a ramp step pinned to the edited semantic, closing a cycle               | apps/theme-editor/src/theme/semantics.ts:151 (defaultRule), with ruleKindProblem at :118                    |     – |     0 | low      |
| D6  | Switching an untyped Step, Offset or Contrast rule to Literal drops its color type and leaves an issue the drawer cannot fix | apps/theme-editor/src/theme/semantics.ts:158 (defaultRule, `literal`)                                       |     – |     0 | medium   |
| D7  | Starting a Reference keeps a non-color type while pointing at a ramp color                                                   | apps/theme-editor/src/theme/semantics.ts:156 (defaultRule, `ref`)                                           |     – |     0 | low      |
| D8  | `surfaces` and the contrast cells read a failed token's inherited color, so the drawer offers and passes what derive refuses | apps/theme-editor/src/theme/semantics.ts:109 (ruleTargets, surfaces), and :215 (semanticRows, `other`)      |     – |     0 | low      |
| D9  | With no `weasel` in the theme list, every new theme is dead on creation, and one named `weasel` extends itself               | apps/theme-editor/src/theme/starter.ts:15 (starterDefinition)                                               |     – |     0 | low      |
| D10 | `scaleTable` lists a step another layer replaced as if the scale made it                                                     | apps/theme-editor/src/theme/scales.ts:32 (scaleTable)                                                       |     – |     0 | low      |
| D11 | With an axis that has no values, a ramp or scale shows no steps though derive produces them                                  | apps/theme-editor/src/theme/ramps.ts:61 (stepsWhere), and :147 (anchorSetsHueAndPeakEverywhere)             |     – |     0 | low      |
| D12 | A ramp step pinned to a translucent or non-hex color gets a NaN lightness, which the ramp table prints                       | apps/theme-editor/src/theme/ramps.ts:43 (lightnessOf)                                                       |     – |     0 | low      |
| D13 | Offset is offered, and starts on offset 1, from a semantic on a one-step ramp, where derive rejects it                       | apps/theme-editor/src/theme/semantics.ts:138 (defaultRule)                                                  |     – |     0 | low      |
| D14 | The Semantics page owns and reverts a pin by name, dropping branches of modes and densities it does not show                 | apps/theme-editor/src/theme/semantics.ts:237 (semanticRows)                                                 |     – |     0 | medium   |
| D15 | A new theme's `accent-strong` is darker than its `accent-base`, leaving accent text about 2.5:1 on the dark surface          | apps/theme-editor/src/theme/starter.ts:26 (starterDefinition)                                               |     – |     0 | medium   |
| D16 | The Semantics page throws on a malformed rule that derive reports as an issue                                                | apps/theme-editor/src/theme/semantics.ts:185 (wantedAt; also readsOf at 58 and ruleSummary at model.ts:318) |     – |     0 | low      |
| D17 | An always-on pin fills scale table cells in contexts where the step does not exist                                           | apps/theme-editor/src/theme/scales.ts:38 (scaleTable)                                                       |     1 |     5 | medium   |
| D18 | Ramp entries with colliding step names display another entry's value as their own                                            | apps/theme-editor/src/theme/ramps.ts:86 (rampView)                                                          |     1 |     3 | low      |
| D19 | The generated spread includes authored steps that have no generated color                                                    | apps/theme-editor/src/theme/ramps.ts:93 (rampView)                                                          |     1 |     2 | medium   |
| D20 | Changing a rule to Offset can create a reference cycle                                                                       | apps/theme-editor/src/theme/semantics.ts:118 (ruleTargets)                                                  |     1 |     4 | medium   |
| D21 | Changing a rule to Contrast can select a ramp that measures the rule itself, closing a cycle                                 | apps/theme-editor/src/theme/semantics.ts:186 (defaultRule)                                                  |     1 |     5 | medium   |
| D22 | The Contrast action is disabled for ramps whose step names differ per mode                                                   | apps/theme-editor/src/theme/semantics.ts:137 (ruleKindProblem)                                              |     1 |     3 | medium   |
| D23 | A dependency in another mode rules out branch targets that are safe in the edited mode                                       | apps/theme-editor/src/theme/semantics.ts:115 (ruleTargets)                                                  |     1 |     5 | medium   |
| D24 | A ramp seed holding a token alias is missed by readsOf, so it bypasses cycle filtering                                       | apps/theme-editor/src/theme/semantics.ts:74 (readsOf)                                                       |     1 |     5 | medium   |
| D25 | A fully opaque alpha-1 reference is reported as unmeasurable for contrast                                                    | apps/theme-editor/src/theme/semantics.ts:256 (semanticRows)                                                 |     1 |     2 | medium   |
| D26 | A new contrast rule can default to a ramp the engine cannot measure                                                          | apps/theme-editor/src/theme/semantics.ts:186 (defaultRule)                                                  |     1 |     3 | medium   |
| D27 | readsOf misses the alias an offset rule lands on, so the reference picker offers a target that closes a cycle                | apps/theme-editor/src/theme/semantics.ts:71 (readsOf)                                                       |     2 |     3 | medium   |
| D28 | Flat pins can hide the axis that changes a scale's step list                                                                 | apps/theme-editor/src/theme/scales.ts:24 (scaleTable)                                                       |     2 |     1 | medium   |
| D29 | A child ramp's replacement swatch is attributed to the inherited ramp                                                        | apps/theme-editor/src/theme/ramps.ts:87 (rampView)                                                          |     2 |     2 | medium   |
| D30 | A child scale's replacement value is attributed to the inherited scale                                                       | apps/theme-editor/src/theme/scales.ts:38 (scaleTable)                                                       |     2 |     2 | medium   |
| D31 | A semantic's alias that a pin shadows still counts as a read, blocking a valid reference to its pinned value                 | apps/theme-editor/src/theme/semantics.ts:65 (readsOf)                                                       |     2 |     1 | medium   |
| D32 | The step picker offers a ramp's inherited steps that another layer has replaced                                              | apps/theme-editor/src/theme/semantics.ts:98 (rampStepsFor)                                                  |     3 |     1 | medium   |
| D33 | A pin on a semantic can make its failed Contrast rule show a passing ratio                                                   | apps/theme-editor/src/theme/semantics.ts:257 (semanticRows)                                                 |     3 |     1 | medium   |
| D34 | Scale entries with colliding step names each list the same step, so one shows the other's value as its own                   | apps/theme-editor/src/theme/scales.ts (scaleTable)                                                          |     3 |     1 | low      |
| D35 | Switching a branch to Literal can give it a different mode's type                                                            | apps/theme-editor/src/theme/semantics.ts:169 (defaultRule)                                                  |     4 |     1 | low      |
| D36 | A ramp step pinned to a fully opaque alpha color loses its lightness measurement                                             | apps/theme-editor/src/theme/ramps.ts:90 (rampView)                                                          |     4 |     1 | low      |
| D37 | An unbranched Offset can be offered from a token that only lands on a ramp at the displayed density                          | apps/theme-editor/src/theme/semantics.ts:114 (ruleTargets)                                                  |     4 |     1 | medium   |
| D38 | Contrast rows can measure a parent fallback color that derivation could not measure                                          | apps/theme-editor/src/theme/semantics.ts:106 (derivedColor)                                                 |     5 |     1 | medium   |
