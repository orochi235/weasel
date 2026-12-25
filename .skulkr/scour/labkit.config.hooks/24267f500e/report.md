# labkit.config.hooks: saturation

Repeated blind reviews of the area `labkit.config.hooks` (7 files, 844 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.18. `skulkr scour report labkit.config.hooks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |       11 |  11 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.32 |    $0.03 |     1.8 |
|   3 | codex  |       11 |   4 |       15 |   8 |   7 |       18.0 |    3.0 |    19.4% | $0.33 |    $0.04 |     2.2 |
|   4 | codex  |       11 |   4 |       19 |   9 |   6 |       24.1 |    5.1 |    18.9% | $0.42 |    $0.06 |     2.3 |
|   5 | codex  |       13 |   2 |       21 |   5 |  11 |       21.9 |    0.9 |     5.2% | $0.39 |    $0.07 |     2.7 |
|   6 | codex  |        6 |   6 |       27 |  11 |  11 |       31.6 |    4.6 |    15.1% | $0.40 |    $0.07 |     1.6 |
|   7 | codex  |        6 |   3 |       30 |  11 |  14 |       33.7 |    3.7 |    13.3% | $0.42 |    $0.08 |     1.7 |
|   8 | codex  |        6 |   2 |       32 |  11 |  14 |       35.8 |    3.8 |    12.6% | $0.33 |    $0.08 |     1.2 |
|   9 | codex  |        7 |   3 |       35 |  13 |  14 |       40.4 |    5.4 |    14.4% | $0.41 |    $0.09 |     1.7 |
|  10 | codex  |        6 |   1 |       36 |  14 |  12 |       43.4 |    7.4 |    15.3% | $0.35 |    $0.09 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       15 |       29.4 |   14.4 |    27.5% |       – |
| all sources | Chao2     |        11 |       36 |       10.0 |    7.4 |    15.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                        | where                                                                                                                                                                           | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A shared prefix can replace a distinct checkbox label with its section heading                                | packages/labkit/src/config/stutter.ts:17 (stutters)                                                                                                                             |     2 |     4 | medium   |
| D2  | Exported groups put encoded option labels in stored defaults                                                  | packages/labkit/src/config/toPrefs.ts:59 (defaultsOf)                                                                                                                           |     2 |     4 | medium   |
| D3  | Exporting and reimporting a config drops its external condition schema                                        | packages/labkit/src/config/toPrefs.ts:145 (prefsFromConfig)                                                                                                                     |     2 |     4 | medium   |
| D4  | ConfigPath omits writable children of optional records                                                        | packages/labkit/src/config/types.ts:336 (ConfigPath)                                                                                                                            |     2 |     2 | medium   |
| D5  | ValueAtPath loses the type of optional and variant-specific fields                                            | packages/labkit/src/config/types.ts:342 (ValueAtPath)                                                                                                                           |     2 |     2 | medium   |
| D6  | Visibility helpers ignore the external schema carried by the resolved config                                  | packages/labkit/src/config/visible.ts:105 (isRowVisible), packages/labkit/src/config/visible.ts:122 (isRowEnabled), packages/labkit/src/config/visible.ts:163 (conditionedLeaf) |     2 |     2 | medium   |
| D7  | Aliases skip function conditions on intermediate aliases                                                      | packages/labkit/src/config/visible.ts:85 (statusAt)                                                                                                                             |     2 |     1 | medium   |
| D8  | Aliased external actions cannot show their pressed state                                                      | packages/labkit/src/config/visible.ts:142 (isRowActive)                                                                                                                         |     2 |     4 | medium   |
| D9  | An externally aliased dialog keeps judging its fields against the saved value                                 | packages/labkit/src/config/visible.ts:35 (aliasTargetsOf)                                                                                                                       |     2 |     2 | medium   |
| D10 | A compound dialog can hide a field even though its controlling switch appears on                              | packages/labkit/src/config/visible.ts:59 (readerOver)                                                                                                                           |     2 |     2 | medium   |
| D11 | A numeric section title moves the section ahead of earlier rows on export                                     | packages/labkit/src/config/toPrefs.ts:16 (claimSlug)                                                                                                                            |     2 |     2 | low      |
| D12 | Conditions on unset encoded external settings decode a display default as stored data.                        | packages/labkit/src/config/visible.ts:57 (readerOver)                                                                                                                           |     3 |     2 | medium   |
| D13 | Numeric schema keys cannot be addressed through the typed instrument writer.                                  | packages/labkit/src/config/types.ts:336 (ConfigPath)                                                                                                                            |     3 |     3 | low      |
| D14 | Replacing an instrument's config leaves its resolved controls stale.                                          | packages/labkit/src/config/useConfigSchema.ts:32 (useConfigSchema)                                                                                                              |     3 |     2 | low      |
| D15 | A hidden object field can appear visible when nested under a section.                                         | packages/labkit/src/config/visible.ts:112 (isRowVisible)                                                                                                                        |     3 |     2 | low      |
| D16 | Conditions cannot read entries from local lists.                                                              | packages/labkit/src/config/visible.ts:59 (readerOver), packages/labkit/src/config/visible.ts:35 (aliasTargetsOf)                                                                |     4 |     2 | medium   |
| D17 | Group-relative action conditions read a setting at the root.                                                  | packages/labkit/src/config/visible.ts:142 (isRowActive)                                                                                                                         |     4 |     1 | medium   |
| D18 | The schema walk and the panel evaluate group-relative visibility differently.                                 | packages/labkit/src/config/visible.ts:204 (isConfigNodeShown)                                                                                                                   |     4 |     2 | medium   |
| D19 | A typed nested write can replace a Date with a plain object.                                                  | packages/labkit/src/config/types.ts:319 (Branching), packages/labkit/src/config/types.ts:336 (ConfigPath)                                                                       |     4 |     1 | medium   |
| D20 | Exporting a group changes the base used to resolve its group-relative conditions.                             | packages/labkit/src/config/toPrefs.ts:65 (groupOf)                                                                                                                              |     5 |     1 | medium   |
| D21 | A compound dialog draft can make an independently hidden field visible.                                       | packages/labkit/src/config/visible.ts:177 (conditionedLeaf)                                                                                                                     |     5 |     1 | medium   |
| D22 | A nested union path loses its value type when a sibling variant lacks that path                               | packages/labkit/src/config/types.ts:362 (ValueAtPathIn)                                                                                                                         |     6 |     3 | medium   |
| D23 | Stutter detection treats distinct labels as inflections of one another                                        | packages/labkit/src/config/stutter.ts:31 (grownFrom)                                                                                                                            |     6 |     5 | low      |
| D24 | Numeric row keys move ahead of earlier sections on prefs export                                               | packages/labkit/src/config/toPrefs.ts:126 (membersOf)                                                                                                                           |     6 |     1 | low      |
| D25 | Row activity does not follow an alias at the row's own path                                                   | packages/labkit/src/config/visible.ts:140 (isRowActive)                                                                                                                         |     6 |     4 | medium   |
| D26 | Schema-walk visibility ignores conditions supplied by config rules                                            | packages/labkit/src/config/visible.ts:227 (isConfigNodeShown)                                                                                                                   |     6 |     2 | medium   |
| D27 | Paths through a numeric index signature accept a value of any type                                            | packages/labkit/src/config/types.ts:354 (ConfigKeyNamed)                                                                                                                        |     6 |     5 | medium   |
| D28 | Prefs conversion puts sections ahead of loose controls that came before them, so the original order is lost   | packages/labkit/src/config/toPrefs.ts:122 (membersOf)                                                                                                                           |     7 |     3 | low      |
| D29 | A matrix loses its alias targets when the alias overlay is declared on its schema                             | packages/labkit/src/config/visible.ts:38 (aliasTargetsOf)                                                                                                                       |     7 |     1 | medium   |
| D30 | An action converted to prefs can throw when a prefs surface invokes it                                        | packages/labkit/src/config/toPrefs.ts:47 (leafOf)                                                                                                                               |     7 |     1 | medium   |
| D31 | Plural labels ending in 'ies' are not recognized as grown from their singular, so the heading is not promoted | packages/labkit/src/config/stutter.ts:27 (grownFrom)                                                                                                                            |     8 |     1 | low      |
| D32 | Compound dialogs ignore functional disable conditions when re-evaluating against the changing draft           | packages/labkit/src/config/visible.ts:176 (conditionedLeaf)                                                                                                                     |     8 |     1 | medium   |
| D33 | Exported group defaults store entries for button and alias rows, which hold no stored value                   | packages/labkit/src/config/toPrefs.ts:65 (defaultsOf)                                                                                                                           |     9 |     1 | low      |
| D34 | An expanded alias reports its external target as enabled even when the target's schema disables it            | packages/labkit/src/config/visible.ts:78 (statusAt)                                                                                                                             |     9 |     1 | medium   |
| D35 | A compound field can be hidden inside its own open dialog                                                     | packages/labkit/src/config/visible.ts:194 (withRowShown)                                                                                                                        |     9 |     1 | low      |
| D36 | An alias chain is reported visible even though its renderer resolves no target for it                         | packages/labkit/src/config/visible.ts:74 (statusAt)                                                                                                                             |    10 |     1 | medium   |
