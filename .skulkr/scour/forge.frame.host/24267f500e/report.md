# forge.frame.host: saturation

Repeated blind reviews of the area `forge.frame.host` (20 files, 1419 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.07. `skulkr scour report forge.frame.host` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.3 |
|   2 | codex  |        9 |   9 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.40 |    $0.05 |     1.4 |
|   3 | codex  |       12 |   5 |       16 |   9 |   7 |       19.9 |    3.9 |    22.0% | $0.40 |    $0.06 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       14 |       15.8 |    1.8 |    11.1% |       – |
| all sources | Chao2     |         4 |       17 |        3.0 |    5.4 |    28.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                                 | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|------:|------:|----------|
| D1  | CSS var usage scan never visits nested rules, so var() references in nested declarations targeting story descendants are omitted from the used-variable filter | packages/forge/src/frame/cssVarUse.ts:62                              |     – |     0 | low      |
| D2  | Overlapping capture requests replace the shared React root before the earlier view paints, leaving the earlier render promise never settled                    | packages/forge/src/frame/capture/mountCapture.tsx:106                 |     1 |     1 | medium   |
| D3  | CSS variable report stays stale after a viewport-only resize that changes custom property values through media queries                                         | packages/forge/src/frame/cssVarsWatch.ts:43                           |     1 |     1 | low      |
| D4  | A highlight can resolve a missing frame or shadow step in the outer document                                                                                   | packages/forge/src/frame/a11yHighlight.ts:32 (resolveTarget)          |     2 |     1 | low      |
| D5  | A slow older capture can supersede a newer request                                                                                                             | packages/forge/src/frame/capture/mountCapture.tsx:105 (mountCapture)  |     2 |     2 | medium   |
| D6  | Isolated capture applies globals to a different root from the live frame                                                                                       | packages/forge/src/frame/capture/CaptureView.tsx:97 (CaptureView)     |     2 |     2 | medium   |
| D7  | Variable values declared directly on body disappear when body is empty                                                                                         | packages/forge/src/frame/cssVars.ts:50 (resolveValues)                |     2 |     2 | medium   |
| D8  | Variable dependencies after a semicolon in a CSS function are lost                                                                                             | packages/forge/src/frame/cssVarUse.ts:32 (readBlock)                  |     2 |     1 | low      |
| D9  | Globals undo callbacks can restore the previous theme instead of the original state                                                                            | packages/forge/src/frame/globalsTarget.ts:37 (createGlobalsTarget)    |     2 |     2 | medium   |
| D10 | A highlight stays at the old position when story layout changes                                                                                                | packages/forge/src/frame/a11yHighlight.ts:115 (createA11yHighlighter) |     2 |     2 | medium   |
| D11 | The variables panel can miss styles from a newly loaded stylesheet                                                                                             | packages/forge/src/frame/cssVarsWatch.ts:48 (watchCssVars)            |     2 |     2 | medium   |
| D12 | Transformed iframes produce misplaced accessibility outlines                                                                                                   | packages/forge/src/frame/a11yHighlight.ts:55 (rectIn)                 |     2 |     2 | low      |
| D13 | Contrast recheck counts a rule as passing alongside its violations                                                                                             | packages/forge/src/frame/a11y.ts:146 (recheckContrast)                |     3 |     1 | medium   |
| D14 | CSS variable usage drops tokens read by animations                                                                                                             | packages/forge/src/frame/cssVarUse.ts:80 (walk)                       |     3 |     1 | medium   |
| D15 | Pseudo-state stripping can exclude live variable uses in negative selectors                                                                                    | packages/forge/src/frame/cssVarUse.ts:21 (reach)                      |     3 |     1 | low      |
| D16 | A globals cleanup failure leaves the stopped frame mounted                                                                                                     | packages/forge/src/frame/FrameController.tsx:102 (startFrame)         |     3 |     1 | medium   |
| D17 | Paint readiness uses the caller window's animation frames                                                                                                      | packages/forge/src/frame/afterPaint.ts:29 (afterPaint)                |     3 |     1 | low      |
