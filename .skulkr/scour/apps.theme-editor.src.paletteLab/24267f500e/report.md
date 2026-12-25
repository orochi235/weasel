# apps.theme-editor.src.paletteLab: saturation

Repeated blind reviews of the area `apps.theme-editor.src.paletteLab` (9 files, 956 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report apps.theme-editor.src.paletteLab` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.14 |     0.1 |
|   3 | codex  |        7 |   7 |        8 |   8 |   0 |       26.7 |   18.7 |    87.5% | $0.33 |    $0.06 |     1.1 |
|   4 | codex  |        6 |   0 |        8 |   2 |   6 |        8.3 |    0.3 |     4.8% | $0.33 |    $0.10 |     1.0 |
|   5 | codex  |        9 |   4 |       12 |   5 |   3 |       15.3 |    3.3 |    16.7% | $0.31 |    $0.09 |     1.2 |
|   6 | codex  |        5 |   0 |       12 |   5 |   1 |       16.2 |    4.2 |    16.5% | $0.28 |    $0.12 |     1.0 |
|   7 | codex  |        6 |   4 |       16 |   9 |   1 |       31.4 |   15.4 |    24.8% | $0.33 |    $0.11 |     1.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       26.2 |   11.2 |    22.1% |       – |
| all sources | Chao2     |        21 |       16 |        7.0 |   17.1 |    25.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                     | where                                                         | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | Copy confirmation outlives the palette it confirms: "Copied" stays shown after the swatches change, so the clipboard holds a stale palette | apps/theme-editor/src/PalettePreview.tsx:92                   |     2 |     1 | low      |
| D2  | Narrow windows squeeze the palette preview out of the editor                                                                               | apps/theme-editor/src/PaletteLab.module.css:12 (.layout)      |     3 |     5 | medium   |
| D3  | Changing the hash within the same route skips canonicalization                                                                             | apps/theme-editor/src/App.tsx:16 (App)                        |     3 |     4 | low      |
| D4  | All anchor edits share one undo coalescing key                                                                                             | apps/theme-editor/src/PaletteLab.tsx:40 (PaletteLab)          |     3 |     4 | medium   |
| D5  | Canceling a color pick can change an anchor's numeric settings                                                                             | apps/theme-editor/src/AnchorList.tsx:44 (AnchorList)          |     3 |     3 | medium   |
| D6  | Recoloring an anchor bypasses the one-pin-per-color rule                                                                                   | apps/theme-editor/src/AnchorList.tsx:25 (AnchorList)          |     3 |     4 | medium   |
| D7  | Pin repair misses broken group-qualified references                                                                                        | apps/theme-editor/src/PinRepair.tsx:41 (named)                |     3 |     2 | low      |
| D8  | Pin repair hides the suspect markers for reference cycles                                                                                  | apps/theme-editor/src/PinRepair.tsx:82 (PinRepair)            |     3 |     4 | low      |
| D9  | Removing an earlier pin remounts every later pin's controls                                                                                | apps/theme-editor/src/AnchorList.tsx:41 (AnchorList)          |     5 |     1 | low      |
| D10 | The infeasible banner claims the preview is the closest attempt                                                                            | apps/theme-editor/src/PaletteLab.tsx:109 (PaletteLab)         |     5 |     1 | low      |
| D11 | Token copy failures produce no feedback                                                                                                    | apps/theme-editor/src/PalettePreview.tsx:167 (PalettePreview) |     5 |     1 | low      |
| D12 | Typing a repair can dismiss the field before the replacement is complete                                                                   | apps/theme-editor/src/PinRepair.tsx:64 (PinField)             |     5 |     1 | medium   |
| D13 | Canceled anchor recolors enter undo history                                                                                                | apps/theme-editor/src/AnchorList.tsx:44 (AnchorList)          |     7 |     1 | medium   |
| D14 | The over-capacity warning blames palette gates                                                                                             | apps/theme-editor/src/PaletteLab.tsx:109 (PaletteLab)         |     7 |     1 | low      |
| D15 | Pin repair highlights bystander pins that are not part of the problem                                                                      | apps/theme-editor/src/PinRepair.tsx:82 (PinRepair)            |     7 |     1 | low      |
| D16 | Pin repair writes number text as a string for a typed number alias                                                                         | apps/theme-editor/src/PinRepair.tsx:20 (edit)                 |     7 |     1 | low      |
