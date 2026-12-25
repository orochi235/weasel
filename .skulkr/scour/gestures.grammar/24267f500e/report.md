# gestures.grammar: saturation

Repeated blind reviews of the area `gestures.grammar` (10 files, 946 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D19 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report gestures.grammar` rewrites this file from the ledger.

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
|   9 | codex  |        7 |   7 |       24 |  17 |   0 |      144.9 |  120.9 |    31.0% | $0.36 |    $0.11 |     1.3 |
|  10 | codex  |        7 |   3 |       27 |  16 |   4 |       55.8 |   28.8 |    24.8% | $0.30 |    $0.11 |     1.0 |
|  11 | codex  |        6 |   2 |       29 |  18 |   0 |      168.1 |  139.1 |    26.6% | $0.33 |    $0.12 |     1.2 |
|  12 | codex  |        8 |   1 |       30 |  18 |   1 |      100.1 |   70.1 |    24.8% | $0.32 |    $0.12 |     1.3 |
|  13 | codex  |        7 |   3 |       33 |  21 |   1 |      129.9 |   96.9 |    26.4% | $0.33 |    $0.12 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       38.0 |   22.0 |    32.9% |       – |
| all sources | Chao2     |        18 |       34 |       13.0 |  109.1 |    27.4% |       – |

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
| D18 | routeGestureForSpecKind looks up a plain object, so inherited keys (e.g. `toString`, `constructor`) resolve as spec kinds                         | packages/gestures/src/grammar/specKinds.ts:36 (routeGestureForSpecKind)                                             |     – |     0 | low      |
| D19 | Input route projection omits some input events that the matcher can match, so they get no route                                                   | packages/gestures/src/grammar/inputRoute.ts:22 (gestureOf)                                                          |     9 |     5 | medium   |
| D20 | The end of a multitouch gesture is projected as a fresh gesture                                                                                   | packages/gestures/src/grammar/inputRoute.ts:32 (gestureOf)                                                          |     9 |     5 | medium   |
| D21 | Route parsing cuts off a MIME argument at a closing parenthesis inside a quoted parameter                                                         | packages/gestures/src/grammar/routeGrammar.ts:209 (argClose)                                                        |     9 |     2 | medium   |
| D22 | A pipe inside a MIME parameter is split as an alternative, creating an unintended extra filter                                                    | packages/gestures/src/grammar/routeToSpec.ts:97 (mimeTypes)                                                         |     9 |     1 | low      |
| D23 | Shift-pair collapse leaves key routes with equivalent spellings as separate rows                                                                  | packages/gestures/src/grammar/collapseShiftPairs.ts:54 (isShiftTwin)                                                |     9 |     5 | low      |
| D24 | Hover descriptions omit the default button restriction                                                                                            | packages/gestures/src/grammar/describeRoute.ts:93 (heldClause)                                                      |     9 |     1 | low      |
| D25 | Context-menu descriptions name only right-click, leaving out the other ways the gesture is triggered                                              | packages/gestures/src/grammar/describeRoute.ts:176 (actionClause)                                                   |     9 |     4 | low      |
| D26 | Key folding treats Esc and Escape as different keys                                                                                               | packages/gestures/src/grammar/keyRouteGrammar.ts:105 (foldKeyRoute)                                                 |    10 |     1 | low      |
| D27 | Shift-pair collapse fails when the two routes list the same phases in a different order                                                           | packages/gestures/src/grammar/collapseShiftPairs.ts:66 (samePhases)                                                 |    10 |     1 | low      |
| D28 | A key route description omits the matching exception for a modifier key's own modifier                                                            | packages/gestures/src/grammar/describeRoute.ts:27 (ROUTE_FIELD_DEFINITIONS)                                         |    10 |     1 | low      |
| D29 | Route descriptions mark the platform modifier as optional even when the route requires it                                                         | packages/gestures/src/grammar/describeRoute.ts:223 (describeRouteParts)                                             |    11 |     1 | low      |
| D30 | Parsed routes accept held-button constraints that conversion to a spec silently drops                                                             | packages/gestures/src/grammar/routeGrammar.ts:101 (ParsedRoute)                                                     |    11 |     1 | low      |
| D31 | Hover wildcard descriptions omit leave events                                                                                                     | packages/gestures/src/grammar/describeRoute.ts:184 (actionClause)                                                   |    12 |     1 | low      |
| D32 | A carry argument is closed early when its payload type contains a closing parenthesis followed by a plus sign                                     | packages/gestures/src/grammar/routeGrammar.ts:209 (argClose)                                                        |    13 |     1 | low      |
| D33 | A target whose affordance name contains a plus sign does not survive formatting and parsing back                                                  | packages/gestures/src/grammar/routeGrammar.ts:153 (parseRoute)                                                      |    13 |     1 | low      |
| D34 | Hover-leave descriptions omit the exception to the held-button rule at view boundaries                                                            | packages/gestures/src/grammar/describeRoute.ts:93 (heldClause)                                                      |    13 |     1 | low      |
