# labkit.config.nodes: saturation

Repeated blind reviews of the area `labkit.config.nodes` (13 files, 928 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D22 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report labkit.config.nodes` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |   9 |       10 |   9 |   1 |       19.0 |    9.0 |    66.9% | $0.27 |    $0.03 |     1.9 |
|   3 | codex  |       13 |   5 |       15 |   7 |   7 |       17.3 |    2.3 |    14.6% | $0.35 |    $0.04 |     2.3 |
|   4 | codex  |       14 |   3 |       18 |   5 |   7 |       19.3 |    1.3 |     6.8% | $0.40 |    $0.06 |     2.4 |
|   5 | codex  |       15 |   3 |       21 |   5 |   7 |       22.4 |    1.4 |     5.5% | $0.40 |    $0.07 |     2.6 |
|   6 | codex  |        6 |   6 |       27 |  11 |   7 |       34.2 |    7.2 |    14.9% | $0.32 |    $0.07 |     1.2 |
|   7 | codex  |        7 |   1 |       28 |   6 |  13 |       29.2 |    1.2 |     5.3% | $0.29 |    $0.07 |     1.1 |
|   8 | codex  |        6 |   1 |       29 |   6 |  10 |       30.6 |    1.6 |     5.6% | $0.33 |    $0.08 |     1.2 |
|   9 | codex  |        6 |   1 |       30 |   7 |   8 |       32.7 |    2.7 |     7.0% | $0.32 |    $0.09 |     1.5 |
|  10 | codex  |       12 |   5 |       35 |  11 |   8 |       41.8 |    6.8 |    10.5% | $0.65 |    $0.10 |     2.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       14 |       20.0 |    6.0 |    15.0% |       – |
| all sources | Chao2     |        11 |       35 |       10.0 |    6.9 |    10.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                          | where                                                                  | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | A union variant can redeclare its discriminator as an ordinary field, causing its default record and editor schema to disagree. | packages/labkit/src/config/compound.ts (compound.union)                |     1 |     5 | medium   |
| D2  | Sweep fallback options override a number field's declared control values                                                        | packages/labkit/src/config/fieldSweep.ts:40 (fieldSweep)               |     2 |     4 | medium   |
| D3  | A nested config field can throw before the lab's inference rules run                                                            | packages/labkit/src/config/compound.ts:90 (itemLeaf)                   |     2 |     4 | medium   |
| D4  | Imported prefs discard conditions on the root section                                                                           | packages/labkit/src/config/fromPrefs.ts:232 (configFromPrefs)          |     2 |     4 | medium   |
| D5  | An imported section can disable the switch inside its object leaf                                                               | packages/labkit/src/config/fromPrefs.ts:116 (sectionLeaves)            |     2 |     4 | medium   |
| D6  | Object builders put dotted field defaults at keys their controls cannot read                                                    | packages/labkit/src/config/compound.ts:171 (compound.object)           |     2 |     2 | medium   |
| D7  | A custom alias renderer is classified as active even when the alias never draws it                                              | packages/labkit/src/config/drawsOwn.ts:21 (drawsOwn)                   |     2 |     2 | medium   |
| D8  | Editing a list entry through locally kept over values destroys its list                                                         | packages/labkit/src/config/over.ts:35 (useKeptOver)                    |     2 |     2 | medium   |
| D9  | Clearing an overlapping trial value exposes the lab's value instead                                                             | packages/labkit/src/config/over.ts:53 (withOverValues)                 |     2 |     4 | medium   |
| D10 | An ineligible marked row prevents a later eligible control from filling the heading                                             | packages/labkit/src/config/headingLeaf.ts:21 (headingLeaf)             |     2 |     3 | low      |
| D11 | An empty stops list prevents a bounded number from sweeping by its step.                                                        | packages/labkit/src/config/fieldSweep.ts:41 (fieldSweep)               |     3 |     3 | medium   |
| D12 | Lifting a boolean or enum control into the heading removes its Auto toggle.                                                     | packages/labkit/src/config/headingLeaf.ts:28 (headingLeaf)             |     3 |     2 | medium   |
| D13 | An infinite curve step causes edits to write NaN coordinates.                                                                   | packages/labkit/src/config/curveNode.ts:16 (CurveNode.step)            |     3 |     1 | low      |
| D14 | A bounded clearable number cannot be cleared from its slider readout.                                                           | packages/labkit/src/config/numberNode.ts:26 (NumberNode.clearable)     |     3 |     1 | medium   |
| D15 | Hydration replaces an explicitly empty clearable number with its default.                                                       | packages/labkit/src/config/leaves.ts:32 (repairedConfig)               |     3 |     3 | medium   |
| D16 | A dotted member falsely collides with a group even when their children are disjoint.                                            | packages/labkit/src/config/fromPrefs.ts:147 (place)                    |     4 |     2 | medium   |
| D17 | A constant curve range produces invalid plot coordinates.                                                                       | packages/labkit/src/config/curveNode.ts:11 (CurveNode.range)           |     4 |     2 | low      |
| D18 | An instrument reads the default of a cleared shared number.                                                                     | packages/labkit/src/config/over.ts:73 (useOverAccess)                  |     4 |     2 | medium   |
| D19 | A prefs round trip rebases group-relative conditions to the wrong path.                                                         | packages/labkit/src/config/fromPrefs.ts:230 (configFromPrefs)          |     5 |     1 | medium   |
| D20 | A sweep visits stops outside the slider's range.                                                                                | packages/labkit/src/config/fieldSweep.ts:41 (fieldSweep)               |     5 |     1 | medium   |
| D21 | Over access returns encoded storage values in place of control values.                                                          | packages/labkit/src/config/over.ts:73 (useOverAccess)                  |     5 |     1 | medium   |
| D22 | A custom-rendered heading candidate blocks a later eligible candidate from filling the heading                                  | packages/labkit/src/config/headingLeaf.ts:30 (headingLeaf)             |     6 |     5 | medium   |
| D23 | Merging a prefs section can blend two map values instead of replacing one with the other                                        | packages/labkit/src/config/over.ts:63 (withOverValues)                 |     6 |     5 | medium   |
| D24 | Copy settings drops over values declared with dotted section keys                                                               | packages/labkit/src/config/over.ts:91 (overValuesIn)                   |     6 |     5 | medium   |
| D25 | Importing prefs disables an outer section's switch when that switch sits in a nested section                                    | packages/labkit/src/config/fromPrefsConditions.ts:153 (sectionLeaves)  |     6 |     4 | medium   |
| D26 | Prefs round-tripping adds valueless rows to config defaults                                                                     | packages/labkit/src/config/fromPrefs.ts:226 (configFromPrefs)          |     6 |     4 | low      |
| D27 | Auto writes recognize object fields locally but miss them in the over schema                                                    | packages/labkit/src/config/leaves.ts:47 (configLeafAt)                 |     6 |     3 | medium   |
| D28 | Schema-scoped snapshots strip extra fields from object leaf values                                                              | packages/labkit/src/config/over.ts:107 (heldBy)                        |     7 |     3 | medium   |
| D29 | Auto writes register display-only rows as settings                                                                              | packages/labkit/src/config/leaves.ts:46 (configLeafAt)                 |     8 |     1 | low      |
| D30 | A sweep omits the slider's declared infinity stop                                                                               | packages/labkit/src/config/fieldSweep.ts:44 (fieldSweep)               |     9 |     2 | medium   |
| D31 | A dotted union tag is written to the wrong property in the default                                                              | packages/labkit/src/config/compound.ts:220 (compound.union)            |    10 |     1 | medium   |
| D32 | Hydrating a split setting replaces all of its choices with the scalar default                                                   | packages/labkit/src/config/leaves.ts:34 (repairedConfig)               |    10 |     1 | high     |
| D33 | A hidden alias still runs its enable predicate                                                                                  | packages/labkit/src/config/enableFunctions.ts:31 (withEnableFunctions) |    10 |     1 | medium   |
| D34 | Importing a section with a switch inside a union leaves other variant fields enabled                                            | packages/labkit/src/config/fromPrefsConditions.ts:110 (sparedToward)   |    10 |     1 | medium   |
| D35 | Changing the suffix on a class-based number unit loses its conversion methods                                                   | packages/labkit/src/config/numberNode.ts:45 (NumberNode.suffix)        |    10 |     1 | medium   |
