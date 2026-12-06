# prefs_2: saturation

Repeated blind reviews of the area `prefs_2` (22 files, 1614 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $1.09, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.11. `skulkr scour report prefs_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       15 |  15 |       16 |  16 |   0 |       76.0 |   60.0 |    88.2% | $0.36 |    $0.02 |     2.8 |
|   3 | codex  |       19 |   8 |       24 |  13 |  11 |       29.1 |    5.1 |    20.1% | $0.45 |    $0.03 |     3.2 |
|   4 | codex  |       17 |   5 |       29 |  15 |   4 |       50.1 |   21.1 |    24.0% | $0.41 |    $0.04 |     2.9 |
|   5 | codex  |       16 |   4 |       33 |  18 |   3 |       76.2 |   43.2 |    24.1% | $0.41 |    $0.05 |     2.6 |
|   6 | codex  |       18 |   4 |       37 |  18 |   6 |       59.5 |   22.5 |    18.0% | $0.41 |    $0.06 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       37 |       60.1 |   23.1 |    18.4% |       – |
| all sources | Chao2     |         7 |       37 |        6.0 |   23.1 |    18.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                | where                                                                                                                                                         | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Saving a nonempty custom list or map without an item schema throws before the preference is written.  | packages/prefs/src/storeWrites.ts:16,22                                                                                                                       |     1 |     1 | medium   |
| D2  | A failed prefs open can leave the record cache subscribed                                             | packages/prefs/src/open.ts:36 (openPrefs), packages/prefs/src/open.ts:57 (openPrefsCacheSync)                                                                 |     2 |     5 | medium   |
| D3  | Reordering numeric group keys leaves them in numeric order                                            | packages/prefs/src/order.ts:48 (orderPrefGroup)                                                                                                               |     2 |     5 | low      |
| D4  | Scoped unit composition retains an offset that cancels out                                            | packages/prefs/src/scopedUnit.ts:25 (unitScopedPrefUnit)                                                                                                      |     2 |     5 | medium   |
| D5  | Writing AUTO bypasses the values source's auto eligibility check                                      | packages/prefs/src/sources/valuesSource.ts:49 (createValuesSource)                                                                                            |     2 |     5 | medium   |
| D6  | Toggle and choice bindings bypass leaf encodings                                                      | packages/prefs/src/prefBindings.ts:23 (useLeaf), packages/prefs/src/prefBindings.ts:34 (usePrefToggle), packages/prefs/src/prefBindings.ts:48 (usePrefChoice) |     2 |     5 | medium   |
| D7  | Auto toggles can pass undefined to a controlled checkbox                                              | packages/prefs/src/prefBindings.ts:33 (usePrefToggle)                                                                                                         |     2 |     3 | medium   |
| D8  | Turning Auto off leaves an auto-starting clearable leaf in Auto                                       | packages/prefs/src/store.ts:184 (createPrefsStore)                                                                                                            |     2 |     3 | medium   |
| D9  | Flushing a closed prefs store can persist its session-only writes                                     | packages/prefs/src/store.ts:221 (createPrefsStore)                                                                                                            |     2 |     4 | medium   |
| D10 | A selection update drops the target's sibling fields                                                  | packages/prefs/src/sources/selectionSource.ts:45 (createSelectionSource)                                                                                      |     2 |     5 | medium   |
| D11 | Changing the last use of a selector discards readable legacy preferences                              | packages/prefs/src/snapshot.ts:57 (readStored), packages/prefs/src/splitCheck.ts:36 (prefSelectors)                                                           |     2 |     5 | medium   |
| D12 | Pinning Auto loses a valid no-paint value                                                             | packages/prefs/src/store.ts:184 (createPrefsStore)                                                                                                            |     2 |     5 | medium   |
| D13 | Reopening a hook store before its prior close drains can read old values                              | packages/prefs/src/usePrefsStore.ts:69 (closeUnheldSoon)                                                                                                      |     2 |     2 | medium   |
| D14 | Dotted weight options can make a selector animation reach another selector                            | packages/prefs/src/weightAxes.ts:22 (createWeightAxes)                                                                                                        |     2 |     5 | low      |
| D15 | A dependency edit during CSS generation can leave the virtual stylesheet stale                        | packages/prefs/src/vite.ts:73 (weaselPrefsCss load), packages/prefs/src/vite.ts:79 (weaselPrefsCss watchChange)                                               |     2 |     1 | low      |
| D16 | Resetting overlapping paths can write the same preference twice                                       | packages/prefs/src/sources/policy.ts:17 (sourceResetPlan)                                                                                                     |     2 |     2 | low      |
| D17 | The toggle binding's Checkbox example is incomplete JSX.                                              | packages/prefs/src/prefBindings.ts:28 (usePrefToggle)                                                                                                         |     3 |     1 | low      |
| D18 | The hook can keep returning a store that a consumer has already closed.                               | packages/prefs/src/usePrefsStore.ts:75 (acquire)                                                                                                              |     3 |     2 | medium   |
| D19 | Persisting dotted object fields to JSON loses allowed infinity values.                                | packages/prefs/src/storeWrites.ts:28 (encodeInfinity)                                                                                                         |     3 |     1 | medium   |
| D20 | Closing a shared hook store twice can overwrite its detached values.                                  | packages/prefs/src/usePrefsStore.ts:42 (lent)                                                                                                                 |     3 |     3 | medium   |
| D21 | Removing a nested selector can make valid new preference writes unreadable.                           | packages/prefs/src/storeWrites.ts:107 (prefWrites)                                                                                                            |     3 |     1 | medium   |
| D22 | Proposed option values bypass store repair when used as fallbacks.                                    | packages/prefs/src/snapshot.ts:68 (resolveHeld)                                                                                                               |     3 |     2 | medium   |
| D23 | Adjacent partners can form a paired row without their declaring leaf.                                 | packages/prefs/src/pair.ts:27 (pairRuns)                                                                                                                      |     3 |     1 | low      |
| D24 | The prefs stylesheet drops the Vite project's custom resolution conditions.                           | packages/prefs/src/vite.ts:42 (weaselPrefsCss)                                                                                                                |     3 |     1 | medium   |
| D25 | Opening prefs with a rejected schema can still migrate stored records.                                | packages/prefs/src/open.ts:35 (openPrefs), packages/prefs/src/open.ts:47 (openPrefsSync)                                                                      |     4 |     1 | medium   |
| D26 | A failed stylesheet build leaves edits to the schema untracked.                                       | packages/prefs/src/vite.ts:70 (weaselPrefsCss.load)                                                                                                           |     4 |     2 | medium   |
| D27 | Reset planning skips stored overrides in inactive selector options.                                   | packages/prefs/src/sources/policy.ts:14 (sourceResetPlan), packages/prefs/src/sources/policy.ts:26 (sourceLeafIsAtReset)                                      |     4 |     1 | medium   |
| D28 | Ties among integer-like weight options ignore schema order.                                           | packages/prefs/src/snapshot.ts:174 (weightsUnder)                                                                                                             |     4 |     2 | low      |
| D29 | An alias with the same path as its target shadows that target during reset and Auto operations.       | packages/prefs/src/sources/policy.ts:17 (sourceResetPlan), packages/prefs/src/sources/valuesSource.ts:42 (createValuesSource)                                 |     4 |     1 | medium   |
| D30 | Resetting a leaf that defaults to pinned leaves it in Auto.                                           | packages/prefs/src/sources/valuesSource.ts:77 (createValuesSource)                                                                                            |     5 |     1 | medium   |
| D31 | An explicit empty value cannot be persisted as pinned for a clearable preference that starts in Auto. | packages/prefs/src/storeWrites.ts:79 (prefWrites)                                                                                                             |     5 |     1 | medium   |
| D32 | A form skips resetting a stored override when its value equals the unscoped default.                  | packages/prefs/src/sources/policy.ts:17 (sourceResetPlan)                                                                                                     |     5 |     1 | medium   |
| D33 | Reusing the same Vite plugin across roots serves the first root's stylesheet for later roots.         | packages/prefs/src/vite.ts:60 (weaselPrefsCss)                                                                                                                |     5 |     1 | low      |
| D34 | A formerly scoped selector stops selecting its displayed option.                                      | packages/prefs/src/snapshot.ts:132 (createSnapshots)                                                                                                          |     6 |     1 | medium   |
| D35 | A choice binding becomes uncontrolled when an Auto preference has no auto value.                      | packages/prefs/src/prefBindings.ts:45 (usePrefChoice)                                                                                                         |     6 |     1 | medium   |
| D36 | Whole-scope writes retain undefined members that disappear in JSON storage.                           | packages/prefs/src/storeWrites.ts:91 (prefWrites.set)                                                                                                         |     6 |     1 | medium   |
| D37 | Record markers cause unstamped application objects to be mistaken for stamped or Auto records.        | packages/prefs/src/stamp.ts:20 (isStampedRecord), packages/prefs/src/stamp.ts:39 (isAutoRecord)                                                               |     6 |     1 | low      |
