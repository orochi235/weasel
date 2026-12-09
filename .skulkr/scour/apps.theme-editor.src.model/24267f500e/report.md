# apps.theme-editor.src.model: saturation

Repeated blind reviews of the area `apps.theme-editor.src.model` (12 files, 978 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.27. `skulkr scour report apps.theme-editor.src.model` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        2 |        2.7 |    0.7 |    50.0% |       – |
| claude      | Chao2     |        13 |       10 |       18.3 |    8.3 |    33.4% |       – |
| all sources | Chao2     |        16 |       11 |        2.0 |   11.5 |    35.5% |       – |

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
