# labkit.lab.page: saturation

Repeated blind reviews of the area `labkit.lab.page` (12 files, 1485 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (10.7%). The next defect should cost about $0.23. `skulkr scour report labkit.lab.page` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       19 |       22.0 |    3.0 |    10.7% |       – |
| all sources | Chao2     |         6 |       19 |        5.0 |    3.0 |    10.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                             | where                                                                  | first | codex | severity |
|-----|------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | A clock prop change during storage loading changes which clock opens               | packages/labkit/src/lab/Lab.tsx:174 (LabRuntime)                       |     2 |     3 | medium   |
| D2  | A mode change during storage loading is lost                                       | packages/labkit/src/lab/Lab.tsx:136 (useHeldProps)                     |     2 |     4 | medium   |
| D3  | Two Trials adds a third trial in Strict Mode                                       | packages/labkit/src/lab/Lab.stories.tsx:37 (AddSecondTrial)            |     2 |     1 | low      |
| D4  | An abandoned Lab render leaves an open record cache behind                         | packages/labkit/src/lab/Lab.tsx:84 (Lab)                               |     2 |     3 | medium   |
| D5  | Unbroken record names and errors overlap the Discard control                       | packages/labkit/src/lab/Lab.less:32 (.lk-unreadable__what)             |     2 |     1 | low      |
| D6  | Lab-wide shortcuts listen in the wrong document when the Lab mounts into an iframe | packages/labkit/src/lab/LabActions.tsx:67 (LabKeys)                    |     2 |     2 | medium   |
| D7  | LabBoundary leaves the enclosing lab's ambient canvas contributions in scope       | packages/labkit/src/lab/LabBoundary.tsx:118 (LabBoundary)              |     2 |     1 | low      |
| D8  | View → Marks reflects a temporary hold instead of the saved switch                 | packages/labkit/src/lab/LabCommands.tsx:65 (MarksCommand)              |     2 |     3 | medium   |
| D9  | The sweep keeps abort listeners after each timer completes                         | packages/labkit/src/lab/LabFullChrome.stories.tsx:39 (wait)            |     2 |     4 | low      |
| D10 | Dropped sweep frames shift subsequent samples to earlier positions                 | packages/labkit/src/lab/LabFullChrome.stories.tsx:131 (scanInstrument) |     2 |     1 | low      |
| D11 | Stored-record notices take space above a presented trial                           | packages/labkit/src/lab/LabPage.tsx:191 (LabContent)                   |     2 |     3 | medium   |
| D12 | Lab overlay contributions remain visible in presentation                           | packages/labkit/src/lab/LabPage.tsx:194 (LabContent)                   |     2 |     1 | medium   |
| D13 | An inline presenting lab removes its host page's body margin                       | packages/labkit/src/lab/Lab.less:5 (body margin rule)                  |     2 |     3 | medium   |
| D14 | View offers zoom steps the header already disables                                 | packages/labkit/src/lab/LabMenuBar.tsx:28 (LabMenuBar)                 |     2 |     1 | low      |
| D15 | The shortcut sheet still opens over a presented trial                              | packages/labkit/src/lab/LabPage.tsx:192 (LabContent)                   |     2 |     2 | medium   |
| D16 | Closing a trial immediately opens another in the TwoTrials story                   | packages/labkit/src/lab/Lab.stories.tsx:37 (AddSecondTrial)            |     3 |     3 | low      |
| D17 | Lab context menus miss the lab's theme                                             | packages/labkit/src/lab/LabActions.tsx:94 (LabContextMenus)            |     3 |     2 | medium   |
| D18 | Merged menu rows can lose their controlled values                                  | packages/labkit/src/lab/LabMenuBar.tsx:35 (LabMenuBar)                 |     3 |     2 | medium   |
| D19 | A sibling lab can take shortcuts intended for the focused lab                      | packages/labkit/src/lab/LabActions.tsx:66 (LabKeys)                    |     4 |     2 | medium   |
