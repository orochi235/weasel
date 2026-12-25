# forge.shell.issues: saturation

Repeated blind reviews of the area `forge.shell.issues` (22 files, 1288 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D27 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.25. `skulkr scour report forge.shell.issues` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       16 |  15 |       16 |  15 |   1 |       42.3 |   26.3 |    77.9% | $0.38 |    $0.02 |     2.7 |
|   3 | codex  |       13 |   2 |       18 |   7 |  10 |       19.6 |    1.6 |     9.6% | $0.39 |    $0.04 |     3.0 |
|   4 | codex  |       16 |   2 |       20 |   6 |   3 |       24.5 |    4.5 |     9.8% | $0.44 |    $0.06 |     3.0 |
|   5 | codex  |       13 |   2 |       22 |   8 |   1 |       33.2 |   11.2 |    12.8% | $0.37 |    $0.07 |     2.4 |
|   6 | codex  |        7 |   7 |       29 |  15 |   1 |       72.8 |   43.8 |    22.1% | $0.38 |    $0.07 |     1.5 |
|   7 | codex  |        8 |   3 |       32 |  13 |   6 |       44.1 |   12.1 |    15.2% | $0.37 |    $0.07 |     1.7 |
|   8 | codex  |        6 |   1 |       33 |  14 |   1 |       72.8 |   39.8 |    17.1% | $0.39 |    $0.08 |     1.6 |
|   9 | codex  |        7 |   1 |       34 |  14 |   2 |       77.6 |   43.6 |    15.5% | $0.38 |    $0.09 |     1.6 |
|  10 | codex  |        6 |   2 |       36 |  15 |   3 |       69.8 |   33.8 |    15.4% | $0.36 |    $0.10 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       23.8 |    9.8 |    18.0% |       – |
| all sources | Chao2     |        11 |       36 |       10.0 |   34.1 |    15.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                            | where                                                                                            | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Report stays enabled with stale tracker metadata after a refresh fails.                                                                           | packages/forge/src/shell/issues/TrackedIssues.tsx                                                |     1 |     5 | medium   |
| D2  | An unbound keymap leader makes its inner keys look like global shortcuts.                                                                         | packages/forge/src/shell/keys/keyRows.ts:58 (keyRows)                                            |     2 |     3 | medium   |
| D3  | Modified pointer bindings display as unmodified gestures.                                                                                         | packages/forge/src/shell/keys/keyRows.ts:18 (describeBinding)                                    |     2 |     4 | medium   |
| D4  | The Keys panel can push action labels outside a narrow aside.                                                                                     | packages/forge/src/shell/keys/keys.css:38 (.fg-keys__chips)                                      |     2 |     4 | low      |
| D5  | Explicit Ctrl and Meta keyboard bindings lose their chord in the Keys panel.                                                                      | packages/forge/src/shell/keys/keyRows.ts:16 (describeBinding)                                    |     2 |     4 | medium   |
| D6  | Shortcuts declared on ordinary ambient contributions are missing from Keys.                                                                       | packages/forge/src/shell/keys/keyRows.ts:66 (keyRows)                                            |     2 |     1 | medium   |
| D7  | Reports omit the focused trial’s paused playhead.                                                                                                 | packages/forge/src/shell/issues/TrackedIssues.tsx:56 (TrackedIssues)                             |     2 |     1 | medium   |
| D8  | Report text with an unfinished code fence swallows the reopen link.                                                                               | packages/forge/src/shell/issues/tracker.ts:57 (reportBody)                                       |     2 |     1 | low      |
| D9  | Oversize centered stories lose the beginning of their content.                                                                                    | packages/forge/src/shell/shell.css:56 (.fg-story[data-fg-layout='centered'] > .fg-story__scroll) |     2 |     4 | medium   |
| D10 | A pending story can receive keyboard focus while invisible.                                                                                       | packages/forge/src/shell/shell.css:43 (.fg-story[data-pending])                                  |     2 |     3 | medium   |
| D11 | Reordering an isolated story’s knobs leaves the old order in the workshop.                                                                        | packages/forge/src/shell/readyKey.ts:7 (readyKey)                                                |     2 |     4 | medium   |
| D12 | Reattaching the same host lets old cleanup erase the current attachment.                                                                          | packages/forge/src/shell/storyHosts.ts:42 (createStoryHosts)                                     |     2 |     4 | low      |
| D13 | Replacing a host without a show callback still renders the old host for capture.                                                                  | packages/forge/src/shell/storyHosts.ts:40 (createStoryHosts)                                     |     2 |     4 | low      |
| D14 | The frame handoff shelf stays in the document after workshop teardown.                                                                            | packages/forge/src/shell/keptFrame.ts:20 (shelfElement)                                          |     2 |     4 | low      |
| D15 | Reconnecting a test frame can reuse a previous handoff.                                                                                           | packages/forge/src/shell/labHarness.ts:46 (connectFrame)                                         |     2 |     1 | low      |
| D16 | A view that re-adopts its own frame can skip cleanup thereafter.                                                                                  | packages/forge/src/shell/keptFrame.ts:89 (useKeptFrame)                                          |     2 |     3 | medium   |
| D17 | An iframe schema change can leave the previous default value in use.                                                                              | packages/forge/src/shell/readyKey.ts:7 (readyKey)                                                |     3 |     3 | low      |
| D18 | The Keys panel omits a keymap action after it is rebound to an explicit Ctrl chord.                                                               | packages/forge/src/shell/keys/keyRows.ts:56 (keyRows)                                            |     3 |     2 | medium   |
| D19 | GitHub can drop trailing punctuation from an issue's reopen URL.                                                                                  | packages/forge/src/shell/issues/tracker.ts:59 (reportBody)                                       |     4 |     1 | low      |
| D20 | Reports can cite a commit that predates the reproduction.                                                                                         | packages/forge/src/shell/issues/TrackedIssues.tsx:57 (TrackedIssues)                             |     4 |     1 | medium   |
| D21 | Reloading an isolated story through MountedWorkshop leaves its iframe running the old module.                                                     | packages/forge/src/shell/mountWorkshop.tsx:66 (mountWorkshop)                                    |     5 |     1 | medium   |
| D22 | The Keys panel displays the same instruction for wheel bindings that require opposite directions.                                                 | packages/forge/src/shell/keys/keyRows.ts:19 (describeBinding)                                    |     5 |     1 | low      |
| D23 | Submitting an issue draft unmounts the form and discards title and description even when the browser blocks the GitHub tab, with no fallback link | packages/forge/src/shell/issues/IssuesPanel.tsx (ReportForm.submit) / TrackedIssues.tsx (report) |     – |     0 | low      |
| D24 | Switching between trials of the same story silently retargets an open issue draft                                                                 | packages/forge/src/shell/issues/IssuesPanel.tsx:114 (IssuesPanel)                                |     – |     0 | medium   |
| D25 | The report form tells isolated-story users to use mark tools that are unavailable                                                                 | packages/forge/src/shell/issues/IssuesPanel.tsx:84 (ReportForm)                                  |     – |     0 | low      |
| D26 | A malformed date throws and takes down the issue list and report form                                                                             | packages/forge/src/shell/issues/IssuesPanel.tsx:49 (IssueList)                                   |     – |     0 | low      |
| D27 | Reporting can use the stale checkout metadata that the refresh was meant to replace                                                               | packages/forge/src/shell/issues/TrackedIssues.tsx:51 (TrackedIssues)                             |     6 |     5 | medium   |
| D28 | The fallback GitHub link submits an earlier draft after the form is edited                                                                        | packages/forge/src/shell/issues/IssuesPanel.tsx:121 (ReportForm)                                 |     6 |     5 | medium   |
| D29 | An inline HTML comment in the report text can hide the report's reopen link                                                                       | packages/forge/src/shell/issues/tracker.ts:76 (closeBlocks)                                      |     6 |     4 | low      |
| D30 | The Keys panel drops alternate keycaps from ordinary bindings                                                                                     | packages/forge/src/shell/keys/keyRows.ts:86 (RowChips.addSpec)                                   |     6 |     4 | medium   |
| D31 | The Keys panel advertises a held Escape binding that cannot run inside a keymap                                                                   | packages/forge/src/shell/keys/keyRows.ts:72 (keymapChips)                                        |     6 |     2 | low      |
| D32 | The shared file load can reuse outcomes after an entry changes export                                                                             | packages/forge/src/shell/storyFileLoads.ts:20 (FileLoad)                                         |     6 |     5 | medium   |
| D33 | Invisible pending stories can still take keyboard focus                                                                                           | packages/forge/src/shell/shell.css:43 (.fg-story[data-pending])                                  |     6 |     1 | medium   |
| D34 | Existing index pages retain an obsolete page directory                                                                                            | packages/forge/src/shell/storyFileLoads.ts:89 (sourceKeys)                                       |     7 |     1 | low      |
| D35 | Shelving a second frame under the same key strands the first iframe                                                                               | packages/forge/src/shell/keptFrame.ts:72 (shelve)                                                |     7 |     1 | low      |
| D36 | Ready keys equate shared and independent custom defaults                                                                                          | packages/forge/src/shell/readyKey.ts:28 (readyKey)                                               |     7 |     1 | low      |
| D37 | Ready keys collapse distinct cyclic schema defaults into the same key                                                                             | packages/forge/src/shell/readyKey.ts:12 (orderedKey)                                             |     8 |     1 | low      |
| D38 | Keys classifies an ambient held key as a keystroke                                                                                                | packages/forge/src/shell/keys/keyRows.ts:87 (RowChips.addSpec)                                   |     9 |     2 | low      |
| D39 | An unfinished HTML block in the report text can hide the report's reopen link                                                                     | packages/forge/src/shell/issues/tracker.ts:61 (closeBlocks)                                      |    10 |     1 | low      |
| D40 | A report for a trial without annotations still enables the lab's marks                                                                            | packages/forge/src/shell/issues/IssuesPanel.tsx:87 (ReportForm)                                  |    10 |     1 | low      |
