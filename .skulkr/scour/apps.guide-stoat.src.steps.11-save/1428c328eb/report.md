# apps.guide-stoat.src.steps.11-save: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.11-save` (13 files, 864 lines) at the frozen commit
`1428c328eb`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.19). The next defect should cost about $0.11. `skulkr scour report apps.guide-stoat.src.steps.11-save` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       12 |  12 |       12 |  12 |   0 |          – |      – |        – | $0.21 |    $0.02 |     1.4 |
|   2 | codex  |        9 |   0 |       12 |   2 |  10 |       12.1 |    0.1 |     0.8% | $0.49 |    $0.06 |     1.8 |
|   3 | codex  |       10 |   0 |       12 |   1 |   2 |       12.2 |    0.2 |     1.0% | $0.46 |    $0.10 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       12 |       12.2 |    0.2 |     1.0% |       – |
| all sources | Chao2     |         3 |       12 |        3.0 |    0.2 |     1.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                     | where                                                                 | first | codex | severity |
|-----|----------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | Deleting an added box can make the next box overlap an occupied slot       | apps/guide-stoat/src/steps/11-save/edits.ts:30 (addBox)               |     1 |     3 | medium   |
| D2  | The Start color slider reports blue for fills outside its palette          | apps/guide-stoat/src/steps/11-save/Stoat.tsx:193 (StoatEditor)        |     1 |     3 | medium   |
| D3  | Start's color control remains enabled after Start is deleted               | apps/guide-stoat/src/steps/11-save/Stoat.tsx:190 (StoatEditor)        |     1 |     3 | low      |
| D4  | Duplicating opening boxes can disable Add box while the whole row is empty | apps/guide-stoat/src/steps/11-save/edits.ts:24 (addedBoxesOf)         |     1 |     2 | medium   |
| D5  | Locking the boxes layer leaves Add box enabled                             | apps/guide-stoat/src/steps/11-save/Stoat.tsx:138 (StoatEditor)        |     1 |     3 | medium   |
| D6  | Moving or turning a locked group invokes a forbidden pose edit             | apps/guide-stoat/src/steps/11-save/commands.ts:35 (commandsOf)        |     1 |     3 | medium   |
| D7  | The Start color slider attempts to recolor a locked box                    | apps/guide-stoat/src/steps/11-save/Stoat.tsx:194 (StoatEditor)        |     1 |     3 | medium   |
| D8  | Recolor attempts to write locked boxes                                     | apps/guide-stoat/src/steps/11-save/edits.ts:47 (recolor)              |     1 |     3 | medium   |
| D9  | One Alt-click in Paint order creates multiple undo steps                   | apps/guide-stoat/src/steps/11-save/TreePanel.tsx:43 (TreePanel)       |     1 |     2 | medium   |
| D10 | A history restore error reports a failed open after replacing the document | apps/guide-stoat/src/steps/11-save/file.ts:24 (openFromFile)          |     1 |     3 | medium   |
| D11 | History keeps showing the previous document's last step after Open         | apps/guide-stoat/src/steps/11-save/HistoryPanel.tsx:15 (HistoryPanel) |     1 |     1 | low      |
| D12 | Boxes at depth four lose all indentation                                   | apps/guide-stoat/src/steps/11-save/Stoat.css:85 (.stoat-list)         |     1 |     3 | low      |
