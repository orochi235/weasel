# svg.animate: saturation

Repeated blind reviews of the area `svg.animate` (47 files, 3989 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.30, or 40 occasions have run.
Stopped: D22 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report svg.animate` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.23 |    $0.08 |     0.2 |
|   2 | claude |        6 |   6 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $1.84 |    $0.23 |     3.8 |
|   3 | claude |        8 |   4 |       13 |   9 |   4 |       19.8 |    6.8 |    36.7% | $1.23 |    $0.25 |     4.4 |
|   4 | claude |        8 |   2 |       15 |   9 |   2 |       30.2 |   15.2 |    31.4% | $1.30 |    $0.31 |     4.7 |
|   5 | claude |        9 |   3 |       18 |   8 |   6 |       22.3 |    4.3 |    17.1% | $1.36 |    $0.33 |     5.6 |
|   6 | codex  |        0 |   0 |       18 |   8 |   6 |       22.4 |    4.4 |    18.1% | $0.15 |    $0.34 |     0.0 |
|   7 | codex  |       17 |  17 |       35 |  25 |   6 |       79.6 |   44.6 |    45.4% | $0.54 |    $0.19 |     1.8 |
|   8 | codex  |       13 |   5 |       40 |  22 |  14 |       55.1 |   15.1 |    29.1% | $0.50 |    $0.18 |     1.9 |
|   9 | codex  |       10 |   4 |       44 |  25 |  10 |       71.8 |   27.8 |    30.7% | $0.50 |    $0.17 |     1.5 |
|  10 | codex  |       16 |   4 |       48 |  22 |  15 |       62.5 |   14.5 |    21.2% | $0.55 |    $0.17 |     1.9 |
|  11 | codex  |       12 |   0 |       48 |  22 |  10 |       70.0 |   22.0 |    19.8% | $0.50 |    $0.18 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       30 |       50.4 |   20.4 |    18.5% |       – |
| all sources    | Chao2     |        11 |       48 |       11.0 |  495.0 |    91.2% |       – |
| codex × claude | Chapman   |         – |       48 |      543.0 |  495.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                       | where                                                                                                           | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Opacity on the outer SVG element is dropped on import; no opacity group is made for the root as one is for a nested svg                      | packages/svg/src/parse.ts:107                                                                                   |     1 |     1 |      0 | medium   |
| D2  | Hidden-text precheck inspects only immediate tspans, so a visible grandchild tspan is dropped with the whole text                            | packages/svg/src/hiddenElement.ts:17                                                                            |     1 |     1 |      0 | medium   |
| D3  | Length reader falls back to parseFloat on a malformed length, accepting its numeric prefix and bypassing the fallback and unit diagnostics   | packages/svg/src/lengths.ts:101                                                                                 |     1 |     1 |      0 | low      |
| D4  | A keyframe's own animation-timing-function: linear is replaced by the animation's easing                                                     | packages/svg/src/cssAnimation.ts:93 (passKeys)                                                                  |     2 |     0 |      3 | medium   |
| D5  | An infinite CSS animation that moves more than one property never imports as a looping clip                                                  | packages/svg/src/cssAnimation.ts:205 (readCssAnimations), packages/svg/src/animations.ts:20 (readAnimations)    |     2 |     0 |      3 | high     |
| D6  | Merging finite CSS tracks into a looping SMIL clip silently drops the SMIL clip's loop and duration                                          | packages/svg/src/animations.ts:16 (readAnimations)                                                              |     2 |     0 |      4 | medium   |
| D7  | In the animation shorthand, fill-mode none overwrites the animation name, so `animation: spin 1s none` loses the animation                   | packages/svg/src/cssTiming.ts:85 (readShorthand)                                                                |     2 |     0 |      2 | low      |
| D8  | A transform-origin with one unreadable component rotates about the wrong point, contradicting its warning                                    | packages/svg/src/cssAnimation.ts:128 (tracksOf)                                                                 |     2 |     0 |      1 | low      |
| D9  | font-size in rem, vw or vh reads as that bare number of user units                                                                           | packages/svg/src/fontSize.ts:71 (fontSizeOf), packages/svg/src/fontSize.ts:53 (computedFontSize)                |     2 |     0 |      4 | medium   |
| D10 | A @keyframes rule missing its 0% or 100% stop never animates from or to the element's value when the property is not declared on the element | packages/svg/src/cssAnimation.ts:136 (tracksOf)                                                                 |     3 |     0 |      2 | high     |
| D11 | The SMIL writer silently writes steps or a sampled easing between non-numeric values as a plain linear tween                                 | packages/svg/src/animate/smil.ts:50 (spanPoints)                                                                |     3 |     0 |      2 | low      |
| D12 | A finite CSS animation with iteration-count 0 and a delay throws                                                                             | packages/svg/src/cssAnimation.ts:162 (tracksOf)                                                                 |     3 |     0 |      2 | low      |
| D13 | Keyframe offsets closer than 0.0001% merge into one selector after rounding                                                                  | packages/svg/src/animate/css.ts:57 (offsetsOf)                                                                  |     3 |     0 |      1 | low      |
| D14 | SMIL writer emits keySplines with control points outside 0..1, which SMIL rejects                                                            | packages/svg/src/animate/easing.ts:124 (smilTimingOf)                                                           |     4 |     0 |      2 | medium   |
| D15 | A negative animation-delay lays out keys before 0 and loses the loop                                                                         | packages/svg/src/cssAnimation.ts:103 (laidOut), packages/svg/src/cssAnimation.ts:172 (tracksOf)                 |     4 |     0 |      2 | medium   |
| D16 | An invalid animation-iteration-count longhand is imported as an infinite loop instead of being rejected or defaulting to 1                   | packages/svg/src/cssTiming.ts:131 (animationsOf)                                                                |     5 |     0 |      1 | low      |
| D17 | Fill and stroke animations on a text node with an inner or outer aligned stroke silently have no effect                                      | packages/svg/src/alignedTextStroke.ts:121 (alignedTextXml), via packages/svg/src/animate/plan.ts:139 (planClip) |     5 |     0 |      1 | low      |
| D18 | steps(n, jump-none\|jump-both) and linear(...) easings are flattened on import although clip easings can carry them                          | packages/svg/src/cssTiming.ts:63 (cssEasing)                                                                    |     5 |     0 |      1 | low      |
| D19 | CSS export drops valid animations on a node whose ID is a single hyphen                                                                      | packages/svg/src/animate/css.ts:35 (cssIdent)                                                                   |     7 |     2 |      0 | low      |
| D20 | An ID ending in .transform prevents unrelated properties from animating                                                                      | packages/svg/src/animate/plan.ts:164 (planClip)                                                                 |     7 |     4 |      0 | medium   |
| D21 | An empty animated trim hides the path's fill                                                                                                 | packages/svg/src/animate/trim.ts:181 (lowered)                                                                  |     7 |     3 |      0 | medium   |
| D22 | A moving trim draws before its edges cross                                                                                                   | packages/svg/src/animate/trim.ts:176 (lowered)                                                                  |     7 |     5 |      0 | medium   |
| D23 | Animated trim repeats from the start of every subpath                                                                                        | packages/svg/src/animate/trim.ts:40 (writesOnePath)                                                             |     7 |     2 |      0 | medium   |
| D24 | Important declarations inside keyframes override valid stops on import                                                                       | packages/svg/src/cssAnimation.ts:46 (stopsOf)                                                                   |     7 |     5 |      0 | medium   |
| D25 | Zero-duration CSS animations lose their fill values                                                                                          | packages/svg/src/cssAnimation.ts:196 (tracksOf)                                                                 |     7 |     5 |      0 | medium   |
| D26 | A later delayed CSS animation erases an earlier animation during the delay                                                                   | packages/svg/src/cssAnimation.ts:235 (readCssAnimations)                                                        |     7 |     3 |      0 | medium   |
| D27 | Paused CSS animations start playing after import                                                                                             | packages/svg/src/cssAnimationList.ts:23 (animationsOf)                                                          |     7 |     4 |      0 | medium   |
| D28 | Invalid cubic-bezier declarations displace valid fallbacks                                                                                   | packages/svg/src/cssTiming.ts:57 (cssEasing)                                                                    |     7 |     4 |      0 | medium   |
| D29 | Invalid animation shorthand can partially replace a valid animation                                                                          | packages/svg/src/cssTiming.ts:100 (shorthandParts)                                                              |     7 |     3 |      0 | medium   |
| D30 | CSS transforms on images use raw attributes for their reference boxes                                                                        | packages/svg/src/cssTransformBox.ts:60 (userBoxOf)                                                              |     7 |     4 |      0 | medium   |
| D31 | Transform reference boxes include unselected switch children                                                                                 | packages/svg/src/cssTransformBox.ts:65 (userBoxOf)                                                              |     7 |     1 |      0 | medium   |
| D32 | Language matching in switch reverses the language-range prefix                                                                               | packages/svg/src/conditional.ts:27 (conditionsHold)                                                             |     7 |     3 |      0 | medium   |
| D33 | Same-offset keyframe blocks lose their shared easing                                                                                         | packages/svg/src/cssAnimation.ts:41 (stopsOf)                                                                   |     7 |     2 |      0 | medium   |
| D34 | A dash animation ignores a switch that occurs just before its next key                                                                       | packages/svg/src/dashSwitch.ts:40 (turnedOver)                                                                  |     7 |     1 |      0 | low      |
| D35 | Animated path trim replaces an explicit visibility track                                                                                     | packages/svg/src/animate/trim.ts:181 (lowered)                                                                  |     7 |     2 |      0 | medium   |
| D36 | Container shorthand accepts extra slash-separated fields instead of rejecting the declaration                                                | packages/svg/src/container.ts:24 (containerLonghands)                                                           |     8 |     1 |      0 | low      |
| D37 | View-box transform origins ignore the viewBox minimum coordinates                                                                            | packages/svg/src/cssTransformBox.ts:77 (viewBoxOf)                                                              |     8 |     3 |      0 | medium   |
| D38 | Rounded key offsets can merge SMIL frames that are milliseconds apart                                                                        | packages/svg/src/animate/smil.ts:72 (animateOf)                                                                 |     8 |     1 |      0 | low      |
| D39 | A keyframe with repeated animation-timing-function declarations takes the first one instead of the last                                      | packages/svg/src/cssAnimation.ts:41 (stopsOf)                                                                   |     8 |     1 |      0 | low      |
| D40 | Stroke draft conversion replaces the paint's existing opacity                                                                                | packages/svg/src/draftPaint.ts:47 (strokeDataFromSvg)                                                           |     8 |     1 |      0 | medium   |
| D41 | CSS export exposes round caps just before a trim opens                                                                                       | packages/svg/src/animate/css.ts:63 (framesOf)                                                                   |     9 |     1 |      0 | medium   |
| D42 | Export drops the contribution of keys after the clip duration                                                                                | packages/svg/src/animate/plan.ts:187 (planClip)                                                                 |     9 |     1 |      0 | medium   |
| D43 | A timing keyword used as the animation name in the shorthand overwrites the easing                                                           | packages/svg/src/cssTiming.ts:109 (shorthandParts)                                                              |     9 |     1 |      0 | low      |
| D44 | CSS keyframes with quoted braces are split at the brace                                                                                      | packages/svg/src/cssAnimation.ts:39 (stopsOf)                                                                   |     9 |     1 |      0 | low      |
| D45 | A passed-over CSS longhand can still replace the previous shorthand's name and timing                                                        | packages/svg/src/cascade.ts:187 (cascadeOf)                                                                     |    10 |     1 |      0 | medium   |
| D46 | CSS export wraps an explicit path animation endpoint of none in path()                                                                       | packages/svg/src/animate/css.ts:30 (cssValue)                                                                   |    10 |     1 |      0 | medium   |
| D47 | SMIL export rejects semicolons in a value even when the track writes a single set value                                                      | packages/svg/src/animate/smil.ts:85 (animationsOf)                                                              |    10 |     1 |      0 | low      |
| D48 | Transform origins using stroke-box ignore stroke widths given in em                                                                          | packages/svg/src/cssTransformBox.ts:39 (strokeOutset)                                                           |    10 |     1 |      0 | medium   |
