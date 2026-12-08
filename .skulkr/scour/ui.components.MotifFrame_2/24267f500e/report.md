# ui.components.MotifFrame_2: saturation

Repeated blind reviews of the area `ui.components.MotifFrame_2` (13 files, 839 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (17.5%). The next defect should cost about $0.07. `skulkr scour report ui.components.MotifFrame_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.17 |    $0.02 |     1.6 |
|   3 | codex  |       10 |   3 |       14 |   7 |   7 |       16.3 |    2.3 |    16.7% | $0.20 |    $0.03 |     1.7 |
|   4 | codex  |       14 |   5 |       19 |   9 |   3 |       29.1 |   10.1 |    20.5% | $0.25 |    $0.03 |     2.4 |
|   5 | codex  |       13 |   4 |       23 |  10 |   3 |       36.3 |   13.3 |    17.1% | $0.23 |    $0.04 |     2.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       23 |       36.9 |   13.9 |    17.5% |       – |
| all sources | Chao2     |         6 |       23 |        5.0 |   13.9 |    17.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                  | where                                                                                                   | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The rule motif exposes two decorative horizontal lines as structural separators.        | packages/ui/src/components/MotifFrame/motifs/rule.tsx:26 and :33                                        |     1 |     3 | low      |
| D2  | Empty React child arrays create headings and nameless groups.                           | packages/ui/src/components/MotifFrame/root.ts:21 (drawn)                                                |     2 |     4 | medium   |
| D3  | Adding a sheet header action resets the inline control.                                 | packages/ui/src/components/MotifFrame/motifs/sheet.tsx:27 (sheet)                                       |     2 |     4 | medium   |
| D4  | Adding a rule header action resets the inline control.                                  | packages/ui/src/components/MotifFrame/motifs/rule.tsx:38 (rule)                                         |     2 |     4 | medium   |
| D5  | Long stereo titles overflow the frame along the bar.                                    | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:48 (.bar)                                |     2 |     3 | medium   |
| D6  | An untitled stereo frame reserves padding for a missing bar.                            | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:111 (.stereo side-specific body borders) |     2 |     3 | low      |
| D7  | Long unbroken tab titles spill past the colored tab.                                    | packages/ui/src/components/MotifFrame/motifs/tab.module.css:41 (.text)                                  |     2 |     4 | medium   |
| D8  | Gradient titlebars break the muted foreground color.                                    | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:26 (.strip)                            |     2 |     4 | medium   |
| D9  | A tint can make Platinum titlebar text disappear against its label patch.               | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:55 (.label)                            |     2 |     3 | medium   |
| D10 | A well's inline control stays next to short titles instead of reaching the far end.     | packages/ui/src/components/MotifFrame/motifs/well.module.css:41 (.title)                                |     2 |     3 | low      |
| D11 | A long rule title can push the fold control outside the frame.                          | packages/ui/src/components/MotifFrame/motifs/rule.tsx:28 (rule)                                         |     2 |     1 | medium   |
| D12 | The Win9x titlebar hides the fold control’s plus and minus marks.                       | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:22 (.strip)                            |     3 |     1 | medium   |
| D13 | A wide inline control can cover a titlebar action.                                      | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:41 (.mid)                              |     3 |     1 | medium   |
| D14 | An unbroken well title overlaps trailing controls.                                      | packages/ui/src/components/MotifFrame/motifs/well.module.css:41 (.title)                                |     3 |     1 | medium   |
| D15 | A rule heading with only a disclosure control reserves almost no height.                | packages/ui/src/components/MotifFrame/motifs/rule.tsx:24 (rule)                                         |     4 |     1 | medium   |
| D16 | Tab heading actions can inherit a foreground color that disappears against the tint.    | packages/ui/src/components/MotifFrame/motifs/tab.module.css:33 (.label)                                 |     4 |     2 | medium   |
| D17 | Stereo heading actions can inherit a foreground color that disappears against the tint. | packages/ui/src/components/MotifFrame/motifs/tab.module.css:33 (.label)                                 |     4 |     2 | medium   |
| D18 | Stereo swaps physical edges under CSS direction overrides.                              | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:20 (RTL side rules)                      |     4 |     2 | medium   |
| D19 | The disabled prop documentation promises to block input, but the frame still allows it. | packages/ui/src/components/MotifFrame/types.ts:105 (MotifFrameProps)                                    |     4 |     1 | medium   |
| D20 | Decorative rules are rendered as invalid heading children.                              | packages/ui/src/components/MotifFrame/motifs/rule.tsx:26 (rule)                                         |     5 |     1 | low      |
| D21 | An RTL stereo side bar starts at the opposite end from the one documented.              | packages/ui/src/components/MotifFrame/motifs/stereo.tsx:10 (StereoParams)                               |     5 |     1 | low      |
| D22 | Titlebar controls shift a centered title away from the center of the titlebar.          | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:47 (.mid)                              |     5 |     1 | low      |
| D23 | The keyboard-only panel disclosure detaches from the titlebar header.                   | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:19 (.strip)                            |     5 |     1 | medium   |
