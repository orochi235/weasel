# svg.part4_2: saturation

Repeated blind reviews of the area `svg.part4_2` (9 files, 905 lines) at the frozen commit
`2ec20357de`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (14.8%). The next defect should cost about $0.17. `skulkr scour report svg.part4_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       18 |  18 |       18 |  18 |   0 |          – |      – |        – | $0.56 |    $0.03 |     3.3 |
|   2 | codex  |       17 |   7 |       25 |  15 |  10 |       30.6 |    5.6 |    18.4% | $0.64 |    $0.05 |     3.6 |
|   3 | codex  |       15 |   3 |       28 |  14 |   6 |       38.9 |   10.9 |    19.6% | $0.63 |    $0.07 |     4.0 |
|   4 | codex  |       19 |   5 |       33 |  13 |  10 |       39.3 |    6.3 |    12.5% | $0.62 |    $0.07 |     3.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        10 |       33 |       41.5 |    8.5 |    14.8% |       – |
| all sources | Chao2     |        10 |       33 |        4.0 |    8.5 |    14.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                      | where                                                         | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | A semicolon inside a selector escape causes the parser to discard the start of the rule.                                    | packages/svg/src/stylesheet.ts:127 (parseRuleList)            |     1 |     4 | low      |
| D2  | An invalid selector in an ordinary comma-separated selector list fails to invalidate the entire rule.                       | packages/svg/src/stylesheet.ts:169 (parseRuleList)            |     1 |     2 | medium   |
| D3  | Stylesheet parsing rewrites delimiter-like text inside strings.                                                             | packages/svg/src/stylesheet.ts:92 (parseStylesheet)           |     1 |     4 | low      |
| D4  | Escaped functional pseudo-class names get the wrong cascade weight                                                          | packages/svg/src/specificity.ts:71 (specificity)              |     1 |     4 | low      |
| D5  | Long SMIL point lists can throw when calculating paced distances                                                            | packages/svg/src/smilValues.ts:108 (distance)                 |     1 |     4 | medium   |
| D6  | An outline with private markers can lose the stroke on reimport                                                             | packages/svg/src/strokeOutlineSvg.ts:167 (withOutlinedStroke) |     1 |     3 | medium   |
| D7  | A nonfinite dash becomes a solid shaft after an SVG round trip                                                              | packages/svg/src/strokeOutlineSvg.ts:76 (outlinedStrokeAttrs) |     1 |     2 | medium   |
| D8  | Keyframes inside an unmet container query can override active keyframes                                                     | packages/svg/src/stylesheet.ts:156 (parseRuleList)            |     1 |     1 | medium   |
| D9  | Escaped commas in class selectors split the rule                                                                            | packages/svg/src/stylesheet.ts:168 (parseRuleList)            |     1 |     2 | low      |
| D10 | Valid CSS-wide resets fail @supports declaration tests                                                                      | packages/svg/src/supports.ts:27 (evaluateSupports)            |     1 |     3 | medium   |
| D11 | Private gradient dispatch depends on the namespace prefix chosen by the writer                                              | packages/svg/src/svgTag.ts:13 (tagOf)                         |     1 |     4 | medium   |
| D12 | Outlined strokes repaint fixed-color marker heads in the shaft color                                                        | packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)   |     1 |     4 | medium   |
| D13 | An outlined non-scaling stroke scales with its SVG                                                                          | packages/svg/src/strokeOutlineSvg.ts:117 (strokeOutlineXml)   |     1 |     3 | medium   |
| D14 | Invalid branches of forgiving selectors can win the cascade specificity                                                     | packages/svg/src/specificity.ts:38 (maxSpecificity)           |     1 |     1 | medium   |
| D15 | CSS dash animations reject uppercase NONE                                                                                   | packages/svg/src/smilValues.ts:72 (smilValue)                 |     1 |     2 | medium   |
| D16 | Nonfinite animation sums pass through as clip values                                                                        | packages/svg/src/smilValues.ts:93 (addValues)                 |     1 |     2 | low      |
| D17 | Reopening into an existing paged scene ignores the saved page association                                                   | packages/svg/src/testing/documentScene.ts:44 (reopened)       |     1 |     2 | low      |
| D18 | A stored dash offset is lost when a solid stroke later animates its dash pattern                                            | packages/svg/src/strokeAttrs.ts:123 (dashAttrs)               |     1 |     3 | medium   |
| D19 | Equivalent one- and two-entry dash patterns are treated as incompatible, forcing discrete instead of interpolated animation | packages/svg/src/smilValues.ts:72 (smilValue)                 |     2 |     2 | medium   |
| D20 | Outlined strokes lose their trim when the SVG is reopened                                                                   | packages/svg/src/strokeOutlineSvg.ts:72 (outlinedStrokeAttrs) |     2 |     2 | medium   |
| D21 | Dash animation values reject length forms that the static stroke reader accepts                                             | packages/svg/src/smilValues.ts:72 (smilValue)                 |     2 |     1 | medium   |
| D22 | Escaped @layer identifiers cause their whole blocks to be dropped                                                           | packages/svg/src/stylesheet.ts:105 (layerNames)               |     2 |     2 | low      |
| D23 | Document test helper returns content in insertion order instead of tree order after a reorder                               | packages/svg/src/testing/documentScene.ts:51 (contentOf)      |     2 |     2 | low      |
| D24 | A missing per-vertex width shifts later widths onto earlier anchors                                                         | packages/svg/src/strokeOutlineSvg.ts:80 (outlinedStrokeAttrs) |     2 |     1 | medium   |
| D25 | Uppercase NONE in an imported display animation is not recognized, so the node stays displayed                              | packages/svg/src/smilValues.ts:78 (smilValue)                 |     2 |     1 | low      |
| D26 | Outlined marker geometry is given a stroke whose paint has been stripped                                                    | packages/svg/src/strokeOutlineSvg.ts:97 (kitStroke)           |     3 |     1 | low      |
| D27 | Valid layer names that start with a double hyphen cause the rules in that layer to be dropped                               | packages/svg/src/stylesheet.ts:102 (layerNames)               |     3 |     1 | low      |
| D28 | Stroke-width animations with em values are dropped, though static SVG import accepts em widths                              | packages/svg/src/smilValues.ts:19 (smilKind)                  |     3 |     1 | medium   |
| D29 | SMIL animations of gradient stop offsets reject percentage values                                                           | packages/svg/src/smilValues.ts:20 (smilKind)                  |     4 |     1 | medium   |
| D30 | SMIL point-list animations can throw while parsing number lists for large paths                                             | packages/svg/src/smilValues.ts:56 (numberList)                |     4 |     1 | low      |
| D31 | Long SMIL dash tracks can throw while 'none' is normalized to zeros                                                         | packages/svg/src/smilValues.ts:86 (withNoneAsZeros)           |     4 |     1 | low      |
| D32 | An @supports condition whose outer group is never closed can be accepted as true                                            | packages/svg/src/supports.ts:24 (evaluateSupports)            |     4 |     1 | low      |
| D33 | Text strokes silently lose their calligraphic nib                                                                           | packages/svg/src/strokeAttrs.ts:69 (coreStrokeAttrs)          |     4 |     1 | medium   |
