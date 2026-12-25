# ui.components.part8_1: saturation

Repeated blind reviews of the area `ui.components.part8_1` (5 files, 343 lines) at the frozen commit
`ad06a0cea5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D16 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr scour report ui.components.part8_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.25 |    $0.06 |     0.8 |
|   2 | codex  |        5 |   3 |        7 |   5 |   2 |       10.1 |    3.1 |    30.9% | $0.30 |    $0.08 |     1.0 |
|   3 | codex  |        4 |   0 |        7 |   2 |   4 |        7.3 |    0.3 |     5.1% | $0.24 |    $0.11 |     0.7 |
|   4 | codex  |        5 |   1 |        8 |   3 |   1 |        9.1 |    1.1 |    13.6% | $0.26 |    $0.13 |     1.0 |
|   5 | codex  |        5 |   1 |        9 |   3 |   1 |       10.2 |    1.2 |    11.2% | $0.29 |    $0.15 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        10 |        9 |       10.3 |    1.4 |    12.1% |       – |
| all sources | Chao2     |        10 |        9 |        5.0 |    1.4 |    12.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                  | where                                                                                                             | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | An open span's label is cut short of the strip's end, and vanishes entirely while the span is narrower than its padding                                 | packages/ui/src/components/SpanStrip/SpanStrip.module.css:63 (`.segment[data-open] > .label`)                     |     – |     0 | medium   |
| D2  | A filled span with a NaN `fill` draws fully filled instead of empty                                                                                     | packages/ui/src/components/SpanStrip/SpanSegments.tsx:14 (place)                                                  |     – |     0 | low      |
| D3  | Playhead and seam lines are offset by their centering margin in a right-to-left page                                                                    | packages/ui/src/components/SpanStrip/SpanStrip.module.css:91 (.seam), :102 (.playhead), :150 (.stackHead::before) |     – |     0 | low      |
| D4  | Stacked strips overlap the neighbor's border by half a pixel instead of one, so the shared line draws doubled                                           | packages/ui/src/components/SpanStrip/SpanStrip.module.css:137 (.row + .row > .strip)                              |     – |     0 | low      |
| D5  | Caller-supplied span content mounts twice when the played layer is shown, so effects or data loading can run twice and fixed DOM IDs can be duplicated. | packages/ui/src/components/SpanStrip/SpanSegments.tsx:28 and :48                                                  |     – |     0 | medium   |
| D6  | Short spans paint wider than their duration                                                                                                             | packages/ui/src/components/SpanStrip/SpanStrip.module.css:37 (.segment)                                           |     – |     0 | medium   |
| D7  | SpanStrip end seams disappear before reaching the end                                                                                                   | packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)                                                 |     – |     0 | low      |
| D8  | SpanStrip can choose nearly invisible text on a played fill                                                                                             | packages/ui/src/components/SpanStrip/SpanStrip.module.css:82 (.played > .segment)                                 |     – |     0 | low      |
| D9  | The seekable SpanStrip story ignores changes to its at argument                                                                                         | packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:60 (Seeking)                                           |     – |     0 | low      |
| D10 | A long stack lead can collapse the entire timeline column                                                                                               | packages/ui/src/components/SpanStrip/SpanStrip.module.css:118 (.stack)                                            |     – |     0 | medium   |
| D11 | Repeated SpanStrip IDs can transfer custom content state to a different span.                                                                           | packages/ui/src/components/SpanStrip/SpanSegments.tsx:35 (spanKeys)                                               |     – |     0 | medium   |
| D12 | A narrow open span's label extends toward the wrong end of the strip in RTL.                                                                            | packages/ui/src/components/SpanStrip/SpanStrip.module.css:64 (.segment[data-open] > .label)                       |     – |     0 | medium   |
| D13 | The Failed SpanStrip story renders the failed stage fully filled.                                                                                       | packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:24 (Failed)                                            |     – |     0 | low      |
| D14 | A zero-duration final span can paint its label across an empty track                                                                                    | packages/ui/src/components/SpanStrip/SpanStrip.module.css:63 (.segment[data-open])                                |     1 |     3 | medium   |
| D15 | An earlier span's fill hides a later overlapping span                                                                                                   | packages/ui/src/components/SpanStrip/SpanSegments.tsx:44 (SpanPlayed)                                             |     1 |     3 | medium   |
| D16 | A span ending at the window's start leaves a dotted seam line inside the window                                                                         | packages/ui/src/components/SpanStrip/SpanMarks.tsx:18 (SpanSeams)                                                 |     1 |     5 | low      |
| D17 | Stripe labels use a different height from their segments in stacked strips                                                                              | packages/ui/src/components/SpanStrip/SpanStrip.module.css:42 (.segment)                                           |     1 |     4 | low      |
| D18 | Keyboard focus can scroll the time window away from its declared bounds                                                                                 | packages/ui/src/components/SpanStrip/SpanStrip.module.css:12 (.strip)                                             |     2 |     1 | medium   |
| D19 | The played overlay hides focus feedback on the real control                                                                                             | packages/ui/src/components/SpanStrip/SpanSegments.tsx:47 (SpanPlayed)                                             |     2 |     2 | medium   |
| D20 | Playheads lose their height in vertical writing modes                                                                                                   | packages/ui/src/components/SpanStrip/SpanStrip.module.css:112 (.playhead)                                         |     2 |     3 | low      |
| D21 | The Failed SpanStrip story uses the playhead to hide part of the whole run                                                                              | packages/ui/src/components/SpanStrip/SpanStrip.stories.tsx:26 (Failed)                                            |     4 |     1 | low      |
| D22 | A span that starts before the window can lose its entire label                                                                                          | packages/ui/src/components/SpanStrip/SpanStrip.module.css:69 (open label)                                         |     5 |     1 | medium   |
