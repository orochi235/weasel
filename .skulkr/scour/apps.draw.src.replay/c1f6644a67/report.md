# apps.draw.src.replay: saturation

Repeated blind reviews of the area `apps.draw.src.replay` (36 files, 824 lines) at the frozen commit
`c1f6644a67`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.39, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.39. `skulkr scour report apps.draw.src.replay` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.71 |    $0.18 |     1.4 |
|   2 | claude |        4 |   3 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.58 |    $0.18 |     1.3 |
|   3 | claude |        3 |   1 |        8 |   5 |   3 |       10.8 |    2.8 |    28.4% | $0.69 |    $0.25 |     1.7 |
|   4 | claude |        4 |   0 |        8 |   3 |   3 |        9.1 |    1.1 |    12.0% | $0.61 |    $0.32 |     1.5 |
|   5 | claude |        4 |   2 |       10 |   5 |   2 |       15.0 |    5.0 |    21.9% | $0.81 |    $0.34 |     2.1 |
|   6 | claude |        4 |   1 |       11 |   5 |   2 |       16.2 |    5.2 |    18.7% | $0.57 |    $0.36 |     1.5 |
|   7 | codex  |        0 |   0 |       11 |   5 |   2 |       16.4 |    5.4 |    19.2% | $0.22 |    $0.38 |     0.1 |
|   8 | codex  |        1 |   1 |       12 |   6 |   2 |       19.9 |    7.9 |    22.8% | $0.22 |    $0.37 |     0.1 |
|   9 | codex  |        1 |   1 |       12 |   6 |   2 |       20.0 |    8.0 |    23.1% | $0.14 |    $0.38 |     0.1 |
|  10 | codex  |       15 |   9 |       21 |  14 |   1 |       61.9 |   40.9 |    35.3% | $0.37 |    $0.23 |     2.6 |
|  11 | codex  |       15 |   6 |       27 |  15 |   6 |       44.0 |   17.0 |    25.7% | $0.58 |    $0.20 |     3.7 |
|  12 | codex  |        5 |   4 |       31 |  19 |   6 |       58.6 |   27.6 |    31.0% | $0.38 |    $0.19 |     1.9 |
|  13 | codex  |        6 |   6 |       37 |  25 |   6 |       85.1 |   48.1 |    37.6% | $0.47 |    $0.17 |     2.0 |
|  14 | codex  |        3 |   2 |       39 |  26 |   7 |       83.8 |   44.8 |    37.3% | $0.39 |    $0.17 |     1.5 |
|  15 | codex  |        3 |   1 |       40 |  26 |   7 |       85.1 |   45.1 |    35.8% | $0.39 |    $0.18 |     1.8 |
|  16 | codex  |        4 |   1 |       41 |  25 |   9 |       73.6 |   32.6 |    32.2% | $0.40 |    $0.18 |     1.5 |
|  17 | codex  |        6 |   0 |       41 |  21 |  11 |       59.9 |   18.9 |    24.6% | $0.36 |    $0.19 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       14 |       17.0 |    3.0 |    17.3% |       – |
| all sources    | Chao2     |        18 |       41 |       17.0 |   21.4 |    34.3% |       – |
| claude × codex | Chapman   |         – |       41 |       62.4 |   21.4 |        – |       6 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                                          | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A recording's events are accepted without a numeric `t`, so realtime replay loses its pacing                                                   | apps/draw/src/recordingIO.ts:18 (isRecordedEvent)                                              |     1 |      3 |     0 | low      |
| D2  | Flush-mode replay cannot be stopped while its tab is hidden                                                                                    | apps/draw/src/replay.ts:31 (rafTick)                                                           |     1 |      2 |     2 | low      |
| D3  | A hover move from a pen or second pointer replays as mouse pointer 1                                                                           | apps/draw/src/replay.ts:64 (buildPointerEvent)                                                 |     1 |      1 |     0 | low      |
| D4  | `backgroundHex` turns a non-hex background into black                                                                                          | apps/draw/src/sidebarPanels.tsx:94 (backgroundHex)                                             |     1 |      3 |     2 | low      |
| D5  | Stopping a replay mid-gesture leaves the synthesized pointer pressed                                                                           | apps/draw/src/replay.ts:163 (replayRecording)                                                  |     2 |      2 |     2 | medium   |
| D6  | releaseCompoundPaths drops non-mark ids from the returned selection                                                                            | apps/draw/src/releaseCompound.ts:52 (releaseCompoundPaths)                                     |     2 |      3 |     2 | low      |
| D7  | asRecording accepts any object as the baseline scene, so replay fails late instead of at load                                                  | apps/draw/src/recordingIO.ts:121 (asRecording)                                                 |     2 |      5 |     1 | medium   |
| D8  | Replayed moves take their buttons from the press, so a button chorded on or released mid-drag is lost                                          | apps/draw/src/replay.ts:64 (buildPointerEvent)                                                 |     3 |      1 |     0 | low      |
| D9  | Playing a recording replaces the open drawing and clears its undo history, with no way to get the drawing back                                 | apps/draw/src/recording/useRecording.ts:27 (baselineOf → restore)                              |     5 |      1 |     0 | medium   |
| D10 | Replayed pointermoves carry `button: 0` instead of -1, so they read as primary-button events                                                   | apps/draw/src/replay.ts:72 (buildPointerEvent)                                                 |     5 |      1 |     0 | low      |
| D11 | Releasing a compound path drops its per-anchor stroke widths and colors whenever splitting adds an `M`                                         | apps/draw/src/releaseCompound.ts:16 (strokesOf)                                                |     6 |      1 |     1 | low      |
| D12 | Changing paper size drops the page's orientation, so a landscape page becomes portrait                                                         | apps/draw/src/useDocumentState.ts:27                                                           |     8 |      0 |     1 | –        |
| D13 | Canceling a simplify drag leaves the new tolerance saved in the tool preferences instead of restoring its starting value                       | apps/draw/src/ui/PathCommands/PathCommands.tsx:53                                              |     9 |      0 |     2 | medium   |
| D14 | Restoring a fresh recording corrupts inherited paint.                                                                                          | apps/draw/src/recording/useRecording.ts:27 (baselineOf)                                        |    10 |      0 |     1 | medium   |
| D15 | Recorded events with malformed coordinates pass validation and can replay at the canvas origin.                                                | apps/draw/src/recordingIO.ts:18 (isRecordedEvent)                                              |    10 |      0 |     2 | low      |
| D16 | Releasing a compound mark deletes its children.                                                                                                | apps/draw/src/releaseCompound.ts:64 (releaseCompoundPaths)                                     |    10 |      0 |     2 | medium   |
| D17 | Release is disabled when a subpath opens implicitly after a close command.                                                                     | apps/draw/src/releaseCompound.ts:36 (hasCompoundPath)                                          |    10 |      0 |     2 | low      |
| D18 | Replay dispatches an event after its progress callback aborts playback.                                                                        | apps/draw/src/replay.ts:169 (replayRecording)                                                  |    10 |      0 |     2 | low      |
| D19 | Replay interprets line-mode wheel deltas as pixel-mode deltas.                                                                                 | apps/draw/src/replay.ts:107 (buildWheelEvent)                                                  |    10 |      0 |     2 | medium   |
| D20 | Startup can pair starter artwork with document values from a rejected drawing.                                                                 | apps/draw/src/sceneLoading.ts:45 (loadInitialDoc)                                              |    10 |      0 |     1 | low      |
| D21 | Moving the canvas within the window changes where replay draws.                                                                                | apps/draw/src/replay.ts:68 (buildPointerEvent)                                                 |    10 |      0 |     1 | medium   |
| D22 | Replay uses the current tool for gestures recorded without a tool change.                                                                      | apps/draw/src/recording/useRecording.ts:20 (baselineOf)                                        |    10 |      0 |     1 | medium   |
| D23 | Recording import accepts a camera that cannot be restored.                                                                                     | apps/draw/src/recordingIO.ts:25 (isSceneSnapshot)                                              |    11 |      0 |     1 | medium   |
| D24 | The first replayed press can use the pre-replay camera.                                                                                        | apps/draw/src/recording/useRecording.ts:28 (baselineOf, as wired by useRecording)              |    11 |      0 |     1 | medium   |
| D25 | An invalid saved background value can prevent Draw from opening.                                                                               | apps/draw/src/sceneLoading.ts:47 (loadInitialDoc)                                              |    11 |      0 |     1 | low      |
| D26 | Last used tool offers tools that are unavailable at startup.                                                                                   | apps/draw/src/registry/toolEnumSource.ts:10 (toolEnumSources)                                  |    11 |      0 |     1 | low      |
| D27 | A locked child can make the enabled Release command throw.                                                                                     | apps/draw/src/releaseCompound.ts:32 (hasCompoundPath)                                          |    11 |      0 |     1 | low      |
| D28 | Old recording baselines bypass Draw's page migration.                                                                                          | apps/draw/src/recording/useRecording.ts:27 (baselineOf)                                        |    11 |      0 |     1 | low      |
| D29 | Toolbar row height change pans the camera too far under a scaled ancestor because the hook divides by camera zoom but not the ancestor's scale | apps/draw/src/useHoldContentUnderChrome.ts:26                                                  |     – |      0 |     0 | low      |
| D30 | Stale font-outline enrollment refusal resets the preference to false, overriding a newer enable                                                | apps/draw/src/useMachineFontOutlines.ts:19                                                     |     – |      0 |     0 | low      |
| D31 | Explicitly null initialFill/initialStroke (no paint) is replaced by the default white paint because the fallback uses nullish coalescing       | apps/draw/src/tools/colorContext/ColorContextProvider.tsx:104                                  |     – |      0 |     0 | low      |
| D32 | Pressing `/` twice sets the fill to white instead of restoring the fill it had before the first toggle                                         | apps/draw/src/tools/colorContext/ColorContextProvider.tsx:167 (toggleNone)                     |     – |      0 |     0 | medium   |
| D33 | swap/reset write fill and stroke as two separate store sets, so subscribers see a half-applied state in between                                | apps/draw/src/tools/colorContext/ColorContextProvider.tsx:117 (setPaints)                      |     – |      0 |     0 | low      |
| D34 | setFill, setStroke and setFocused store paints without the `spelled` normalization the other setters apply                                     | apps/draw/src/tools/colorContext/ColorContextProvider.tsx:122 (setFill, setStroke, setFocused) |     – |      0 |     0 | low      |
| D35 | renderWithIcons drops WeaselDraw's icon tables when a caller passes its own icons                                                              | apps/draw/src/testIcons.ts:12 (renderWithIcons)                                                |     – |      0 |     0 | low      |
| D36 | renderWithIcons forwards an explicit `icons: undefined` to the render options when a test passes no icons                                      | apps/draw/src/testIcons.ts:12 (renderWithIcons)                                                |     – |      0 |     0 | low      |
| D37 | Saving a file drops each page's meta, so other packages' per-page state is lost on save and reload                                             | apps/draw/src/svgPages.ts:9 (pageElements), apps/draw/src/svgPages.ts:19 (pagesOfParsed)       |     – |      0 |     0 | low      |
| D38 | drawToolOptionValues caches a single slot, so alternating between prefs stores rebuilds the values on every call                               | apps/draw/src/toolOptions.ts:7 (drawToolOptionValues)                                          |     – |      0 |     0 | low      |
| D39 | Canceling an Offset drag leaves the canceled distance on the slider instead of restoring its starting value                                    | apps/draw/src/ui/PathCommands/PathCommands.tsx:76 (OffsetSlider)                               |    12 |      0 |     1 | medium   |
| D40 | Playing a recording and then using Restore brings the drawing back but clears its original undo stack                                          | apps/draw/src/recording/useRecording.ts:23 (useRecording)                                      |    12 |      0 |     3 | medium   |
| D41 | Autosave during playback can replace the saved session with the in-progress replay                                                             | apps/draw/src/useSessionPersistence.ts:14 (useSessionPersistence)                              |    12 |      0 |     3 | high     |
| D42 | Selecting an ambient contribution ID as the startup tool throws                                                                                | apps/draw/src/useLastTool.ts:22 (useLastTool)                                                  |    12 |      0 |     2 | medium   |
| D43 | An extension-only filename downloads with an empty stem                                                                                        | apps/draw/src/saveSvg.ts:16 (baseName)                                                         |    13 |      0 |     2 | low      |
| D44 | A rejected saved scene can still color the starter drawing                                                                                     | apps/draw/src/sceneLoading.ts:45 (loadInitialDoc)                                              |    13 |      0 |     2 | low      |
| D45 | History rows offer jumps that the scene refuses during a mode transaction                                                                      | apps/draw/src/sidebarPanels.tsx:49 (HistoryEntries)                                            |    13 |      0 |     1 | medium   |
| D46 | A saved drawing with a failed undo write is reported as a successful session save                                                              | apps/draw/src/useSessionPersistence.ts:18 (useSessionPersistence)                              |    13 |      0 |     1 | medium   |
| D47 | Playback omits the editing mode that gives recorded gestures their meaning                                                                     | apps/draw/src/useEditorAmbient.ts:67 (useEditorAmbient)                                        |    13 |      0 |     1 | medium   |
| D48 | Filename autosave failures leave users with an apparently saved name                                                                           | apps/draw/src/useDocumentState.ts:27 (useDocumentState)                                        |    13 |      0 |     4 | low      |
| D49 | Landscape standard pages lose the legacy paper-size marker when saved                                                                          | apps/draw/src/saveSvg.ts:24 (documentSvgOf)                                                    |    14 |      0 |     1 | low      |
| D50 | A saved white background can revert to the legacy color after a reload                                                                         | apps/draw/src/useSessionPersistence.ts:19 (useSessionPersistence)                              |    14 |      0 |     2 | medium   |
| D51 | A replay whose recording names an ambient contribution as its tool throws after the drawing has already been replaced                          | apps/draw/src/useEditorAmbient.ts:74 (useEditorAmbient)                                        |    15 |      0 |     2 | medium   |
| D52 | A queued filename save can put retired legacy fields back into storage                                                                         | apps/draw/src/useDocumentState.ts:27 (useDocumentState)                                        |    16 |      0 |     1 | low      |
