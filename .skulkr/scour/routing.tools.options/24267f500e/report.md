# routing.tools.options: saturation

Repeated blind reviews of the area `routing.tools.options` (13 files, 1482 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (11.9%). The next defect should cost about $0.16. `skulkr scour report routing.tools.options` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.31 |    $0.03 |     2.1 |
|   3 | codex  |       17 |   7 |       18 |   8 |  10 |       20.1 |    2.1 |    12.7% | $0.49 |    $0.05 |     2.9 |
|   4 | codex  |       14 |   2 |       20 |   5 |   8 |       21.2 |    1.2 |     5.8% | $0.39 |    $0.06 |     2.6 |
|   5 | codex  |       14 |   3 |       23 |   7 |   6 |       26.3 |    3.3 |     8.8% | $0.34 |    $0.07 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |        30 |        0 |        0.0 |    0.0 |     0.0% |       – |
| codex       | Chao2     |         6 |       23 |       26.4 |    3.4 |     9.3% |       – |
| all sources | Chao2     |        36 |       23 |        5.0 |    4.0 |    11.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                 | where                                                                       | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|----------|
| D1  | A mode can fail to activate its default tool when the tool registers after mode entry.                 | packages/routing/src/tools/useModeDefaultTool.ts:33                         |     1 |     1 | medium   |
| D2  | Shared composite options silently accept incompatible field schemas.                                   | packages/routing/src/tools/toolOptionPrefs.ts:71 (repairShape)              |     2 |     4 | medium   |
| D3  | Reading option preferences retains an unbounded cache of owners and store snapshots.                   | packages/routing/src/tools/toolOptionPrefs.ts:208 (prefsToolOptionValues)   |     2 |     4 | medium   |
| D4  | Nested tool options appear in preferences but are omitted from their actions.                          | packages/routing/src/tools/toolOptions.ts:164 (optionKeys)                  |     2 |     4 | medium   |
| D5  | Declared and live shortcut lists disagree when aliases are repeated.                                   | packages/routing/src/tools/toolShortcuts.ts:36 (declaredToolShortcuts)      |     2 |     2 | low      |
| D6  | A later action attempt can redirect an edit to an earlier operation to the wrong tool.                 | packages/routing/src/tools/tuneToolOptions.ts:49 (tuneToolOptions)          |     2 |     4 | medium   |
| D7  | Removing the mode registry leaves the mode's temporary default tool active.                            | packages/routing/src/tools/useModeDefaultTool.ts:31 (useModeDefaultTool)    |     2 |     4 | medium   |
| D8  | Entering and leaving a mode before React commits leaves the mode's default tool active.                | packages/routing/src/tools/useModeDefaultTool.ts:36 (useModeDefaultTool)    |     2 |     4 | medium   |
| D9  | Reordering a tool registry leaves tools in their previous registration order.                          | packages/routing/src/tools/useTools.ts:110 (sameRecord)                     |     2 |     3 | medium   |
| D10 | Editing the last operation cannot clear a clearable tool option.                                       | packages/routing/src/tools/toolOptions.ts:208 (keepToolOptions)             |     2 |     4 | medium   |
| D11 | Host defaults for shared option groups are silently dropped.                                           | packages/routing/src/tools/toolOptionPrefs.ts:166 (toolOptionsPrefs)        |     2 |     2 | low      |
| D12 | A tool group can collide with a dotted tool ID depending on input order.                               | packages/routing/src/tools/toolOptionPrefs.ts:112 (placeToolGroup)          |     3 |     2 | medium   |
| D13 | Canvases that share an option store also share Shift-wheel burst state.                                | packages/routing/src/tools/toolOptionSteps.ts:115 (wheelSizeAction)         |     3 |     3 | medium   |
| D14 | Mounting the same tool in both slots can erase its focus eligibility.                                  | packages/routing/src/tools/useTools.ts:157 (slotSources)                    |     3 |     2 | medium   |
| D15 | Clearing a clearable shared enum can restore its old default.                                          | packages/routing/src/tools/toolOptionPrefs.ts:48 (widened)                  |     3 |     2 | medium   |
| D16 | Widening a plain enum with an encoded enum can lose the encoded value.                                 | packages/routing/src/tools/toolOptionPrefs.ts:48 (widened)                  |     3 |     2 | medium   |
| D17 | Editing an unrelated setting on the last operation can overwrite a newer option value.                 | packages/routing/src/tools/tuneToolOptions.ts:56 (tuneToolOptions)          |     3 |     1 | medium   |
| D18 | Flattening a recursive tool-set reference overflows the call stack.                                    | packages/routing/src/tools/toolSet.ts:48 (toolIdsOf)                        |     3 |     3 | low      |
| D19 | Shared structured options can apply incorrect constraints to fields whose names match schema metadata. | packages/routing/src/tools/toolOptionPrefs.ts:71 (repairShape)              |     4 |     1 | medium   |
| D20 | Refreshing a tool definition causes the last-operation panel to lose its owner.                        | packages/routing/src/tools/useToolOptionValues.ts:59 (useToolOptionTunings) |     4 |     1 | medium   |
| D21 | Tool options ignore bounds derived from sibling options.                                               | packages/routing/src/tools/toolOptions.ts:155 (readHeld)                    |     5 |     1 | medium   |
| D22 | Shared numeric defaults can pass validation outside every tool's range.                                | packages/routing/src/tools/toolOptionPrefs.ts:168 (toolOptionsPrefs)        |     5 |     1 | low      |
| D23 | A missing active tool can cancel gestures when the shared focus changes.                               | packages/routing/src/tools/useToolLifecycle.ts:45 (useToolLifecycle)        |     5 |     1 | medium   |
