# path-tools.constraints: saturation

Repeated blind reviews of the area `path-tools.constraints` (8 files, 888 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D25 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr scour report path-tools.constraints` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.02 |    $0.01 |     0.2 |
|   2 | codex  |       12 |  10 |       12 |  10 |   2 |       24.5 |   12.5 |    51.0% | $0.42 |    $0.04 |     2.6 |
|   3 | codex  |        9 |   1 |       13 |   5 |   6 |       14.4 |    1.4 |     9.9% | $0.31 |    $0.06 |     2.0 |
|   4 | codex  |       10 |   3 |       16 |   6 |   4 |       19.4 |    3.4 |    12.2% | $0.35 |    $0.07 |     2.1 |
|   5 | codex  |        9 |   2 |       18 |   8 |   2 |       30.8 |   12.8 |    16.5% | $0.28 |    $0.08 |     1.8 |
|   6 | codex  |       12 |   2 |       20 |   7 |   5 |       24.1 |    4.1 |     9.9% | $0.66 |    $0.10 |     2.6 |
|   7 | codex  |       13 |   0 |       20 |   4 |   6 |       21.1 |    1.1 |     3.9% | $0.66 |    $0.14 |     2.8 |
|   8 | codex  |       12 |   2 |       22 |   5 |   6 |       23.8 |    1.8 |     4.7% | $0.65 |    $0.15 |     2.4 |
|   9 | codex  |        4 |   4 |       26 |   9 |   6 |       32.0 |    6.0 |     9.2% | $0.41 |    $0.14 |     1.5 |
|  10 | codex  |        6 |   4 |       30 |  11 |   8 |       36.8 |    6.8 |    10.5% | $0.40 |    $0.14 |     1.8 |
|  11 | codex  |        5 |   1 |       31 |  10 |   8 |       36.7 |    5.7 |     9.1% | $0.35 |    $0.15 |     1.3 |
|  12 | codex  |        5 |   2 |       33 |  12 |   7 |       42.4 |    9.4 |    10.8% | $0.35 |    $0.15 |     1.3 |
|  13 | codex  |        4 |   1 |       34 |  12 |   8 |       42.3 |    8.3 |    10.4% | $0.50 |    $0.16 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       12 |       21.8 |    9.8 |    25.5% |       – |
| all sources | Chao2     |        14 |       34 |       13.0 |    8.4 |    10.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                           | where                                                                                         | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Reversing anchor selection can add a duplicate horizontal, vertical, or coincident constraint.                                                   | packages/path-tools/src/constraints/anchorConstraints.ts:54,109                               |     1 |     8 | medium   |
| D2  | The visible tick tips of a length-constraint mark fall outside its click target.                                                                 | packages/path-tools/src/constraints/constraintGlyphs.ts:106,205                               |     1 |     6 | low      |
| D3  | The path-edit comb accepts sample counts that can freeze the canvas.                                                                             | packages/path-tools/src/comb/comb.ts:30 (combCommands)                                        |     2 |     7 | medium   |
| D4  | Omitting the comb scale can produce a non-finite tooth position.                                                                                 | packages/path-tools/src/comb/comb.ts:27 (combCommands)                                        |     2 |     7 | medium   |
| D5  | Adding a local constraint can break an existing link to another node.                                                                            | packages/path-tools/src/constraints/anchorConstraints.ts:154 (constraintCommand)              |     2 |     4 | medium   |
| D6  | A stale anchor selection makes the Length command throw.                                                                                         | packages/path-tools/src/constraints/anchorConstraints.ts:99 (constraintsForAnchors)           |     2 |     7 | medium   |
| D7  | Constraints sharing a segment can hide each other from hit testing.                                                                              | packages/path-tools/src/constraints/constraintGlyphs.ts:210 (constraintMarkAt)                |     2 |     7 | medium   |
| D8  | A stretched view redirects the broken-link guide away from its world-space target.                                                               | packages/path-tools/src/constraints/constraintLinkMarks.ts:57 (constraintLinkMarks)           |     2 |     5 | low      |
| D9  | Typed bindings and triggers reject the options that Average and Nudge Anchors read.                                                              | packages/path-tools/src/actionParamSchema.ts:41 (ActionParamSchema)                           |     2 |     2 | medium   |
| D10 | Bridge Anchors stays enabled when the active path extension vetoes the bridge.                                                                   | packages/path-tools/src/bridge/bridge.ts:88 (bridgeAnchorsAction.enabled)                     |     2 |     2 | low      |
| D11 | Delete Constraint stays enabled after undo removes the selected mark.                                                                            | packages/path-tools/src/constraints/anchorConstraints.ts:187 (deleteConstraintAction.enabled) |     2 |     2 | low      |
| D12 | Anchor selection shortcuts stay enabled after the editable path becomes unavailable.                                                             | packages/path-tools/src/anchorSelect/anchorSelect.ts:38 (createAnchorSelectAction)            |     2 |     5 | low      |
| D13 | Constraint marks can land in the empty space of a concave shape.                                                                                 | packages/path-tools/src/constraints/constraintGlyphs.ts:51 (frameOf)                          |     3 |     2 | medium   |
| D14 | The action schema omits parameters accepted by Remove Pin.                                                                                       | packages/path-tools/src/actionParamSchema.ts:74 (ActionParamSchema)                           |     4 |     1 | low      |
| D15 | Bridge Anchors accepts Spiro ends but loses the bridge tension.                                                                                  | packages/path-tools/src/bridge/bridge.ts:81 (bridgeAnchorsAction)                             |     4 |     2 | medium   |
| D16 | Broken-link marks stay at stale coordinates after a container scrolls.                                                                           | packages/path-tools/src/constraints/constraintLinkMarks.ts:74 (linkMarksLayer)                |     4 |     2 | medium   |
| D17 | Bridge Anchors retains asymmetric stroke widths on the wrong sides when it reverses a two-anchor subpath.                                        | packages/path-tools/src/bridge/bridge.ts:81 (bridgeAnchorsAction)                             |     5 |     1 | medium   |
| D18 | Path-effect action types accept settings that the actions silently discard.                                                                      | packages/path-tools/src/actionParamSchema.ts:27 (PathEffectParams, EditPathEffectParams)      |     5 |     4 | low      |
| D19 | Adding a constraint to a Spiro path solves it with Spiro control indices as if they were polygon vertices, so it constrains a different polygon. | packages/path-tools/src/constraints/anchorConstraints.ts:116 (withAdded)                      |     6 |     3 | medium   |
| D20 | Select Every Nth Anchor starts from a stale anchor selection as if it were still current.                                                        | packages/path-tools/src/anchorSelect/anchorSelect.ts:96 (selectEveryNthAnchorAction)          |     6 |     1 | low      |
| D21 | Clicking the visible ends of a pin constraint mark misses the constraint because the hit target does not cover the drawn glyph                   | packages/path-tools/src/constraints/constraintGlyphs.ts:73 (markCenters)                      |     8 |     1 | low      |
| D22 | A finite bridge tension can produce non-finite control points in the bridged segment                                                             | packages/path-tools/src/bridge/bridge.ts:31 (bridgeTensionOf)                                 |     8 |     1 | low      |
| D23 | An explicitly undefined comb color bypasses the canvas theme                                                                                     | packages/path-tools/src/comb/comb.ts:62 (createCombExtension)                                 |     9 |     4 | low      |
| D24 | Repeat Along accepts the documented infinite spacing but drops it                                                                                | packages/path-tools/src/actionParamSchema.ts:60 (ActionParamSchema.repeatAlong)               |     9 |     1 | low      |
| D25 | Edit Path Effect accepts settings for the wrong effect kind                                                                                      | packages/path-tools/src/actionParamSchema.ts:36 (EditPathEffectParams)                        |     9 |     5 | low      |
| D26 | Broken links are omitted from independently framed canvas views                                                                                  | packages/path-tools/src/constraints/constraintLinkMarks.ts:87 (linkMarksLayer)                |     9 |     1 | medium   |
| D27 | Broken links between paths on the same parallax plane draw in the camera plane                                                                   | packages/path-tools/src/constraints/constraintLinkMarks.ts:93 (linkMarksLayer)                |    10 |     4 | medium   |
| D28 | A broken on-path link points to an invented segment when its segment is missing                                                                  | packages/path-tools/src/constraints/constraintLinkMarks.ts:31 (wanted)                        |    10 |     2 | low      |
| D29 | Clearing the broken-link color override leaves the stroke color undefined                                                                        | packages/path-tools/src/constraints/constraintLinkMarks.ts:88 (linkMarksLayer)                |    10 |     1 | low      |
| D30 | Constraint params accept a length for kinds that discard it                                                                                      | packages/path-tools/src/constraints/anchorConstraints.ts:48 (ConstrainAnchorsParams)          |    10 |     2 | low      |
| D31 | Bridge Anchors rejects coincident endpoints even when the bridge would add no handles                                                            | packages/path-tools/src/bridge/bridge.ts:57 (dropsBridgeHandles)                              |    11 |     1 | low      |
| D32 | Broken links from the same anchor pile their glyphs on top of each other                                                                         | packages/path-tools/src/constraints/constraintLinkMarks.ts:55 (constraintLinkMarks)           |    12 |     1 | low      |
| D33 | On Path cannot target a one-anchor cubic loop through anchor selection                                                                           | packages/path-tools/src/constraints/anchorConstraints.ts:86 (constraintsForAnchors)           |    12 |     1 | low      |
| D34 | The curvature comb disappears on curved Spiro paths                                                                                              | packages/path-tools/src/comb/comb.ts:62 (createCombExtension)                                 |    13 |     1 | medium   |
