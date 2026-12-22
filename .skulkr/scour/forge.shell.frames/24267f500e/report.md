# forge.shell.frames: saturation

Repeated blind reviews of the area `forge.shell.frames` (11 files, 671 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.07. `skulkr scour report forge.shell.frames` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       17 |  17 |       18 |  18 |   0 |       94.5 |   76.5 |    89.5% | $0.64 |    $0.04 |     3.4 |
|   3 | codex  |       10 |   2 |       20 |  12 |   8 |       26.0 |    6.0 |    25.7% | $0.39 |    $0.06 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       19 |       22.8 |    3.8 |    16.6% |       – |
| all sources | Chao2     |         4 |       20 |        3.0 |    5.0 |    24.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                    | where                                                                   | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|------:|------:|----------|
| D1  | An import fault leaves the queued and pending accessibility audits untouched, so the panel stays on Checking with Re-check disabled until the link closes | packages/forge/src/shell/frameLink.ts:193                               |     1 |     1 | medium   |
| D2  | A responsive picture or cleared select can break capture of a following shadow host                                                                       | packages/forge/src/shell/captureShadow.ts:31 (flattenShadows)           |     2 |     2 | medium   |
| D3  | Responsive sources can override embedded image pixels inside a shadow root                                                                                | packages/forge/src/shell/captureLive.ts:118 (keepImage)                 |     2 |     1 | medium   |
| D4  | An already embedded responsive image can be reselected during capture                                                                                     | packages/forge/src/shell/captureLive.ts:101 (keepImage)                 |     2 |     2 | medium   |
| D5  | Flattening a shadow checkbox loses its native mixed indicator                                                                                             | packages/forge/src/shell/captureLive.ts:67 (LIVE_STATE_CSS)             |     2 |     2 | medium   |
| D6  | A canvas snapshot drops the story's background image                                                                                                      | packages/forge/src/shell/captureLive.ts:85 (keepCanvas)                 |     2 |     2 | medium   |
| D7  | Document rules can override the styles of flattened shadow content                                                                                        | packages/forge/src/shell/captureBaseline.ts:8 (FLAT_CSS)                |     2 |     2 | medium   |
| D8  | Independent CSS transforms lose their authored origin in flattened captures                                                                               | packages/forge/src/shell/captureBaseline.ts:81 (differing)              |     2 |     1 | medium   |
| D9  | Shadow list markers lose their authored content and styling                                                                                               | packages/forge/src/shell/captureShadow.ts:76 (restate)                  |     2 |     1 | low      |
| D10 | The indeterminate selector rewrite changes quoted CSS content                                                                                             | packages/forge/src/shell/captureLive.ts:64 (liveCss)                    |     2 |     1 | low      |
| D11 | Breadcrumbs discard different names in scripts that use combining marks                                                                                   | packages/forge/src/shell/breadcrumb.ts:10 (restatesTitle)               |     2 |     2 | medium   |
| D12 | Dotted global names produce pins that cannot update the named global                                                                                      | packages/forge/src/shell/checkShellConfig.ts:6 (checkShellConfig)       |     2 |     1 | medium   |
| D13 | Duplicate global option values make a toolbar choice ambiguous                                                                                            | packages/forge/src/shell/checkShellConfig.ts:8 (checkShellConfig)       |     2 |     1 | low      |
| D14 | Hot-update listeners keep calling a workshop after it unmounts                                                                                            | packages/forge/src/shell/followEdits.ts:26 (followEdits)                |     2 |     1 | medium   |
| D15 | An initial render fault can leave an accessibility audit pending indefinitely                                                                             | packages/forge/src/shell/frameLink.ts:208 (receive)                     |     2 |     2 | medium   |
| D16 | A frame that starts after the handshake timeout stays unauditable                                                                                         | packages/forge/src/shell/frameLink.ts:224 (openLink)                    |     2 |     2 | medium   |
| D17 | Annotation exports can show a blank WebGL canvas that is visibly drawn live                                                                               | packages/forge/src/shell/captureLive.ts:81 (keepCanvas)                 |     2 |     1 | medium   |
| D18 | Document instruments replace an explicit undefined initial state with null                                                                                | packages/forge/src/shell/documentInstrument.tsx:39 (documentInstrument) |     2 |     1 | low      |
| D19 | Flattening keeps original inline animations running in the capture                                                                                        | packages/forge/src/shell/captureShadow.ts:71 (restate)                  |     3 |     1 | medium   |
| D20 | Handing off a frame drops its visible fault and leaves startup faults tied to the old view                                                                | packages/forge/src/shell/frameLink.ts:297 (adopt)                       |     3 |     1 | medium   |
