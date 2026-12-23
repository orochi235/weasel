# routing.tools.options: saturation

Repeated blind reviews of the area `routing.tools.options` (14 files, 1482 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D41 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report routing.tools.options` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.31 |    $0.03 |     2.1 |
|   3 | codex  |       17 |   7 |       17 |   7 |  10 |       18.6 |    1.6 |    10.7% | $0.49 |    $0.05 |     2.9 |
|   4 | codex  |       14 |   2 |       19 |   5 |   7 |       20.3 |    1.3 |     6.5% | $0.39 |    $0.06 |     2.6 |
|   5 | codex  |       14 |   3 |       22 |   7 |   6 |       25.3 |    3.3 |     9.2% | $0.34 |    $0.07 |     2.3 |
|   6 | codex  |        2 |   2 |       24 |   9 |   6 |       29.6 |    5.6 |    12.9% | $0.17 |    $0.07 |     0.1 |
|   7 | codex  |       10 |   9 |       33 |  18 |   6 |       56.1 |   23.1 |    25.3% | $0.47 |    $0.07 |     2.4 |
|   8 | codex  |        7 |   3 |       36 |  17 |  10 |       48.6 |   12.6 |    20.5% | $0.39 |    $0.07 |     1.4 |
|   9 | codex  |        8 |   2 |       38 |  17 |   8 |       54.1 |   16.1 |    19.3% | $0.36 |    $0.08 |     1.4 |
|  10 | codex  |        9 |   4 |       42 |  19 |  10 |       58.2 |   16.2 |    19.3% | $0.41 |    $0.08 |     1.7 |
|  11 | codex  |        5 |   1 |       43 |  19 |  10 |       59.4 |   16.4 |    18.5% | $0.35 |    $0.09 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       21 |       36.0 |   15.0 |    26.5% |       – |
| all sources | Chao2     |        42 |       58 |       11.0 |   25.4 |    21.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                                       | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|----------|
| D1  | A mode can fail to activate its default tool when the tool registers after mode entry.                                                   | packages/routing/src/tools/useModeDefaultTool.ts:33                         |     1 |     1 | medium   |
| D2  | Shared composite options silently accept incompatible field schemas.                                                                     | packages/routing/src/tools/toolOptionPrefs.ts:71 (repairShape)              |     2 |     4 | medium   |
| D3  | Reading option preferences retains an unbounded cache of owners and store snapshots.                                                     | packages/routing/src/tools/toolOptionPrefs.ts:208 (prefsToolOptionValues)   |     2 |     4 | medium   |
| D4  | Nested tool options appear in preferences but are omitted from their actions.                                                            | packages/routing/src/tools/toolOptions.ts:164 (optionKeys)                  |     2 |     4 | medium   |
| D5  | Declared and live shortcut lists disagree when aliases are repeated.                                                                     | packages/routing/src/tools/toolShortcuts.ts:36 (declaredToolShortcuts)      |     2 |     2 | low      |
| D6  | A later action attempt can redirect an edit to an earlier operation to the wrong tool.                                                   | packages/routing/src/tools/tuneToolOptions.ts:49 (tuneToolOptions)          |     2 |     4 | medium   |
| D7  | Removing the mode registry leaves the mode's temporary default tool active.                                                              | packages/routing/src/tools/useModeDefaultTool.ts:31 (useModeDefaultTool)    |     2 |     4 | medium   |
| D8  | Entering and leaving a mode before React commits leaves the mode's default tool active.                                                  | packages/routing/src/tools/useModeDefaultTool.ts:36 (useModeDefaultTool)    |     2 |     4 | medium   |
| D9  | Reordering a tool registry leaves tools in their previous registration order.                                                            | packages/routing/src/tools/useTools.ts:110 (sameRecord)                     |     2 |     3 | medium   |
| D10 | Editing the last operation cannot clear a clearable tool option.                                                                         | packages/routing/src/tools/toolOptions.ts:208 (keepToolOptions)             |     2 |     4 | medium   |
| D11 | Host defaults for shared option groups are silently dropped.                                                                             | packages/routing/src/tools/toolOptionPrefs.ts:166 (toolOptionsPrefs)        |     2 |     2 | low      |
| D12 | A tool group can collide with a dotted tool ID depending on input order.                                                                 | packages/routing/src/tools/toolOptionPrefs.ts:112 (placeToolGroup)          |     3 |     2 | medium   |
| D13 | Canvases that share an option store also share Shift-wheel burst state.                                                                  | packages/routing/src/tools/toolOptionSteps.ts:115 (wheelSizeAction)         |     3 |     4 | medium   |
| D14 | Mounting the same tool in both slots can erase its focus eligibility.                                                                    | packages/routing/src/tools/useTools.ts:157 (slotSources)                    |     3 |     2 | medium   |
| D15 | Clearing a clearable shared enum can restore its old default.                                                                            | packages/routing/src/tools/toolOptionPrefs.ts:48 (widened)                  |     3 |     2 | medium   |
| D16 | Widening a plain enum with an encoded enum can lose the encoded value.                                                                   | packages/routing/src/tools/toolOptionPrefs.ts:48 (widened)                  |     3 |     2 | medium   |
| D17 | Editing an unrelated setting on the last operation can overwrite a newer option value.                                                   | packages/routing/src/tools/tuneToolOptions.ts:56 (tuneToolOptions)          |     3 |     1 | medium   |
| D18 | Flattening a recursive tool-set reference overflows the call stack.                                                                      | packages/routing/src/tools/toolSet.ts:48 (toolIdsOf)                        |     3 |     3 | low      |
| D19 | Shared structured options can apply incorrect constraints to fields whose names match schema metadata.                                   | packages/routing/src/tools/toolOptionPrefs.ts:71 (repairShape)              |     4 |     1 | medium   |
| D20 | Refreshing a tool definition causes the last-operation panel to lose its owner.                                                          | packages/routing/src/tools/useToolOptionValues.ts:59 (useToolOptionTunings) |     4 |     1 | medium   |
| D21 | Tool options ignore bounds derived from sibling options.                                                                                 | packages/routing/src/tools/toolOptions.ts:155 (readHeld)                    |     5 |     1 | medium   |
| D22 | Shared numeric defaults can pass validation outside every tool's range.                                                                  | packages/routing/src/tools/toolOptionPrefs.ts:168 (toolOptionsPrefs)        |     5 |     1 | low      |
| D23 | A missing active tool can cancel gestures when the shared focus changes.                                                                 | packages/routing/src/tools/useToolLifecycle.ts:45 (useToolLifecycle)        |     5 |     1 | medium   |
| D24 | `ToolsApi.hotkeyEngaged` can name another canvas's tool                                                                                  | packages/routing/src/tools/useTools.ts:211 (useTools)                       |     – |     0 | low      |
| D25 | A shared number option held at ±Infinity reads as the default instead of being clamped, for a tool whose leaf is not endless             | packages/routing/src/tools/toolOptions.ts:141 (readHeld)                    |     – |     0 | low      |
| D26 | liveTool picks a held tool that the active mode bars, so tool options and step keys follow a tool that input does not route to           | packages/routing/src/tools/toolOptions.ts:116 (liveTool)                    |     – |     0 | medium   |
| D27 | useToolOptionParams passes values.subscribe to useSyncExternalStore unbound, losing its `this`                                           | packages/routing/src/tools/useToolOptionValues.ts:33 (useToolOptionParams)  |     – |     0 | low      |
| D28 | toolOptionsPrefs silently ignores a host shared default whose key no tool names                                                          | packages/routing/src/tools/toolOptionPrefs.ts:141 (toolOptionsPrefs)        |     – |     0 | low      |
| D29 | withoutTools gives an unlabeled tool set the heading "<Id> without"                                                                      | packages/routing/src/tools/toolSet.ts:77 (withoutTools)                     |     – |     0 | low      |
| D30 | toolOptionsPrefs throws a misleading "would share one place" error when one tool is listed twice                                         | packages/routing/src/tools/toolOptionPrefs.ts:101 (placeToolGroup)          |     – |     0 | low      |
| D31 | A wheel reversal steps immediately or only after 60px of travel, depending on whether the leftover travel is exactly 0                   | packages/routing/src/tools/toolOptionSteps.ts:113 (wheelSizeAction run)     |     – |     0 | low      |
| D32 | ToolsScope remounts its children when `isolate` or an outer scope changes                                                                | packages/routing/src/tools/toolsScope.tsx:53 (ToolsScope)                   |     – |     0 | low      |
| D33 | onSwitch can fire twice for one dropped tool                                                                                             | packages/routing/src/tools/useToolLifecycle.ts:42 (useToolLifecycle effect) |     – |     0 | low      |
| D34 | withToolOptionDefault installs a caller's starting value without checking it against the option's leaf                                   | packages/routing/src/tools/toolOptions.ts:85 (withToolOptionDefault)        |     – |     0 | low      |
| D35 | A dotted tool id whose parent has no options gets a prefs group with an empty name                                                       | packages/routing/src/tools/toolOptionPrefs.ts:84 (placeToolGroup)           |     – |     0 | low      |
| D36 | A shared number option's widened leaf keeps the first tool's clearable, scale, stops and step, which may not hold over the merged range  | packages/routing/src/tools/toolOptionPrefs.ts:58 (widenedNumber)            |     – |     0 | low      |
| D37 | Releasing a programmatic hotkey hold pops the last same-id entry, removing a later keyboard hold's priority                              | packages/routing/src/tools/useTools.ts:244 (disengageHotkey)                |     – |     0 | medium   |
| D38 | steppedOption's 12-significant-digit cleanup can move a large value by more than the step                                                | packages/routing/src/tools/toolOptions.ts:226 (steppedOption)               |     – |     0 | medium   |
| D39 | steppedOption's rounding to twelve significant digits after grid snapping can make one step jump several grid points at large magnitudes | packages/routing/src/tools/toolOptions.ts:226                               |     6 |     1 | low      |
| D40 | Removing the mode registry leaves the mode's default tool active and its saved entry state stale                                         | packages/routing/src/tools/useModeDefaultTool.ts:32                         |     6 |     1 | low      |
| D41 | Nested numeric options cannot get step actions                                                                                           | packages/routing/src/tools/toolOptions.ts:182 (toolOptionLeaf)              |     7 |     5 | medium   |
| D42 | Setting a nested option default silently keeps the old default                                                                           | packages/routing/src/tools/toolOptions.ts:138 (withToolOptionDefault)       |     7 |     3 | medium   |
| D43 | Explicitly clearing a tool option restores its default                                                                                   | packages/routing/src/tools/toolOptions.ts:275 (toolOptionParams)            |     7 |     4 | medium   |
| D44 | Dependent numeric bounds change with schema field order                                                                                  | packages/routing/src/tools/toolOptions.ts:278 (toolOptionParams)            |     7 |     5 | medium   |
| D45 | Hotkey status attributes a shared hold to both canvases                                                                                  | packages/routing/src/tools/useTools.ts:215 (useTools)                       |     7 |     1 | medium   |
| D46 | Host defaults bypass the choice list for encoded enums                                                                                   | packages/routing/src/tools/toolOptionPrefs.ts:131 (takesUnrepaired)         |     7 |     1 | medium   |
| D47 | Bound step actions reserve a public parameter name implicitly                                                                            | packages/routing/src/tools/toolOptionSteps.ts:56 (liveFrom)                 |     7 |     1 | low      |
| D48 | A held operation writes its tool settings into a replacement store                                                                       | packages/routing/src/tools/tuneToolOptions.ts:47 (tuneToolOptions)          |     7 |     2 | medium   |
| D49 | Presentation leaves are passed to the action as option values                                                                            | packages/routing/src/tools/toolOptions.ts:223 (valueLeavesOf)               |     7 |     1 | low      |
| D50 | A panel edit that relaxes a sibling bound can revive an older value of the option that bound was limiting                                | packages/routing/src/tools/toolOptions.ts:304 (writeParams)                 |     8 |     2 | medium   |
| D51 | Two canvases following a shared mode can restore the mode's own default tool on exit instead of the tool active before entry             | packages/routing/src/tools/useModeDefaultTool.ts:49 (useModeDefaultTool)    |     8 |     3 | medium   |
| D52 | Rapid three-line mouse-wheel notches periodically fail to step the size                                                                  | packages/routing/src/tools/toolOptionSteps.ts:108 (wheelSizeAction)         |     8 |     2 | medium   |
| D53 | An imperative hold survives removal of its tool from the registry                                                                        | packages/routing/src/tools/useTools.ts:239 (useTools)                       |     9 |     1 | medium   |
| D54 | Declared shortcuts show duplicate chips for one activation key                                                                           | packages/routing/src/tools/toolShortcuts.ts:46 (declaredToolShortcuts)      |     9 |     2 | low      |
| D55 | A mode's late default can leave a removed tool in the active slot                                                                        | packages/routing/src/tools/useModeDefaultTool.ts:60 (useModeDefaultTool)    |    10 |     1 | medium   |
| D56 | Shared numeric options lose the sibling values their persisted bounds need                                                               | packages/routing/src/tools/toolOptionPrefs.ts:212 (toolOptionsPrefs)        |    10 |     1 | medium   |
| D57 | Equivalent separately constructed tool options are rejected as conflicting                                                               | packages/routing/src/tools/toolOptionPrefs.ts:209 (toolOptionsPrefs)        |    10 |     1 | low      |
| D58 | An immediate invocation after switching tools uses the outgoing tool's options                                                           | packages/routing/src/tools/useToolOptionValues.ts:57 (useToolOptionTunings) |    10 |     1 | medium   |
| D59 | A single mouse wheel notch can resize by multiple steps                                                                                  | packages/routing/src/tools/toolOptionSteps.ts:113 (wheelSizeAction)         |    11 |     1 | medium   |
