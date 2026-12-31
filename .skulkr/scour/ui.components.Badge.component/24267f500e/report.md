# ui.components.Badge.component: saturation

Repeated blind reviews of the area `ui.components.Badge.component` (4 files, 1016 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D37 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.15. `skulkr ledger report ui.components.Badge.component` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |       10 |  10 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.20 |    $0.02 |     1.5 |
|   3 | codex  |        8 |   2 |       12 |   6 |   6 |       14.0 |    2.0 |    16.7% | $0.21 |    $0.03 |     1.7 |
|   4 | codex  |        8 |   1 |       12 |   2 |   6 |       12.3 |    0.3 |     2.6% | $0.17 |    $0.05 |     1.3 |
|   5 | codex  |       11 |   3 |       15 |   4 |   4 |       16.6 |    1.6 |     7.2% | $0.19 |    $0.05 |     1.7 |
|   6 | codex  |        8 |   1 |       16 |   5 |   4 |       18.6 |    2.6 |     8.4% | $0.38 |    $0.07 |     1.2 |
|   7 | codex  |        7 |   0 |       16 |   5 |   3 |       19.6 |    3.6 |     8.0% | $0.43 |    $0.10 |     1.1 |
|   8 | codex  |        9 |   1 |       17 |   6 |   0 |       30.1 |   13.1 |     9.2% | $0.44 |    $0.12 |     1.5 |
|   9 | codex  |        6 |   6 |       23 |  12 |   0 |       81.7 |   58.7 |    17.3% | $0.27 |    $0.10 |     1.0 |
|  10 | codex  |        7 |   3 |       26 |  11 |   4 |       39.6 |   13.6 |    13.6% | $0.28 |    $0.10 |     1.0 |
|  11 | codex  |        7 |   2 |       28 |  11 |   3 |       46.3 |   18.3 |    12.7% | $0.29 |    $0.10 |     1.1 |
|  12 | codex  |        7 |   3 |       31 |  14 |   1 |       72.7 |   41.7 |    15.5% | $0.28 |    $0.10 |     0.9 |
|  13 | codex  |        9 |   2 |       33 |  14 |   2 |       78.2 |   45.2 |    14.0% | $0.29 |    $0.10 |     1.2 |
|  14 | codex  |        9 |   9 |       42 |  23 |   2 |      164.8 |  122.8 |    21.2% | $0.44 |    $0.09 |     2.6 |
|  15 | codex  |        8 |   1 |       43 |  17 |   9 |       58.0 |   15.0 |    13.7% | $0.37 |    $0.10 |     1.9 |
|  16 | codex  |        8 |   4 |       47 |  20 |   8 |       70.4 |   23.4 |    15.6% | $0.36 |    $0.10 |     1.8 |
|  17 | codex  |        6 |   1 |       48 |  20 |   7 |       74.9 |   26.9 |    15.0% | $0.42 |    $0.10 |     2.2 |
|  18 | codex  |        6 |   3 |       51 |  22 |   8 |       79.6 |   28.6 |    15.7% | $0.31 |    $0.10 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       18 |       22.3 |    4.3 |    16.2% |       – |
| all sources | Chao2     |        19 |       51 |       18.0 |   28.7 |    15.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                      | where                                                                                | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | RTL removable badges leave their leading padding outside the label hit area                                 | packages/ui/src/components/Badge/Badge.module.css:195 (inline target hit area)       |     2 |     7 | medium   |
| D2  | Hovering a nested Badge action changes an unrelated ancestor Badge's color                                  | packages/ui/src/components/Badge/Badge.module.css:234 (action hover selector)        |     2 |     1 | low      |
| D3  | Inline Badge decoration overrides can leave the split hit area in slice mode                                | packages/ui/src/components/Badge/Badge.tsx:191 (Badge)                               |     2 |     6 | medium   |
| D4  | Badge focus rings can survive replacement of the focused element                                            | packages/ui/src/components/Badge/Badge.tsx:156 (Badge)                               |     2 |     7 | medium   |
| D5  | Ancestor link underlines remain visible through Badge labels                                                | packages/ui/src/components/Badge/Badge.module.css:23 (base badge text decoration)    |     2 |     5 | low      |
| D6  | Unitless zero in a padding string discards the other sides                                                  | packages/ui/src/components/Badge/Badge.module.css:90 (padding and inset calculation) |     2 |     6 | medium   |
| D7  | Variable-backed padding leaves part of a removable pill unclickable                                         | packages/ui/src/components/Badge/Badge.tsx:103 (badgeStyle)                          |     2 |     6 | medium   |
| D8  | An outer inline Badge changes the layout of a nested SVG Badge                                              | packages/ui/src/components/Badge/Badge.module.css:104 (inline content display)       |     2 |     3 | low      |
| D9  | Badge stories expose controls that their renderers ignore                                                   | packages/ui/src/components/Badge/Badge.stories.tsx:22 (shared argTypes)              |     2 |     7 | low      |
| D10 | The compose showcase's emphasis samples render with the default danger grade                                | packages/ui/src/components/Badge/Badge.stories.tsx:267 (ComposeShowcase)             |     2 |     3 | low      |
| D11 | Plaque badges never receive their label text shadow.                                                        | packages/ui/src/components/Badge/Badge.module.css:151 (plaque content styling)       |     3 |     3 | low      |
| D12 | Custom padding shorthands can bypass the shape's clearance.                                                 | packages/ui/src/components/Badge/Badge.tsx:103 (badgeStyle)                          |     3 |     3 | medium   |
| D13 | A removable badge forced to render as a span drops its click action                                         | packages/ui/src/components/Badge/Badge.tsx:155 (Badge)                               |     4 |     2 | medium   |
| D14 | An outer composed badge gives a nested removable pill a rectangular click overlay.                          | packages/ui/src/components/Badge/Badge.module.css:176 (composed target selector)     |     5 |     1 | low      |
| D15 | A tooltip gives a badge with rich label content an unnamed image role.                                      | packages/ui/src/components/Badge/Badge.tsx:184 (Badge)                               |     5 |     1 | medium   |
| D16 | Nested default-size badges inherit the outer badge's size.                                                  | packages/ui/src/components/Badge/Badge.module.css:27 (badge size selectors)          |     5 |     1 | low      |
| D17 | Solid badges render white text on mid-light fills where dark ink would give adequate contrast               | packages/ui/src/components/Badge/Badge.module.css:77 (.badge[data-variant='solid'])  |     6 |     1 | medium   |
| D18 | On solid muted badges the remove glyph can get the opposite ink color from the label                        | packages/ui/src/components/Badge/Badge.module.css:255 (.remove)                      |     8 |     1 | medium   |
| D19 | A tooltip overwrites a role explicitly supplied through labelProps                                          | packages/ui/src/components/Badge/Badge.tsx:204 (Badge)                               |     9 |     4 | medium   |
| D20 | Style supplied through labelProps disappears on the root path                                               | packages/ui/src/components/Badge/Badge.tsx:206 (Badge)                               |     9 |     5 | low      |
| D21 | Class-based clone decoration leaves the wrapped label's hit area in slice mode                              | packages/ui/src/components/Badge/Badge.tsx:211 (Badge)                               |     9 |     3 | medium   |
| D22 | Removable badge hit area uses the wrong padding sides in vertical writing                                   | packages/ui/src/components/Badge/Badge.module.css:212 (pill/plain target hit area)   |     9 |     5 | medium   |
| D23 | Badge suppresses explicit text decoration on arbitrary label content                                        | packages/ui/src/components/Badge/Badge.module.css:25 (descendant decoration reset)   |     9 |     1 | low      |
| D24 | The removable link story has no destination in the demo                                                     | packages/ui/src/components/Badge/Badge.stories.tsx:179 (LinkRemovable)               |     9 |     1 | low      |
| D25 | A tooltip replaces the explicit accessible name supplied through labelProps                                 | packages/ui/src/components/Badge/Badge.tsx:215 (Badge), :238 (Badge)                 |    10 |     3 | medium   |
| D26 | A removable badge leaves its root aria-labelledby on the root, away from the tooltip trigger it should name | packages/ui/src/components/Badge/Badge.tsx:200 (Badge), :238 (Badge)                 |    10 |     4 | medium   |
| D27 | The removable wrapping demo clips overflowing content while being resized                                   | packages/ui/src/components/Badge/Badge.stories.module.css:62 (.resizable)            |    10 |     1 | low      |
| D28 | Shape parameters can typecheck with no shape and are then ignored                                           | packages/ui/src/components/Badge/Badge.tsx:92 (BadgeProps)                           |    11 |     1 | low      |
| D29 | The composed showcase's variant control changes only one sample                                             | packages/ui/src/components/Badge/Badge.stories.tsx:262 (ComposeShowcase)             |    11 |     1 | low      |
| D30 | Two-value inline padding leaves a dead strip on a removable badge                                           | packages/ui/src/components/Badge/Badge.module.css:220 (inline label hit area)        |    12 |     2 | medium   |
| D31 | CSS-controlled RTL swaps the label's hit extensions when padding is asymmetric                              | packages/ui/src/components/Badge/Badge.module.css:216 (inline label hit area)        |    12 |     2 | medium   |
| D32 | The ribbon wrapping example claims the atomic badge fragments                                               | packages/ui/src/components/Badge/Badge.stories.tsx:229 (InlineWrapping)              |    12 |     1 | low      |
| D33 | A base accepts another base's parameters and silently drops them                                            | packages/ui/src/components/Badge/Badge.tsx:51 (BadgeOwnProps)                        |    13 |     1 | low      |
| D34 | The default story exposes a bloat control for a shape that ignores it                                       | packages/ui/src/components/Badge/Badge.stories.tsx:34 (meta)                         |    13 |     1 | low      |
| D35 | A mid-gray solid badge can have the same text and fill color                                                | packages/ui/src/components/Badge/Badge.module.css:100 (solid variant)                |    14 |     2 | medium   |
| D36 | Solid badges choose dark ink for translucent light fills over dark surfaces                                 | packages/ui/src/components/Badge/Badge.module.css:100 (solid variant)                |    14 |     2 | medium   |
| D37 | Removable badges use horizontal baseline offsets in vertical writing                                        | packages/ui/src/components/Badge/Badge.module.css:303 (.remove)                      |    14 |     5 | medium   |
| D38 | Powerline caps and padding fail to mirror under CSS direction                                               | packages/ui/src/components/Badge/Badge.module.css:402 (.powerline:dir(rtl))          |    14 |     3 | medium   |
| D39 | The story's padding control describes removing insets that the badge keeps                                  | packages/ui/src/components/Badge/Badge.stories.tsx:44 (meta.argTypes.padding)        |    14 |     4 | low      |
| D40 | The crawl slider reports bump steps as full cycles                                                          | packages/ui/src/components/Badge/Badge.stories.tsx:48 (meta.argTypes.crawl)          |    14 |     2 | low      |
| D41 | Root keyboard handlers disappear when the label also handles the key                                        | packages/ui/src/components/Badge/Badge.tsx:256 (Badge)                               |    14 |     2 | medium   |
| D42 | Label padding can beat the badge's own style on their shared root                                           | packages/ui/src/components/Badge/Badge.tsx:245 (Badge)                               |    14 |     4 | low      |
| D43 | Static pills run the crawl render loop with no outline to animate                                           | packages/ui/src/components/Badge/Badge.tsx:217 (Badge)                               |    14 |     2 | low      |
| D44 | Native inherited padding leaves part of a removable pill unclickable                                        | packages/ui/src/components/Badge/Badge.tsx:250 (Badge)                               |    15 |     2 | medium   |
| D45 | A removable button badge discards the caller's label role                                                   | packages/ui/src/components/Badge/Badge.tsx:294 (Badge)                               |    16 |     1 | medium   |
| D46 | Hover feedback disappears when reduced motion is enabled                                                    | packages/ui/src/components/Badge/Badge.module.css:274                                |    16 |     1 | low      |
| D47 | Inherited padding bypasses the shape's insets                                                               | packages/ui/src/components/Badge/Badge.tsx:131 (badgeStyle)                          |    16 |     1 | low      |
| D48 | The badge's own style can lose to the label's box decoration break                                          | packages/ui/src/components/Badge/Badge.tsx:118 (breakOf)                             |    16 |     1 | low      |
| D49 | Fixed Badge stories get controls that their renders ignore                                                  | packages/ui/src/components/Badge/Badge.stories.tsx:142 (BaselineRow)                 |    17 |     1 | low      |
| D50 | Adding a tooltip to a removable span badge confines its click action to the inner label                     | packages/ui/src/components/Badge/Badge.tsx:294 (Badge)                               |    18 |     1 | low      |
| D51 | The wrapping story clips the badge's keyboard focus indicator                                               | packages/ui/src/components/Badge/Badge.stories.module.css:65 (.resizable)            |    18 |     1 | low      |
| D52 | The story's padding control rejects a pixel count entered as text                                           | packages/ui/src/components/Badge/Badge.stories.tsx:42 (meta)                         |    18 |     1 | low      |
