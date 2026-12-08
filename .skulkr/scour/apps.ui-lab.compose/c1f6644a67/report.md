# apps.ui-lab.compose: saturation

Repeated blind reviews of the area `apps.ui-lab.compose` (13 files, 1005 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D7 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.26. `skulkr scour report apps.ui-lab.compose` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.85 |    $0.28 |     1.5 |
|   2 | claude |        4 |   1 |        4 |   1 |   3 |        4.1 |    0.1 |     2.0% | $0.58 |    $0.36 |     1.5 |
|   3 | claude |        3 |   0 |        4 |   1 |   0 |        4.0 |    0.0 |     0.0% | $0.74 |    $0.54 |     1.9 |
|   4 | claude |        4 |   1 |        5 |   2 |   0 |        5.8 |    0.8 |     8.6% | $0.76 |    $0.59 |     2.0 |
|   5 | claude |        2 |   0 |        5 |   2 |   0 |        5.8 |    0.8 |     8.3% | $0.79 |    $0.74 |     2.1 |
|   6 | codex  |        1 |   1 |        6 |   3 |   0 |        8.5 |    2.5 |    14.7% | $0.22 |    $0.66 |     0.1 |
|   7 | codex  |        1 |   1 |        7 |   4 |   0 |       12.1 |    5.1 |    20.0% | $0.14 |    $0.58 |     0.1 |
|   8 | codex  |        9 |   5 |       12 |   7 |   2 |       22.7 |   10.7 |    24.9% | $0.36 |    $0.37 |     2.1 |
|   9 | codex  |        9 |   1 |       13 |   4 |   4 |       14.8 |    1.8 |     9.4% | $0.36 |    $0.37 |     2.3 |
|  10 | codex  |       11 |   2 |       15 |   5 |   1 |       19.5 |    4.5 |    10.9% | $0.37 |    $0.34 |     2.3 |
|  11 | codex  |        9 |   3 |       18 |   8 |   1 |       30.7 |   12.7 |    14.7% | $0.36 |    $0.31 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       15 |       23.8 |    8.8 |    17.9% |       – |
| all sources    | Chao2     |        12 |       18 |       11.0 |   13.0 |    41.9% |       – |
| claude × codex | Chapman   |         – |       18 |       31.0 |   13.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                          | where                                                                         | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | The ui-lab root never clips overflow, so the page can scroll                                                                                    | apps/ui-lab/src/app.css:1 (html, body, #root)                                 |     1 |      4 |     0 | low      |
| D2  | The open effect card carries over to an unrelated effect after a preset load or an undo                                                         | apps/ui-lab/src/badge/compose/EffectsRow.tsx:73 (EffectsEditor)               |     1 |      5 |     4 | low      |
| D3  | The spline editor's help text misnames the far end axis in quadrant mode                                                                        | apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:163 (OctantSplineEditor) |     1 |      5 |     0 | low      |
| D4  | Preset thumbnails draw the raw preset while loading applies lab defaults and badgeParams, so a thumbnail can differ from what pressing it loads | apps/ui-lab/src/badge/compose/PresetsPanel.tsx:42 (PresetsPanel)              |     2 |      1 |     3 | low      |
| D5  | A persisted effect stack holding an effect type the build no longer has crashes the lab on load                                                 | apps/ui-lab/src/badge/compose/EffectsRow.tsx:20 (cardOf)                      |     4 |      1 |     0 | low      |
| D6  | A late completion of an earlier clipboard write can clear the copy confirmation for a newer copy                                                | apps/ui-lab/src/badge/compose/PresetsPanel.tsx:19                             |     6 |      0 |     2 | low      |
| D7  | Spline anchor position and weight can only be changed with a pointer; keyboard users cannot shape the curve                                     | apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:43 (OctantSplineEditor)  |     7 |      0 |     5 | medium   |
| D8  | Touch scrolling is blocked across the entire spline editor.                                                                                     | apps/ui-lab/src/badge/compose/OctantSplineEditor.module.css:8 (.host)         |     8 |      0 |     4 | medium   |
| D9  | Canceling an anchor-count drag leaves the spline's anchors redistributed.                                                                       | apps/ui-lab/src/badge/compose/SplineRow.tsx:40 (SplineRow)                    |     8 |      0 |     4 | medium   |
| D10 | Anchor readouts are cut off near the cardinal edge.                                                                                             | apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:102 (AnchorDot)          |     8 |      0 |     4 | low      |
| D11 | Small caps loses the distinction between uppercase and lowercase letters.                                                                       | apps/ui-lab/src/badge/compose/composeConfig.ts:115 (composedLabelStyle)       |     8 |      0 |     4 | medium   |
| D12 | JSX export converts tabs in the label to spaces.                                                                                                | apps/ui-lab/src/badge/compose/snippet.ts:13 (jsxText)                         |     8 |      0 |     1 | low      |
| D13 | Copy JSX gives no feedback when the clipboard write fails.                                                                                      | apps/ui-lab/src/badge/compose/PresetsPanel.tsx:24 (PresetsPanel)              |     9 |      0 |     1 | low      |
| D14 | Powerline's puzzle edge cannot be selected in Compose.                                                                                          | apps/ui-lab/src/badge/baseParams.ts:45 (baseParams)                           |    10 |      0 |     1 | low      |
| D15 | The top of the Quatrefoil Lobe R slider has no effect.                                                                                          | apps/ui-lab/src/badge/baseParams.ts:18 (QUATREFOIL_PARAMS)                    |    10 |      0 |     1 | low      |
| D16 | Two differently named pairs of presets load identical badges.                                                                                   | apps/ui-lab/src/badge/compose/presets.ts:122 (LAB_PRESETS)                    |    11 |      0 |     1 | low      |
| D17 | Copied JSX loses the stage label's inline-block layout.                                                                                         | apps/ui-lab/src/badge/compose/snippet.ts:37 (composeSnippet)                  |    11 |      0 |     1 | low      |
| D18 | Editing endpoint weights has no effect on the interpolating spline's curve.                                                                     | apps/ui-lab/src/badge/compose/OctantSplineEditor.tsx:164 (OctantSplineEditor) |    11 |      0 |     1 | low      |
