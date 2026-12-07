# ui.components.part4_2: saturation

Repeated blind reviews of the area `ui.components.part4_2` (23 files, 1216 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (9.6%). The next defect should cost about $0.16. `skulkr scour report ui.components.part4_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       12 |  11 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.29 |    $0.03 |     2.4 |
|   3 | codex  |       12 |   5 |       17 |   9 |   8 |       20.4 |    3.4 |    19.1% | $0.22 |    $0.03 |     2.0 |
|   4 | codex  |       15 |   4 |       21 |   8 |   6 |       25.0 |    4.0 |    13.0% | $0.44 |    $0.05 |     3.4 |
|   5 | codex  |       12 |   1 |       22 |   7 |   5 |       25.9 |    3.9 |     9.6% | $0.22 |    $0.05 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       22 |       25.9 |    3.9 |     9.6% |       – |
| all sources | Chao2     |         5 |       22 |        5.0 |    3.9 |     9.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                           | where                                                                                   | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The history list fails to scroll the active row back into view after label reflow moves it below the viewport.   | packages/ui/src/components/HistoryList/HistoryList.tsx:48                               |     1 |     3 | medium   |
| D2  | Strong text prematurely closes enclosing emphasis                                                                | packages/ui/src/components/InlineMarkdown/inlineScan.ts:150 (InlineScan.walk)           |     2 |     4 | medium   |
| D3  | Markdown inside a link destination can break surrounding formatting                                              | packages/ui/src/components/InlineMarkdown/inlineScan.ts:154 (InlineScan.walk)           |     2 |     4 | medium   |
| D4  | Unclosed keyboard tags make the inline scanner rescan the entire suffix                                          | packages/ui/src/components/InlineMarkdown/inlineScan.ts:36 (kbdEnd)                     |     2 |     4 | low      |
| D5  | Invalid icon warnings retain every distinct input for the session                                                | packages/ui/src/components/Icon/iconFromData.ts:24 (iconFromData)                       |     2 |     4 | low      |
| D6  | Missing icon warnings retain every distinct reference for the session                                            | packages/ui/src/components/Icon/placeholder.ts:12 (warnMissing)                         |     2 |     4 | low      |
| D7  | A semicolon-separated glob filter is partly rendered as emphasis                                                 | packages/ui/src/components/InlineMarkdown/inlineScan.ts:70 (opensAt)                    |     2 |     1 | medium   |
| D8  | Brackets inside a link label prevent the link from rendering                                                     | packages/ui/src/components/InlineMarkdown/inlineScan.ts:127 (InlineScan.link)           |     2 |     4 | medium   |
| D9  | The fill tint can dim the icon's original artwork                                                                | packages/ui/src/components/Icon/Icon.tsx:74 (Icon)                                      |     2 |     3 | medium   |
| D10 | The typography story renders the UI face for the display face sample                                             | packages/ui/src/components/Foundations/Foundations.stories.tsx:141 (TextView)           |     2 |     2 | low      |
| D11 | The Foundations color readout drops transparency                                                                 | packages/ui/src/components/Foundations/Foundations.stories.tsx:345 (ThemedSwatch)       |     2 |     3 | low      |
| D12 | The Foundations color gallery omits semantic tokens it claims to show                                            | packages/ui/src/components/Foundations/Foundations.stories.tsx:300 (COLOR_TOKEN_GROUPS) |     2 |     4 | low      |
| D13 | Replacing the history with the same number of entries can leave the current row hidden.                          | packages/ui/src/components/HistoryList/HistoryList.tsx:52 (HistoryList)                 |     3 |     2 | medium   |
| D14 | BothModes replaces the selected theme's palette with Weasel mode defaults.                                       | packages/ui/src/components/Icon/Icon.gallery.stories.tsx:106 (BothModes)                |     3 |     1 | low      |
| D15 | The Colors story displays Weasel mode values when another theme is selected.                                     | packages/ui/src/components/Foundations/Foundations.stories.tsx:333 (ThemedSwatch)       |     3 |     2 | medium   |
| D16 | The HistoryList story ignores live changes to its current control.                                               | packages/ui/src/components/HistoryList/HistoryList.stories.tsx:25 (Default.render)      |     3 |     2 | low      |
| D17 | The font story labels Win9x font samples as Oswald and Inter.                                                    | packages/ui/src/components/Foundations/Foundations.stories.tsx:65 (FONT_FAMILIES)       |     3 |     2 | low      |
| D18 | A history list mounted in a hidden pane fails to scroll its current row into view when the pane becomes visible. | packages/ui/src/components/HistoryList/HistoryList.tsx:52 (HistoryList)                 |     4 |     1 | low      |
| D19 | Icon proof stories render below the repository's required proof scale.                                           | packages/ui/src/components/Icon/Icon.gallery.stories.tsx:76 (AtProofSize)               |     4 |     1 | low      |
| D20 | An asterisk in a glob prematurely closes the surrounding emphasis.                                               | packages/ui/src/components/InlineMarkdown/inlineScan.ts:150 (InlineScan.walk)           |     4 |     1 | medium   |
| D21 | After a Forge variable edit, Foundations color chips update while their hex captions retain the previous value.  | packages/ui/src/components/Foundations/Foundations.stories.tsx:324 (useThemeEdits)      |     4 |     1 | medium   |
| D22 | HistoryList can scroll to a matching row inside another row's label.                                             | packages/ui/src/components/HistoryList/HistoryList.tsx:50 (HistoryList)                 |     5 |     1 | low      |
