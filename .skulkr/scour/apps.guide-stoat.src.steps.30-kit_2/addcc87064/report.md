# apps.guide-stoat.src.steps.30-kit_2: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.30-kit_2` (3 files, 960 lines) at the frozen commit
`addcc87064`, with no fixes between them, from `codex`, `carryover`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D15 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report apps.guide-stoat.src.steps.30-kit_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source    | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|-----------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex     |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.22 |    $0.04 |     1.5 |
|   2 | codex     |        6 |   3 |        8 |   5 |   3 |       10.1 |    2.1 |    20.7% | $0.46 |    $0.08 |     2.1 |
|   3 | codex     |        5 |   1 |        9 |   4 |   3 |       10.8 |    1.8 |    14.3% | $0.39 |    $0.12 |     1.5 |
|   4 | codex     |        6 |   1 |       10 |   5 |   0 |       17.5 |    7.5 |    19.5% | $0.34 |    $0.14 |     1.5 |
|   5 | codex     |        5 |   1 |       11 |   5 |   1 |       15.0 |    4.0 |    16.8% | $0.35 |    $0.16 |     1.3 |
|   6 | carryover |        1 |   1 |       12 |   6 |   1 |       18.3 |    6.3 |    20.1% | $0.16 |    $0.16 |     0.1 |
|   7 | codex     |        4 |   4 |       16 |  10 |   1 |       35.3 |   19.3 |    30.2% | $0.44 |    $0.15 |     2.9 |
|   8 | codex     |        3 |   1 |       17 |   9 |   3 |       28.8 |   11.8 |    23.5% | $0.48 |    $0.17 |     2.7 |
|   9 | codex     |        4 |   1 |       18 |   9 |   2 |       36.0 |   18.0 |    21.9% | $0.50 |    $0.18 |     2.8 |
|  10 | codex     |        4 |   2 |       20 |  10 |   3 |       35.0 |   15.0 |    21.8% | $0.51 |    $0.19 |     2.5 |
|  11 | codex     |        6 |   5 |       25 |  14 |   4 |       47.3 |   22.3 |    27.0% | $0.47 |    $0.17 |     2.8 |
|  12 | codex     |        3 |   1 |       26 |  15 |   3 |       60.4 |   34.4 |    27.8% | $0.45 |    $0.18 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over              | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| carryover         | Chao2     |         1 |        1 |          – |      – |        – |       – |
| codex             | Chao2     |         6 |       14 |       30.9 |   16.9 |    34.4% |       – |
| all sources       | Chao2     |        12 |       26 |       12.0 |   34.4 |    27.8% |       – |
| codex × carryover | Chapman   |         – |       26 |       51.0 |   25.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                    | first | codex | carryover | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------|------:|------:|----------:|----------|
| D1  | The overview bypasses the minimum resize size                                                                                                         | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:245 (StoatEditor)            |     1 |     5 |         0 | medium   |
| D2  | Hiding a page leaves its paper and caption visible                                                                                                    | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:103 (StoatEditor)            |     1 |     5 |         0 | medium   |
| D3  | Connection drags snap to hidden boxes                                                                                                                 | apps/guide-stoat/src/steps/30-kit/centers.ts:17 (BOX_CENTERS.collect)    |     1 |     4 |         0 | medium   |
| D4  | A modified click on a connection handle falls through the claimed press                                                                               | apps/guide-stoat/src/steps/30-kit/connect.ts:116 (connectContribution)   |     1 |     3 |         0 | low      |
| D5  | A clean Paste leaves the previous omission message on screen                                                                                          | apps/guide-stoat/src/steps/30-kit/clipboard.ts:38 (useStoatClipboard)    |     1 |     2 |         0 | low      |
| D6  | Add box stays enabled when the lane is locked                                                                                                         | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:143 (StoatEditor)            |     2 |     1 |         0 | medium   |
| D7  | Recolor attempts to edit locked boxes                                                                                                                 | apps/guide-stoat/src/steps/30-kit/commands.ts:93 (commandsOf)            |     2 |     1 |         0 | medium   |
| D8  | Resizing an opening box leaves its label centered in the old bounds                                                                                   | apps/guide-stoat/src/steps/30-kit/document.ts:42 (label)                 |     2 |     3 |         0 | medium   |
| D9  | A non-box hit can block a connection to a box underneath                                                                                              | apps/guide-stoat/src/steps/30-kit/connect.ts:58 (boxAt)                  |     3 |     1 |         0 | medium   |
| D10 | The paste status attributes all omissions to the first reason                                                                                         | apps/guide-stoat/src/steps/30-kit/clipboard.ts:19 (omissionNote)         |     4 |     1 |         0 | low      |
| D11 | Setting zoom to 100% jumps away from the current page                                                                                                 | apps/guide-stoat/src/steps/30-kit/commands.ts:76 (commandsOf)            |     5 |     1 |         0 | medium   |
| D12 | A connection dropped on a touching or overlapping box writes a link that has no line, so the document gains an undrawn, unpickable, unselectable link | apps/guide-stoat/src/steps/30-kit/connect.ts:88 (connect action's onEnd) |     6 |     0 |         1 | medium   |
| D13 | Fit page and Next page can navigate to hidden pages                                                                                                   | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:163 (StoatEditor)            |     7 |     2 |         0 | medium   |
| D14 | The main camera strands content beyond the page margins                                                                                               | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:105 (StoatEditor)            |     7 |     2 |         0 | medium   |
| D15 | Adding ordinary pages makes the overview crop the page run                                                                                            | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:167 (StoatEditor)            |     7 |     5 |         0 | medium   |
| D16 | A connection can commit after its source box is removed                                                                                               | apps/guide-stoat/src/steps/30-kit/connect.ts:88 (connectAction)          |     7 |     3 |         0 | low      |
| D17 | Ruler guides are missing from overview rendering and snapping                                                                                         | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:253 (StoatEditor)            |     8 |     1 |         0 | low      |
| D18 | Opening a saved document carries over the previous document's guides                                                                                  | apps/guide-stoat/src/steps/30-kit/Stoat.tsx:163 (StoatEditor)            |     9 |     1 |         0 | medium   |
| D19 | Shift leaves the connection drag unconstrained                                                                                                        | apps/guide-stoat/src/steps/30-kit/connect.ts:69 (connectAction)          |    10 |     3 |         0 | low      |
| D20 | Releasing a connection drag over the sidebar can connect to a box outside the main canvas                                                             | apps/guide-stoat/src/steps/30-kit/connect.ts:86 (connectAction)          |    10 |     1 |         0 | medium   |
| D21 | The command palette offers a connection command that does nothing                                                                                     | apps/guide-stoat/src/steps/30-kit/connect.ts:102 (grabHandleAction)      |    11 |     1 |         0 | low      |
| D22 | An in-flight connection can attach to a replacement box                                                                                               | apps/guide-stoat/src/steps/30-kit/connect.ts:88 (connectAction.start)    |    11 |     1 |         0 | medium   |
| D23 | A connection preview stays at the source's old center when the source moves mid-drag                                                                  | apps/guide-stoat/src/steps/30-kit/connect.ts:82 (connectAction.start)    |    11 |     1 |         0 | low      |
| D24 | A ruler guide can make a connection released over a box disappear                                                                                     | apps/guide-stoat/src/steps/30-kit/connect.ts:87 (connectAction.start)    |    11 |     1 |         0 | medium   |
| D25 | Dropping a connection on its source can link a box covered by the source                                                                              | apps/guide-stoat/src/steps/30-kit/connect.ts:59 (connectAction.start)    |    11 |     1 |         0 | low      |
| D26 | A connection can commit after its source becomes locked mid-drag                                                                                      | apps/guide-stoat/src/steps/30-kit/connect.ts:83 (connectAction.onEnd)    |    12 |     1 |         0 | low      |
