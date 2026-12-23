# modes: saturation

Repeated blind reviews of the area `modes` (18 files, 589 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.15. `skulkr scour report modes` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $1.11 |    $0.64 |     1.8 |
|   3 | claude |        1 |   1 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $0.71 |    $0.66 |     1.5 |
|   4 | claude |        0 |   0 |        3 |   3 |   0 |        5.3 |    2.3 |    75.0% | $0.37 |    $0.79 |     1.1 |
|   5 | claude |        1 |   1 |        4 |   4 |   0 |        8.8 |    4.8 |    85.7% | $0.78 |    $0.78 |     1.6 |
|   6 | claude |        0 |   0 |        4 |   4 |   0 |        9.0 |    5.0 |    88.2% | $0.60 |    $0.93 |     1.6 |
|   7 | claude |        0 |   0 |        4 |   4 |   0 |        9.1 |    5.1 |    90.0% | $0.20 |    $0.98 |     0.7 |
|   8 | claude |        1 |   0 |        4 |   3 |   1 |        5.3 |    1.3 |    54.8% | $0.48 |    $1.10 |     0.9 |
|   9 | claude |        0 |   0 |        4 |   3 |   1 |        5.3 |    1.3 |    55.4% | $0.36 |    $1.19 |     1.1 |
|  10 | claude |        1 |   1 |        5 |   4 |   1 |        7.7 |    2.7 |    63.2% | $0.68 |    $1.09 |     1.5 |
|  11 | claude |        1 |   0 |        5 |   3 |   2 |        7.0 |    2.0 |    37.8% | $0.52 |    $1.19 |     1.0 |
|  12 | claude |        1 |   0 |        5 |   3 |   1 |        6.4 |    1.4 |    35.4% | $0.98 |    $1.39 |     1.9 |
|  13 | codex  |        1 |   1 |        6 |   4 |   1 |        8.8 |    2.8 |    42.7% | $0.15 |    $1.18 |     0.2 |
|  14 | codex  |       12 |  10 |       17 |  14 |   2 |       62.5 |   45.5 |    65.2% | $0.36 |    $0.44 |     2.1 |
|  15 | codex  |       11 |   3 |       20 |   9 |  10 |       23.8 |    3.8 |    24.3% | $0.32 |    $0.39 |     1.6 |
|  16 | codex  |       15 |   4 |       24 |   8 |   9 |       27.3 |    3.3 |    14.8% | $0.37 |    $0.34 |     1.8 |
|  17 | codex  |       10 |   1 |       25 |   8 |   6 |       30.0 |    5.0 |    12.8% | $0.33 |    $0.34 |     1.5 |
|  18 | codex  |       11 |   2 |       27 |  10 |   4 |       38.8 |   11.8 |    14.0% | $0.30 |    $0.33 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |        18 |       27 |       18.0 |   92.0 |    77.3% |       – |
| codex × claude | Chapman   |         – |       27 |      119.0 |   92.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                 | where                                                                                                        | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Mutating a registered ModeDefinition's allows array changes registry eligibility without a version bump, leaving the canvas reader's allowedCapabilities stale                         | packages/modes/src/registry.ts:34                                                                            |     1 |     1 |      0 | medium   |
| D2  | IMPLICIT_TAGS and SHIPPED_TAGS are shared module-level arrays left mutable, unlike the frozen presets, so a caller can alter them for everyone                                         | packages/modes/src/capabilities.ts:4 (SHIPPED_TAGS), packages/modes/src/capabilities.ts:25 (IMPLICIT_TAGS)   |     2 |     0 |      1 | low      |
| D3  | Shipped preset modes are deep-frozen but typed as mutable ModeDefinition, so an in-place edit of allows compiles and then throws at runtime                                            | packages/modes/src/presets/default.ts:4, packages/modes/src/modeDefinition.ts:58 (ModeDefinition.allows)     |     3 |     0 |      3 | low      |
| D4  | CROP preset allows the edits-page tag, so content-editing actions and tools (delete, paste, group, slice, rig) stay live during the crop transaction                                   | packages/modes/src/presets/default.ts:89 (CROP)                                                              |     5 |     0 |      1 | medium   |
| D5  | DEFAULT_MODES entry shortcuts collide with strict modes' commit key (Enter), and path-edit's entry wins the tie over the commit binding                                                | packages/modes/src/presets/default.ts:45 (PATH_EDIT.entry.shortcut; also CROP.entry at :98)                  |    10 |     0 |      2 | medium   |
| D6  | Discard leaves mode edits applied once bounded history evicts them, undoing only those still on the undo stack with no indication of partial discard                                   | apps/draw/src/modality/machine.ts:119 (discardSinceEntry)                                                    |     – |     0 |      0 | low      |
| D7  | Discard in a history-recording soft mode can leave the mode's own discarded edit on the redo stack                                                                                     | apps/draw/src/modality/machine.ts:122 (discardSinceEntry)                                                    |    14 |     1 |      0 | medium   |
| D8  | Discard keeps edits the mode coalesced into the entry on top at entry once that entry has been undone                                                                                  | apps/draw/src/modality/machine.ts:148 (restoreTopAtEntry), machine.ts:80 (observer recording undone entries) |     – |     0 |      0 | medium   |
| D9  | Discard in a history-recording soft mode does not revert a pre-entry history entry that the mode redid, so it stays applied after discard                                              | apps/draw/src/modality/machine.ts:79 (enterMode's observer), :114 (discardSinceEntry)                        |     – |     0 |      0 | low      |
| D10 | Discard's reapply of pre-entry entries that were lost can merge them into one history entry                                                                                            | apps/draw/src/modality/machine.ts:139 (discardSinceEntry)                                                    |     – |     0 |      0 | low      |
| D11 | Discarding a non-journaled soft mode loses redo entries from before the mode opened, because only the opening undo stack is captured and a new edit in the mode replaces the redo path | packages/modes/src/historySession.ts:17                                                                      |    13 |     4 |      0 | medium   |
| D12 | Switching to an unknown mode closes the current soft mode before throwing                                                                                                              | packages/modes/src/enterModeOn.ts:19 (enterModeOn)                                                           |    14 |     5 |      0 | medium   |
| D13 | A shallow-frozen mode definition can still have its nested contents mutated, making the cached and live capability gates disagree                                                      | packages/modes/src/frozen.ts:4 (frozen)                                                                      |    14 |     5 |      0 | medium   |
| D14 | Discard rebuilds the pre-mode entry the mode coalesced into with the wrong undo baseline                                                                                               | packages/modes/src/historySession.ts:121 (reapplyTopAtEntry)                                                 |    14 |     3 |      0 | medium   |
| D15 | Discard leaves part of a coalesced mode edit applied once history has evicted it                                                                                                       | packages/modes/src/sessionEntries.ts:33 (trackSessionEntries)                                                |    14 |     3 |      0 | medium   |
| D16 | Discard cannot take back edits the mode coalesced into a pre-mode entry that has since been evicted                                                                                    | packages/modes/src/historySession.ts:112 (restoreTopAtEntry)                                                 |    14 |     5 |      0 | medium   |
| D17 | Clearing history while a mode is open makes it forget its applied edits, so discard cannot revert them                                                                                 | packages/modes/src/sessionEntries.ts:50 (trackSessionEntries)                                                |    14 |     3 |      0 | medium   |
| D18 | Setting the machine's public registry directly can strand its open journal                                                                                                             | packages/modes/src/machine.ts:34 (ModeMachine)                                                               |    14 |     5 |      0 | medium   |
| D19 | A replacement mode machine opens with the hook's first render options instead of the current ones                                                                                      | packages/modes/src/useModeMachine.ts:28 (useModeMachine)                                                     |    14 |     4 |      0 | medium   |
| D20 | A failed attachment prevents a later attachment from starting recording                                                                                                                | packages/modes/src/machine.ts:141 (attach)                                                                   |    14 |     2 |      0 | medium   |
| D21 | The tool eligibility helper accepts assembled tools and ignores their restrictions                                                                                                     | packages/modes/src/eligibility.ts:17 (isToolEligible)                                                        |    14 |     4 |      0 | medium   |
| D22 | A redo made in a mode stays applied after discard once history has evicted the redone entry                                                                                            | packages/modes/src/sessionEntries.ts:16 (trackSessionEntries)                                                |    15 |     2 |      0 | medium   |
| D23 | useModeMachine accepts a detached option it cannot honor                                                                                                                               | packages/modes/src/useModeMachine.ts:13 (UseModeMachineOptions)                                              |    15 |     3 |      0 | low      |
| D24 | canEnterModeOn reports that a switch from normal to normal would make a change when it does not                                                                                        | packages/modes/src/enterModeOn.ts:9 (canEnterModeOn)                                                         |    15 |     2 |      0 | low      |
| D25 | Discarded mode edits remain reachable on alternate history branches after discard                                                                                                      | packages/modes/src/historySession.ts:66 (discard)                                                            |    16 |     3 |      0 | medium   |
| D26 | A failed detach prevents cleanup from being retried after a nested journal closes                                                                                                      | packages/modes/src/machine.ts:146 (detach)                                                                   |    16 |     1 |      0 | medium   |
| D27 | Mode entry accepts targets that cannot produce a binding                                                                                                                               | packages/modes/src/modeDefinition.ts:34 (ModeEntry)                                                          |    16 |     1 |      0 | low      |
| D28 | The default-tool comment promises a fallback for leaving keys that lack one                                                                                                            | packages/modes/src/modeDefinition.ts:70 (ModeDefinitionFields)                                               |    16 |     1 |      0 | low      |
| D29 | A commit observer sees the closed journal as still active while the machine settles                                                                                                    | packages/modes/src/machine.ts:74 (settle)                                                                    |    17 |     1 |      0 | medium   |
| D30 | Pattern-shaped capability tags typecheck but can never pass eligibility                                                                                                                | packages/modes/src/capabilities.ts:18 (CapabilityTag)                                                        |    18 |     1 |      0 | low      |
| D31 | Discard skips reapplying an undone pre-session edit when an earlier history entry was evicted                                                                                          | packages/modes/src/historySession.ts:78 (discard)                                                            |    18 |     1 |      0 | medium   |
