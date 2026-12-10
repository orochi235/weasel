# apps.draw.src.pages: saturation

Repeated blind reviews of the area `apps.draw.src.pages` (16 files, 837 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.33. `skulkr scour report apps.draw.src.pages` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        5 |   5 |        5 |   5 |   0 |          – |      – |        – | $0.85 |    $0.17 |     1.3 |
|   2 | claude |        2 |   2 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.45 |    $0.19 |     1.0 |
|   3 | claude |        3 |   0 |        7 |   4 |   2 |        9.7 |    2.7 |    24.2% | $0.46 |    $0.25 |     1.1 |
|   4 | claude |        3 |   1 |        8 |   4 |   2 |       11.0 |    3.0 |    21.4% | $0.50 |    $0.28 |     1.3 |
|   5 | claude |        5 |   1 |        9 |   3 |   3 |       10.2 |    1.2 |    10.5% | $0.50 |    $0.31 |     1.3 |
|   6 | codex  |        1 |   0 |       10 |   4 |   3 |       12.2 |    2.2 |    15.4% | $0.22 |    $0.30 |     0.1 |
|   7 | codex  |        1 |   0 |       10 |   4 |   3 |       12.3 |    2.3 |    15.2% | $0.22 |    $0.32 |     0.1 |
|   8 | codex  |        1 |   1 |       11 |   5 |   3 |       14.6 |    3.6 |    19.4% | $0.15 |    $0.31 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |         9 |       11 |        8.0 |    8.0 |    42.1% |       – |
| claude × codex | Chapman   |         – |       11 |       19.0 |    8.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                          | where                                                                         | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Session migration deletes the old scene's IndexedDB history and metadata records before writing the replacement scene, so a rejected write leaves the old scene without its history or filename | apps/draw/src/openSession.ts:60                                               |     6 |      0 |     1 | medium   |
| D2  | Opacity HUD shows "Opacity 0%" while it fades out instead of the last value                                                                                                                     | apps/draw/src/opacityScrub/OpacityHud.tsx:13 (OpacityHud)                     |     1 |      4 |     1 | low      |
| D3  | Each wheel event steps opacity a fixed 5% whatever its delta, so a trackpad swipe drives it to 0 or 100                                                                                         | apps/draw/src/opacityScrub/useOpacityScrub.ts:140 (nudge run)                 |     1 |      2 |     0 | medium   |
| D4  | A throw while moving the localStorage session leaves the IndexedDB records open and never closes them                                                                                           | apps/draw/src/openSession.ts:21 (open)                                        |     1 |      3 |     0 | low      |
| D5  | A localStorage session with no scene entry is moved with the undo history as its primary scene                                                                                                  | apps/draw/src/openSession.ts:59 (moveFromLocalStorage)                        |     1 |      3 |     0 | low      |
| D6  | Setting a drawing aside overwrites the drawing set aside before it                                                                                                                              | apps/draw/src/openSession.ts:85 (setAside)                                    |     1 |      1 |     0 | low      |
| D7  | Opacity scrub does nothing on a selected group, because only nodes with their own fill or stroke get snapshotted                                                                                | apps/draw/src/opacityScrub/useOpacityScrub.ts:66 (readSnapshot / snapshotsOf) |     2 |      2 |     0 | medium   |
| D8  | A session's undo stack or document left in localStorage without its scene is never moved and stays there forever                                                                                | apps/draw/src/openSession.ts:51 (moveFromLocalStorage)                        |     2 |      2 |     0 | low      |
| D9  | A stroke with only markers counts as fully opaque, so the scrub starts from the wrong base and the selection can't be brightened                                                                | apps/draw/src/opacityScrub/computeScrubbedPaints.ts:15 (brightestAlphaOf)     |     4 |      1 |     0 | low      |
| D10 | Moving a newer localStorage scene into an IndexedDB store that holds no scene keeps that store's stale history and document records beside it                                                   | apps/draw/src/openSession.ts:62 (moveFromLocalStorage)                        |     5 |      1 |     0 | low      |
| D11 | A slow SVG Open read resumes after a later Open or New and replaces that newer document, its filename and view                                                                                  | apps/draw/src/openSvg.ts (pickAndRead / openSvgFile)                          |     8 |      0 |     1 | medium   |
