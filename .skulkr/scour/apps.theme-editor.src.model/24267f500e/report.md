# apps.theme-editor.src.model: saturation

Repeated blind reviews of the area `apps.theme-editor.src.model` (12 files, 978 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.48, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.48. `skulkr scour report apps.theme-editor.src.model` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.14 |     0.1 |
|   3 | codex  |       20 |  20 |       21 |  21 |   0 |      161.0 |  140.0 |    95.2% | $0.44 |    $0.03 |     2.3 |
|   4 | codex  |       10 |   0 |       21 |  11 |  10 |       25.5 |    4.5 |    22.1% | $0.31 |    $0.04 |     1.3 |
|   5 | codex  |       13 |   1 |       22 |   8 |   6 |       26.3 |    4.3 |    13.2% | $0.38 |    $0.06 |     1.7 |
|   6 | codex  |       13 |   0 |       22 |   5 |   6 |       23.7 |    1.7 |     5.9% | $0.37 |    $0.07 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       21 |       22.0 |    1.0 |     3.6% |       – |
| all sources | Chao2     |        20 |       32 |        6.0 |    7.2 |    13.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                                          | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Inspector ignores inline declarations, so it reports a stylesheet token that has lost the cascade to an inline style                     | apps/theme-editor/src/theme/inspect.ts:74                                                                      |     – |     0 | medium   |
| D2  | Jumping from the inspector to an inherited pins-only token opens the Pins page, which does not list that token                           | apps/theme-editor/src/theme/model.ts:66 (jumpLayerFor)                                                         |     – |     0 | medium   |
| D3  | A pinned semantic with no generated value shows `undefined` as its "Rule produced" text                                                  | apps/theme-editor/src/theme/semantics.ts:107 (semanticRows)                                                    |     – |     0 | low      |
| D4  | Click-to-inspect counts token declarations inside an unmet @container, @scope or @starting-style rule as applying to the element         | apps/theme-editor/src/theme/inspect.ts:77 (tokensReadAt, applies)                                              |     – |     0 | low      |
| D5  | tokensReadAt never visits rules from @import-ed stylesheets, so tokens declared there are missed                                         | apps/theme-editor/src/theme/inspect.ts:84 (tokensReadAt, visit)                                                |     – |     0 | low      |
| D6  | A saved undo history containing a malformed step crashes the page at mount on every load                                                 | apps/theme-editor/src/useLabHistory.ts:25 (stepsBackTo)                                                        |     – |     0 | low      |
| D7  | Click-to-inspect never counts tokens read by ::before / ::after rules, so tokens used only by an element's pseudo-elements go unreported | apps/theme-editor/src/theme/inspect.ts:36 (specificityAt), apps/theme-editor/src/theme/inspect.ts:10 (matches) |     – |     0 | low      |
| D8  | A saved history whose last step is a coalesced burst is dropped instead of stepped back to the state the page opens on                   | apps/theme-editor/src/useLabHistory.ts:30 (stepsBackTo)                                                        |     – |     0 | medium   |
| D9  | Dragging a lightness slider on a ramp with no `lightness` writes an object instead of the two-number tuple                               | apps/theme-editor/src/theme/ramps.ts:84 (writeParam)                                                           |     – |     0 | low      |
| D10 | Click-to-inspect never reports tokens read through a custom property declared in an element's inline style                               | apps/theme-editor/src/theme/inspect.ts:91 (tokensReadAt)                                                       |     – |     0 | medium   |
| D11 | Inspector reports tokens that appear only in unused var() fallback arguments as reads of the inspected element                           | apps/theme-editor/src/theme/inspect.ts:97 (tokensReadAt)                                                       |     2 |     1 | low      |
| D12 | Inspector skips theme tokens in var() fallbacks when the custom property is set to initial                                               | apps/theme-editor/src/theme/inspect.ts:213 (tokensReadAt)                                                      |     3 |     3 | medium   |
| D13 | Inspector includes declarations from disabled or media-inactive stylesheets                                                              | apps/theme-editor/src/theme/inspect.ts:189 (visitSheet)                                                        |     3 |     4 | medium   |
| D14 | Descendant pseudo-element selectors are matched against the ancestor selector                                                            | apps/theme-editor/src/theme/inspect.ts:41 (pseudoSplit)                                                        |     3 |     4 | medium   |
| D15 | Inspector ignores CSS cascade layer precedence when picking the winning declaration                                                      | apps/theme-editor/src/theme/inspect.ts:74 (beats)                                                              |     3 |     3 | medium   |
| D16 | Inspector skips nested selectors and can apply them outside their parent                                                                 | apps/theme-editor/src/theme/inspect.ts:184 (visit)                                                             |     3 |     4 | medium   |
| D17 | Inspector ignores shorthand declarations when picking longhand winners                                                                   | apps/theme-editor/src/theme/inspect.ts:137 (tokensReadAt)                                                      |     3 |     2 | medium   |
| D18 | Inspector misses uppercase VAR() calls                                                                                                   | apps/theme-editor/src/theme/inspect.ts:104 (varsIn)                                                            |     3 |     1 | low      |
| D19 | DTCG download drops ramp order and tint metadata                                                                                         | apps/theme-editor/src/theme/model.ts:99 (runtimeTheme)                                                         |     3 |     4 | medium   |
| D20 | A partial child pin claims ownership of its parent's fallback                                                                            | apps/theme-editor/src/theme/model.ts:71 (layerNames)                                                           |     3 |     1 | medium   |
| D21 | Ramp preview uses the ramp order from a different axis selection                                                                         | apps/theme-editor/src/theme/ramps.ts:41 (rampView)                                                             |     3 |     2 | medium   |
| D22 | Ramp spread hides identical adjacent colors                                                                                              | apps/theme-editor/src/theme/ramps.ts:34 (spreadOf)                                                             |     3 |     4 | medium   |
| D23 | Ramp preview shows replacement tokens as generated steps of an inherited ramp                                                            | apps/theme-editor/src/theme/ramps.ts:43 (rampView)                                                             |     3 |     1 | medium   |
| D24 | Offset default can choose a semantic with no ramp position                                                                               | apps/theme-editor/src/theme/semantics.ts:82 (defaultRule)                                                      |     3 |     2 | medium   |
| D25 | Reference default writes a dangling token in a rampless theme                                                                            | apps/theme-editor/src/theme/semantics.ts:85 (defaultRule)                                                      |     3 |     4 | medium   |
| D26 | Semantic contrast verdict omits modes that could not produce a token                                                                     | apps/theme-editor/src/theme/semantics.ts:131 (semanticRows)                                                    |     3 |     2 | medium   |
| D27 | Semantic rows mislabel pin-only output as generated                                                                                      | apps/theme-editor/src/theme/semantics.ts:148 (semanticRows)                                                    |     3 |     1 | medium   |
| D28 | Semantic contrast readout rejects opaque shorthand hex that the engine measures                                                          | apps/theme-editor/src/theme/semantics.ts:142 (semanticRows)                                                    |     3 |     3 | medium   |
| D29 | Ramp lightness readout drops measurements for opaque shorthand hex pins                                                                  | apps/theme-editor/src/theme/ramps.ts:31 (lightnessOf)                                                          |     3 |     2 | medium   |
| D30 | Scale table shows alias syntax in place of effective values                                                                              | apps/theme-editor/src/theme/scales.ts:28 (scaleTable)                                                          |     3 |     4 | medium   |
| D31 | Inspector misses aliases defined on the preview root                                                                                     | apps/theme-editor/src/theme/inspect.ts:133 (tokensReadAt)                                                      |     3 |     3 | medium   |
| D32 | Group-qualified references lose the semantic's ramp-step label                                                                           | apps/theme-editor/src/theme/model.ts:238 (stepOf)                                                              |     5 |     2 | low      |
