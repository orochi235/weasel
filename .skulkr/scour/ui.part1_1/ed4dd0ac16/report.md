# ui.part1_1: saturation

Repeated blind reviews of the area `ui.part1_1` (13 files, 811 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report ui.part1_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |        9 |   8 |        9 |   8 |   1 |       16.0 |    7.0 |    64.0% | $0.29 |    $0.03 |     2.1 |
|   3 | codex  |       11 |   4 |       13 |   6 |   6 |       15.0 |    2.0 |    14.3% | $0.22 |    $0.04 |     1.6 |
|   4 | codex  |        9 |   1 |       14 |   5 |   3 |       17.1 |    3.1 |    11.9% | $0.23 |    $0.05 |     1.6 |
|   5 | codex  |        9 |   2 |       16 |   6 |   1 |       22.0 |    6.0 |    13.8% | $0.17 |    $0.06 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       22.0 |    6.0 |    13.8% |       – |
| all sources | Chao2     |         5 |       16 |        5.0 |    6.0 |    13.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                              | where                                                                     | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | DOM focus scopes can miss a focused child from another browsing realm, disrupting focus tracking and Tab traversal. | packages/ui/src/createDomFocusScope.ts:56                                 |     1 |     5 | medium   |
| D2  | Tab traversal skips a plain contenteditable editor.                                                                 | packages/ui/src/createDomFocusScope.ts:20 (isTabbable)                    |     2 |     4 | medium   |
| D3  | A scope rooted inside a shadow tree cannot track or advance focus.                                                  | packages/ui/src/createDomFocusScope.ts:55 (createDomFocusScope)           |     2 |     4 | medium   |
| D4  | Focus traversal can restart the positive-tabindex segment after a radio entry.                                      | packages/ui/src/createDomFocusScope.ts:81 (createDomFocusScope.moveFocus) |     2 |     2 | low      |
| D5  | Keyboard-focusable image-map links are omitted from the tab order.                                                  | packages/ui/src/createDomFocusScope.ts:21 (isTabbable)                    |     2 |     1 | low      |
| D6  | Creating a measure environment for an inert document throws.                                                        | packages/ui/src/createDomMeasureEnv.ts:12 (createDomMeasureEnv)           |     2 |     3 | low      |
| D7  | Adjacent proof-size cursor samples overlap.                                                                         | packages/ui/src/cursors/cursors.stories.module.css:62 (proof)             |     2 |     3 | low      |
| D8  | The cursor rotation grid overflows narrow previews.                                                                 | packages/ui/src/cursors/cursors.stories.module.css:86 (angles)            |     2 |     4 | low      |
| D9  | The scope reports no focused target when an SVG tab stop has focus.                                                 | packages/ui/src/createDomFocusScope.ts:63 (createDomFocusScope.orderFor)  |     2 |     3 | medium   |
| D10 | Tab traversal can skip the next button when starting from a programmatically focused element.                       | packages/ui/src/createDomFocusScope.ts:81 (moveFocus)                     |     3 |     3 | medium   |
| D11 | Tab ordering can ignore positive tabindex when choosing the tab stop for an unchecked radio group.                  | packages/ui/src/createDomFocusScope.ts:63 (orderFor)                      |     3 |     1 | low      |
| D12 | The hue comparison labels rectangular color ramps as using longer hue.                                              | packages/ui/src/color/ColorRamp.stories.tsx:91 (EachSpace)                |     3 |     1 | low      |
| D13 | Tree drop depth changes when the pointer enters the gap after a subtree.                                            | packages/ui/src/dropTarget.ts:58 (resolveDrop)                            |     3 |     3 | medium   |
| D14 | Text measurement uses a different font family when the supplied CSS font family name contains a legal escape.       | packages/ui/src/createDomMeasureEnv.ts:24 (createDomMeasureEnv.text)      |     4 |     1 | low      |
| D15 | The focus scope fails to group radio buttons in an iframe.                                                          | packages/ui/src/createDomFocusScope.ts:56 (createDomFocusScope)           |     5 |     1 | medium   |
| D16 | A closed details element with tabindex is skipped during Tab traversal.                                             | packages/ui/src/createDomFocusScope.ts:9 (inClosedDetails)                |     5 |     1 | low      |
