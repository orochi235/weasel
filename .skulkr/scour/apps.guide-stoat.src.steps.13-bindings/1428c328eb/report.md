# apps.guide-stoat.src.steps.13-bindings: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.13-bindings` (15 files, 1049 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.48). The next defect should cost about $0.10. `skulkr scour report apps.guide-stoat.src.steps.13-bindings` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.14 |    $0.02 |     0.9 |
|   2 | codex  |        9 |   5 |       11 |   7 |   4 |       14.1 |    3.1 |    21.8% | $0.46 |    $0.05 |     1.6 |
|   3 | codex  |       12 |   2 |       13 |   3 |   6 |       13.5 |    0.5 |     3.7% | $0.55 |    $0.09 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       13 |       13.5 |    0.5 |     3.7% |       – |
| all sources | Chao2     |         3 |       13 |        3.0 |    0.5 |     3.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                  | where                                                                     | first | codex | severity |
|-----|-------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Deleting a middle box makes Add box reuse an occupied slot              | apps/guide-stoat/src/steps/13-bindings/edits.ts:30 (addBox)               |     1 |     3 | medium   |
| D2  | The Start color slider reports blue for the gradient                    | apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:187 (StoatEditor)        |     1 |     3 | medium   |
| D3  | Deeply grouped boxes lose their list indentation                        | apps/guide-stoat/src/steps/13-bindings/Stoat.css:85                       |     1 |     2 | low      |
| D4  | Duplicating opening boxes consumes the Add box row's capacity           | apps/guide-stoat/src/steps/13-bindings/edits.ts:25 (addedBoxesOf)         |     1 |     2 | medium   |
| D5  | Open reports failure after replacing the current scene                  | apps/guide-stoat/src/steps/13-bindings/file.ts:24 (openFromFile)          |     1 |     3 | medium   |
| D6  | The Start color slider stays enabled after deleting Start               | apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:184 (StoatEditor)        |     1 |     3 | low      |
| D7  | Short windows collapse the dispatch log to zero height                  | apps/guide-stoat/src/steps/13-bindings/Stoat.css:99 (.stoat-dispatches)   |     2 |     1 | medium   |
| D8  | Move group and Turn group remain enabled after locking the group        | apps/guide-stoat/src/steps/13-bindings/commands.ts:35 (commandsOf)        |     2 |     2 | medium   |
| D9  | Start's color control invokes a forbidden edit when Start is locked     | apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:188 (StoatEditor)        |     2 |     2 | medium   |
| D10 | Recolor changes the fill of locked boxes                                | apps/guide-stoat/src/steps/13-bindings/edits.ts:47 (recolor)              |     2 |     2 | medium   |
| D11 | Add box remains enabled when the boxes layer is locked                  | apps/guide-stoat/src/steps/13-bindings/Stoat.tsx:132 (StoatEditor)        |     2 |     2 | medium   |
| D12 | Open trusts the generic document schema as Stoat node data              | apps/guide-stoat/src/steps/13-bindings/file.ts:23 (openFromFile)          |     3 |     1 | medium   |
| D13 | The history panel carries the previous document's last step across Open | apps/guide-stoat/src/steps/13-bindings/HistoryPanel.tsx:15 (HistoryPanel) |     3 |     1 | low      |
