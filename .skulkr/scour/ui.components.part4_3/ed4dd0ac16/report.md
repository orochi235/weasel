# ui.components.part4_3: saturation

Repeated blind reviews of the area `ui.components.part4_3` (16 files, 937 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D12 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report ui.components.part4_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       11 |  11 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.20 |    $0.02 |     2.1 |
|   3 | codex  |       11 |   5 |       17 |  11 |   6 |       23.7 |    6.7 |    30.9% | $0.22 |    $0.03 |     2.1 |
|   4 | codex  |       13 |   4 |       21 |  11 |   5 |       30.1 |    9.1 |    23.4% | $0.24 |    $0.03 |     2.1 |
|   5 | codex  |       11 |   3 |       24 |  12 |   5 |       35.5 |   11.5 |    21.1% | $0.23 |    $0.04 |     2.2 |
|   6 | codex  |        9 |   0 |       24 |  10 |   4 |       34.4 |   10.4 |    15.4% | $0.21 |    $0.05 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         6 |       24 |        6.0 |   10.4 |    15.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Releasing a native range thumb at its starting value ends the preview without a commit or cancel callback. | packages/ui/src/components/InlineRange/useRangeEdit.ts:46                    |     1 |     2 | medium   |
| D2  | An asterisk in a link destination closes the surrounding emphasis.                                         | packages/ui/src/components/InlineMarkdown/parseInline.ts:30 (parseInline)    |     2 |     4 | medium   |
| D3  | A canceled drag can commit when the native change arrives after pointerup.                                 | packages/ui/src/components/InlineRange/useRangeEdit.ts:78 (onRelease)        |     2 |     3 | medium   |
| D4  | A second pointer can end a range drag started by another pointer.                                          | packages/ui/src/components/InlineRange/useRangeEdit.ts:92 (onPress)          |     2 |     5 | medium   |
| D5  | Lost pointer capture leaves a range edit open.                                                             | packages/ui/src/components/InlineRange/useRangeEdit.ts:108 (useRangeEdit)    |     2 |     1 | low      |
| D6  | A right-to-left range paints its fill and marks at left-to-right positions.                                | packages/ui/src/components/InlineRange/InlineRange.tsx:27 (marksStyle)       |     2 |     5 | medium   |
| D7  | An invalid native step string can snap the painted fill to a different grid than the native range.         | packages/ui/src/components/InlineRange/InlineRange.tsx:44 (thumbValue)       |     2 |     3 | low      |
| D8  | Blurring a range during a drag can split one drag into two commits.                                        | packages/ui/src/components/InlineRange/useRangeEdit.ts:104 (onBlur)          |     2 |     4 | medium   |
| D9  | Range drag listeners attach to the wrong document for an iframe portal.                                    | packages/ui/src/components/InlineRange/useRangeEdit.ts:92 (onPress)          |     2 |     3 | medium   |
| D10 | An Input adornment can become the label target of the enclosing Field.                                     | packages/ui/src/components/Input/Input.tsx:82 (Input)                        |     2 |     1 | low      |
| D11 | Jog stories switch to Pause without advancing.                                                             | packages/ui/src/components/Jog/Jog.stories.tsx:15 (useLive)                  |     2 |     1 | medium   |
| D12 | Live Jog stories ignore updates to the index and playing args.                                             | packages/ui/src/components/Jog/Jog.stories.tsx:17 (useLive)                  |     2 |     5 | low      |
| D13 | A range can commit a drag that returns to its displayed starting value.                                    | packages/ui/src/components/InlineRange/InlineRange.tsx:90 (InlineRange)      |     3 |     3 | medium   |
| D14 | Changing a forwarded ref cancels an active drag while the range stays mounted.                             | packages/ui/src/components/InlineRange/InlineRange.tsx:91 (InlineRange)      |     3 |     3 | medium   |
| D15 | Clicking inside the visible Input frame can fail to focus the text field.                                  | packages/ui/src/components/Input/Input.tsx:81 (Input)                        |     3 |     2 | medium   |
| D16 | Input frame styles also apply to inputs nested inside adornments.                                          | packages/ui/src/components/Input/Input.module.css:8 (.frame input)           |     3 |     1 | low      |
| D17 | An empty caption takes up space that the Jog scrubber could use.                                           | packages/ui/src/components/Jog/Jog.tsx:152 (jogParts)                        |     3 |     1 | low      |
| D18 | A null adornment leaves an empty gap inside Input.                                                         | packages/ui/src/components/Input/Input.tsx:82 (Input)                        |     4 |     1 | low      |
| D19 | A long Jog caption shrinks the scrubber and shifts the readout.                                            | packages/ui/src/components/Jog/Jog.module.css:24 (.caption)                  |     4 |     1 | medium   |
| D20 | Passing defaultValue to InlineRange produces a React warning.                                              | packages/ui/src/components/InlineRange/InlineRange.tsx:12 (InlineRangeProps) |     4 |     2 | low      |
| D21 | Many unclosed keyboard shortcut tags make inline parsing quadratic.                                        | packages/ui/src/components/InlineMarkdown/parseInline.ts:30 (parseInline)    |     4 |     1 | low      |
| D22 | The painted fill snaps to a step grid when the native range treats uppercase ANY as allowing any step.     | packages/ui/src/components/InlineRange/InlineRange.tsx:46 (thumbValue)       |     5 |     2 | low      |
| D23 | Strong text loses nested emphasis when the emphasis comes at the end.                                      | packages/ui/src/components/InlineMarkdown/parseInline.ts:40 (parseInline)    |     5 |     1 | medium   |
| D24 | A held range still calls native pointer and keyboard handlers.                                             | packages/ui/src/components/InlineRange/InlineRange.tsx:94 (InlineRange)      |     5 |     1 | low      |
| D25 | A short curved Jog can stack all three transport buttons at one endpoint.                                  | packages/ui/src/components/Jog/JogAlong.tsx:42 (JogAlong)                    |     – |     0 | medium   |
| D26 | The bottom-rim Jog scrubber increases in the opposite direction to the row's reading order.                | packages/ui/src/components/Jog/JogAlong.tsx:83 (scrubStretch)                |     – |     0 | medium   |
| D27 | The curved Jog fails to preserve the minimum scrub length on short arcs.                                   | packages/ui/src/components/Jog/JogAlong.tsx:78 (scrubStretch)                |     – |     0 | medium   |
