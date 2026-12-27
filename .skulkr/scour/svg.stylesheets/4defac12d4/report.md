# svg.stylesheets: saturation

Repeated blind reviews of the area `svg.stylesheets` (10 files, 1205 lines) at the frozen commit
`4defac12d4`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.18. `skulkr ledger report svg.stylesheets` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       19 |  18 |       19 |  19 |   0 |          – |      – |        – | $0.42 |    $0.02 |     3.2 |
|   2 | codex  |       15 |   2 |       22 |  10 |  12 |       24.1 |    2.1 |     8.7% | $0.36 |    $0.04 |     2.4 |
|   3 | codex  |       19 |   4 |       26 |   8 |   9 |       28.4 |    2.4 |     7.1% | $0.41 |    $0.05 |     2.6 |
|   4 | codex  |       20 |   3 |       29 |  10 |   2 |       47.8 |   18.8 |    12.3% | $0.41 |    $0.06 |     2.9 |
|   5 | codex  |       15 |   0 |       29 |   8 |   3 |       37.5 |    8.5 |     7.8% | $0.38 |    $0.07 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       29 |        5.0 |    8.5 |     7.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                             | where                                                                     | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Container shorthand accepts extra slash-separated fields instead of rejecting the declaration                                      | packages/svg/src/container.ts:24 (containerLonghands)                     |     – |     0 | low      |
| D2  | Common media features (forced-colors, prefers-contrast, color-gamut, scripting) are always unknown, so their negations never match | packages/svg/src/media.ts:115 (FEATURES)                                  |     – |     0 | low      |
| D3  | The media environment ignores a root font-size set in the root's style attribute                                                   | packages/svg/src/media.ts:66 (mediaEnvironmentFor)                        |     – |     0 | low      |
| D4  | Zero-height media viewports compare as both below and above a finite aspect ratio                                                  | packages/svg/src/media.ts:171 (close)                                     |     – |     0 | low      |
| D5  | Standard dynamic range matches a boolean HDR (dynamic-range) media query                                                           | packages/svg/src/mediaFeatures.ts:22 (dynamicRange)                       |     2 |     1 | medium   |
| D6  | Media queries with CSS comments are rejected by the public evaluator                                                               | packages/svg/src/media.ts:261 (evaluateMediaQuery)                        |     – |     0 | low      |
| D7  | Escaped functional pseudo-class names get the wrong cascade weight                                                                 | packages/svg/src/specificity.ts:71 (specificity)                          |     – |     0 | low      |
| D8  | Invalid branches of forgiving selectors can win the cascade specificity                                                            | packages/svg/src/specificity.ts:38 (maxSpecificity)                       |     – |     0 | medium   |
| D9  | CSS specificity counts part of a hex-escaped class as a type selector.                                                             | packages/svg/src/specificity.ts:10 (identEnd)                             |     – |     0 | low      |
| D10 | Escaped brackets in attribute selectors corrupt specificity.                                                                       | packages/svg/src/specificity.ts:53 (specificity)                          |     – |     0 | low      |
| D11 | A semicolon inside a selector escape causes the parser to discard the start of the rule.                                           | packages/svg/src/stylesheet.ts:127 (parseRuleList)                        |     – |     0 | low      |
| D12 | An invalid selector in an ordinary comma-separated selector list fails to invalidate the entire rule.                              | packages/svg/src/stylesheet.ts:169 (parseRuleList)                        |     – |     0 | medium   |
| D13 | Stylesheet parsing rewrites delimiter-like text inside strings.                                                                    | packages/svg/src/stylesheet.ts:92 (parseStylesheet)                       |     – |     0 | low      |
| D14 | Keyframes inside an unmet container query can override active keyframes                                                            | packages/svg/src/stylesheet.ts:156 (parseRuleList)                        |     1 |     1 | medium   |
| D15 | Escaped commas in class selectors split the rule                                                                                   | packages/svg/src/stylesheet.ts:168 (parseRuleList)                        |     – |     0 | low      |
| D16 | Escaped @layer identifiers cause their whole blocks to be dropped                                                                  | packages/svg/src/stylesheet.ts:105 (layerNames)                           |     – |     0 | low      |
| D17 | Valid layer names that start with a double hyphen cause the rules in that layer to be dropped                                      | packages/svg/src/stylesheet.ts:102 (layerNames)                           |     – |     0 | low      |
| D18 | An escaped dot in a layer name collides with a sublayer                                                                            | packages/svg/src/stylesheet.ts:48 (CascadeLayers.declare)                 |     – |     0 | low      |
| D19 | A comment inside a compound selector turns it into a descendant selector                                                           | packages/svg/src/stylesheet.ts:94 (parseStylesheet)                       |     – |     0 | low      |
| D20 | A layered keyframes definition can override the unlayered definition                                                               | packages/svg/src/stylesheet.ts:163 (parseRuleList)                        |     – |     0 | medium   |
| D21 | An import URL with a semicolon prevents reporting later imports                                                                    | packages/svg/src/stylesheet.ts:133 (parseRuleList)                        |     – |     0 | low      |
| D22 | An escaped keyframes declaration cannot be found by its plain name                                                                 | packages/svg/src/stylesheet.ts:192 (unquoted)                             |     – |     0 | low      |
| D23 | An escaped at-rule name drops its active styles                                                                                    | packages/svg/src/stylesheet.ts:114 (AT_RULE)                              |     – |     0 | low      |
| D24 | Valid CSS-wide resets fail @supports declaration tests                                                                             | packages/svg/src/supports.ts:27 (evaluateSupports)                        |     – |     0 | medium   |
| D25 | An @supports condition whose outer group is never closed can be accepted as true                                                   | packages/svg/src/supports.ts:24 (evaluateSupports)                        |     – |     0 | low      |
| D26 | Direct @supports queries reject declarations that contain CSS comments                                                             | packages/svg/src/supports.ts:24 (evaluateSupports)                        |     – |     0 | low      |
| D27 | An @supports declaration test accepts a value that contains a second declaration                                                   | packages/svg/src/supports.ts:27 (evaluateSupports)                        |     – |     0 | low      |
| D28 | An @supports guard rejects the marker shorthand that the cascade honors                                                            | packages/svg/src/supports.ts:27 (evaluateSupports)                        |     – |     0 | medium   |
| D29 | A supported revert declaration fails its @supports feature query                                                                   | packages/svg/src/supports.ts:27 (evaluateSupports)                        |     – |     0 | low      |
| D30 | An escaped of keyword loses its selector specificity                                                                               | packages/svg/src/specificity.ts:89 (specificityFor)                       |     – |     0 | low      |
| D31 | A dropped pseudo-element branch can still win the cascade specificity                                                              | packages/svg/src/specificity.ts:38 (maxSpecificity)                       |     – |     0 | medium   |
| D32 | A trailing comma makes an otherwise false container query match                                                                    | packages/svg/src/stylesheets/container.ts:84 (containerQueryHolds)        |     1 |     3 | medium   |
| D33 | Container queries accept media types and non-size media features                                                                   | packages/svg/src/stylesheets/container.ts:87 (oneQueryHolds)              |     1 |     5 | medium   |
| D34 | Escaped container names validate but cannot be queried by their decoded name                                                       | packages/svg/src/stylesheets/container.ts:63 (queryContainerOf)           |     1 |     5 | medium   |
| D35 | Adding scroll-state disables a valid size container                                                                                | packages/svg/src/stylesheets/container.ts:61 (queryContainerOf)           |     1 |     4 | medium   |
| D36 | Escaped important keywords lose cascade priority                                                                                   | packages/svg/src/stylesheets/cssScan.ts:113 (parseDeclaration)            |     1 |     4 | low      |
| D37 | A newline in a bad string swallows later rules                                                                                     | packages/svg/src/stylesheets/cssTokens.ts:53 (stringToken)                |     1 |     5 | medium   |
| D38 | Container query em thresholds use the media initial font size                                                                      | packages/svg/src/stylesheets/container.ts:99 (oneQueryHolds)              |     1 |     4 | medium   |
| D39 | Double-hyphen container names cannot be selected                                                                                   | packages/svg/src/stylesheets/container.ts:68 (oneQueryHolds)              |     1 |     1 | medium   |
| D40 | Comments make an anonymous layer disappear                                                                                         | packages/svg/src/stylesheets/stylesheet.ts:105 (layerNames)               |     1 |     4 | medium   |
| D41 | An import at EOF is never reported                                                                                                 | packages/svg/src/stylesheets/stylesheet.ts:139 (parseRuleList)            |     1 |     3 | low      |
| D42 | Selector support tests accept selector lists                                                                                       | packages/svg/src/stylesheets/supports.ts:30 (evaluateSupports)            |     1 |     4 | medium   |
| D43 | CSS escapes in condition keywords and function names are rejected                                                                  | packages/svg/src/stylesheets/condition.ts:85 (inParens)                   |     1 |     4 | low      |
| D44 | Media feature names and units do not decode CSS escapes                                                                            | packages/svg/src/stylesheets/media.ts:107 (tokenize)                      |     1 |     5 | low      |
| D45 | Calculated media breakpoints never match                                                                                           | packages/svg/src/stylesheets/media.ts:144 (rangeValue)                    |     1 |     5 | medium   |
| D46 | A decimal or exponent is accepted for an integer-only media feature                                                                | packages/svg/src/stylesheets/media.ts:158 (rangeValue)                    |     1 |     2 | low      |
| D47 | The column combinator erases the type to its left from specificity                                                                 | packages/svg/src/stylesheets/specificity.ts:77 (weigh)                    |     1 |     3 | low      |
| D48 | An unsupported container feature vetoes a true size branch                                                                         | packages/svg/src/stylesheets/container.ts:95 (oneQueryHolds)              |     1 |     3 | medium   |
| D49 | A reserved bare keyframes name can override a valid quoted name                                                                    | packages/svg/src/stylesheets/stylesheet.ts:187 (readBlock)                |     1 |     4 | low      |
| D50 | Comments can make a supported selector fail its @supports selector() test                                                          | packages/svg/src/stylesheets/supports.ts:28 (evaluateSupports)            |     2 |     4 | medium   |
| D51 | Media ranges accept malformed CSS dimension tokens                                                                                 | packages/svg/src/stylesheets/media.ts:107 (tokenize)                      |     2 |     1 | low      |
| D52 | Escaped CSS-wide keywords pass container-name validation as ordinary names                                                         | packages/svg/src/stylesheets/container.ts:36 (isContainerLonghandInvalid) |     3 |     1 | low      |
| D53 | A direct @supports test succeeds for font properties that are never read                                                           | packages/svg/src/stylesheets/supports.ts:52 (isHonoredDeclaration)        |     3 |     1 | medium   |
| D54 | Escaped priority text is mistaken for an important annotation                                                                      | packages/svg/src/stylesheets/cssScan.ts:107 (parseDeclaration)            |     3 |     1 | low      |
| D55 | Slotted selector arguments add no specificity                                                                                      | packages/svg/src/stylesheets/specificity.ts:71 (weigh)                    |     3 |     3 | low      |
| D56 | A container query with a name but no condition matches every descendant                                                            | packages/svg/src/stylesheets/container.ts:88 (oneQueryHolds)              |     4 |     2 | low      |
| D57 | Layer names accept CSS-wide keywords, giving invalid rules cascade priority                                                        | packages/svg/src/stylesheets/stylesheet.ts:112 (layerSegments)            |     4 |     1 | low      |
| D58 | Uppercase media environments do not match their media types                                                                        | packages/svg/src/stylesheets/media.ts:253 (evaluateQuery)                 |     4 |     2 | low      |
