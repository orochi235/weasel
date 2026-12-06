# prefs_1: saturation

Repeated blind reviews of the area `prefs_1` (16 files, 1552 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.19, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.65. `skulkr scour report prefs_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.21 |    $0.40 |     2.7 |
|   2 | claude |        2 |   1 |        4 |   3 |   1 |        4.8 |    0.8 |    36.0% | $0.76 |    $0.49 |     2.3 |
|   3 | claude |        4 |   3 |        7 |   6 |   0 |       17.0 |   10.0 |    55.6% | $0.80 |    $0.40 |     3.0 |
|   4 | claude |        3 |   1 |        8 |   6 |   1 |       13.6 |    5.6 |    45.0% | $1.10 |    $0.48 |     2.3 |
|   5 | claude |        4 |   2 |       10 |   7 |   2 |       19.8 |    9.8 |    38.3% | $0.70 |    $0.46 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude      | Chao2     |         5 |       10 |       19.8 |    9.8 |    38.3% |       – |
| all sources | Chao2     |         6 |       12 |       28.9 |   16.9 |    45.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                                   | first | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | Migrating an older alias overwrites a newer current preference because the final value write ignores the set of current records                          | packages/prefs/src/migrate.ts:111                                                       |     – |      0 | medium   |
| D2  | Merging groups that share a section key throws a TypeError because sections use members, not children, and the recursion calls Object.entries(undefined) | packages/prefs/src/merge.ts:15                                                          |     – |      0 | medium   |
| D3  | createDefaultsSource uses a selector's unset value as its option, missing the string fallback prefsCss applies                                           | packages/prefs/src/defaultsSource.ts:19 (createDefaultsSource)                          |     1 |      2 | low      |
| D4  | prefsCssAttributes writes the literal text "undefined" for a selector that reads nothing                                                                 | packages/prefs/src/css.ts:169 (prefsCssAttributes)                                      |     1 |      1 | low      |
| D5  | checkPrefCondition drops site.group when recursing for an item's showIf                                                                                  | packages/prefs/src/conditionCheck.ts:147 (checkPrefCondition)                           |     1 |      5 | low      |
| D6  | Default CSS property and attribute names from kebab collide for distinct paths, so one leaf's value silently overwrites another's                        | packages/prefs/src/css.ts:43 (kebab)                                                    |     2 |      1 | low      |
| D7  | prefsCss writes a color value with an unbalanced ( or [ verbatim, so the open block swallows every later declaration and rule                            | packages/prefs/src/css.ts:62 (cssValue, case 'color')                                   |     3 |      1 | low      |
| D8  | blendPref throws when no member weight is positive but the weights are not all zero (negative or NaN)                                                    | packages/prefs/src/blend.ts:55 (foldWeights), packages/prefs/src/blend.ts:15 (heaviest) |     3 |      2 | low      |
| D9  | runPrefsMigrations can write records yet return false, so watchPrefsVersion never flushes them                                                           | packages/prefs/src/migrate.ts:131 (runPrefsMigrations, final records loop)              |     3 |      1 | low      |
| D10 | KitSettingsFromPrefs passes the provider a new {} object on every render when `at` holds nothing, so its consumers re-render every time                  | packages/prefs/src/KitSettingsFromPrefs.tsx:35 (KitSettingsFromPrefs)                   |     4 |      1 | low      |
| D11 | usePrefGroup's setter replaces a whole object leaf with the partial patch its type admits, dropping unpatched fields                                     | packages/prefs/src/hooks.ts:53 (usePrefGroup set / write)                               |     5 |      1 | medium   |
| D12 | kitSettingsCssOptions can derive the same attribute name for two different selectors, so one overwrites the other                                        | packages/prefs/src/kitCss.ts:19 (kitSettingsCssOptions, attribute)                      |     5 |      1 | low      |
