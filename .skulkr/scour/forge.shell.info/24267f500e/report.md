# forge.shell.info: saturation

Repeated blind reviews of the area `forge.shell.info` (9 files, 831 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D41 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.44. `skulkr ledger report forge.shell.info` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |
|   2 | codex  |       17 |  16 |       18 |  18 |   0 |       94.5 |   76.5 |    89.5% | $0.70 |    $0.05 |     3.2 |
|   3 | codex  |       11 |   2 |       20 |  11 |   9 |       24.5 |    4.5 |    20.9% | $0.63 |    $0.08 |     2.7 |
|   4 | codex  |       12 |   4 |       24 |  11 |   9 |       29.0 |    5.0 |    17.4% | $0.64 |    $0.09 |     2.8 |
|   5 | codex  |       14 |   1 |       25 |  10 |   4 |       35.0 |   10.0 |    15.2% | $0.59 |    $0.11 |     2.7 |
|   6 | codex  |        5 |   5 |       30 |  15 |   4 |       53.4 |   23.4 |    22.6% | $0.36 |    $0.10 |     1.5 |
|   7 | codex  |        3 |   2 |       32 |  16 |   5 |       53.9 |   21.9 |    23.0% | $0.34 |    $0.11 |     1.3 |
|   8 | codex  |        5 |   3 |       35 |  18 |   5 |       63.4 |   28.4 |    24.5% | $0.36 |    $0.11 |     1.5 |
|   9 | codex  |        4 |   2 |       37 |  19 |   6 |       63.7 |   26.7 |    24.5% | $0.41 |    $0.11 |     1.8 |
|  10 | codex  |        5 |   3 |       40 |  21 |   7 |       68.3 |   28.4 |    25.4% | $0.36 |    $0.12 |     1.5 |
|  11 | codex  |        7 |   7 |       47 |  28 |   7 |       97.9 |   50.9 |    31.7% | $0.45 |    $0.11 |     2.2 |
|  12 | codex  |        4 |   2 |       49 |  28 |   9 |       88.9 |   39.9 |    30.1% | $0.46 |    $0.11 |     2.3 |
|  13 | codex  |        5 |   0 |       49 |  24 |  12 |       71.2 |   22.2 |    23.8% | $0.45 |    $0.12 |     2.5 |
|  14 | codex  |        6 |   2 |       51 |  25 |  11 |       77.4 |   26.4 |    23.7% | $0.42 |    $0.13 |     2.0 |
|  15 | codex  |        7 |   0 |       51 |  25 |   7 |       92.7 |   41.7 |    22.7% | $0.43 |    $0.13 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       11 |       15.8 |    4.8 |    11.8% |       – |
| all sources | Chao2     |        16 |       51 |       15.0 |   41.9 |    22.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                                                            | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Stripping Forge-owned config keys reuses the previous object when own keys differ but values read undefined, exposing stale keys and suppressing frame updates | packages/forge/src/shell/globals.ts:148                                                          |     2 |     4 | low      |
| D2  | Submitting an issue draft unmounts the form and discards title and description even when the browser blocks the GitHub tab, with no fallback link              | packages/forge/src/shell/issues/IssuesPanel.tsx (ReportForm.submit) / TrackedIssues.tsx (report) |     1 |     1 | low      |
| D3  | Dependent globals can apply a value their menu has already hidden                                                                                              | packages/forge/src/shell/globalsMenu.tsx:24 (globalsMenu)                                        |     2 |     3 | medium   |
| D4  | An unavailable explicit choice blocks fallback to the available App option                                                                                     | packages/forge/src/shell/globals.ts:121 (labGlobals)                                             |     2 |     4 | medium   |
| D5  | Replacing the override scope disconnects live CSS edits from the active rule                                                                                   | packages/forge/src/shell/hostConditions.ts:44 (useHostConditions)                                |     2 |     1 | medium   |
| D6  | A globals setup that throws after styling leaves its host rule behind                                                                                          | packages/forge/src/shell/hostConditions.ts:14 (applyGlobalsTo)                                   |     2 |     3 | low      |
| D7  | Info displays the default value after a clearable arg is cleared                                                                                               | packages/forge/src/shell/info/dossier.ts:75 (storyDossier)                                       |     2 |     4 | medium   |
| D8  | Info lists args that the focused trial's schema hides                                                                                                          | packages/forge/src/shell/info/dossier.ts:45 (leaves)                                             |     2 |     3 | low      |
| D9  | An object-valued arg can crash the Info dialog                                                                                                                 | packages/forge/src/shell/info/StoryDossier.tsx:10 (printed)                                      |     2 |     4 | medium   |
| D10 | The Info shortcut stops working when an iframe story has focus                                                                                                 | packages/forge/src/shell/info/infoItem.ts:11 (infoItem)                                          |     2 |     1 | medium   |
| D11 | Adding globals discards schema options and custom defaults                                                                                                     | packages/forge/src/shell/globals.ts:165 (withGlobals)                                            |     2 |     3 | medium   |
| D12 | A copy ID containing a quote breaks its scoped styling selector                                                                                                | packages/forge/src/shell/hostConditions.ts:9 (scopeOf)                                           |     2 |     2 | low      |
| D13 | Removing a globals setup leaves its direct host mutations in place                                                                                             | packages/forge/src/shell/hostConditions.ts:15 (applyGlobalsTo)                                   |     2 |     2 | medium   |
| D14 | Moving a story to a new file can leave the old implementation running from the instrument cache                                                                | packages/forge/src/shell/instrumentCache.ts:63 (buildEntry)                                      |     2 |     2 | medium   |
| D15 | Info shows no args before an isolated story reports its schema                                                                                                 | packages/forge/src/shell/instrumentCache.ts:91 (buildEntry)                                      |     2 |     1 | low      |
| D16 | Switching between trials of the same story silently retargets an open issue draft                                                                              | packages/forge/src/shell/issues/IssuesPanel.tsx:114 (IssuesPanel)                                |     2 |     3 | medium   |
| D17 | The report form tells isolated-story users to use mark tools that are unavailable                                                                              | packages/forge/src/shell/issues/IssuesPanel.tsx:84 (ReportForm)                                  |     2 |     1 | low      |
| D18 | A malformed date throws and takes down the issue list and report form                                                                                          | packages/forge/src/shell/issues/IssuesPanel.tsx:49 (IssueList)                                   |     2 |     3 | low      |
| D19 | A trial pin restored from storage keeps applying a global option that has since been removed                                                                   | packages/forge/src/shell/globals.ts:135 (effectiveGlobals)                                       |     3 |     3 | medium   |
| D20 | Get Info shows an auto arg's stored value instead of the value actually in use                                                                                 | packages/forge/src/shell/info/StoryInfoDialog.tsx:38 (StoryInfoDialog)                           |     3 |     2 | medium   |
| D21 | labGlobals' fallback can pick an option that the toolbar and menu treat as hidden, so they disagree about which options are visible                            | packages/forge/src/shell/globals.ts:115 (labGlobals)                                             |     4 |     1 | medium   |
| D22 | A NaN arg never compares equal to itself, so storyConfig builds a new config every pass and a document story re-renders without end                            | packages/forge/src/shell/globals.ts:148 (storyConfig)                                            |     4 |     1 | medium   |
| D23 | A replacement frame keeps the schema its predecessor reported, so the cache entry shows a stale schema                                                         | packages/forge/src/shell/instrumentCache.ts:92 (buildEntry)                                      |     4 |     1 | medium   |
| D24 | Disposing a host globals target leaves its OS appearance subscription running                                                                                  | packages/forge/src/shell/hostConditions.ts:15 (applyGlobalsTo)                                   |     4 |     1 | medium   |
| D25 | Editing a secondary story file can leave its component index stuck in the loading state                                                                        | packages/forge/src/shell/instrumentCache.ts:65 (buildEntry)                                      |     5 |     1 | medium   |
| D26 | Get Info hides arguments that the trial controls show after auto resolution                                                                                    | packages/forge/src/shell/info/dossier.ts:97 (storyDossier)                                       |     6 |     5 | medium   |
| D27 | A trial keeps using a pinned global option after the workshop disables it                                                                                      | packages/forge/src/shell/globals.ts:152 (effectiveGlobals)                                       |     6 |     1 | medium   |
| D28 | A global can settle on a value the toolbar hides despite an enabled fallback                                                                                   | packages/forge/src/shell/globals.ts:122 (labGlobals)                                             |     6 |     2 | low      |
| D29 | Get Info reports encoded enum strings as the story's argument values                                                                                           | packages/forge/src/shell/info/dossier.ts:104 (storyDossier)                                      |     6 |     1 | medium   |
| D30 | Get Info prints populated maps and sets as empty objects                                                                                                       | packages/forge/src/shell/info/StoryDossier.tsx:13 (printed)                                      |     6 |     1 | low      |
| D31 | Removing the last Forge-only config key changes the story config identity                                                                                      | packages/forge/src/shell/globals.ts:164 (storyConfig)                                            |     7 |     1 | low      |
| D32 | A replacement frame can inherit the previous frame's arg answers                                                                                               | packages/forge/src/shell/instrumentCache.ts:110 (buildInstruments)                               |     7 |     1 | low      |
| D33 | Get Info displays no kind for inferred args                                                                                                                    | packages/forge/src/shell/info/dossier.ts:101 (storyDossier)                                      |     8 |     2 | low      |
| D34 | A dotted global key breaks the trial's config schema                                                                                                           | packages/forge/src/shell/globals.ts:183 (withGlobals)                                            |     8 |     1 | medium   |
| D35 | A global option named lab cannot be pinned                                                                                                                     | packages/forge/src/shell/globals.ts:185 (withGlobals)                                            |     8 |     2 | low      |
| D36 | Get Info shows the default value for an auto arg that the story actually receives as undefined                                                                 | packages/forge/src/shell/info/dossier.ts:103 (storyDossier)                                      |     9 |     1 | medium   |
| D37 | CSS variable reports can stay stale after a global change that only alters a stylesheet                                                                        | packages/forge/src/shell/hostConditions.ts:75 (useHostConditions)                                |     9 |     1 | medium   |
| D38 | An explicitly chosen app option is replaced by the chrome value                                                                                                | packages/forge/src/shell/globals.ts:90 (followApp)                                               |    10 |     1 | low      |
| D39 | Get Info lists an alias arg whose target is hidden                                                                                                             | packages/forge/src/shell/info/dossier.ts:70 (shownAt)                                            |    10 |     1 | low      |
| D40 | Closing Get Info leaves its schema evaluation and answer subscription active                                                                                   | packages/forge/src/shell/info/StoryInfoDialog.tsx:39 (StoryInfoDialog)                           |    10 |     1 | low      |
| D41 | A whole-config story write can create Forge-owned fields                                                                                                       | packages/forge/src/shell/globals.ts:204 (writeStoryConfig)                                       |    11 |     5 | medium   |
| D42 | A delayed globals style write can recreate a disposed stylesheet                                                                                               | packages/forge/src/shell/hostConditions.ts:25 (applyScopedGlobals)                               |    11 |     4 | medium   |
| D43 | Get Info prints binary buffers and views as empty objects                                                                                                      | packages/forge/src/shell/info/StoryDossier.tsx:50 (written)                                      |    11 |     4 | low      |
| D44 | Get Info drops its exit transition when focus moves to a trial without an index entry                                                                          | packages/forge/src/shell/info/StoryInfoDialog.tsx:51 (StoryInfoDialog)                           |    11 |     1 | low      |
| D45 | An ordinary Lab option cannot be pinned                                                                                                                        | packages/forge/src/shell/globals.ts:170 (effectiveGlobals)                                       |    11 |     3 | medium   |
| D46 | A global declared under a nested global disappears from the toolbar                                                                                            | packages/forge/src/shell/globals.ts:31 (GlobalDeclaration)                                       |    11 |     1 | low      |
| D47 | A dotted global key works in the workshop but cannot be pinned in a trial                                                                                      | packages/forge/src/shell/globals.ts:220 (withGlobals)                                            |    11 |     3 | medium   |
| D48 | labGlobals' fallback can stop before the set of offered options is stable, leaving a global on an option that is no longer offered                             | packages/forge/src/shell/globals.ts:133 (labGlobals)                                             |    12 |     3 | low      |
| D49 | A cycle in one arg value makes Get Info hide the unrelated contents of that arg                                                                                | packages/forge/src/shell/info/StoryDossier.tsx:67 (printed)                                      |    12 |     3 | low      |
| D50 | A global keeps a disabled value when every enabled option is hidden                                                                                            | packages/forge/src/shell/globals.ts:150 (settledValue)                                           |    14 |     1 | medium   |
| D51 | An explicit CSS override scope also changes content outside that scope                                                                                         | packages/forge/src/shell/hostConditions.ts:67 (useHostConditions)                                |    14 |     1 | medium   |
