# ui.components.part4_2: saturation

Repeated blind reviews of the area `ui.components.part4_2` (28 files, 1216 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.21. `skulkr scour report ui.components.part4_2` rewrites this file from the ledger.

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
|   6 | codex  |        6 |   6 |       28 |  13 |   5 |       42.1 |   14.1 |    18.8% | $0.33 |    $0.05 |     1.3 |
|   7 | codex  |        9 |   5 |       33 |  14 |   9 |       42.3 |    9.3 |    16.7% | $0.36 |    $0.06 |     1.7 |
|   8 | codex  |        8 |   2 |       35 |  13 |   9 |       43.2 |    8.2 |    14.1% | $0.40 |    $0.07 |     2.1 |
|   9 | codex  |        7 |   3 |       38 |  16 |   8 |       52.2 |   14.2 |    16.9% | $0.37 |    $0.07 |     2.0 |
|  10 | codex  |        7 |   0 |       38 |  15 |   6 |       54.9 |   16.9 |    15.1% | $0.35 |    $0.08 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        10 |       38 |       10.0 |   16.9 |    15.1% |       – |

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
| D23 | Returning the story's current control to its previous value resurrects a discarded row pick                      | packages/ui/src/components/HistoryList/HistoryList.stories.tsx:27 (Default.render)      |     6 |     5 | low      |
| D24 | The current history row can move out of view without triggering a reveal                                         | packages/ui/src/components/HistoryList/HistoryList.tsx:66 (HistoryList)                 |     6 |     5 | medium   |
| D25 | A wildcard at the end of a directory glob closes the surrounding emphasis early                                  | packages/ui/src/components/InlineMarkdown/inlineScan.ts:242 (closesAt)                  |     6 |     1 | medium   |
| D26 | Strong text at the end of emphasis consumes the outer emphasis's closing star                                    | packages/ui/src/components/InlineMarkdown/inlineScan.ts:121 (unitEnd)                   |     6 |     3 | medium   |
| D27 | The forced-mode swatches can read their labels before the theme is applied                                       | packages/ui/src/components/Foundations/colors.story.tsx:24 (ThemedSwatch)               |     6 |     3 | medium   |
| D28 | Icon proof grids force horizontal overflow on narrow screens                                                     | packages/ui/src/components/Icon/Icon.gallery.stories.module.css:3 (.sheet)              |     6 |     5 | low      |
| D29 | The typography story's size scale ignores the active theme's font-size tokens                                    | packages/ui/src/components/Foundations/Foundations.stories.tsx:96 (TextView)            |     7 |     1 | low      |
| D30 | An emphasis span that starts with strong text loses its outer emphasis formatting                                | packages/ui/src/components/InlineMarkdown/inlineScan.ts:80 (InlineScan.matchAt)         |     7 |     1 | medium   |
| D31 | A supplementary-plane symbol right after a closing delimiter prevents the emphasis from closing                  | packages/ui/src/components/InlineMarkdown/inlineScan.ts:250 (InlineScan.plainAt)        |     7 |     2 | low      |
| D32 | A long delimiter run followed by text can stall inline parsing                                                   | packages/ui/src/components/InlineMarkdown/inlineScan.ts:243 (InlineScan.closesAt)       |     7 |     3 | low      |
| D33 | Current-color swatches show the formula in both mode columns instead of the rendered colors                      | packages/ui/src/components/Foundations/colors.story.tsx:29 (ThemedSwatch)               |     7 |     3 | low      |
| D34 | Both-mode galleries lose the selected Forge theme inside each mode scope                                         | packages/ui/src/components/Foundations/modeScope.story.tsx:14 (ModeScope)               |     8 |     1 | medium   |
| D35 | HistoryList can hide the beginning of a newly selected row that is taller than the viewport                      | packages/ui/src/components/HistoryList/HistoryList.tsx:59 (HistoryList)                 |     8 |     1 | low      |
| D36 | Strong text closes inside nested strikethrough                                                                   | packages/ui/src/components/InlineMarkdown/inlineScan.ts:207 (InlineScan.walk)           |     9 |     1 | medium   |
| D37 | Emoji at the end of a glob are mistaken for emphasis text                                                        | packages/ui/src/components/InlineMarkdown/inlineScan.ts:238 (InlineScan.closesAt)       |     9 |     1 | low      |
| D38 | History reveal can scroll to a marker rendered inside the empty placeholder                                      | packages/ui/src/components/HistoryList/HistoryList.tsx:58 (HistoryList)                 |     9 |     1 | low      |
