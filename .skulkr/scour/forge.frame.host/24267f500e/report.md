# forge.frame.host: saturation

Repeated blind reviews of the area `forge.frame.host` (20 files, 1419 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D26 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr ledger report forge.frame.host` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.3 |
|   2 | codex  |        9 |   9 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.40 |    $0.05 |     1.4 |
|   3 | codex  |       12 |   5 |       16 |   9 |   7 |       19.9 |    3.9 |    22.0% | $0.40 |    $0.06 |     1.2 |
|   4 | codex  |       22 |  22 |       38 |  31 |   7 |       89.5 |   51.5 |    59.9% | $0.42 |    $0.04 |     5.2 |
|   5 | codex  |       17 |   9 |       47 |  32 |  15 |       74.3 |   27.3 |    41.8% | $0.41 |    $0.04 |     4.2 |
|   6 | codex  |       23 |   7 |       54 |  29 |  19 |       72.4 |   18.4 |    27.0% | $0.49 |    $0.04 |     5.1 |
|   7 | codex  |       17 |   4 |       58 |  28 |  19 |       75.7 |   17.7 |    22.4% | $0.44 |    $0.05 |     4.3 |
|   8 | codex  |       13 |   4 |       62 |  30 |  18 |       83.9 |   21.9 |    22.3% | $0.44 |    $0.05 |     5.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       46 |       62.0 |   16.0 |    18.1% |       – |
| all sources | Chao2     |         9 |       63 |        8.0 |   23.7 |    23.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                                      | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | CSS var usage scan never visits nested rules, so var() references in nested declarations targeting story descendants are omitted from the used-variable filter | packages/forge/src/frame/cssVarUse.ts:62                                   |     – |     0 | low      |
| D2  | Overlapping capture requests replace the shared React root before the earlier view paints, leaving the earlier render promise never settled                    | packages/forge/src/frame/capture/mountCapture.tsx:106                      |     1 |     1 | medium   |
| D3  | CSS variable report stays stale after a viewport-only resize that changes custom property values through media queries                                         | packages/forge/src/frame/cssVarsWatch.ts:43                                |     1 |     1 | low      |
| D4  | A highlight can resolve a missing frame or shadow step in the outer document                                                                                   | packages/forge/src/frame/a11yHighlight.ts:32 (resolveTarget)               |     2 |     1 | low      |
| D5  | A slow older capture can supersede a newer request                                                                                                             | packages/forge/src/frame/capture/mountCapture.tsx:105 (mountCapture)       |     2 |     2 | medium   |
| D6  | Isolated capture applies globals to a different root from the live frame                                                                                       | packages/forge/src/frame/capture/CaptureView.tsx:97 (CaptureView)          |     2 |     2 | medium   |
| D7  | Variable values declared directly on body disappear when body is empty                                                                                         | packages/forge/src/frame/cssVars.ts:50 (resolveValues)                     |     2 |     2 | medium   |
| D8  | Variable dependencies after a semicolon in a CSS function are lost                                                                                             | packages/forge/src/frame/cssVarUse.ts:32 (readBlock)                       |     2 |     1 | low      |
| D9  | Globals undo callbacks can restore the previous theme instead of the original state                                                                            | packages/forge/src/frame/globalsTarget.ts:37 (createGlobalsTarget)         |     2 |     2 | medium   |
| D10 | A highlight stays at the old position when story layout changes                                                                                                | packages/forge/src/frame/a11yHighlight.ts:115 (createA11yHighlighter)      |     2 |     2 | medium   |
| D11 | The variables panel can miss styles from a newly loaded stylesheet                                                                                             | packages/forge/src/frame/cssVarsWatch.ts:48 (watchCssVars)                 |     2 |     2 | medium   |
| D12 | Transformed iframes produce misplaced accessibility outlines                                                                                                   | packages/forge/src/frame/a11yHighlight.ts:55 (rectIn)                      |     2 |     2 | low      |
| D13 | Contrast recheck counts a rule as passing alongside its violations                                                                                             | packages/forge/src/frame/a11y.ts:146 (recheckContrast)                     |     3 |     1 | medium   |
| D14 | CSS variable usage drops tokens read by animations                                                                                                             | packages/forge/src/frame/cssVarUse.ts:80 (walk)                            |     3 |     1 | medium   |
| D15 | Pseudo-state stripping can exclude live variable uses in negative selectors                                                                                    | packages/forge/src/frame/cssVarUse.ts:21 (reach)                           |     3 |     1 | low      |
| D16 | A globals cleanup failure leaves the stopped frame mounted                                                                                                     | packages/forge/src/frame/FrameController.tsx:102 (startFrame)              |     3 |     1 | medium   |
| D17 | Paint readiness uses the caller window's animation frames                                                                                                      | packages/forge/src/frame/afterPaint.ts:29 (afterPaint)                     |     3 |     1 | low      |
| D18 | A highlight survives removal of the element it outlines                                                                                                        | packages/forge/src/frame/a11yHighlight.ts:83 (place)                       |     4 |     1 | low      |
| D19 | Highlight placement misses DOM changes inside shadow roots                                                                                                     | packages/forge/src/frame/a11yHighlight.ts:153 (createA11yHighlighter)      |     4 |     2 | low      |
| D20 | The audit queue retains the last run's raw DOM references                                                                                                      | packages/forge/src/frame/a11y.ts:106 (runAxe)                              |     4 |     3 | medium   |
| D21 | A capture replaces a story's explicit null state with its opening state                                                                                        | packages/forge/src/frame/capture/CaptureView.tsx:66 (CapturedStory)        |     4 |     3 | medium   |
| D22 | An isolated story keeps CSS from a previous globals selection                                                                                                  | packages/forge/src/frame/FrameController.tsx:70 (startFrame)               |     4 |     2 | medium   |
| D23 | A delayed globals stylesheet write can recreate CSS after teardown                                                                                             | packages/forge/src/frame/globalsTarget.ts:29 (createGlobalsTarget)         |     4 |     5 | medium   |
| D24 | An empty or rejected override is still reported as applied                                                                                                     | packages/forge/src/frame/cssVars.ts:148 (createOverrides)                  |     4 |     2 | low      |
| D25 | An override can change a token's dependencies without updating the report                                                                                      | packages/forge/src/frame/cssVarsWatch.ts:74 (watchCssVars)                 |     4 |     4 | medium   |
| D26 | The token scanner reports literal text as a CSS variable read                                                                                                  | packages/forge/src/frame/cssVarUse.ts:10 (varRefs)                         |     4 |     5 | low      |
| D27 | Relaxing selectors changes quoted attribute values                                                                                                             | packages/forge/src/frame/cssVarUse.ts:43 (possibleSelector)                |     4 |     2 | low      |
| D28 | A hover branch inside a selector list can disappear from the usage scan                                                                                        | packages/forge/src/frame/cssVarUse.ts:43 (possibleSelector)                |     4 |     3 | medium   |
| D29 | Nested CSS handling rewrites ampersands inside attribute values                                                                                                | packages/forge/src/frame/cssVarUse.ts:106 (nestedSelector)                 |     4 |     2 | low      |
| D30 | An isolated capture scrolls viewport-fixed content with the story                                                                                              | packages/forge/src/frame/capture/capture.css:9 (capture box)               |     4 |     3 | medium   |
| D31 | Capture can finish while smooth scroll is still in progress                                                                                                    | packages/forge/src/frame/capture/CaptureView.tsx:53 (scrollTo)             |     4 |     2 | medium   |
| D32 | A superseded capture waits for stale preparation before rejecting                                                                                              | packages/forge/src/frame/capture/mountCapture.tsx:110 (mountCapture)       |     4 |     2 | medium   |
| D33 | A synchronous channel can lose the shell's initial render request                                                                                              | packages/forge/src/frame/FrameController.tsx:56 (startFrame)               |     4 |     3 | medium   |
| D34 | A frame mounted into a same-origin iframe styles and scrolls the parent document                                                                               | packages/forge/src/frame/FrameController.tsx:63 (startFrame)               |     4 |     3 | medium   |
| D35 | Head attribute changes leave workshop token values stale                                                                                                       | packages/forge/src/frame/cssVarsWatch.ts:63 (watchCssVars)                 |     4 |     3 | medium   |
| D36 | The usage scanner ignores CSS scope boundaries                                                                                                                 | packages/forge/src/frame/cssVarUse.ts:149 (walk)                           |     4 |     1 | low      |
| D37 | Contrast rechecks treat unrelated pseudo-element backgrounds as covering the text                                                                              | packages/forge/src/frame/a11yContrast.ts:59 (hasPseudoBackdrop)            |     4 |     1 | low      |
| D38 | The token scanner misses CSS inside shadow-root components                                                                                                     | packages/forge/src/frame/cssVarUse.ts:194 (usedCssVars)                    |     4 |     5 | medium   |
| D39 | An audit can send a result after its frame has stopped                                                                                                         | packages/forge/src/frame/FrameController.tsx:74 (startFrame)               |     4 |     2 | low      |
| D40 | Highlights stay at the old location when a target moves without resizing                                                                                       | packages/forge/src/frame/a11yHighlight.ts:153 (createA11yHighlighter)      |     5 |     3 | medium   |
| D41 | Highlights extend outside the iframe that clips the target                                                                                                     | packages/forge/src/frame/a11yHighlight.ts:57 (rectIn)                      |     5 |     3 | medium   |
| D42 | An isolated frame resolves highlights outside the audited story                                                                                                | packages/forge/src/frame/frameServices.ts:27 (startFrameServices)          |     5 |     1 | medium   |
| D43 | A quoted selector brace can mark an unused alias dependency as used                                                                                            | packages/forge/src/frame/cssVarUse.ts:86 (blockOf)                         |     5 |     1 | low      |
| D44 | A centered isolated story can put its leading edge beyond the scroll range                                                                                     | packages/forge/src/frame/frame.css:13 (centered frame layout)              |     5 |     3 | medium   |
| D45 | A lens copy can lose one scroll axis when the frame uses smooth scrolling                                                                                      | packages/forge/src/frame/documentScroll.ts:33 (followDocumentScroll.stand) |     5 |     1 | medium   |
| D46 | Token reports miss updates to the theme's adopted stylesheet                                                                                                   | packages/forge/src/frame/cssVarsWatch.ts:61 (watchCssVars)                 |     5 |     1 | medium   |
| D47 | A graph load failure leaves the capture page without graph data on subsequent attempts                                                                         | packages/forge/src/frame/capture/mountCapture.tsx:100 (graphOf)            |     5 |     2 | low      |
| D48 | A scroll inside a shadow root leaves the accessibility outline behind                                                                                          | packages/forge/src/frame/a11yHighlight.ts:155 (createA11yHighlighter)      |     5 |     2 | medium   |
| D49 | Whole-page audits skip the bypass rule                                                                                                                         | packages/forge/src/frame/a11y.ts:104 (runAxe)                              |     6 |     1 | low      |
| D50 | A transformed body offsets highlights from the elements they outline                                                                                           | packages/forge/src/frame/a11yHighlight.ts:129 (createA11yHighlighter)      |     6 |     1 | low      |
| D51 | CSS variable usage misses inherited declarations on story ancestors                                                                                            | packages/forge/src/frame/cssVarUse.ts:162 (readReached)                    |     6 |     1 | medium   |
| D52 | Scoped overrides can display the value they were intended to replace                                                                                           | packages/forge/src/frame/cssVars.ts:73 (resolveValues)                     |     6 |     2 | medium   |
| D53 | A report callback failure prevents registered globals cleanup                                                                                                  | packages/forge/src/frame/globalsTarget.ts:45 (createGlobalsTarget.dispose) |     6 |     1 | low      |
| D54 | A late descendant resize can leave a frame copy above its requested scroll position                                                                            | packages/forge/src/frame/documentScroll.ts:40 (followDocumentScroll.apply) |     6 |     1 | medium   |
| D55 | The contrast recheck overlooks fixed-position pseudo-element backgrounds                                                                                       | packages/forge/src/frame/a11yContrast.ts:47 (pseudoArea)                   |     6 |     1 | medium   |
| D56 | Uppercase inline VAR() calls are not recognized, so the variables they read are absent from the variables panel                                                | packages/forge/src/frame/cssVarUse.ts:10 (varRefs)                         |     7 |     1 | low      |
| D57 | A comment before an inline custom property makes its definition count as a use                                                                                 | packages/forge/src/frame/cssVarUse.ts:72 (readBlock)                       |     7 |     1 | low      |
| D58 | Contrast rechecks ignore compositing applied on shadow hosts                                                                                                   | packages/forge/src/frame/a11yContrast.ts:67 (hasCompositing)               |     7 |     1 | medium   |
| D59 | A capture can report finished before the final scroll update has been drawn                                                                                    | packages/forge/src/frame/capture/CaptureView.tsx:110 (CaptureView)         |     7 |     1 | medium   |
| D60 | The contrast recheck counts paint outside the background's clip                                                                                                | packages/forge/src/frame/a11yContrast.ts:142 (judgeContrast)               |     8 |     1 | medium   |
| D61 | Hover relaxation loses tokens used by a descendant of a hovered ancestor                                                                                       | packages/forge/src/frame/cssVarUse.ts:46 (possibleSelector)                |     8 |     1 | medium   |
| D62 | Continuous document mutations can indefinitely defer a variable refresh                                                                                        | packages/forge/src/frame/cssVarsWatch.ts:52 (watchCssVars)                 |     8 |     1 | medium   |
| D63 | System preference changes leave isolated CSS variable values stale                                                                                             | packages/forge/src/frame/cssVarsWatch.ts:71 (watchCssVars)                 |     8 |     1 | medium   |
