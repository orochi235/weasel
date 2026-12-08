# gestures.grammar: saturation

Repeated blind reviews of the area `gestures.grammar` (6 files, 946 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 8 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report gestures.grammar` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        7 |   6 |        7 |   6 |   1 |       10.8 |    3.8 |    56.3% | $0.22 |    $0.03 |     1.5 |
|   3 | codex  |        6 |   2 |        9 |   5 |   3 |       11.8 |    2.8 |    22.3% | $0.25 |    $0.05 |     1.6 |
|   4 | codex  |        6 |   1 |       10 |   4 |   3 |       12.0 |    2.0 |    13.3% | $0.27 |    $0.08 |     1.6 |
|   5 | codex  |        8 |   3 |       13 |   7 |   0 |       29.8 |   16.8 |    23.1% | $0.26 |    $0.08 |     1.9 |
|   6 | codex  |        7 |   1 |       14 |   7 |   1 |       22.8 |    8.8 |    18.9% | $0.47 |    $0.11 |     1.9 |
|   7 | codex  |        6 |   0 |       14 |   7 |   0 |       32.0 |   18.0 |    16.2% | $0.44 |    $0.14 |     1.7 |
|   8 | codex  |        6 |   3 |       17 |  10 |   0 |       56.4 |   39.4 |    20.6% | $0.45 |    $0.14 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       17 |       57.0 |   40.0 |    20.7% |       – |
| claude      | Chao2     |         4 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        13 |       17 |        8.0 |   41.5 |    20.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                            | where                                                                                                               | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The wildcard-channel idle route description says the gesture can fire when any tool is idle, but the matcher requires that no channel be engaged. | packages/gestures/src/grammar/describeRoute.ts (phaseAtomParts); packages/gestures/src/ui/match.ts (matchPhaseAtom) |     1 |     8 | medium   |
| D2  | Hover-leave descriptions incorrectly apply the held-button rule to surface exits.                                                                 | packages/gestures/src/grammar/describeRoute.ts:191 (actionClause)                                                   |     2 |     7 | medium   |
| D3  | A route rejected for a duplicate key modifier is described as executable.                                                                         | packages/gestures/src/grammar/describeRoute.ts:141 (foldKeyRoute)                                                   |     2 |     5 | medium   |
| D4  | The parser rejects the documented empty-channel shorthand.                                                                                        | packages/gestures/src/grammar/routeGrammar.ts:252 (parsePhaseAtom)                                                  |     2 |     1 | low      |
| D5  | Parsing can silently interpret target names as modifier requirements.                                                                             | packages/gestures/src/grammar/routeGrammar.ts:161 (parseRoute)                                                      |     2 |     5 | medium   |
| D6  | Formatting a phase route for a registered tool ID containing a colon produces an unreadable route.                                                | packages/gestures/src/grammar/routeGrammar.ts:272 (formatPhaseAtom)                                                 |     2 |     4 | medium   |
| D7  | Formatting a reflected key binding drops the literal asterisk key.                                                                                | packages/gestures/src/grammar/routeGrammar.ts:363 (formatRoute)                                                     |     2 |     4 | medium   |
| D8  | A space before the phase colon silently binds the route to the wrong channel.                                                                     | packages/gestures/src/grammar/routeGrammar.ts:249 (parsePhaseAtom)                                                  |     3 |     1 | medium   |
| D9  | Primary-button drag descriptions omit the required button.                                                                                        | packages/gestures/src/grammar/describeRoute.ts:200 (actionClause)                                                   |     3 |     1 | low      |
| D10 | An unconstrained phase is described as requiring a tool.                                                                                          | packages/gestures/src/grammar/describeRoute.ts:91 (phaseAtomParts)                                                  |     4 |     1 | low      |
| D11 | Five-finger gestures match as specs but cannot be expressed as routes.                                                                            | packages/gestures/src/grammar/gestures.ts:84 (GESTURE_DESCRIPTORS)                                                  |     5 |     4 | low      |
| D12 | Shift-pair collapse misses key routes that place another optional modifier in different slots.                                                    | packages/gestures/src/grammar/routeGrammar.ts:313 (isShiftTwin)                                                     |     5 |     1 | low      |
| D13 | A closing parenthesis in the payload type can truncate a free carry argument.                                                                     | packages/gestures/src/grammar/routeGrammar.ts:212 (argClose)                                                        |     5 |     1 | low      |
| D14 | The modifier glossary in the route field definitions leaves out the platform-key alias.                                                           | packages/gestures/src/grammar/describeRoute.ts:27 (ROUTE_FIELD_DEFINITIONS)                                         |     6 |     1 | low      |
| D15 | The asterisk key is treated as a wildcard only when the route has no inline optional modifiers, so otherwise identical routes match differently   | packages/gestures/src/grammar/routeToSpec.ts:28 (routeToSpec)                                                       |     8 |     1 | low      |
| D16 | Formatting a runtime binding whose phase list is empty emits a route that does not parse                                                          | packages/gestures/src/grammar/routeGrammar.ts:357 (formatRoute)                                                     |     8 |     1 | low      |
| D17 | The context-menu description says a menu opens even when the route suppresses it                                                                  | packages/gestures/src/grammar/describeRoute.ts:183 (actionClause)                                                   |     8 |     1 | low      |
