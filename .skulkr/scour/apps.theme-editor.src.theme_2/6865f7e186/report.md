# apps.theme-editor.src.theme_2: saturation

Repeated blind reviews of the area `apps.theme-editor.src.theme_2` (6 files, 863 lines) at the frozen commit
`6865f7e186`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.53, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $1.28. `skulkr scour report apps.theme-editor.src.theme_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |       13 |  13 |       13 |  13 |   0 |          – |      – |        – | $2.42 |    $0.19 |     3.5 |
|   2 | claude |       11 |   3 |       16 |   9 |   7 |       18.9 |    2.9 |    15.3% | $2.73 |    $0.32 |     3.4 |
|   3 | claude |       15 |   2 |       18 |   7 |   5 |       21.3 |    3.3 |    11.7% | $2.02 |    $0.40 |     3.3 |
|   4 | claude |       12 |   2 |       20 |   8 |   3 |       28.0 |    8.0 |    13.6% | $2.39 |    $0.48 |     3.5 |
|   5 | claude |       12 |   2 |       22 |   7 |   5 |       25.9 |    3.9 |     8.7% | $2.22 |    $0.54 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        0 |        0.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |         5 |       22 |       25.9 |    3.9 |     8.7% |       – |
| all sources | Chao2     |        11 |       22 |        5.0 |    4.5 |    10.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                                                                       | first | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Jumping from the inspector to an inherited pins-only token opens the Pins page, which does not list that token               | apps/theme-editor/src/theme/model.ts:66 (jumpLayerFor)                                                      |     – |      0 | medium   |
| D2  | A pinned semantic with no generated value shows `undefined` as its "Rule produced" text                                      | apps/theme-editor/src/theme/semantics.ts:107 (semanticRows)                                                 |     – |      0 | low      |
| D3  | Dragging a lightness slider on a ramp with no `lightness` writes an object instead of the two-number tuple                   | apps/theme-editor/src/theme/ramps.ts:84 (writeParam)                                                        |     – |      0 | low      |
| D4  | Typing a `{token}` reference into a fontFamily token stores a one-item list, so the reference is dead                        | apps/theme-editor/src/theme/model.ts:134 (tokenValueFromText)                                               |     1 |      5 | high     |
| D5  | `themeNameProblem` accepts `list`, a name the theme store can never save                                                     | apps/theme-editor/src/theme/starter.ts:5 (themeNameProblem)                                                 |     1 |      2 | medium   |
| D6  | `readsOf` misses literal aliases, ramp steps and group-qualified refs, so the drawer offers targets that close a cycle       | apps/theme-editor/src/theme/semantics.ts:61 (readsOf)                                                       |     1 |      5 | medium   |
| D7  | A new Step, Contrast or Reference rule can start on a ramp step pinned to the edited semantic, closing a cycle               | apps/theme-editor/src/theme/semantics.ts:151 (defaultRule), with ruleKindProblem at :118                    |     1 |      2 | low      |
| D8  | `stepOf` stops at the first ramp step even when that step is pinned to an alias, disagreeing with derive                     | apps/theme-editor/src/theme/model.ts:331 (stepOf)                                                           |     1 |      5 | medium   |
| D9  | Switching an untyped Step, Offset or Contrast rule to Literal drops its color type and leaves an issue the drawer cannot fix | apps/theme-editor/src/theme/semantics.ts:158 (defaultRule, `literal`)                                       |     1 |      5 | medium   |
| D10 | Starting a Reference keeps a non-color type while pointing at a ramp color                                                   | apps/theme-editor/src/theme/semantics.ts:156 (defaultRule, `ref`)                                           |     1 |      3 | low      |
| D11 | `surfaces` and the contrast cells read a failed token's inherited color, so the drawer offers and passes what derive refuses | apps/theme-editor/src/theme/semantics.ts:109 (ruleTargets, surfaces), and :215 (semanticRows, `other`)      |     1 |      2 | low      |
| D12 | With no `weasel` in the theme list, every new theme is dead on creation, and one named `weasel` extends itself               | apps/theme-editor/src/theme/starter.ts:15 (starterDefinition)                                               |     1 |      1 | low      |
| D13 | `scaleTable` lists a step another layer replaced as if the scale made it                                                     | apps/theme-editor/src/theme/scales.ts:32 (scaleTable)                                                       |     1 |      5 | low      |
| D14 | With an axis that has no values, a ramp or scale shows no steps though derive produces them                                  | apps/theme-editor/src/theme/ramps.ts:61 (stepsWhere), and :147 (anchorSetsHueAndPeakEverywhere)             |     1 |      3 | low      |
| D15 | A contrast failure just under its minimum is described as reaching it                                                        | apps/theme-editor/src/theme/issues.ts:14 (describeIssue)                                                    |     1 |      5 | low      |
| D16 | An entry varying by an undeclared axis is described as "has no value for tone="                                              | apps/theme-editor/src/theme/issues.ts:6 (describeIssue, missing-axis-value)                                 |     1 |      2 | low      |
| D17 | Typed text is normalised on every keystroke, so a trailing space or a font stack's comma cannot be typed into a pin          | apps/theme-editor/src/theme/model.ts:134 (tokenValueFromText)                                               |     2 |      3 | high     |
| D18 | Adopting a generated ramp also drops the pin on a semantic, component or scale step that replaced one of its steps           | apps/theme-editor/src/theme/model.ts:300 (adoptGenerated)                                                   |     2 |      1 | low      |
| D19 | A ramp step pinned to a translucent or non-hex color gets a NaN lightness, which the ramp table prints                       | apps/theme-editor/src/theme/ramps.ts:43 (lightnessOf)                                                       |     2 |      3 | low      |
| D20 | Offset is offered, and starts on offset 1, from a semantic on a one-step ramp, where derive rejects it                       | apps/theme-editor/src/theme/semantics.ts:138 (defaultRule)                                                  |     3 |      1 | low      |
| D21 | The Semantics page owns and reverts a pin by name, dropping branches of modes and densities it does not show                 | apps/theme-editor/src/theme/semantics.ts:237 (semanticRows)                                                 |     3 |      1 | medium   |
| D22 | A new theme's `accent-strong` is darker than its `accent-base`, leaving accent text about 2.5:1 on the dark surface          | apps/theme-editor/src/theme/starter.ts:26 (starterDefinition)                                               |     4 |      1 | medium   |
| D23 | Clearing or editing a pin at a branch with an undeclared axis discards its other, working branches                           | apps/theme-editor/src/theme/model.ts:227 (clearPinAt)                                                       |     4 |      2 | low      |
| D24 | The Semantics page throws on a malformed rule that derive reports as an issue                                                | apps/theme-editor/src/theme/semantics.ts:185 (wantedAt; also readsOf at 58 and ruleSummary at model.ts:318) |     5 |      1 | low      |
| D25 | A list value on a `number` token becomes a string when edited                                                                | apps/theme-editor/src/theme/model.ts:137 (tokenValueFromText)                                               |     5 |      1 | low      |
