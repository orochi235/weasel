# apps.guide-stoat.src.steps.27-clipboard_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.27-clipboard_2` (23 files, 1202 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.55, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.25). The next defect should cost about $0.27. `skulkr scour report apps.guide-stoat.src.steps.27-clipboard_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.22 |    $0.04 |     1.3 |
|   2 | codex  |        6 |   2 |        8 |   4 |   4 |        9.0 |    1.0 |    11.1% | $0.37 |    $0.07 |     1.5 |
|   3 | codex  |        9 |   3 |       11 |   4 |   4 |       12.3 |    1.3 |     9.5% | $0.46 |    $0.10 |     2.0 |
|   4 | codex  |        6 |   0 |       11 |   2 |   5 |       11.3 |    0.3 |     2.8% | $0.35 |    $0.13 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       11 |       11.3 |    0.3 |     2.8% |       – |
| all sources | Chao2     |         4 |       11 |        4.0 |    0.3 |     2.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                      | where                                                                        | first | codex | severity |
|-----|-----------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Recolor attempts to write locked boxes                                      | apps/guide-stoat/src/steps/27-clipboard/edits.ts:60 (recolor)                |     1 |     4 | medium   |
| D2  | Add box remains enabled for a locked lane                                   | apps/guide-stoat/src/steps/27-clipboard/edits.ts:35 (canAddBox)              |     1 |     4 | medium   |
| D3  | The 100% command jumps back to the document origin                          | apps/guide-stoat/src/steps/27-clipboard/commands.ts:76 (commandsOf)          |     1 |     2 | medium   |
| D4  | Overlapping boxes reverse the link's arrow                                  | apps/guide-stoat/src/steps/27-clipboard/link.ts:34 (endsOf)                  |     1 |     4 | medium   |
| D5  | Removing a lane box can duplicate the next box's label                      | apps/guide-stoat/src/steps/27-clipboard/edits.ts:43 (addBox)                 |     1 |     2 | low      |
| D6  | Modified clicks on connection handles are claimed without a handler         | apps/guide-stoat/src/steps/27-clipboard/connect.ts:116 (connectContribution) |     1 |     2 | low      |
| D7  | The Start color slider attempts to update a locked box                      | apps/guide-stoat/src/steps/27-clipboard/edits.ts:81 (setBoxColor)            |     2 |     2 | medium   |
| D8  | Resizing an opening box leaves its label centered in the original rectangle | apps/guide-stoat/src/steps/27-clipboard/document.ts:42 (label)               |     2 |     3 | medium   |
| D9  | Duplicate can put a fifth box in the lane                                   | apps/guide-stoat/src/steps/27-clipboard/lane.ts:8 (LANE_LAYOUT)              |     3 |     1 | medium   |
| D10 | Start's color slider reports blue for a gradient                            | apps/guide-stoat/src/steps/27-clipboard/edits.ts:72 (colorIndexOf)           |     3 |     1 | low      |
| D11 | An earlier Open can overwrite a later Open                                  | apps/guide-stoat/src/steps/27-clipboard/file.ts:30 (openFromFile)            |     3 |     2 | medium   |
