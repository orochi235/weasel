# paint.color: saturation

Repeated blind reviews of the area `paint.color` (20 files, 1654 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr ledger report paint.color` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        6 |   6 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $0.30 |    $0.06 |     1.1 |
|   3 | codex  |       10 |   5 |       12 |   7 |   5 |       15.3 |    3.3 |    24.0% | $0.32 |    $0.06 |     1.2 |
|   4 | codex  |        8 |   0 |       12 |   4 |   3 |       14.0 |    2.0 |    10.7% | $0.30 |    $0.09 |     1.1 |
|   5 | codex  |        8 |   3 |       15 |   7 |   1 |       23.4 |    8.4 |    19.8% | $0.36 |    $0.10 |     1.5 |
|   6 | codex  |        9 |   2 |       17 |   6 |   4 |       20.8 |    3.8 |    11.3% | $0.35 |    $0.10 |     1.5 |
|   7 | codex  |        9 |   9 |       26 |  15 |   4 |       50.1 |   24.1 |    27.0% | $0.54 |    $0.09 |     3.3 |
|   8 | codex  |        8 |   4 |       30 |  15 |   8 |       42.3 |   12.3 |    22.1% | $0.54 |    $0.10 |     3.9 |
|   9 | codex  |        6 |   2 |       32 |  14 |  10 |       40.7 |    8.7 |    18.3% | $0.52 |    $0.11 |     2.5 |
|  10 | codex  |        5 |   1 |       33 |  14 |   9 |       42.8 |    9.8 |    17.5% | $0.47 |    $0.12 |     2.2 |
|  11 | codex  |        8 |   2 |       35 |  15 |   7 |       49.6 |   14.6 |    17.8% | $0.49 |    $0.12 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       18 |       28.8 |   10.8 |    22.0% |       – |
| all sources | Chao2     |        12 |       36 |       11.0 |   16.8 |    19.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                      | where                                                                                               | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | withAlpha01 validates hex by prefix and length only, turning malformed input like #abcdefzz into a valid color                                                              | packages/paint/src/hexAlpha.ts:30 (withAlpha01)                                                     |     – |     0 | low      |
| D2  | Alpha editing admits malformed eight-digit hex strings by prefix and length only and replaces their last two characters, silently turning an invalid color into a valid one | packages/paint/src/hexAlpha.ts:27                                                                   |     1 |     1 | low      |
| D3  | The paint guard accepts a texture paint that has no handle                                                                                                                  | packages/paint/src/isPaint.ts:13 (BUILTIN_SHAPES)                                                   |     2 |     5 | medium   |
| D4  | Uppercase CSS variable references (e.g. VAR(...)) bypass color validation                                                                                                   | packages/paint/src/cssColor.ts:20 (parsesAsColor)                                                   |     2 |     5 | low      |
| D5  | The non-browser color validator accepts color functions with malformed bodies                                                                                               | packages/paint/src/cssColor.ts:47 (isColorFunction)                                                 |     2 |     4 | medium   |
| D6  | Legacy rgb() parsing accepts mixed percentages and numbers that CSS rejects                                                                                                 | packages/paint/src/color.ts:222 (parseRgbFunction)                                                  |     2 |     5 | medium   |
| D7  | Translucent OKLCh gradients advance hue at a different rate from CSS color mixes                                                                                            | packages/paint/src/gradient.ts:75 (lerpPremultiplied)                                               |     2 |     3 | medium   |
| D8  | CSS number parsing accepts a trailing decimal point, which CSS rejects                                                                                                      | packages/paint/src/color.ts:192 (cssNumber)                                                         |     2 |     2 | low      |
| D9  | Bounds-mode gradient construction returns unnormalized geometry                                                                                                             | packages/paint/src/gradient.ts:176 (gradientForBounds)                                              |     3 |     2 | medium   |
| D10 | The paint guard asserts that an unchecked custom color is a string                                                                                                          | packages/paint/src/isPaint.ts:29 (isPaint)                                                          |     3 |     3 | medium   |
| D11 | Gradient fills pop in halfway through an animation from no fill                                                                                                             | packages/paint/src/lerpPaint.ts:133 (lerpFill)                                                      |     3 |     3 | medium   |
| D12 | A tapered stroke keeps its explicit anchor widths while appearing from nothing                                                                                              | packages/paint/src/lerpPaint.ts:177 (lerpStroke)                                                    |     3 |     2 | medium   |
| D13 | A command stroke can carry unresolved paint inside its marker drawing                                                                                                       | packages/paint/src/commandPaint.ts:44 (CommandStroke)                                               |     3 |     1 | medium   |
| D14 | Blue gamut clipping can stop before a more saturated in-gamut color                                                                                                         | packages/paint/src/colorSpaces.ts:93 (clipToGamut)                                                  |     5 |     2 | medium   |
| D15 | Hex normalization and alpha preservation disagree on trailing whitespace                                                                                                    | packages/paint/src/hexAlpha.ts:19 (hexAlpha)                                                        |     5 |     1 | low      |
| D16 | An inset rectangle with round joins leaves holes at the original corners                                                                                                    | packages/paint/src/alignedStrokeRect.ts:8 (alignedStrokeRectHolds)                                  |     5 |     1 | medium   |
| D17 | A fixed-size marker remains visible at the absent end of a stroke tween                                                                                                     | packages/paint/src/lerpPaint.ts:177 (lerpStroke)                                                    |     6 |     1 | medium   |
| D18 | Changing a gradient's interpolation space makes the tween jump halfway                                                                                                      | packages/paint/src/lerpPaint.ts:100 (lerpGradient)                                                  |     6 |     1 | low      |
| D19 | HSL interpolation discards the hue of low-saturation colors                                                                                                                 | packages/paint/src/colorSpaces.ts:214 (lerpPolar)                                                   |     7 |     1 | low      |
| D20 | Equivalent encodings of gradient transparency produce different tweens                                                                                                      | packages/paint/src/lerpPaint.ts:113 (lerpGradient)                                                  |     7 |     2 | medium   |
| D21 | Paint tween endpoints can lose the authored color and alpha                                                                                                                 | packages/paint/src/lerpPaint.ts:113 (lerpGradient), packages/paint/src/lerpPaint.ts:42 (fadedPaint) |     7 |     5 | medium   |
| D22 | RGBA blending accepts RGB inputs and returns invalid channels                                                                                                               | packages/paint/src/gradient.ts:28 (lerpPremultiplied)                                               |     7 |     3 | low      |
| D23 | Gradient morphs can invent colors inside the expanded side of a hard stop                                                                                                   | packages/paint/src/lerpRamps.ts:174 (readWay)                                                       |     7 |     1 | medium   |
| D24 | Supported color functions reject CSS comments between channel tokens                                                                                                        | packages/paint/src/color.ts:174 (splitChannels)                                                     |     7 |     3 | low      |
| D25 | Browser color detection rejects valid comments containing punctuation                                                                                                       | packages/paint/src/cssColor.ts:44 (couldBeColor)                                                    |     7 |     3 | low      |
| D26 | Fading out a stroke leaves its marker's own paint fully opaque                                                                                                              | packages/paint/src/lerpPaint.ts:184 (scaledMarker)                                                  |     7 |     3 | medium   |
| D27 | OKLCh interpolation can choose opposite arcs for the same antipodal hue pair                                                                                                | packages/paint/src/colorSpaces.ts:84 (lerpOklch), packages/paint/src/colorSpaces.ts:214 (lerpPolar) |     7 |     1 | low      |
| D28 | Server-side color validation accepts malformed nested and relative colors                                                                                                   | packages/paint/src/cssColor.ts:74 (isColorFunction)                                                 |     8 |     3 | medium   |
| D29 | Escaped CSS substitution function names bypass browser-path color validation                                                                                                | packages/paint/src/cssColor.ts:24 (parsesAsColor)                                                   |     8 |     1 | low      |
| D30 | A mixed-unit stroke tween treats world dash offsets as screen pixels                                                                                                        | packages/paint/src/lerpPaint.ts:219 (lerpStroke)                                                    |     8 |     2 | medium   |
| D31 | Shared unresolved stop colors bypass the fallback for gradients that cannot mix                                                                                             | packages/paint/src/lerpPaint.ts:112 (lerpGradient)                                                  |     8 |     2 | medium   |
| D32 | The fallback color validator rejects system colors in valid shadow values                                                                                                   | packages/paint/src/cssColor.ts:5 (KEYWORDS)                                                         |     9 |     1 | low      |
| D33 | Paint validation accepts invalid stored opacity                                                                                                                             | packages/paint/src/isPaint.ts:36 (isPaint)                                                          |     9 |     1 | medium   |
| D34 | Longer hue interpolation takes the shorter arc for complementary hues                                                                                                       | packages/paint/src/hue.ts:18 (lerpHueDeg)                                                           |    10 |     1 | medium   |
| D35 | A documented non-finite dash offset on one endpoint of a stroke tween erases the other endpoint's dash phase                                                                | packages/paint/src/lerpPaint.ts:219 (lerpStroke)                                                    |    11 |     1 | low      |
| D36 | The paint guard accepts a built-in pattern paint whose transform is incomplete                                                                                              | packages/paint/src/isPaint.ts:20 (BUILTIN_SHAPES)                                                   |    11 |     1 | medium   |
