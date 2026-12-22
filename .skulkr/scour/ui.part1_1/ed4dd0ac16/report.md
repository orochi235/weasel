# ui.part1_1: saturation

Repeated blind reviews of the area `ui.part1_1` (15 files, 811 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D17 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report ui.part1_1` rewrites this file from the ledger.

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
|   6 | codex  |        7 |   7 |       23 |  13 |   1 |       55.5 |   32.5 |    26.8% | $0.27 |    $0.05 |     1.0 |
|   7 | codex  |        7 |   1 |       24 |   8 |   7 |       27.9 |    3.9 |    11.5% | $0.33 |    $0.06 |     1.4 |
|   8 | codex  |        6 |   1 |       25 |   9 |   2 |       42.7 |   17.7 |    14.1% | $0.26 |    $0.07 |     0.9 |
|   9 | codex  |        8 |   3 |       28 |  11 |   3 |       45.9 |   17.9 |    15.1% | $0.31 |    $0.07 |     1.2 |
|  10 | codex  |        6 |   0 |       28 |  11 |   2 |       55.2 |   27.2 |    14.3% | $0.28 |    $0.08 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       16.0 |    4.0 |    13.4% |       – |
| all sources | Chao2     |        10 |       28 |       10.0 |   27.2 |    14.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                    | where                                                                     | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | DOM focus scopes can miss a focused child from another browsing realm, disrupting focus tracking and Tab traversal.       | packages/ui/src/createDomFocusScope.ts:56                                 |     1 |     5 | medium   |
| D2  | Tab traversal skips a plain contenteditable editor.                                                                       | packages/ui/src/createDomFocusScope.ts:20 (isTabbable)                    |     2 |     4 | medium   |
| D3  | A scope rooted inside a shadow tree cannot track or advance focus.                                                        | packages/ui/src/createDomFocusScope.ts:55 (createDomFocusScope)           |     2 |     4 | medium   |
| D4  | Focus traversal can restart the positive-tabindex segment after a radio entry.                                            | packages/ui/src/createDomFocusScope.ts:81 (createDomFocusScope.moveFocus) |     2 |     2 | low      |
| D5  | Keyboard-focusable image-map links are omitted from the tab order.                                                        | packages/ui/src/createDomFocusScope.ts:21 (isTabbable)                    |     2 |     1 | low      |
| D6  | Creating a measure environment for an inert document throws.                                                              | packages/ui/src/createDomMeasureEnv.ts:12 (createDomMeasureEnv)           |     2 |     3 | low      |
| D7  | Adjacent proof-size cursor samples overlap.                                                                               | packages/ui/src/cursors/cursors.stories.module.css:62 (proof)             |     2 |     3 | low      |
| D8  | The cursor rotation grid overflows narrow previews.                                                                       | packages/ui/src/cursors/cursors.stories.module.css:86 (angles)            |     2 |     4 | low      |
| D9  | The scope reports no focused target when an SVG tab stop has focus.                                                       | packages/ui/src/createDomFocusScope.ts:63 (createDomFocusScope.orderFor)  |     2 |     3 | medium   |
| D10 | Tab traversal can skip the next button when starting from a programmatically focused element.                             | packages/ui/src/createDomFocusScope.ts:81 (moveFocus)                     |     3 |     3 | medium   |
| D11 | Tab ordering can ignore positive tabindex when choosing the tab stop for an unchecked radio group.                        | packages/ui/src/createDomFocusScope.ts:63 (orderFor)                      |     3 |     1 | low      |
| D12 | The hue comparison labels rectangular color ramps as using longer hue.                                                    | packages/ui/src/color/ColorRamp.stories.tsx:91 (EachSpace)                |     3 |     1 | low      |
| D13 | Tree drop depth changes when the pointer enters the gap after a subtree.                                                  | packages/ui/src/dropTarget.ts:58 (resolveDrop)                            |     3 |     3 | medium   |
| D14 | Text measurement uses a different font family when the supplied CSS font family name contains a legal escape.             | packages/ui/src/createDomMeasureEnv.ts:24 (createDomMeasureEnv.text)      |     4 |     1 | low      |
| D15 | The focus scope fails to group radio buttons in an iframe.                                                                | packages/ui/src/createDomFocusScope.ts:56 (createDomFocusScope)           |     5 |     1 | medium   |
| D16 | A closed details element with tabindex is skipped during Tab traversal.                                                   | packages/ui/src/createDomFocusScope.ts:9 (inClosedDetails)                |     5 |     1 | low      |
| D17 | Invalid contenteditable values are treated as editing hosts and introduce false tab stops.                                | packages/ui/src/createDomFocusScope.ts:22 (isEditingHost)                 |     6 |     5 | low      |
| D18 | Focusing an SVG element leaves the focus subscriber on the old HTML target.                                               | packages/ui/src/createDomFocusScope.ts:106 (subscribeFocus)               |     6 |     5 | medium   |
| D19 | Measuring a quoted font family named like a generic uses the browser's generic family instead.                            | packages/ui/src/createDomMeasureEnv.ts:39 (cssFamilyList)                 |     6 |     5 | medium   |
| D20 | A radio group only partly inside the focus scope gains a false tab stop.                                                  | packages/ui/src/createDomFocusScope.ts:78 (createDomFocusScope)           |     6 |     3 | medium   |
| D21 | The cursor proof sheet clips its samples in a narrow preview.                                                             | packages/ui/src/cursors/cursors.stories.module.css:24 (.sheet)            |     6 |     5 | low      |
| D22 | A shadow-root scope lists controls as tabbable when the shadow host is inert.                                             | packages/ui/src/createDomFocusScope.ts:32 (isTabbable)                    |     6 |     4 | medium   |
| D23 | An explicitly focused document body is treated as lost focus.                                                             | packages/ui/src/focusNear.ts:19 (focusIsNowhere)                          |     6 |     1 | low      |
| D24 | Slotted content in a closed shadow tree skips its layout ancestors.                                                       | packages/ui/src/drawnParentOf.ts:4 (drawnParentOf)                        |     7 |     2 | low      |
| D25 | An outdented drop draws its indicator above the rows the pointer is below.                                                | packages/ui/src/dropTarget.ts:87 (gapAfter)                               |     8 |     1 | medium   |
| D26 | Measuring text with an unresolved font variable reuses the font left by another measurement.                              | packages/ui/src/createDomMeasureEnv.ts:28 (createDomMeasureEnv.text)      |     9 |     1 | medium   |
| D27 | Focus recovery inside a shadow tree mistakes the focused shadow host for surviving focus, so lost focus is not recovered. | packages/ui/src/focusNear.ts:20 (focusIsNowhere)                          |     9 |     1 | medium   |
| D28 | A measure environment created for a detached element loses the styles declared on that element.                           | packages/ui/src/createDomMeasureEnv.ts:13 (createDomMeasureEnv)           |     9 |     1 | low      |
