# ui.components.TokenPanel.panel: saturation

Repeated blind reviews of the area `ui.components.TokenPanel.panel` (7 files, 682 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (5.1%). The next defect should cost about $0.26. `skulkr scour report ui.components.TokenPanel.panel` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.22 |    $0.02 |     1.9 |
|   3 | codex  |       10 |   8 |       19 |  16 |   3 |       47.4 |   28.4 |    61.2% | $0.22 |    $0.02 |     1.8 |
|   4 | codex  |       16 |   2 |       21 |   6 |  13 |       22.0 |    1.0 |     6.5% | $0.25 |    $0.03 |     2.5 |
|   5 | codex  |       13 |   2 |       23 |   5 |   9 |       24.1 |    1.1 |     5.1% | $0.27 |    $0.04 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       23 |       24.1 |    1.1 |     5.1% |       – |
| all sources | Chao2     |         5 |       23 |        5.0 |    1.1 |     5.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                  | where                                                                      | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | Collapsing a token section forgets the selected color-family swatch and closes its token editor.        | packages/ui/src/components/TokenPanel/TokenPanel.tsx:175,251               |     1 |     1 | low      |
| D2  | Shadow inference rejects valid CSS lengths.                                                             | packages/ui/src/components/TokenPanel/tokenTypes.ts:140 (isShadow)         |     2 |     4 | medium   |
| D3  | Disabled panels prevent users from folding sections even when their props enable folding.               | packages/ui/src/components/TokenPanel/TokenPanel.tsx:248 (Section)         |     2 |     1 | medium   |
| D4  | Generated groups lose their rule controls when their values are CSS expressions.                        | packages/ui/src/components/TokenPanel/TokenPanel.tsx:65 (itemsOf)          |     2 |     3 | medium   |
| D5  | Refitting a generated scale can use substituted values for steps in other sections.                     | packages/ui/src/components/TokenPanel/TokenPanel.tsx:321 (HeldTokenPanel)  |     2 |     3 | medium   |
| D6  | Untouched tie values can be committed as rounded overrides.                                             | packages/ui/src/components/TokenPanel/tokenTypes.ts:25 (shownAlike)        |     2 |     3 | medium   |
| D7  | Switching a scale to factors can round existing nonzero steps to zero.                                  | packages/ui/src/components/TokenPanel/tokenTypes.ts:61 (refitScale)        |     2 |     3 | medium   |
| D8  | Browser-supported wide-gamut colors can lose their color picker.                                        | packages/ui/src/components/TokenPanel/color.ts:30 (rgbaOf)                 |     2 |     4 | medium   |
| D9  | Picking a new hue can make a faint color fully transparent.                                             | packages/ui/src/components/TokenPanel/color.ts:44 (keepAlpha)              |     2 |     2 | low      |
| D10 | Shadow inference rejects valid shadows with inset before a trailing color.                              | packages/ui/src/components/TokenPanel/tokenTypes.ts:144 (isShadow)         |     2 |     2 | low      |
| D11 | The currentColor picker shows the detached canvas default instead of the contextual color.              | packages/ui/src/components/TokenPanel/color.ts:10 (serialized)             |     2 |     3 | low      |
| D12 | Shadow inference accepts unitless nonzero lengths.                                                      | packages/ui/src/components/TokenPanel/tokenTypes.ts:118 (LENGTH)           |     3 |     3 | medium   |
| D13 | A ratio refit flattens an exactly geometric negative scale.                                             | packages/ui/src/components/TokenPanel/tokenTypes.ts:64 (refitScale)        |     3 |     2 | medium   |
| D14 | The number edit guard discards changes that alter the displayed value.                                  | packages/ui/src/components/TokenPanel/tokenTypes.ts:25 (shownAlike)        |     3 |     2 | low      |
| D15 | An unrelated token can expose a group's generator in a second section.                                  | packages/ui/src/components/TokenPanel/TokenPanel.tsx:65 (itemsOf)          |     3 |     2 | medium   |
| D16 | An overflowing scalar enters the numeric editor as Infinity.                                            | packages/ui/src/components/TokenPanel/tokenTypes.ts:169 (splitUnit)        |     3 |     2 | low      |
| D17 | Incomplete gradient syntax is inferred as a gradient.                                                   | packages/ui/src/components/TokenPanel/tokenTypes.ts:160 (inferTokenType)   |     3 |     3 | low      |
| D18 | The selected swatch label can retain the configured name prefix.                                        | packages/ui/src/components/TokenPanel/TokenPanel.tsx:176 (Family)          |     3 |     2 | low      |
| D19 | Invalid cubic Bézier time coordinates get a curve preview.                                              | packages/ui/src/components/TokenPanel/tokenTypes.ts:173 (bezierPoints)     |     3 |     2 | low      |
| D20 | A selected swatch can show another token’s name.                                                        | packages/ui/src/components/TokenPanel/TokenPanel.tsx:216 (Family)          |     4 |     1 | low      |
| D21 | A base scale token and its suffixed sibling can have identical visible labels.                          | packages/ui/src/components/TokenPanel/parts.tsx:10 (stepLabels)            |     4 |     2 | low      |
| D22 | The Default story drops supplied token and change arguments.                                            | packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx:57 (Editable) |     5 |     1 | low      |
| D23 | Malformed CSS with a trailing decimal point can be classified as numeric and receive a numeric control. | packages/ui/src/components/TokenPanel/tokenTypes.ts:110 (AMOUNT)           |     5 |     1 | low      |
