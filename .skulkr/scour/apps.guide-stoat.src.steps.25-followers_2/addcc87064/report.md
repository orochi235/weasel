# apps.guide-stoat.src.steps.25-followers_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.25-followers_2` (18 files, 1016 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.31. `skulkr scour report apps.guide-stoat.src.steps.25-followers_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        9 |   9 |        9 |   9 |   0 |          – |      – |        – | $0.25 |    $0.03 |     1.6 |
|   2 | codex  |        8 |   2 |       11 |   5 |   6 |       12.0 |    1.0 |     8.7% | $0.36 |    $0.06 |     1.4 |
|   3 | codex  |        8 |   2 |       13 |   5 |   4 |       15.1 |    2.1 |    11.1% | $0.34 |    $0.07 |     1.5 |
|   4 | codex  |        8 |   1 |       14 |   5 |   3 |       17.1 |    3.1 |    10.8% | $0.37 |    $0.09 |     1.6 |
|   5 | codex  |        8 |   0 |       14 |   4 |   2 |       17.2 |    3.2 |     7.8% | $0.42 |    $0.12 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       17.2 |    3.2 |     7.8% |       – |
| all sources | Chao2     |         5 |       14 |        5.0 |    3.2 |     7.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                        | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A link reverses direction when its boxes partly overlap                                                     | apps/guide-stoat/src/steps/25-followers/link.ts:33 (endsOf)                  |     1 |     5 | medium   |
| D2  | Rounded corners leave connector endpoints visibly detached                                                  | apps/guide-stoat/src/steps/25-followers/link.ts:23 (edgeToward)              |     1 |     1 | low      |
| D3  | Deleting an earlier added box causes duplicate visible labels                                               | apps/guide-stoat/src/steps/25-followers/edits.ts:42 (addBox)                 |     1 |     4 | low      |
| D4  | Add box stays enabled for a locked lane and throws when invoked                                             | apps/guide-stoat/src/steps/25-followers/edits.ts:31 (canAddBox)              |     1 |     5 | medium   |
| D5  | A single locked box makes Recolor fail for the whole document                                               | apps/guide-stoat/src/steps/25-followers/edits.ts:59 (recolor)                |     1 |     5 | medium   |
| D6  | The Start color slider tries to repaint a locked Start                                                      | apps/guide-stoat/src/steps/25-followers/edits.ts:78 (setBoxColor)            |     1 |     5 | medium   |
| D7  | A hidden box remains a connection snap target                                                               | apps/guide-stoat/src/steps/25-followers/centers.ts:16 (BOX_CENTERS.collect)  |     1 |     3 | medium   |
| D8  | Resizing a box leaves its label centered on the old bounds                                                  | apps/guide-stoat/src/steps/25-followers/document.ts:40 (label)               |     1 |     3 | medium   |
| D9  | An earlier Open can overwrite a later Open                                                                  | apps/guide-stoat/src/steps/25-followers/commands.ts:60 (commandsOf)          |     1 |     3 | medium   |
| D10 | 100% jumps back to the origin from a later page                                                             | apps/guide-stoat/src/steps/25-followers/commands.ts:76 (commandsOf)          |     2 |     1 | medium   |
| D11 | Duplicating a box in a full lane exceeds the lane's four-box capacity                                       | apps/guide-stoat/src/steps/25-followers/lane.ts:7 (LANE_LAYOUT)              |     2 |     2 | medium   |
| D12 | Open accepts a different app's scene as a Stoat document                                                    | apps/guide-stoat/src/steps/25-followers/file.ts:29 (openFromFile)            |     3 |     2 | medium   |
| D13 | Connect requires a box to be the topmost hit among non-link nodes, so a box under another node is not found | apps/guide-stoat/src/steps/25-followers/connect.ts:62 (boxAt)                |     3 |     1 | low      |
| D14 | A modified click falls through the connection handle's bindings                                             | apps/guide-stoat/src/steps/25-followers/connect.ts:118 (connectContribution) |     4 |     1 | low      |
