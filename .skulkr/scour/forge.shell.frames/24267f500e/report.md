# forge.shell.frames: saturation

Repeated blind reviews of the area `forge.shell.frames` (11 files, 671 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr ledger report forge.shell.frames` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       17 |  17 |       18 |  18 |   0 |       94.5 |   76.5 |    89.5% | $0.64 |    $0.04 |     3.4 |
|   3 | codex  |       10 |   2 |       20 |  12 |   8 |       26.0 |    6.0 |    25.7% | $0.39 |    $0.06 |     1.3 |
|   4 | codex  |        9 |   9 |       29 |  21 |   8 |       49.7 |   20.7 |    45.3% | $0.49 |    $0.06 |     4.5 |
|   5 | codex  |       12 |  10 |       39 |  29 |  10 |       72.6 |   33.6 |    50.5% | $0.49 |    $0.05 |     3.8 |
|   6 | codex  |       11 |   5 |       44 |  28 |  16 |       64.4 |   20.4 |    38.0% | $0.49 |    $0.06 |     4.7 |
|   7 | codex  |       18 |   7 |       51 |  30 |  15 |       76.7 |   25.7 |    33.0% | $0.63 |    $0.06 |     5.3 |
|   8 | codex  |       11 |   4 |       55 |  33 |  13 |       91.6 |   36.6 |    33.3% | $0.52 |    $0.07 |     4.5 |
|   9 | codex  |       12 |   3 |       58 |  33 |  15 |       90.3 |   32.3 |    29.3% | $0.45 |    $0.07 |     3.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       38 |       64.3 |   26.3 |    25.4% |       – |
| all sources | Chao2     |        10 |       58 |        9.0 |   28.8 |    28.2% |       – |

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
| D21 | Canvas snapshots stretch bitmaps styled with object-fit                                                                                                   | packages/forge/src/shell/captureLive.ts:142 (keepCanvas)                |     4 |     5 | medium   |
| D22 | Scroll capture moves sticky headers offscreen                                                                                                             | packages/forge/src/shell/captureLive.ts:198 (keepScroll)                |     4 |     5 | medium   |
| D23 | Captured @import declaration conditions become invalid @supports rules                                                                                    | packages/forge/src/shell/captureLive.ts:76 (importedCss)                |     4 |     3 | medium   |
| D24 | Document direction rules leak into flattened shadow elements                                                                                              | packages/forge/src/shell/captureBaseline.ts:9 (FLAT_CSS)                |     4 |     5 | medium   |
| D25 | Ordinary appearance rules erase the mixed checkbox glyph in captures                                                                                      | packages/forge/src/shell/captureLive.ts:124 (LIVE_STATE_CSS)            |     4 |     2 | medium   |
| D26 | Density-selected data images gain the wrong intrinsic size in captures                                                                                    | packages/forge/src/shell/captureLive.ts:169 (keepImage)                 |     4 |     4 | medium   |
| D27 | A frame and its trial can settle on different state after concurrent writes                                                                               | packages/forge/src/shell/frameLink.ts:219 (receive)                     |     4 |     2 | medium   |
| D28 | Reindexing can leave preloaded frames unable to open new stories                                                                                          | packages/forge/src/shell/followEdits.ts:31 (followEdits)                |     4 |     1 | medium   |
| D29 | An already loaded story's initializer can abort opening or resetting its trial                                                                            | packages/forge/src/shell/documentInstrument.tsx:40 (documentInstrument) |     4 |     3 | medium   |
| D30 | Nested scrollers lose their scroll offset in captures when reached through display-contents wrappers                                                      | packages/forge/src/shell/captureLive.ts:212 (keepScroll)                |     5 |     2 | medium   |
| D31 | Light-DOM style elements bypass capture media normalization                                                                                               | packages/forge/src/shell/captureShadow.ts:49 (copyElement)              |     5 |     3 | medium   |
| D32 | Audits can report the error boundary as the story after a render failure                                                                                  | packages/forge/src/shell/frameLink.ts:41 (auditFault)                   |     5 |     1 | medium   |
| D33 | Action presses made after a terminal startup fault survive into a later frame                                                                             | packages/forge/src/shell/frameLink.ts:82 (setStatus)                    |     5 |     2 | medium   |
| D34 | Rapid edits can reload a story with the preceding importer generation                                                                                     | packages/forge/src/shell/followEdits.ts:44 (followEdits.importers)      |     5 |     1 | medium   |
| D35 | Capture restarts light-DOM CSS animations                                                                                                                 | packages/forge/src/shell/captureShadow.ts:37 (copyElement)              |     5 |     2 | medium   |
| D36 | A breadcrumb can hide a story name that differs from the title only in meaningful punctuation                                                             | packages/forge/src/shell/breadcrumb.ts:13 (restatesTitle)               |     5 |     4 | low      |
| D37 | A custom App mode is interpreted as the lab mode in the loupe                                                                                             | packages/forge/src/shell/checkShellConfig.ts:20 (checkShellConfig)      |     5 |     1 | low      |
| D38 | A scrolled textarea exports its first lines instead of the visible ones                                                                                   | packages/forge/src/shell/captureLive.ts:25 (keepLive)                   |     5 |     3 | medium   |
| D39 | Shadow text inputs lose authored placeholder styling in flattened captures                                                                                | packages/forge/src/shell/captureShadow.ts:73 (restate)                  |     5 |     2 | medium   |
| D40 | Scrolled captures shift fixed-position descendants that stay put in the live story                                                                        | packages/forge/src/shell/captureLive.ts:198 (keepScroll)                |     6 |     1 | medium   |
| D41 | Captures omit the visible frame of a playing or paused video                                                                                              | packages/forge/src/shell/captureLive.ts:22 (keepLive)                   |     6 |     1 | medium   |
| D42 | Animated images are captured from their starting frame instead of the one showing                                                                         | packages/forge/src/shell/captureLive.ts:164 (keepImage)                 |     6 |     1 | low      |
| D43 | Flattening a shadow tree can bring back an overridden inline style                                                                                        | packages/forge/src/shell/captureShadow.ts:68 (restate)                  |     6 |     3 | medium   |
| D44 | A single trial update can leave the shell and frame holding different story state                                                                         | packages/forge/src/shell/frameLink.ts:108 (sendInputs)                  |     6 |     1 | medium   |
| D45 | Nested scroll offsets leave inline elements behind in captures                                                                                            | packages/forge/src/shell/captureLive.ts:211 (keepScroll)                |     7 |     1 | medium   |
| D46 | The baseline probe can change the layout and styles it samples                                                                                            | packages/forge/src/shell/captureBaseline.ts:42 (createBaselines)        |     7 |     2 | low      |
| D47 | Shadow capture drops first-line and first-letter styling                                                                                                  | packages/forge/src/shell/captureShadow.ts:15 (PSEUDOS)                  |     7 |     1 | low      |
| D48 | A later HMR update can reload a story that its own update already refreshed                                                                               | packages/forge/src/shell/followEdits.ts:37 (followEdits)                |     7 |     1 | medium   |
| D49 | A global can default to a value the toolbar cannot choose                                                                                                 | packages/forge/src/shell/checkShellConfig.ts:24 (checkShellConfig)      |     7 |     1 | low      |
| D50 | Disabled mixed checkboxes look enabled in the export                                                                                                      | packages/forge/src/shell/captureLive.ts:112 (mixedStyle)                |     7 |     1 | low      |
| D51 | Accessibility audits can wait forever after an iframe navigates away                                                                                      | packages/forge/src/shell/frameLink.ts:289 (openLink)                    |     7 |     1 | medium   |
| D52 | Shadow capture loses the live backdrop of modal dialogs                                                                                                   | packages/forge/src/shell/captureShadow.ts:15 (PSEUDOS)                  |     8 |     1 | medium   |
| D53 | Shell config accepts a global name that crashes the prefs schema                                                                                          | packages/forge/src/shell/checkShellConfig.ts:8 (checkShellConfig)       |     8 |     1 | medium   |
| D54 | Queued buttons can run after the frame's first render faults                                                                                              | packages/forge/src/shell/frameLink.ts:342 (useFrameLink init)           |     8 |     1 | medium   |
| D55 | An isolated comparison can write its derived state back into the trial                                                                                    | packages/forge/src/shell/frameLink.ts:218 (receive)                     |     8 |     1 | medium   |
| D56 | Disabled stylesheets become active in captures                                                                                                            | packages/forge/src/shell/captureLive.ts:65 (liveSheetCss)               |     9 |     1 | medium   |
| D57 | Flattening a custom element runs its constructor again                                                                                                    | packages/forge/src/shell/captureShadow.ts:51 (copyElement)              |     9 |     1 | medium   |
| D58 | A late accessibility response can overwrite a newer frame failure                                                                                         | packages/forge/src/shell/frameLink.ts:228 (receive)                     |     9 |     1 | medium   |
