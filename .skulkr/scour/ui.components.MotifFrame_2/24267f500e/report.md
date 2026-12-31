# ui.components.MotifFrame_2: saturation

Repeated blind reviews of the area `ui.components.MotifFrame_2` (13 files, 839 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D42 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr ledger report ui.components.MotifFrame_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.17 |    $0.02 |     1.6 |
|   3 | codex  |       10 |   3 |       14 |   7 |   7 |       16.3 |    2.3 |    16.7% | $0.20 |    $0.03 |     1.7 |
|   4 | codex  |       14 |   5 |       18 |   8 |   3 |       26.0 |    8.0 |    18.3% | $0.25 |    $0.04 |     2.4 |
|   5 | codex  |       13 |   4 |       22 |  10 |   2 |       42.0 |   20.0 |    18.6% | $0.23 |    $0.04 |     2.0 |
|   6 | codex  |        6 |   6 |       28 |  16 |   2 |       81.3 |   53.3 |    27.7% | $0.38 |    $0.04 |     2.1 |
|   7 | codex  |        4 |   1 |       29 |  14 |   5 |       45.8 |   16.8 |    21.2% | $0.28 |    $0.05 |     1.1 |
|   8 | codex  |        3 |   2 |       31 |  16 |   4 |       59.0 |   28.0 |    24.1% | $0.26 |    $0.06 |     0.9 |
|   9 | codex  |        6 |   3 |       34 |  17 |   5 |       59.7 |   25.7 |    23.3% | $0.30 |    $0.06 |     1.2 |
|  10 | codex  |        6 |   3 |       37 |  19 |   5 |       69.5 |   32.5 |    24.3% | $0.32 |    $0.06 |     1.3 |
|  11 | codex  |        4 |   1 |       38 |  19 |   5 |       70.8 |   32.8 |    23.1% | $0.28 |    $0.07 |     1.0 |
|  12 | codex  |        5 |   2 |       40 |  21 |   5 |       80.4 |   40.4 |    24.5% | $0.31 |    $0.07 |     1.3 |
|  13 | codex  |        7 |   7 |       47 |  28 |   5 |      119.4 |   72.4 |    30.6% | $0.45 |    $0.07 |     2.2 |
|  14 | codex  |        4 |   1 |       48 |  26 |   8 |       87.2 |   39.2 |    26.7% | $0.36 |    $0.08 |     2.0 |
|  15 | codex  |        5 |   1 |       49 |  26 |   6 |      101.6 |   52.6 |    25.7% | $0.35 |    $0.08 |     7.4 |
|  16 | codex  |        6 |   1 |       50 |  26 |   6 |      102.8 |   52.8 |    24.3% | $0.39 |    $0.09 |     2.1 |
|  17 | codex  |        7 |   1 |       51 |  26 |   5 |      114.6 |   63.6 |    22.9% | $0.37 |    $0.10 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       13 |       17.8 |    4.8 |    16.6% |       – |
| all sources | Chao2     |        18 |       51 |       17.0 |   63.8 |    22.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                       | where                                                                                                   | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | The rule motif exposes two decorative horizontal lines as structural separators.                                             | packages/ui/src/components/MotifFrame/motifs/rule.tsx:26 and :33                                        |     1 |     3 | low      |
| D2  | Empty React child arrays create headings and nameless groups.                                                                | packages/ui/src/components/MotifFrame/root.ts:21 (drawn)                                                |     2 |     4 | medium   |
| D3  | Adding a sheet header action resets the inline control.                                                                      | packages/ui/src/components/MotifFrame/motifs/sheet.tsx:27 (sheet)                                       |     2 |     4 | medium   |
| D4  | Adding a rule header action resets the inline control.                                                                       | packages/ui/src/components/MotifFrame/motifs/rule.tsx:38 (rule)                                         |     2 |     4 | medium   |
| D5  | Long stereo titles overflow the frame along the bar.                                                                         | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:48 (.bar)                                |     2 |     3 | medium   |
| D6  | An untitled stereo frame reserves padding for a missing bar.                                                                 | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:111 (.stereo side-specific body borders) |     2 |     3 | low      |
| D7  | Long unbroken tab titles spill past the colored tab.                                                                         | packages/ui/src/components/MotifFrame/motifs/tab.module.css:41 (.text)                                  |     2 |     4 | medium   |
| D8  | Gradient titlebars break the muted foreground color.                                                                         | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:26 (.strip)                            |     2 |     4 | medium   |
| D9  | A tint can make Platinum titlebar text disappear against its label patch.                                                    | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:55 (.label)                            |     2 |     3 | medium   |
| D10 | A well's inline control stays next to short titles instead of reaching the far end.                                          | packages/ui/src/components/MotifFrame/motifs/well.module.css:41 (.title)                                |     2 |     3 | low      |
| D11 | A long rule title can push the fold control outside the frame.                                                               | packages/ui/src/components/MotifFrame/motifs/rule.tsx:28 (rule)                                         |     2 |     1 | medium   |
| D12 | The Win9x titlebar hides the fold control’s plus and minus marks.                                                            | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:22 (.strip)                            |     3 |     1 | medium   |
| D13 | A wide inline control can cover a titlebar action.                                                                           | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:41 (.mid)                              |     3 |     1 | medium   |
| D14 | An unbroken well title overlaps trailing controls.                                                                           | packages/ui/src/components/MotifFrame/motifs/well.module.css:41 (.title)                                |     3 |     1 | medium   |
| D15 | A rule heading with only a disclosure control reserves almost no height.                                                     | packages/ui/src/components/MotifFrame/motifs/rule.tsx:24 (rule)                                         |     4 |     1 | medium   |
| D16 | Tab heading actions can inherit a foreground color that disappears against the tint.                                         | packages/ui/src/components/MotifFrame/motifs/tab.module.css:33 (.label)                                 |     4 |     2 | medium   |
| D17 | Stereo heading actions can inherit a foreground color that disappears against the tint.                                      | packages/ui/src/components/MotifFrame/motifs/tab.module.css:33 (.label)                                 |     4 |     2 | medium   |
| D18 | Stereo swaps physical edges under CSS direction overrides.                                                                   | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:20 (RTL side rules)                      |     4 |     3 | medium   |
| D19 | The disabled prop documentation promises to block input, but the frame still allows it.                                      | packages/ui/src/components/MotifFrame/types.ts:105 (MotifFrameProps)                                    |     4 |     1 | medium   |
| D20 | Decorative rules are rendered as invalid heading children.                                                                   | packages/ui/src/components/MotifFrame/motifs/rule.tsx:26 (rule)                                         |     5 |     1 | low      |
| D21 | An RTL stereo side bar starts at the opposite end from the one documented.                                                   | packages/ui/src/components/MotifFrame/motifs/stereo.tsx:10 (StereoParams)                               |     5 |     1 | low      |
| D22 | Titlebar controls shift a centered title away from the center of the titlebar.                                               | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:47 (.mid)                              |     5 |     5 | low      |
| D23 | The keyboard-only panel disclosure detaches from the titlebar header.                                                        | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:19 (.strip)                            |     5 |     1 | medium   |
| D24 | Stereo drops the action width hook on its default side                                                                       | packages/ui/src/components/MotifFrame/motifs/stereo.tsx:47 (stereo render)                              |     6 |     3 | medium   |
| D25 | The quiet twisty is displaced in a sideways stereo bar                                                                       | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:65 (side bar writing modes)              |     6 |     1 | medium   |
| D26 | Tab drops the action width and alignment hooks                                                                               | packages/ui/src/components/MotifFrame/motifs/tab.tsx:33 (tab render)                                    |     6 |     4 | medium   |
| D27 | Centered titlebars size matrix headers against a side region                                                                 | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:53 (centered strip layout)             |     6 |     4 | medium   |
| D28 | Well title opacity fades the live heading control                                                                            | packages/ui/src/components/MotifFrame/motifs/well.module.css:53 (title opacity)                         |     6 |     4 | medium   |
| D29 | Switching panel motifs overrides the panel's title weight                                                                    | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:52 (label font weight)                   |     6 |     1 | low      |
| D30 | Moving a focused disclosure to the other end of the heading remounts it.                                                     | packages/ui/src/components/MotifFrame/root.ts:17 (twistySides)                                          |     7 |     1 | medium   |
| D31 | Rule puts the end twisty before the heading actions                                                                          | packages/ui/src/components/MotifFrame/motifs/rule.tsx:31 (rule)                                         |     8 |     3 | low      |
| D32 | A collapsed panel retains an empty body in boxed motifs                                                                      | packages/ui/src/components/MotifFrame/motifs/stereo.tsx:51 (stereo)                                     |     8 |     1 | low      |
| D33 | The sheet keeps its heading-to-body gap when only the heading remains                                                        | packages/ui/src/components/MotifFrame/motifs/sheet.module.css:44 (.sheet[data-collapsed] > .head)       |     9 |     1 | low      |
| D34 | Stereo gives untitled side frames a different body layout from untitled top frames                                           | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:109 (.stereo > .body)                    |     9 |     1 | low      |
| D35 | Bottom stereo bars put keyboard focus below the body before its first control                                                | packages/ui/src/components/MotifFrame/motifs/stereo.tsx:37 (stereo)                                     |     9 |     1 | medium   |
| D36 | A bottom stereo bar puts its help text above the content it introduces                                                       | packages/ui/src/components/MotifFrame/motifs/stereo.tsx:51 (stereo)                                     |    10 |     1 | low      |
| D37 | Horizontal stereo headers measure the actions column against a wider box than the rows                                       | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:85 (.body)                               |    10 |     1 | medium   |
| D38 | Stereo places its bar on the wrong physical edge in vertical writing modes                                                   | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:10 (.stereo side selectors)              |    10 |     2 | low      |
| D39 | A ruled well puts its separator beside the heading's inline end in vertical text instead of between the heading and the body | packages/ui/src/components/MotifFrame/motifs/well.module.css:29 (.head[data-ruled])                     |    11 |     1 | low      |
| D40 | A zero blur radius still traps fixed descendants inside a sheet                                                              | packages/ui/src/components/MotifFrame/motifs/sheet.module.css:10 (.sheet)                               |    12 |     1 | medium   |
| D41 | An overflowing stereo body can hide its first controls                                                                       | packages/ui/src/components/MotifFrame/motifs/stereo.module.css:112 (side stereo body rule)              |    12 |     1 | medium   |
| D42 | Changing a stereo bar between side and top or bottom remounts its actions                                                    | packages/ui/src/components/MotifFrame/motifs/stereo.tsx:46 (stereo)                                     |    13 |     5 | medium   |
| D43 | Stereo's physical edge goes stale when CSS changes the writing mode                                                          | packages/ui/src/components/MotifFrame/motifs/stereo.tsx:87 (useWriting)                                 |    13 |     5 | medium   |
| D44 | Folding a frame can hide its plain-text help note                                                                            | packages/ui/src/components/MotifFrame/motifs/tab.module.css:61 (collapsed box)                          |    13 |     4 | medium   |
| D45 | Sheet blur extends beyond a panel with its border disabled                                                                   | packages/ui/src/components/MotifFrame/motifs/sheet.module.css:20 (sheet blur layer)                     |    13 |     2 | low      |
| D46 | A sheet traps its fixed descendants below overlapping sibling chrome                                                         | packages/ui/src/components/MotifFrame/motifs/sheet.module.css:11 (sheet)                                |    13 |     1 | medium   |
| D47 | A well's title label styling changes the inline control's caption                                                            | packages/ui/src/components/MotifFrame/motifs/well.module.css:64 (well label rules)                      |    13 |     2 | low      |
| D48 | A trailing fold control displaces ControlMatrix column headers                                                               | packages/ui/src/components/MotifFrame/motifs/sheet.module.css:69 (sheet actions)                        |    13 |     3 | medium   |
| D49 | An explicit auto action basis trips the centered strip's style query and shifts a centered titlebar title off center         | packages/ui/src/components/MotifFrame/motifs/titlebar.module.css:64 (centered strip style query)        |    14 |     1 | low      |
| D50 | A folded sheet drops the title gap above a plain-text note that is still visible                                             | packages/ui/src/components/MotifFrame/motifs/sheet.module.css:60 (collapsed heading rule)               |    15 |     1 | low      |
| D51 | Moving an already focused Stereo header to the bottom clears keyboard focus                                                  | packages/ui/src/components/MotifFrame/motifs/stereo.tsx:60 (stereo)                                     |    16 |     1 | medium   |
| D52 | A rule header's start twisty is placed after its leading control instead of before it                                        | packages/ui/src/components/MotifFrame/motifs/rule.tsx:40 (rule)                                         |    17 |     1 | low      |
