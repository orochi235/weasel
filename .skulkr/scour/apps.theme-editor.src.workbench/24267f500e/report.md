# apps.theme-editor.src.workbench: saturation

Repeated blind reviews of the area `apps.theme-editor.src.workbench` (9 files, 1156 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D6 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report apps.theme-editor.src.workbench` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.14 |     0.1 |
|   3 | codex  |       12 |  12 |       13 |  13 |   0 |       65.0 |   52.0 |    92.3% | $0.40 |    $0.04 |     1.7 |
|   4 | codex  |        9 |   4 |       17 |  12 |   5 |       27.8 |   10.8 |    42.7% | $0.38 |    $0.05 |     1.5 |
|   5 | codex  |        9 |   3 |       20 |  13 |   3 |       42.5 |   22.5 |    37.6% | $0.37 |    $0.06 |     1.5 |
|   6 | codex  |       16 |   6 |       26 |  14 |   7 |       37.7 |   11.7 |    24.8% | $0.41 |    $0.07 |     1.9 |
|   7 | codex  |       10 |   1 |       27 |  14 |   5 |       43.8 |   16.8 |    21.9% | $0.43 |    $0.08 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       26 |       39.5 |   13.5 |    19.5% |       – |
| all sources | Chao2     |        21 |       31 |        7.0 |   13.4 |    22.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                            | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|------:|------:|----------|
| D1  | A categorical ramp's plain `surface` gate is neither editable nor shown in the gates editor                | apps/theme-editor/src/layers/RampsLayer.tsx:118 (GatesEditor)    |     – |     0 | low      |
| D2  | Jump-to-token builds an unescaped attribute selector that throws on a token name containing `"` or `\`     | apps/theme-editor/src/TokenLayer.tsx:35 (TokenLayer effect)      |     – |     0 | low      |
| D3  | A reference field being edited closes mid-typing when the store normalizes the value that was set          | apps/theme-editor/src/TokenReference.tsx:32 (TokenReference)     |     – |     0 | low      |
| D4  | The app root never sets overflow: hidden, so the narrow workbench makes the whole document grow and scroll | apps/theme-editor/src/app.css:1 (html, body, #root)              |     – |     0 | low      |
| D5  | Invalid drafts skip persistence with no warning, so edits made while derivation fails are lost on reopen   | apps/theme-editor/src/ThemeWorkbench.tsx:163                     |     2 |     1 | low      |
| D6  | Reference text editing reopens when a later history step restores the original value                       | apps/theme-editor/src/TokenReference.tsx:36 (TokenReference)     |     3 |     5 | low      |
| D7  | Editing an inherited varying token replaces its value across all selections                                | apps/theme-editor/src/TokenLayer.tsx:40 (withChange)             |     3 |     3 | medium   |
| D8  | Reset in Components offers to remove inherited pins that it cannot remove                                  | apps/theme-editor/src/TokenLayer.tsx:42 (withChange)             |     3 |     3 | medium   |
| D9  | Save completion can leave the just-saved draft bound to an obsolete base hash                              | apps/theme-editor/src/ThemeWorkbench.tsx:235 (save)              |     3 |     5 | medium   |
| D10 | Inspect uses default-mode token existence even in the other mode's pane                                    | apps/theme-editor/src/ThemeWorkbench.tsx:258 (inspect)           |     3 |     5 | medium   |
| D11 | Pinning a ramp step in one density freezes that color in other densities                                   | apps/theme-editor/src/layers/RampsLayer.tsx:187 (pinOf)          |     3 |     2 | medium   |
| D12 | A light-only ramp pin cannot be compared or adopted                                                        | apps/theme-editor/src/layers/RampsLayer.tsx:206 (RampsLayer)     |     3 |     5 | medium   |
| D13 | Unpinning a ramp step deletes other mode branches                                                          | apps/theme-editor/src/layers/RampsLayer.tsx:192 (togglePin)      |     3 |     2 | medium   |
| D14 | Gate controls and diagnostics use the union of steps across selections                                     | apps/theme-editor/src/layers/RampsLayer.tsx:117 (GatesEditor)    |     3 |     3 | medium   |
| D15 | History fitting drops another undo step when comma removal already brought it under budget                 | apps/theme-editor/src/historyStorage.ts:63 (fitted)              |     3 |     1 | low      |
| D16 | Starting and stopping comparison resets the interactive draft specimen                                     | apps/theme-editor/src/ThemePreview.tsx:74 (ThemePreview)         |     3 |     4 | low      |
| D17 | The ramp unpin button treats an inherited branch as an own pin                                             | apps/theme-editor/src/layers/RampsLayer.tsx:182 (RampsLayer)     |     3 |     1 | medium   |
| D18 | Selecting an invalid draft without a last good preview removes its JSON export                             | apps/theme-editor/src/ThemeWorkbench.tsx:211 (ThemeWorkbench)    |     4 |     1 | low      |
| D19 | The lightness editor hides hue and peak even when a neutral anchor leaves them effective                   | apps/theme-editor/src/layers/RampsLayer.tsx:71 (LightnessParams) |     4 |     2 | medium   |
| D20 | The gate explanation runs the generator with anchors that derive discards                                  | apps/theme-editor/src/layers/RampsLayer.tsx:118 (GatesEditor)    |     4 |     2 | low      |
| D21 | Inspector links cannot reveal tokens in a collapsed TokenPanel section                                     | apps/theme-editor/src/TokenLayer.tsx:64 (TokenLayer)             |     4 |     1 | medium   |
| D22 | History fitting can drop undo steps before measuring a snapshot that already fits the budget               | apps/theme-editor/src/historyStorage.ts:56 (fitted)              |     5 |     1 | low      |
| D23 | The generated comparison remains active after its last pin is removed                                      | apps/theme-editor/src/ThemeWorkbench.tsx:203 (generatedTheme)    |     5 |     1 | low      |
| D24 | Inspect mode lets the keyboard change the preview slider without inspecting it                             | apps/theme-editor/src/ThemePreview.tsx:86 (ThemePreview)         |     5 |     2 | low      |
| D25 | A successful save can leave an older draft ready to reopen                                                 | apps/theme-editor/src/ThemeWorkbench.tsx:162 (ThemeWorkbench)    |     6 |     1 | low      |
| D26 | Canceling a token slider drag leaves an override behind                                                    | apps/theme-editor/src/TokenLayer.tsx:91 (TokenLayer)             |     6 |     1 | medium   |
| D27 | Comparing a ramp can throw outside the derivation error handler                                            | apps/theme-editor/src/ThemeWorkbench.tsx:203 (ThemeWorkbench)    |     6 |     1 | medium   |
| D28 | Pinning a step can overwrite its existing dark-only pin                                                    | apps/theme-editor/src/layers/RampsLayer.tsx:192 (togglePin)      |     6 |     1 | medium   |
| D29 | A standalone pin hides generated comparisons for other steps in the same ramp                              | apps/theme-editor/src/layers/RampsLayer.tsx:262 (RampsLayer)     |     6 |     1 | low      |
| D30 | Editing a hex shorthand surface is unavailable                                                             | apps/theme-editor/src/layers/RampsLayer.tsx:145 (GatesEditor)    |     6 |     1 | low      |
| D31 | Pinning a ramp step creates that step in modes where the ramp omits it                                     | apps/theme-editor/src/layers/RampsLayer.tsx:185 (hexIn)          |     7 |     1 | medium   |
