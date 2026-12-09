# ui.components.Badge.component: saturation

Repeated blind reviews of the area `ui.components.Badge.component` (4 files, 1016 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 7 times, so it goes to a spot fix first. The next defect should cost about $0.27. `skulkr scour report ui.components.Badge.component` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |       10 |  10 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.20 |    $0.02 |     1.5 |
|   3 | codex  |        8 |   2 |       12 |   6 |   6 |       14.0 |    2.0 |    16.7% | $0.21 |    $0.03 |     1.7 |
|   4 | codex  |        8 |   1 |       13 |   3 |   6 |       13.6 |    0.6 |     4.8% | $0.17 |    $0.04 |     1.3 |
|   5 | codex  |       11 |   3 |       16 |   5 |   4 |       18.5 |    2.5 |     9.4% | $0.19 |    $0.05 |     1.7 |
|   6 | codex  |        8 |   1 |       17 |   6 |   4 |       20.8 |    3.8 |    10.3% | $0.38 |    $0.07 |     1.2 |
|   7 | codex  |        7 |   0 |       17 |   6 |   3 |       22.1 |    5.1 |     9.7% | $0.43 |    $0.09 |     1.1 |
|   8 | codex  |        9 |   1 |       18 |   7 |   0 |       36.4 |   18.4 |    10.6% | $0.44 |    $0.11 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       18 |       36.7 |   18.7 |    10.7% |       – |
| all sources | Chao2     |         9 |       18 |        8.0 |   18.7 |    10.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                        | where                                                                                | first | codex | severity |
|-----|-----------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | RTL removable badges leave their leading padding outside the label hit area                   | packages/ui/src/components/Badge/Badge.module.css:195 (inline target hit area)       |     2 |     7 | medium   |
| D2  | Hovering a nested Badge action changes an unrelated ancestor Badge's color                    | packages/ui/src/components/Badge/Badge.module.css:234 (action hover selector)        |     2 |     1 | low      |
| D3  | Inline Badge decoration overrides can leave the split hit area in slice mode                  | packages/ui/src/components/Badge/Badge.tsx:191 (Badge)                               |     2 |     6 | medium   |
| D4  | Badge focus rings can survive replacement of the focused element                              | packages/ui/src/components/Badge/Badge.tsx:156 (Badge)                               |     2 |     7 | medium   |
| D5  | Ancestor link underlines remain visible through Badge labels                                  | packages/ui/src/components/Badge/Badge.module.css:23 (base badge text decoration)    |     2 |     5 | low      |
| D6  | Unitless zero in a padding string discards the other sides                                    | packages/ui/src/components/Badge/Badge.module.css:90 (padding and inset calculation) |     2 |     6 | medium   |
| D7  | Variable-backed padding leaves part of a removable pill unclickable                           | packages/ui/src/components/Badge/Badge.tsx:103 (badgeStyle)                          |     2 |     6 | medium   |
| D8  | An outer inline Badge changes the layout of a nested SVG Badge                                | packages/ui/src/components/Badge/Badge.module.css:104 (inline content display)       |     2 |     3 | low      |
| D9  | Badge stories expose controls that their renderers ignore                                     | packages/ui/src/components/Badge/Badge.stories.tsx:22 (shared argTypes)              |     2 |     7 | low      |
| D10 | The compose showcase's emphasis samples render with the default danger grade                  | packages/ui/src/components/Badge/Badge.stories.tsx:267 (ComposeShowcase)             |     2 |     3 | low      |
| D11 | Plaque badges never receive their label text shadow.                                          | packages/ui/src/components/Badge/Badge.module.css:151 (plaque content styling)       |     3 |     3 | low      |
| D12 | Custom padding shorthands can bypass the shape's clearance.                                   | packages/ui/src/components/Badge/Badge.tsx:103 (badgeStyle)                          |     3 |     3 | medium   |
| D13 | A removable badge forced to render as a span drops its click action                           | packages/ui/src/components/Badge/Badge.tsx:155 (Badge)                               |     4 |     1 | medium   |
| D14 | An outer composed badge gives a nested removable pill a rectangular click overlay.            | packages/ui/src/components/Badge/Badge.module.css:176 (composed target selector)     |     5 |     1 | low      |
| D15 | A tooltip gives a badge with rich label content an unnamed image role.                        | packages/ui/src/components/Badge/Badge.tsx:184 (Badge)                               |     5 |     1 | medium   |
| D16 | Nested default-size badges inherit the outer badge's size.                                    | packages/ui/src/components/Badge/Badge.module.css:27 (badge size selectors)          |     5 |     1 | low      |
| D17 | Solid badges render white text on mid-light fills where dark ink would give adequate contrast | packages/ui/src/components/Badge/Badge.module.css:77 (.badge[data-variant='solid'])  |     6 |     1 | medium   |
| D18 | On solid muted badges the remove glyph can get the opposite ink color from the label          | packages/ui/src/components/Badge/Badge.module.css:255 (.remove)                      |     8 |     1 | medium   |
