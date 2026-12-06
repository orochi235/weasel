# theme.part2_1: saturation

Repeated blind reviews of the area `theme.part2_1` (12 files, 1048 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.23, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.60. `skulkr scour report theme.part2_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.34 |    $1.34 |     3.3 |
|   2 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.97 |    $2.32 |     3.4 |
|   3 | claude |        2 |   2 |        3 |   3 |   0 |        5.0 |    2.0 |    66.7% | $1.12 |    $1.15 |     4.6 |
|   4 | claude |        2 |   2 |        5 |   5 |   0 |       12.5 |    7.5 |    85.7% | $1.48 |    $0.99 |     2.8 |
|   5 | claude |        2 |   1 |        6 |   5 |   1 |       10.0 |    4.0 |    64.9% | $1.33 |    $1.04 |     2.7 |
|   6 | claude |        3 |   2 |        8 |   6 |   2 |       15.5 |    7.5 |    52.9% | $1.73 |    $1.00 |     4.0 |
|   7 | claude |        1 |   1 |        9 |   7 |   1 |       18.0 |    9.0 |    55.7% | $1.26 |    $1.03 |     2.8 |
|   8 | claude |        1 |   0 |        9 |   7 |   0 |       27.4 |   18.4 |    51.4% | $0.93 |    $1.13 |     2.2 |
|   9 | claude |        2 |   2 |       11 |   9 |   0 |       43.0 |   32.0 |    58.2% | $1.42 |    $1.05 |     4.2 |
|  10 | claude |        1 |   0 |       11 |   9 |   0 |       43.4 |   32.4 |    54.7% | $1.56 |    $1.20 |     3.6 |
|  11 | claude |        2 |   0 |       11 |   9 |   0 |       43.7 |   32.7 |    48.8% | $1.12 |    $1.30 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        12 |       11 |       11.0 |   33.0 |    48.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                    | where                                                                      | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|-------:|----------|
| D1  | `tree-indent` hook lists a fallback no Tree read carries, so the prefs schema and hook docs show the wrong default                                        | packages/theme/src/hooks/controls.ts:160 (CONTROL_HOOKS, `tree-indent`)    |     1 |      4 | medium   |
| D2  | `--wzl-button-gloss` is documented as the sheen's opacity but only scales the theme's `--wzl-gloss`, so setting it shows no sheen under the default theme | packages/theme/src/hooks/controls.ts:74 (CONTROL_HOOKS, `button-gloss`)    |     3 |      1 | low      |
| D3  | `--wzl-bevel-pressed` documents a stay-down Button falling back to `--btn-relief-pressed`, but that state draws a different inset                         | packages/theme/src/hooks/frame.ts:62 (FRAME_HOOKS, `bevel-pressed`)        |     3 |      1 | low      |
| D4  | `.inherited` leaves the accent-derived tokens on the primary accent, so a focused auto row rings in the primary color                                     | packages/theme/src/inherited.module.css:4 (.inherited)                     |     4 |      1 | low      |
| D5  | `params-label-tracking` documents titles falling back to `--wzl-tracking-wider`, but PropertyPanel titles fall back to `--wzl-tracking-wide`              | packages/theme/src/hooks/panels.ts:32 (PANEL_HOOKS, params-label-tracking) |     4 |      1 | low      |
| D6  | A duration or number token whose first value is a bare 0 gets a unitless leaf, so editing it writes invalid CSS                                           | packages/theme/src/prefs/leaf.ts:28 (tokenLeafKind)                        |     5 |      5 | low      |
| D7  | `cut-color` hook description says the cut line is muted during a drag, but it is drawn in the accent and the hook never reaches it                        | packages/theme/src/hooks/controls.ts:198 (CONTROL_HOOKS, `cut-color`)      |     6 |      1 | low      |
| D8  | `resolveStanceSlots` resolves the `accent` slot differently from the generated CSS                                                                        | packages/theme/src/panel.ts:78 (resolveStanceSlots)                        |     6 |      1 | low      |
| D9  | `tree-indent` hook description names the wrong twisty                                                                                                     | packages/theme/src/hooks/controls.ts:144 (CONTROL_HOOKS, `tree-indent`)    |     7 |      1 | low      |
| D10 | Pinning an override hook at its auto value freezes at the theme root a fallback that kit CSS resolves per element                                         | packages/theme/src/prefs/schema.ts:46 (tokenLeaf)                          |     9 |      1 | medium   |
| D11 | A color token edited through theme prefs is written back clipped to 8-bit sRGB hex                                                                        | packages/theme/src/prefs/leaf.ts:10 (hexOf), :23 (tokenLeafKind)           |     9 |      1 | low      |
