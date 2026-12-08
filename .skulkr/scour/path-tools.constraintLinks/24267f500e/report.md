# path-tools.constraintLinks: saturation

Repeated blind reviews of the area `path-tools.constraintLinks` (6 files, 850 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report path-tools.constraintLinks` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       12 |  11 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.36 |    $0.03 |     2.4 |
|   3 | codex  |       13 |   5 |       17 |   9 |   7 |       20.9 |    3.9 |    19.5% | $0.34 |    $0.04 |     2.3 |
|   4 | codex  |       14 |   2 |       19 |   7 |   4 |       23.6 |    4.6 |    12.7% | $0.32 |    $0.05 |     2.3 |
|   5 | codex  |       11 |   2 |       21 |   8 |   3 |       29.5 |    8.5 |    13.2% | $0.28 |    $0.06 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       21 |       29.9 |    8.9 |    13.6% |       – |
| all sources | Chao2     |         6 |       21 |        5.0 |    8.9 |    13.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                     | where                                                                                                                                                             | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Link Anchor can snap to a farther anchor on a higher-stacked path.                         | packages/path-tools/src/constraints/linkAnchor.ts:111                                                                                                             |     1 |     5 | medium   |
| D2  | Link drops miss hittable segments near their endpoints                                     | packages/path-tools/src/constraints/linkAnchor.ts:80 (landingOn)                                                                                                  |     2 |     3 | medium   |
| D3  | Link drops use parent-local coordinates for nested paths                                   | packages/path-tools/src/constraints/linkAnchor.ts:203 (linkAnchorAction)                                                                                          |     2 |     4 | medium   |
| D4  | Changing a path's own constraints can break an existing link                               | packages/path-tools/src/constraints/constraintsExtension.ts:38 (setConstraints)                                                                                   |     2 |     4 | medium   |
| D5  | Link creation can insert a link that the same edit already violates                        | packages/path-tools/src/constraints/linkAnchor.ts:146 (linkOps)                                                                                                   |     2 |     4 | medium   |
| D6  | A locked annotation layer can swallow an otherwise valid anchor move                       | packages/path-tools/src/constraints/linkAnchor.ts:132 (linkLayer)                                                                                                 |     2 |     2 | medium   |
| D7  | Successful link drags restore the pre-press anchor selection                               | packages/path-tools/src/constraints/linkAnchor.ts:214 (linkAnchorAction)                                                                                          |     2 |     4 | medium   |
| D8  | Linked transforms try to write followers that were locked after linking                    | packages/path-tools/src/constraints/constraintLinks.ts:211 (finishLinkedTransform)                                                                                |     2 |     1 | medium   |
| D9  | Constraint commands solve against the wrong anchors on represented paths                   | packages/path-tools/src/constraints/pathConstraints.ts:96 (solveNodeConstraints)                                                                                  |     2 |     3 | medium   |
| D10 | Link conflict reporting reads a different anchor numbering from the link solver            | packages/path-tools/src/constraints/constraintLinks.ts:229 (brokenConstraintLink)                                                                                 |     2 |     4 | medium   |
| D11 | Add Extremes reports itself enabled when a path-edit extension refuses the split           | packages/path-tools/src/extremes/addExtremes.ts:95 (addExtremeAnchorsAction.enabled)                                                                              |     2 |     3 | low      |
| D12 | Link target picking compares coordinates across different parallax planes                  | packages/path-tools/src/constraints/linkAnchor.ts:194 (linkAnchorAction)                                                                                          |     2 |     2 | medium   |
| D13 | A transform can commit follower positions from a solution that moved the transformed node. | packages/path-tools/src/constraints/constraintLinks.ts:206 (finishLinkedTransform)                                                                                |     3 |     2 | medium   |
| D14 | Moving a frame leaves paths linked to its children behind.                                 | packages/path-tools/src/constraints/constraintLinks.ts:195 (finishLinkedTransform)                                                                                |     3 |     1 | medium   |
| D15 | A pathless link endpoint disables otherwise valid links in the same component.             | packages/path-tools/src/constraints/constraintLinks.ts:152 (finishLinkedEdit), packages/path-tools/src/constraints/constraintLinks.ts:204 (finishLinkedTransform) |     3 |     3 | medium   |
| D16 | Undoing Add Extremes leaves newly selected indices pointing at different anchors.          | packages/path-tools/src/extremes/addExtremes.ts:88 (addExtremeAnchorsAction)                                                                                      |     3 |     1 | medium   |
| D17 | Adding a constraint to a pose-only rectangle can silently do nothing.                      | packages/path-tools/src/constraints/constraintsExtension.ts:38 (setConstraints)                                                                                   |     3 |     1 | medium   |
| D18 | Moving the anchor side of an on-path link leaves the target path behind.                   | packages/path-tools/src/constraints/constraintLinks.ts:209 (finishLinkedTransform)                                                                                |     4 |     1 | medium   |
| D19 | Drape consumes horizontal scroll input without changing the radius.                        | packages/path-tools/src/drape/drape.ts:49 (drapeDrag)                                                                                                             |     4 |     1 | low      |
| D20 | Setting constraints on a Spiro path feeds its rendered curve back as control geometry.     | packages/path-tools/src/constraints/constraintsExtension.ts:38 (setConstraints)                                                                                   |     5 |     1 | medium   |
| D21 | Drape draws the middle of a long straight segment inside the falloff band.                 | packages/path-tools/src/drape/drape.ts:56 (drapeDrag)                                                                                                             |     5 |     1 | low      |
