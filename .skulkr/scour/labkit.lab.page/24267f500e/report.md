# labkit.lab.page: saturation

Repeated blind reviews of the area `labkit.lab.page` (12 files, 1485 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.17. `skulkr scour report labkit.lab.page` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |       15 |  15 |       15 |  15 |   0 |       67.5 |   52.5 |    87.5% | $0.43 |    $0.03 |     2.7 |
|   3 | codex  |        8 |   3 |       18 |  13 |   5 |       29.3 |   11.3 |    40.8% | $0.33 |    $0.04 |     2.0 |
|   4 | codex  |        9 |   1 |       19 |   9 |   7 |       23.3 |    4.3 |    18.5% | $0.39 |    $0.06 |     2.1 |
|   5 | codex  |       10 |   0 |       19 |   6 |   5 |       21.9 |    2.9 |    10.1% | $0.34 |    $0.08 |     2.1 |
|   6 | codex  |        5 |   5 |       24 |  11 |   5 |       34.1 |   10.1 |    19.8% | $0.41 |    $0.08 |     1.7 |
|   7 | codex  |        6 |   3 |       27 |  11 |   8 |       33.5 |    6.5 |    16.7% | $0.41 |    $0.09 |     1.7 |
|   8 | codex  |        4 |   1 |       28 |  11 |   7 |       35.6 |    7.6 |    16.3% | $0.48 |    $0.10 |     2.1 |
|   9 | codex  |        4 |   2 |       30 |  13 |   7 |       40.7 |   10.7 |    18.8% | $0.35 |    $0.10 |     1.5 |
|  10 | codex  |        5 |   3 |       33 |  16 |   5 |       56.0 |   23.0 |    22.7% | $0.39 |    $0.11 |     1.5 |
|  11 | codex  |        8 |   3 |       36 |  16 |   8 |       50.5 |   14.5 |    19.7% | $0.50 |    $0.11 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        12 |       36 |       11.0 |   14.7 |    19.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                       | where                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | A clock prop change during storage loading changes which clock opens                                         | packages/labkit/src/lab/Lab.tsx:174 (LabRuntime)                       |     2 |     3 | medium   |
| D2  | A mode change during storage loading is lost                                                                 | packages/labkit/src/lab/Lab.tsx:136 (useHeldProps)                     |     2 |     4 | medium   |
| D3  | Two Trials adds a third trial in Strict Mode                                                                 | packages/labkit/src/lab/Lab.stories.tsx:37 (AddSecondTrial)            |     2 |     1 | low      |
| D4  | An abandoned Lab render leaves an open record cache behind                                                   | packages/labkit/src/lab/Lab.tsx:84 (Lab)                               |     2 |     3 | medium   |
| D5  | Unbroken record names and errors overlap the Discard control                                                 | packages/labkit/src/lab/Lab.less:32 (.lk-unreadable__what)             |     2 |     1 | low      |
| D6  | Lab-wide shortcuts listen in the wrong document when the Lab mounts into an iframe                           | packages/labkit/src/lab/LabActions.tsx:67 (LabKeys)                    |     2 |     2 | medium   |
| D7  | LabBoundary leaves the enclosing lab's ambient canvas contributions in scope                                 | packages/labkit/src/lab/LabBoundary.tsx:118 (LabBoundary)              |     2 |     1 | low      |
| D8  | View → Marks reflects a temporary hold instead of the saved switch                                           | packages/labkit/src/lab/LabCommands.tsx:65 (MarksCommand)              |     2 |     3 | medium   |
| D9  | The sweep keeps abort listeners after each timer completes                                                   | packages/labkit/src/lab/LabFullChrome.stories.tsx:39 (wait)            |     2 |     4 | low      |
| D10 | Dropped sweep frames shift subsequent samples to earlier positions                                           | packages/labkit/src/lab/LabFullChrome.stories.tsx:131 (scanInstrument) |     2 |     1 | low      |
| D11 | Stored-record notices take space above a presented trial                                                     | packages/labkit/src/lab/LabPage.tsx:191 (LabContent)                   |     2 |     3 | medium   |
| D12 | Lab overlay contributions remain visible in presentation                                                     | packages/labkit/src/lab/LabPage.tsx:194 (LabContent)                   |     2 |     1 | medium   |
| D13 | An inline presenting lab removes its host page's body margin                                                 | packages/labkit/src/lab/Lab.less:5 (body margin rule)                  |     2 |     3 | medium   |
| D14 | View offers zoom steps the header already disables                                                           | packages/labkit/src/lab/LabMenuBar.tsx:28 (LabMenuBar)                 |     2 |     1 | low      |
| D15 | The shortcut sheet still opens over a presented trial                                                        | packages/labkit/src/lab/LabPage.tsx:192 (LabContent)                   |     2 |     2 | medium   |
| D16 | Closing a trial immediately opens another in the TwoTrials story                                             | packages/labkit/src/lab/Lab.stories.tsx:37 (AddSecondTrial)            |     3 |     3 | low      |
| D17 | Lab context menus miss the lab's theme                                                                       | packages/labkit/src/lab/LabActions.tsx:94 (LabContextMenus)            |     3 |     2 | medium   |
| D18 | Merged menu rows can lose their controlled values                                                            | packages/labkit/src/lab/LabMenuBar.tsx:35 (LabMenuBar)                 |     3 |     2 | medium   |
| D19 | A sibling lab can take shortcuts intended for the focused lab                                                | packages/labkit/src/lab/LabActions.tsx:66 (LabKeys)                    |     4 |     2 | medium   |
| D20 | Overlapping labs restore stale document titles                                                               | packages/labkit/src/lab/LabPage.tsx:150 (LabPage)                      |     6 |     3 | medium   |
| D21 | Disabled header menus still expose executable commands                                                       | packages/labkit/src/lab/LabCommands.tsx:102 (HeaderMenuCommands)       |     6 |     5 | medium   |
| D22 | A slash in a header menu key can make two rows share a command                                               | packages/labkit/src/lab/LabCommands.tsx:105 (HeaderMenuCommands)       |     6 |     1 | low      |
| D23 | Cloning the full-chrome story duplicates its seeded marks                                                    | packages/labkit/src/lab/LabFullChrome.stories.tsx:89 (SeedMarks)       |     6 |     2 | low      |
| D24 | Conditional menus can leave narrow labs without their header controls                                        | packages/labkit/src/lab/LabHeader.tsx:94 (labBar)                      |     6 |     4 | medium   |
| D25 | A disabled submenu inside a header menu still exposes its child actions as runnable commands in the Lab menu | packages/labkit/src/lab/LabCommands.tsx:103 (HeaderMenuCommands)       |     7 |     1 | medium   |
| D26 | Header menu entries that are links lose their navigation when mirrored into the Lab menu                     | packages/labkit/src/lab/LabCommands.tsx:113 (MenuEntryCommand)         |     7 |     4 | medium   |
| D27 | The full-chrome story's three drop tools all create the same mark                                            | packages/labkit/src/lab/LabFullChrome.stories.tsx:176 (scanInstrument) |     7 |     1 | low      |
| D28 | A lab that starts presenting never restores its sidebar or aside                                             | packages/labkit/src/lab/LabPage.tsx:157 (LabPage)                      |     8 |     1 | medium   |
| D29 | A custom loading fallback delays the lab's document title                                                    | packages/labkit/src/lab/Lab.tsx:112 (Lab)                              |     9 |     2 | low      |
| D30 | A lab in a fixed-size panel removes its host page's body margin                                              | packages/labkit/src/lab/Lab.less:6                                     |     9 |     1 | low      |
| D31 | An inline presented lab removes the host page's body margin                                                  | packages/labkit/src/lab/Lab.less:6 (body selector)                     |    10 |     2 | medium   |
| D32 | A removed lab can keep ownership of the remaining lab's page shortcuts                                       | packages/labkit/src/lab/LabActions.tsx:84 (LabKeys)                    |    10 |     1 | medium   |
| D33 | Footer content equal to zero renders outside the footer                                                      | packages/labkit/src/lab/LabPage.tsx:170 (labFooter)                    |    10 |     1 | low      |
| D34 | Lab-wide shortcuts can run in the wrong lab when the labs are inside a shadow root                           | packages/labkit/src/lab/LabActions.tsx:72 (LabKeys)                    |    11 |     1 | medium   |
| D35 | Removing the header menus remounts the zoom and add-trial controls                                           | packages/labkit/src/lab/LabHeader.tsx:58 (InMenus)                     |    11 |     1 | low      |
| D36 | A nearer bare lab provider can return commands from the outer lab                                            | packages/labkit/src/lab/LabContext.ts:66 (useLabCommandsOptional)      |    11 |     1 | low      |
