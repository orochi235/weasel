# ui.components.Keycaps.legends: saturation

Repeated blind reviews of the area `ui.components.Keycaps.legends` (20 files, 1005 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report ui.components.Keycaps.legends` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.24 |    $0.24 |     0.5 |
|   2 | codex  |       10 |   9 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.46 |    $0.07 |     2.2 |
|   3 | codex  |       11 |   7 |       17 |  13 |   3 |       35.8 |   18.8 |    48.0% | $0.47 |    $0.07 |     2.5 |
|   4 | codex  |       11 |   3 |       20 |  12 |   4 |       33.5 |   13.5 |    29.8% | $0.47 |    $0.08 |     2.3 |
|   5 | codex  |       16 |   6 |       26 |  15 |   4 |       48.5 |   22.5 |    27.0% | $0.48 |    $0.08 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       26 |       49.4 |   23.4 |    27.1% |       – |
| all sources | Chao2     |         6 |       26 |        5.0 |   23.4 |    27.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                            | where                                                                              | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | useHeldKeys uses its own window for blur and Node checks instead of the target's, so a key target in another window can leave a key lit after focus leaves, or clear held keys when focus moves inside the target | packages/ui/src/components/Keycaps/useHeldKeys.ts:40 (useHeldKeys)                 |     1 |     5 | medium   |
| D2  | Converting a chord to legends drops distinct modifiers that share the same custom legend                                                                                                                          | packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:20 (keyLegendsFromChord) |     2 |     4 | low      |
| D3  | Converting a chord to legends loses the literal space key                                                                                                                                                         | packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:13 (keyLegendsFromChord) |     2 |     3 | medium   |
| D4  | A fixed key mounted in a hidden panel can stay unfitted after the panel is revealed                                                                                                                               | packages/ui/src/components/Keycaps/legendMeasure.ts:51 (readRoom)                  |     2 |     1 | medium   |
| D5  | Keycaps join generic fit scopes when they are outside a KeyBank                                                                                                                                                   | packages/ui/src/components/Keycaps/useLegendFit.ts:34 (useLegendFit)               |     2 |     4 | medium   |
| D6  | Changing a fixed key's font through its documented styling props leaves its legend fit stale                                                                                                                      | packages/ui/src/components/Keycaps/useLegendFit.ts:42 (useLegendFit)               |     2 |     3 | medium   |
| D7  | Single-line legends can wrap even when wrapping is disabled                                                                                                                                                       | packages/ui/src/components/Keycaps/Keycaps.module.css:80 (.key)                    |     2 |     2 | medium   |
| D8  | Wide keys silently grow past an explicit narrow width                                                                                                                                                             | packages/ui/src/components/Keycaps/Keycaps.module.css:156 (.key[data-kind='wide']) |     2 |     1 | medium   |
| D9  | A key already held when tracking starts never lights during auto-repeat                                                                                                                                           | packages/ui/src/components/Keycaps/useHeldKeys.ts:17 (useHeldKeys)                 |     2 |     2 | low      |
| D10 | Placing a full keyboard removes intentional leading space                                                                                                                                                         | packages/ui/src/components/Keycaps/keyboardLayout.ts:152 (placeKeys)               |     2 |     4 | low      |
| D11 | Customized modifier legends lose their separator and ordering semantics in a key sequence                                                                                                                         | packages/ui/src/components/Keycaps/Keycaps.tsx:50 (KeySequence)                    |     3 |     3 | medium   |
| D12 | Decomposed letters stay lowercase in Apple-style key legends                                                                                                                                                      | packages/ui/src/components/Keycaps/keyGlyph.ts:7 (keyGlyph)                        |     3 |     2 | low      |
| D13 | A line break after a chord separator turns a modifier into a literal key label                                                                                                                                    | packages/ui/src/components/Keycaps/keyLegendsFromChord.ts:15 (keyLegendsFromChord) |     3 |     1 | low      |
| D14 | The modifier story's relabel cannot show Win or Super because it keeps the Command glyph                                                                                                                          | packages/ui/src/components/Keycaps/keycapLegends.story.ts:6 (relabel)              |     3 |     1 | low      |
| D15 | Releasing one of two held Command keys clears other keys that are still held                                                                                                                                      | packages/ui/src/components/Keycaps/useHeldKeys.ts:28 (useHeldKeys)                 |     3 |     1 | low      |
| D16 | An inner bank holding only wrapped and loose keys inherits the outer bank's shrink                                                                                                                                | packages/ui/src/components/Keycaps/Keycaps.module.css:104 (key)                    |     3 |     2 | low      |
| D17 | A key whose icon fits at full size can still shrink its whole bank                                                                                                                                                | packages/ui/src/components/Keycaps/legendMeasure.ts:50 (readRoom)                  |     3 |     1 | medium   |
| D18 | Formatted shortcut leaders split a label that contains the printed separator into separate keys                                                                                                                   | packages/ui/src/components/Keycaps/ShortcutKeys.tsx:18 (partsFromLegend)           |     4 |     1 | low      |
| D19 | A symbol keycap renders blank when the icon table is absent                                                                                                                                                       | packages/ui/src/components/Keycaps/Keycap.tsx:77 (KeyCap)                          |     4 |     1 | medium   |
| D20 | The legend fit calculation scales letter spacing that CSS keeps fixed, so the computed fit is wrong                                                                                                               | packages/ui/src/components/Keycaps/legendMeasure.ts:65 (fitForms)                  |     4 |     1 | low      |
| D21 | A key sequence whose final shortcut is empty drops its keymap path                                                                                                                                                | packages/ui/src/components/Keycaps/Keycaps.tsx:44 (KeySequence)                    |     5 |     1 | low      |
| D22 | A hidden key in a bank still counts in the bank's fit, so its visible peers keep shrinking                                                                                                                        | packages/ui/src/components/Keycaps/legendMeasure.ts:51 (readRoom)                  |     5 |     1 | medium   |
| D23 | Bank measurement subtracts border room from a height that already excludes the border, so the room it computes is too small                                                                                       | packages/ui/src/components/Keycaps/legendMeasure.ts:50 (readRoom)                  |     5 |     1 | medium   |
| D24 | A small rise in the fitted scale is ignored even when it changes whether a legend fits, so the chosen spelling is stale                                                                                           | packages/ui/src/components/Keycaps/legendFit.ts:46 (pickSpelling)                  |     5 |     1 | low      |
| D25 | If something stops the key-up event from propagating, the key stays lit until the window blurs                                                                                                                    | packages/ui/src/components/Keycaps/useHeldKeys.ts:39 (useHeldKeys)                 |     5 |     1 | medium   |
| D26 | An explicit two-line legend collapses to one line on a fluid bank key                                                                                                                                             | packages/ui/src/components/Keycaps/useLegendFit.ts:45 (useLegendFit)               |     5 |     1 | low      |
