# svg.cascade: saturation

Repeated blind reviews of the area `svg.cascade` (10 files, 889 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: D22 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.22. `skulkr scour report svg.cascade` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       11 |  11 |       11 |  11 |   0 |          – |      – |        – | $0.38 |    $0.03 |     2.5 |
|   2 | codex  |       11 |   7 |       18 |  14 |   4 |       30.3 |   12.3 |    40.5% | $0.42 |    $0.04 |     2.5 |
|   3 | codex  |       12 |   3 |       21 |  12 |   5 |       30.6 |    9.6 |    24.9% | $0.43 |    $0.06 |     2.7 |
|   4 | codex  |       12 |   1 |       22 |   8 |   8 |       25.0 |    3.0 |    10.4% | $0.42 |    $0.08 |     2.1 |
|   5 | codex  |       12 |   2 |       24 |   9 |   6 |       29.4 |    5.4 |    11.6% | $0.46 |    $0.09 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       24 |       29.4 |    5.4 |    11.6% |       – |
| all sources | Chao2     |         5 |       24 |        5.0 |    5.4 |    11.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                             | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | Language matching in switch reverses the language-range prefix                                              | packages/svg/src/conditional.ts:27 (conditionsHold)               |     – |     0 | medium   |
| D2  | A passed-over CSS longhand can still replace the previous shorthand's name and timing                       | packages/svg/src/cascade.ts:187 (cascadeOf)                       |     – |     0 | medium   |
| D3  | A decoration using currentColor can change color without an import warning                                  | packages/svg/src/own.ts:52 (ruled)                                |     – |     0 | low      |
| D4  | CSS transforms on clip shapes can disappear without a warning                                               | packages/svg/src/own.ts:92 (OWN.clipShape)                        |     – |     0 | low      |
| D5  | Explicit inherit inside a use instance resolves against the original DOM parent instead of the use element. | packages/svg/src/own.ts:104 (ownRaw)                              |     – |     0 | medium   |
| D6  | A font-specified text decoration thickness is silently discarded on import.                                 | packages/svg/src/own.ts:52 (ruled)                                |     – |     0 | low      |
| D7  | Looking up an animation's base value brings back presentation attributes that had been reverted.            | packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)        |     – |     0 | medium   |
| D8  | Animations lose the underlying color of paints set to currentColor.                                         | packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)        |     – |     0 | medium   |
| D9  | Animations lose font-relative stroke widths as their base value.                                            | packages/svg/src/underlyingValue.ts:26 (underlyingValueOf)        |     – |     0 | medium   |
| D10 | Animation base lengths are read in different units from the static shape.                                   | packages/svg/src/underlyingValue.ts:24 (underlyingValueOf)        |     – |     0 | medium   |
| D11 | SVG opacity animations use the initial value when opacity explicitly specifies inherit.                     | packages/svg/src/underlyingValue.ts:21 (underlyingValueOf)        |     – |     0 | medium   |
| D12 | A stroke-box transform inside a use copy measures the original element's stroke instead of the copy's.      | packages/svg/src/underlyingValue.ts:30 (inheritedValueOf)         |     – |     0 | medium   |
| D13 | A to-only geometry animation starts from a CSS declaration that was rejected as invalid.                    | packages/svg/src/underlyingValue.ts:36 (ownValueOf)               |     – |     0 | medium   |
| D14 | A to-only radius animation loses the base radius implied by the shape's other axis.                         | packages/svg/src/underlyingValue.ts:25 (underlyingValueOf)        |     – |     0 | medium   |
| D15 | An invalid font shorthand can override an earlier valid font.                                               | packages/svg/src/shorthands.ts:18 (fontLonghands)                 |     – |     0 | low      |
| D16 | A valid font family containing repeated spaces changes in the shorthand                                     | packages/svg/src/shorthands.ts:20 (fontLonghands)                 |     – |     0 | low      |
| D17 | An em-sized viewport in a use instance takes the definition's font size                                     | packages/svg/src/styleAt.ts:6 (styleAt)                           |     – |     0 | medium   |
| D18 | Rebinding stylesheets leaves already-read elements on the previous cascade                                  | packages/svg/src/cascade/cascade.ts:75 (bindStylesheets)          |     1 |     1 | medium   |
| D19 | The cascade disagrees with its override check on color:currentColor                                         | packages/svg/src/cascade/cascade.ts:288 (setsOwn)                 |     1 |     1 | low      |
| D20 | An important revert-layer can restore a normal declaration from the layer it rolls back                     | packages/svg/src/cascade/cascade.ts:215 (cascadeWith)             |     1 |     4 | medium   |
| D21 | The all shorthand silently fails to reset supported properties                                              | packages/svg/src/cascade/shorthands.ts:94 (longhandsOf)           |     1 |     3 | medium   |
| D22 | A switch drops drawable children in namespace-free SVG                                                      | packages/svg/src/cascade/conditional.ts:41 (drawnChildren)        |     1 |     5 | medium   |
| D23 | Invalid line-height inside font overrides the previous valid font                                           | packages/svg/src/cascade/shorthands.ts:40 (fontLonghands)         |     1 |     5 | medium   |
| D24 | Font shorthand rejects a size in scientific notation                                                        | packages/svg/src/cascade/shorthands.ts:15 (SIZE)                  |     1 |     3 | low      |
| D25 | text-decoration-line accepts style and color tokens                                                         | packages/svg/src/cascade/shorthands.ts:83 (SHORTHANDS)            |     1 |     5 | medium   |
| D26 | Decoration loss reporting misses inherited underlines                                                       | packages/svg/src/cascade/own.ts:61 (ruled)                        |     1 |     1 | low      |
| D27 | Invalid inline root width discards a usable earlier width                                                   | packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)            |     1 |     2 | medium   |
| D28 | A root viewport side retains an inline declaration rolled back by revert-layer                              | packages/svg/src/cascade/rootStyle.ts:15 (rootStyleOf)            |     1 |     5 | medium   |
| D29 | An animation loses its implicit endpoint for an absolute font size in inches                                | packages/svg/src/cascade/underlyingValue.ts:36 (inheritedValueOf) |     2 |     3 | medium   |
| D30 | The settled root font size and rendered root font size can disagree                                         | packages/svg/src/cascade/cascade.ts:95 (settledSheet)             |     2 |     1 | medium   |
| D31 | The root's initial media pass ignores inline font shorthands                                                | packages/svg/src/cascade/rootStyle.ts:11 (rootStyleOf)            |     2 |     4 | medium   |
| D32 | Decoration loss reporting keeps a style reset by a later shorthand                                          | packages/svg/src/cascade/shorthands.ts:76 (SHORTHANDS)            |     2 |     2 | low      |
| D33 | Inherited geometry has a different base in animation and static drawing                                     | packages/svg/src/cascade/underlyingValue.ts:57 (ownValueOf)       |     2 |     2 | medium   |
| D34 | A nested viewport silently loses overflow clipping when overflow is auto                                    | packages/svg/src/cascade/dropped.ts:59 (noteDropped)              |     2 |     1 | low      |
| D35 | A valid font shorthand with a decimal weight can be dropped before validation                               | packages/svg/src/cascade/shorthands.ts:15 (WEIGHT)                |     2 |     1 | low      |
| D36 | A keyframe definition from an inactive container query replaces the active definition                       | packages/svg/src/cascade/cascade.ts:134 (collectRules)            |     3 |     2 | medium   |
| D37 | Reverting transform restores the presentation transform                                                     | packages/svg/src/cascade/cascade.ts:216 (cascadeWith)             |     3 |     2 | medium   |
| D38 | Style elements from arbitrary XML namespaces affect SVG paint                                               | packages/svg/src/cascade/cascade.ts:138 (collectRules)            |     3 |     2 | medium   |
| D39 | An opacity animation's implicit endpoint uses the authored opacity before it is clamped to the valid range  | packages/svg/src/cascade/underlyingValue.ts:63 (ownValueOf)       |     4 |     1 | medium   |
| D40 | An invalid CSS geometry declaration erases an earlier valid one                                             | packages/svg/src/cascade/cascade.ts:207 (cascadeWith)             |     5 |     1 | medium   |
| D41 | Explicitly inherited baseline lengths are recomputed at the child's font size                               | packages/svg/src/cascade/own.ts:129 (ownOf)                       |     5 |     1 | medium   |
