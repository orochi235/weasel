# labkit.lab.presentation: saturation

Repeated blind reviews of the area `labkit.lab.presentation` (14 files, 1429 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report labkit.lab.presentation` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        7 |   7 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.35 |    $0.06 |     1.4 |
|   3 | codex  |       12 |   7 |       15 |  10 |   5 |       21.7 |    6.7 |    33.3% | $0.40 |    $0.06 |     1.9 |
|   4 | codex  |       11 |   2 |       17 |   8 |   4 |       23.0 |    6.0 |    19.4% | $0.40 |    $0.08 |     1.8 |
|   5 | codex  |       11 |   3 |       20 |   8 |   5 |       25.1 |    5.1 |    14.5% | $0.45 |    $0.09 |     2.2 |
|   6 | codex  |       12 |   1 |       21 |   5 |   7 |       22.5 |    1.5 |     5.9% | $0.43 |    $0.10 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       22 |       24.2 |    2.2 |     7.9% |       – |
| all sources | Chao2     |         7 |       22 |        6.0 |    2.2 |     7.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                             | where                                                                          | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Presentation posts clock:false and ignores clock commands before a function-declared clock registers, because readiness treats function-valued clock declarations as unclocked                     | packages/labkit/src/lab/presentation.tsx:124                                   |     – |     0 | medium   |
| D2  | A still can report readiness before a late-registering clock has painted the requested frame, because clock registrations neither restart the single readiness countdown nor clear the ready state | packages/labkit/src/lab/still.ts:104                                           |     1 |     3 | medium   |
| D3  | Presenting with an empty opening list tries to open an unnamed instrument                                                                                                                          | packages/labkit/src/lab/openLab.ts:68 (seedPresentedTrial)                     |     2 |     5 | medium   |
| D4  | Outer presentation styles collapse the workspace of a nested presenting lab                                                                                                                        | packages/labkit/src/lab/presentation.less:35 (presentation selectors)          |     2 |     5 | medium   |
| D5  | Presentation can wait forever for a clock the trial deliberately leaves off                                                                                                                        | packages/labkit/src/lab/presentation.tsx:137 (useLabPresentation)              |     2 |     3 | medium   |
| D6  | A stored lab leaks its open registration if seeding throws                                                                                                                                         | packages/labkit/src/lab/openLab.ts:153 (openStoredLab)                         |     2 |     4 | medium   |
| D7  | A late storage read can replace a newly selected presentation seed with an old trial                                                                                                               | packages/labkit/src/lab/openLab.ts:153 (openStoredLab)                         |     2 |     1 | medium   |
| D8  | Overlapping message origins emit duplicate state updates                                                                                                                                           | packages/labkit/src/lab/presentationMessages.ts:160 (usePresentationMessages)  |     2 |     4 | low      |
| D9  | Still readiness can precede a suspended instrument's first paint                                                                                                                                   | packages/labkit/src/lab/still.ts:104 (useStill)                                |     2 |     2 | medium   |
| D10 | Snapshot loading leaves a nonseekable trial at its current time                                                                                                                                    | packages/labkit/src/lab/snapshotCommands.ts:60 (snapshotCommands.loadSnapshot) |     3 |     3 | medium   |
| D11 | Loading a snapshot without a clock leaves the previous clock position in the trial                                                                                                                 | packages/labkit/src/lab/snapshotCommands.ts:60 (snapshotCommands.loadSnapshot) |     3 |     1 | medium   |
| D12 | A pending snapshot hold stays attached to the clock replaced by the load                                                                                                                           | packages/labkit/src/lab/snapshotCommands.ts:56 (snapshotCommands.loadSnapshot) |     3 |     4 | medium   |
| D13 | One lab can pick the focused trial of another lab on window blur                                                                                                                                   | packages/labkit/src/lab/useFocusPick.ts:27 (useFocusPick)                      |     3 |     1 | low      |
| D14 | Undocked panel extents can overwrite trial extents                                                                                                                                                 | packages/labkit/src/lab/workspaceStore.ts:25 (layoutKeyOf)                     |     3 |     4 | medium   |
| D15 | Presentation messages reject seeks on seekable endless clocks                                                                                                                                      | packages/labkit/src/lab/presentationMessages.ts:103 (presentationState)        |     3 |     2 | medium   |
| D16 | Omitting a seed override and explicitly supplying undefined share a fingerprint                                                                                                                    | packages/labkit/src/lab/openLab.ts:69 (seedPresentedTrial)                     |     3 |     2 | low      |
| D17 | An unsupported remote seek disables automatic replay                                                                                                                                               | packages/labkit/src/lab/presentationMessages.ts:125 (run)                      |     4 |     2 | low      |
| D18 | Swapping a trial immediately after focusing it loses the requested focus                                                                                                                           | packages/labkit/src/lab/storeCommands.ts:90 (useStoreCommands)                 |     4 |     2 | medium   |
| D19 | Inline commands in a framed page send their state to the wrong window                                                                                                                              | packages/labkit/src/lab/presentationMessages.ts:157 (usePresentationMessages)  |     5 |     1 | medium   |
| D20 | Presentation readiness checks a different config than clock registration                                                                                                                           | packages/labkit/src/lab/presentation.tsx:131 (useLabPresentation)              |     5 |     2 | medium   |
| D21 | Snapshot save can persist an automatic duration as a manual clock override                                                                                                                         | packages/labkit/src/lab/snapshotCommands.ts:43 (snapshotCommands.saveSnapshot) |     5 |     2 | medium   |
| D22 | Reopening a stored lab can race its predecessor's final writes                                                                                                                                     | packages/labkit/src/lab/openLab.ts:119 (heldOpen)                              |     6 |     1 | medium   |
