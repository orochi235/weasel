# ui.components.TokenPanel.panel: saturation

Repeated blind reviews of the area `ui.components.TokenPanel.panel` (11 files, 682 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D24 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report ui.components.TokenPanel.panel` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       10 |  10 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.22 |    $0.02 |     1.9 |
|   3 | codex  |       10 |   8 |       18 |  16 |   2 |       60.7 |   42.7 |    71.1% | $0.22 |    $0.03 |     1.8 |
|   4 | codex  |       16 |   2 |       20 |   6 |  12 |       21.1 |    1.1 |     7.1% | $0.25 |    $0.03 |     2.5 |
|   5 | codex  |       13 |   2 |       22 |   5 |   9 |       23.1 |    1.1 |     5.4% | $0.27 |    $0.04 |     2.4 |
|   6 | codex  |       10 |  10 |       32 |  15 |   9 |       42.4 |   10.4 |    20.5% | $0.37 |    $0.04 |     1.9 |
|   7 | codex  |        6 |   0 |       32 |   9 |  15 |       34.3 |    2.3 |     8.9% | $0.34 |    $0.05 |     1.3 |
|   8 | codex  |       13 |   5 |       37 |  11 |  13 |       41.1 |    4.1 |    10.5% | $0.37 |    $0.06 |     1.7 |
|   9 | codex  |       12 |   2 |       39 |   9 |  15 |       41.4 |    2.4 |     7.1% | $0.38 |    $0.06 |     2.0 |
|  10 | codex  |        9 |   2 |       41 |  11 |  13 |       45.2 |    4.2 |     8.9% | $0.34 |    $0.07 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       19 |       22.6 |    3.6 |     9.2% |       – |
| all sources | Chao2     |        10 |       41 |       10.0 |    4.2 |     8.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                         | where                                                                              | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Collapsing a token section forgets the selected color-family swatch and closes its token editor.               | packages/ui/src/components/TokenPanel/TokenPanel.tsx:175,251                       |     1 |     1 | low      |
| D2  | Shadow inference rejects valid CSS lengths.                                                                    | packages/ui/src/components/TokenPanel/tokenTypes.ts:140 (isShadow)                 |     2 |     4 | medium   |
| D3  | Disabled panels prevent users from folding sections even when their props enable folding.                      | packages/ui/src/components/TokenPanel/TokenPanel.tsx:248 (Section)                 |     2 |     1 | medium   |
| D4  | Generated groups lose their rule controls when their values are CSS expressions.                               | packages/ui/src/components/TokenPanel/TokenPanel.tsx:65 (itemsOf)                  |     2 |     4 | medium   |
| D5  | Refitting a generated scale can use substituted values for steps in other sections.                            | packages/ui/src/components/TokenPanel/TokenPanel.tsx:321 (HeldTokenPanel)          |     2 |     3 | medium   |
| D6  | Untouched tie values can be committed as rounded overrides.                                                    | packages/ui/src/components/TokenPanel/tokenTypes.ts:25 (shownAlike)                |     2 |     3 | medium   |
| D7  | Switching a scale to factors can round existing nonzero steps to zero.                                         | packages/ui/src/components/TokenPanel/tokenTypes.ts:61 (refitScale)                |     2 |     3 | medium   |
| D8  | Browser-supported wide-gamut colors can lose their color picker.                                               | packages/ui/src/components/TokenPanel/color.ts:30 (rgbaOf)                         |     2 |     4 | medium   |
| D9  | Picking a new hue can make a faint color fully transparent.                                                    | packages/ui/src/components/TokenPanel/color.ts:44 (keepAlpha)                      |     2 |     2 | low      |
| D10 | Shadow inference rejects valid shadows with inset before a trailing color.                                     | packages/ui/src/components/TokenPanel/tokenTypes.ts:144 (isShadow)                 |     2 |     2 | low      |
| D11 | The currentColor picker shows the detached canvas default instead of the contextual color.                     | packages/ui/src/components/TokenPanel/color.ts:10 (serialized)                     |     2 |     3 | low      |
| D12 | Shadow inference accepts unitless nonzero lengths.                                                             | packages/ui/src/components/TokenPanel/tokenTypes.ts:118 (LENGTH)                   |     3 |     3 | medium   |
| D13 | A ratio refit flattens an exactly geometric negative scale.                                                    | packages/ui/src/components/TokenPanel/tokenTypes.ts:64 (refitScale)                |     3 |     2 | medium   |
| D14 | The number edit guard discards changes that alter the displayed value.                                         | packages/ui/src/components/TokenPanel/tokenTypes.ts:25 (shownAlike)                |     3 |     2 | low      |
| D15 | An unrelated token can expose a group's generator in a second section.                                         | packages/ui/src/components/TokenPanel/TokenPanel.tsx:65 (itemsOf)                  |     3 |     2 | medium   |
| D16 | An overflowing scalar enters the numeric editor as Infinity.                                                   | packages/ui/src/components/TokenPanel/tokenTypes.ts:169 (splitUnit)                |     3 |     2 | low      |
| D17 | Incomplete gradient syntax is inferred as a gradient.                                                          | packages/ui/src/components/TokenPanel/tokenTypes.ts:160 (inferTokenType)           |     3 |     3 | low      |
| D18 | The selected swatch label can retain the configured name prefix.                                               | packages/ui/src/components/TokenPanel/TokenPanel.tsx:176 (Family)                  |     3 |     2 | low      |
| D19 | Invalid cubic Bézier time coordinates get a curve preview.                                                     | packages/ui/src/components/TokenPanel/tokenTypes.ts:173 (bezierPoints)             |     3 |     2 | low      |
| D20 | A selected swatch can show another token’s name.                                                               | packages/ui/src/components/TokenPanel/TokenPanel.tsx:216 (Family)                  |     4 |     1 | low      |
| D21 | A base scale token and its suffixed sibling can have identical visible labels.                                 | packages/ui/src/components/TokenPanel/parts.tsx:10 (stepLabels)                    |     4 |     2 | low      |
| D22 | The Default story drops supplied token and change arguments.                                                   | packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx:57 (Editable)         |     5 |     1 | low      |
| D23 | Malformed CSS with a trailing decimal point can be classified as numeric and receive a numeric control.        | packages/ui/src/components/TokenPanel/tokenTypes.ts:110 (AMOUNT)                   |     5 |     1 | low      |
| D24 | The Editable story reports slider previews as committed edits.                                                 | packages/ui/src/components/TokenPanel/TokenPanel.stories.tsx:66 (Editable)         |     6 |     5 | medium   |
| D25 | A group's generator appears in sections that contain only ordinary steps.                                      | packages/ui/src/components/TokenPanel/TokenPanel.tsx:242 (Section)                 |     6 |     4 | medium   |
| D26 | Focus in a scale does not keep its category or arrangement.                                                    | packages/ui/src/components/TokenPanel/TokenPanel.tsx:236 (Section)                 |     6 |     5 | medium   |
| D27 | Swatch selections accumulate after their groups disappear.                                                     | packages/ui/src/components/TokenPanel/TokenPanel.tsx:207 (Section)                 |     6 |     2 | low      |
| D28 | Factor rounding can discard a slider move.                                                                     | packages/ui/src/components/TokenPanel/useScaleEdits.ts:115 (placed)                |     6 |     3 | medium   |
| D29 | A rule preview can leave token overrides behind after cancellation.                                            | packages/ui/src/components/TokenPanel/useScaleEdits.ts:154 (preview)               |     6 |     3 | medium   |
| D30 | Shadow inference accepts negative blur radii.                                                                  | packages/ui/src/components/TokenPanel/tokenTypes.ts:212 (isShadow)                 |     6 |     5 | low      |
| D31 | A faint wide-gamut color becomes opaque when its hue is edited.                                                | packages/ui/src/components/TokenPanel/color.ts:64 (keepAlpha)                      |     6 |     4 | low      |
| D32 | A generated bare zero blocks factor edits in another section.                                                  | packages/ui/src/components/TokenPanel/useScaleEdits.ts:105 (isGenerated)           |     6 |     1 | medium   |
| D33 | Switching to an equal-step rule can collapse a scale that is already equally spaced.                           | packages/ui/src/components/TokenPanel/tokenTypes.ts:117 (refitScale)               |     6 |     3 | low      |
| D34 | Focused swatch families can turn back into rows during a prop update.                                          | packages/ui/src/components/TokenPanel/items.ts:42 (itemsOf)                        |     8 |     2 | medium   |
| D35 | Unpreviewed factor drags apply a different rounding rule from the commit.                                      | packages/ui/src/components/TokenPanel/useScaleEdits.ts:203 (useScaleEdits)         |     8 |     2 | low      |
| D36 | Refitting to factors collapses a nonpositive scale to its old base.                                            | packages/ui/src/components/TokenPanel/tokenTypes.ts:108 (refitScale)               |     8 |     3 | medium   |
| D37 | Slider rounding and numeric field rounding disagree at decimal ties.                                           | packages/ui/src/components/TokenPanel/amountGrid.ts:29 (amountGrid)                |     8 |     2 | low      |
| D38 | A gesture keeps editing through replacement of its scale's unit.                                               | packages/ui/src/components/TokenPanel/useScaleEdits.ts:222 (useScaleEdits)         |     8 |     1 | medium   |
| D39 | Changing to a ratio rule rounds away an exact geometric fit, so steps that already fit the ratio change value. | packages/ui/src/components/TokenPanel/tokenTypes.ts:114 (refitScale)               |     9 |     1 | low      |
| D40 | A factor preview can be erased by the preceding literal step preview.                                          | packages/ui/src/components/TokenPanel/useScaleEdits.ts:147 (useScaleEdits preview) |     9 |     1 | medium   |
| D41 | Shadow inference misses lengths written with calc.                                                             | packages/ui/src/components/TokenPanel/tokenTypes.ts:204 (shadowPartOf)             |    10 |     1 | low      |
| D42 | Rounding a dragged factor can send a thumb past the track end.                                                 | packages/ui/src/components/TokenPanel/useScaleEdits.ts:115 (placed)                |    10 |     1 | medium   |
