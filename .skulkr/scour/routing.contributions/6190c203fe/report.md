# routing.contributions: saturation

Repeated blind reviews of the area `routing.contributions` (10 files, 836 lines) at the frozen commit
`6190c203fe`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.23. `skulkr scour report routing.contributions` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        7 |   7 |        7 |   7 |   0 |          – |      – |        – | $0.49 |    $0.07 |     1.7 |
|   2 | codex  |        6 |   2 |        9 |   5 |   4 |       10.6 |    1.6 |    14.8% | $0.50 |    $0.11 |     1.7 |
|   3 | codex  |        6 |   3 |       12 |   7 |   3 |       17.4 |    5.4 |    25.8% | $0.44 |    $0.12 |     1.3 |
|   4 | codex  |        4 |   3 |       15 |  10 |   3 |       27.5 |   12.5 |    36.2% | $0.31 |    $0.12 |     1.3 |
|   5 | codex  |        5 |   4 |       19 |  13 |   4 |       35.9 |   16.9 |    40.2% | $0.58 |    $0.12 |     2.4 |
|   6 | codex  |        5 |   1 |       20 |  11 |   6 |       28.4 |    8.4 |    27.4% | $0.36 |    $0.13 |     1.4 |
|   7 | codex  |        4 |   1 |       21 |  11 |   7 |       28.4 |    7.4 |    24.5% | $0.42 |    $0.15 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       11 |       14.4 |    3.4 |    23.1% |       – |
| all sources | Chao2     |        28 |       27 |        7.0 |   10.2 |    23.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                                          | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | When two useContributions callers mount together, the last to mount seeds focus, though the first should    | packages/routing/src/contributions/useContributions.ts:76 (useContributions, first-mount sync) |     – |     0 | medium   |
| D2  | The development conflict check can crash on valid binding parameters                                        | packages/routing/src/contributions/useContributions.ts:179 (useRouteConflictReport)            |     – |     0 | medium   |
| D3  | Enabling a keymap with an empty id produces an inconsistent live scope                                      | packages/routing/src/contributions/assemble.ts:78 (assembleEntries)                            |     – |     0 | low      |
| D4  | Route conflict checks miss a binding that starts sharing a predicate                                        | packages/routing/src/contributions/useContributions.ts:161 (useRouteConflictReport)            |     – |     0 | low      |
| D5  | Rebinding an offhand hold to a modifier leaves tool gestures blocked                                        | packages/routing/src/contributions/assemble.ts:27 (scopeBindings)                              |     – |     0 | medium   |
| D6  | Sibling contribution registries hide each other's offhand shortcuts                                         | packages/routing/src/contributions/useContributions.ts:231 (useOffhandAction)                  |     – |     0 | medium   |
| D7  | Alternative modifier keys can engage a tool whose unmodified bindings then fail                             | packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)                        |     1 |     5 | medium   |
| D8  | An offhand override can loosen bindings in an open keymap                                                   | packages/routing/src/contributions/assemble.ts:27 (scopeBindings)                              |     1 |     1 | low      |
| D9  | Programmatic holds relax modifiers for a key that was never pressed                                         | packages/routing/src/contributions/assemble.ts:27 (scopeBindings)                              |     1 |     2 | low      |
| D10 | Mode-machine shortcuts consume keys for lifecycle operations that the machine refuses                       | packages/routing/src/contributions/modeShortcuts.ts:83 (createModeShortcutsContribution)       |     1 |     2 | medium   |
| D11 | Updating an unrelated hold changes which mounted caller wins a contested key                                | packages/routing/src/contributions/useOffhandAction.ts:70 (useOffhandAction)                   |     1 |     3 | medium   |
| D12 | A valid zero-valued overlay is dropped                                                                      | packages/routing/src/contributions/useContributions.ts:129 (useContributions)                  |     1 |     2 | low      |
| D13 | A mode-barred offhand tool can steal a permitted tool's trigger                                             | packages/routing/src/contributions/useOffhandAction.ts:42 (addHolds)                           |     1 |     1 | medium   |
| D14 | Equivalent case-insensitive offhand triggers register duplicate bindings                                    | packages/routing/src/contributions/useOffhandAction.ts:28 (mergedSpecs)                        |     2 |     1 | low      |
| D15 | An omitted optional dep can become a non-callable source                                                    | packages/routing/src/contributions/types.ts:76 (ContributionDeps)                              |     2 |     1 | medium   |
| D16 | Two held modifier tools can block each other's ordinary drag bindings                                       | packages/routing/src/contributions/assemble.ts:27 (scopeBindings)                              |     3 |     2 | medium   |
| D17 | A shared tool id can engage on a modifier that its bindings still forbid                                    | packages/routing/src/contributions/useOffhandAction.ts:28 (mergedSpecs)                        |     3 |     1 | medium   |
| D18 | Keymap eligibility silently disables the same entry's other eligibility flags                               | packages/routing/src/contributions/eligibility.ts:43 (liveScope)                               |     3 |     1 | low      |
| D19 | The older held tool's overlay draws over the newer held tool's                                              | packages/routing/src/contributions/useContributions.ts:134 (useContributions)                  |     4 |     1 | medium   |
| D20 | Merging equivalent offhand keys can retain stale capability restrictions                                    | packages/routing/src/contributions/useOffhandAction.ts:32 (mergedSpecs)                        |     4 |     4 | medium   |
| D21 | The overlay-position contract promises a collapse that changes paint order                                  | packages/routing/src/contributions/types.ts:81 (OverlayPosition)                               |     4 |     2 | low      |
| D22 | An offhand shortcut that includes a modifier blocks the held tool's ordinary unmodified bindings            | packages/routing/src/contributions/heldModifier.ts:32 (heldModifierFor)                        |     5 |     2 | medium   |
| D23 | Rebinding an offhand key mid-hold changes which modifier the existing hold tolerates                        | packages/routing/src/contributions/assemble.ts:27 (scopeBindings)                              |     5 |     2 | medium   |
| D24 | Holding Escape can leave a mode after only one physical press                                               | packages/routing/src/contributions/modeShortcuts.ts:89 (createModeShortcutsContribution)       |     5 |     1 | medium   |
| D25 | Two leaving shortcuts on the same chord silently shadow one another                                         | packages/routing/src/contributions/modeShortcuts.ts:90 (createModeShortcutsContribution)       |     5 |     1 | low      |
| D26 | Rebinding a mode shortcut drops its between-gestures safeguard                                              | packages/routing/src/contributions/modeShortcuts.ts:144 (shortcutAction)                       |     6 |     1 | medium   |
| D27 | Two mode-entry shortcuts on the same chord go unreported as a conflict when both mode targets are available | packages/routing/src/contributions/modeShortcuts.ts:81 (createModeShortcutsContribution)       |     7 |     1 | low      |
