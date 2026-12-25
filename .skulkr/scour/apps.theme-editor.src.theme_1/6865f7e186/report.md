# apps.theme-editor.src.theme_1: saturation

Repeated blind reviews of the area `apps.theme-editor.src.theme_1` (10 files, 848 lines) at the frozen commit
`6865f7e186`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.53, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $1.86. `skulkr scour report apps.theme-editor.src.theme_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |       13 |  13 |       13 |  13 |   0 |          – |      – |        – | $2.32 |    $0.18 |     3.7 |
|   2 | claude |        8 |   0 |       13 |   5 |   8 |       13.8 |    0.8 |     5.7% | $1.83 |    $0.32 |     3.0 |
|   3 | claude |        9 |   1 |       14 |   4 |   4 |       15.3 |    1.3 |     6.7% | $1.62 |    $0.41 |     2.9 |
|   4 | claude |        7 |   2 |       16 |   5 |   4 |       18.3 |    2.3 |     8.8% | $2.00 |    $0.49 |     3.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |        2 |        2.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |         4 |       16 |       18.3 |    2.3 |     8.8% |       – |
| all sources | Chao2     |        11 |       18 |        4.0 |    2.3 |     9.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                                                          | first | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | An inherited pin branch is shown as a resettable local override                                                                          | apps/theme-editor/src/theme/entries.ts:39 (layerEntries)                                                       |     – |      0 | medium   |
| D2  | An empty mode axis leaves the workbench without its required primary view                                                                | apps/theme-editor/src/theme/draft.ts:29 (deriveDraft)                                                          |     – |      0 | medium   |
| D3  | Inspector ignores inline declarations, so it reports a stylesheet token that has lost the cascade to an inline style                     | apps/theme-editor/src/theme/inspect.ts:74                                                                      |     – |      0 | medium   |
| D4  | Click-to-inspect counts token declarations inside an unmet @container, @scope or @starting-style rule as applying to the element         | apps/theme-editor/src/theme/inspect.ts:77 (tokensReadAt, applies)                                              |     – |      0 | low      |
| D5  | tokensReadAt never visits rules from @import-ed stylesheets, so tokens declared there are missed                                         | apps/theme-editor/src/theme/inspect.ts:84 (tokensReadAt, visit)                                                |     – |      0 | low      |
| D6  | Click-to-inspect never counts tokens read by ::before / ::after rules, so tokens used only by an element's pseudo-elements go unreported | apps/theme-editor/src/theme/inspect.ts:36 (specificityAt), apps/theme-editor/src/theme/inspect.ts:10 (matches) |     – |      0 | low      |
| D7  | Click-to-inspect never reports tokens read through a custom property declared in an element's inline style                               | apps/theme-editor/src/theme/inspect.ts:91 (tokensReadAt)                                                       |     – |      0 | medium   |
| D8  | A shorthand holding var() followed by one of its longhands in the same rule loses its tokens                                             | apps/theme-editor/src/theme/cssBlocks.ts:107 (blocksOf)                                                        |     1 |      4 | high     |
| D9  | Tokens inside an invalid custom property declaration are reported as read                                                                | apps/theme-editor/src/theme/inspect.ts:122 (tokensReadAt, readVar)                                             |     1 |      1 | medium   |
| D10 | @property registrations are ignored, so an invalid registered token resolves to nothing instead of inheriting                            | apps/theme-editor/src/theme/inspect.ts:55 (resolve), apps/theme-editor/src/theme/inspect.ts:70 (isValid)       |     1 |      3 | medium   |
| D11 | Tokens read by pseudo-elements that are not rendered are counted                                                                         | apps/theme-editor/src/theme/inspect.ts:131 (tokensReadAt, pseudo loop)                                         |     1 |      2 | medium   |
| D12 | Logical and physical longhands never compete in the cascade, so a displaced declaration still counts                                     | apps/theme-editor/src/theme/cssCascade.ts:74 (longhandExpander)                                                |     1 |      4 | medium   |
| D13 | all: unset does not displace the declarations it resets                                                                                  | apps/theme-editor/src/theme/cssCascade.ts:74 (longhandExpander)                                                |     1 |      3 | low      |
| D14 | An invalid declaration in a style attribute hides the stylesheet's valid one                                                             | apps/theme-editor/src/theme/cssCascade.ts:127 (cascadeAt)                                                      |     1 |      3 | low      |
| D15 | A custom property cycle that carries a fallback is judged valid                                                                          | apps/theme-editor/src/theme/inspect.ts:78 (isValid)                                                            |     1 |      2 | low      |
| D16 | Declarations written directly in an @scope block are dropped                                                                             | apps/theme-editor/src/theme/cssBlocks.ts:111 (blocksOf, visit)                                                 |     1 |      4 | medium   |
| D17 | A nested selector that opens on a combinator and also names & loses its implied parent                                                   | apps/theme-editor/src/theme/cssBlocks.ts:50 (absolute)                                                         |     1 |      2 | low      |
| D18 | & inside an attribute value or string is rewritten as the parent selector                                                                | apps/theme-editor/src/theme/cssBlocks.ts:50 (absolute, relativeTo)                                             |     1 |      3 | low      |
| D19 | Comments inside a value are scanned for var() and quotes, so commented-out text affects the tokens found                                 | apps/theme-editor/src/theme/inspect.ts:18 (varsIn)                                                             |     1 |      2 | low      |
| D20 | A custom property whose name has a non-ASCII or escaped character is misread                                                             | apps/theme-editor/src/theme/inspect.ts:6 (VAR)                                                                 |     1 |      1 | low      |
| D21 | Tokens read through SVG presentation attributes are never listed                                                                         | apps/theme-editor/src/theme/cssCascade.ts:126 (cascadeAt)                                                      |     3 |      1 | low      |
| D22 | Token groups disagree with the manifest's for danger, warning, success and info                                                          | apps/theme-editor/src/theme/entries.ts:9 (groupOf)                                                             |     4 |      1 | medium   |
| D23 | The style attribute is parsed as raw text, so a comment in it hides the declaration after it                                             | apps/theme-editor/src/theme/cssCascade.ts:127 (cascadeAt, el.getAttribute('style'))                            |     4 |      1 | low      |
