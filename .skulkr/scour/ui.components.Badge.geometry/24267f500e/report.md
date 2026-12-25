# ui.components.Badge.geometry: saturation

Repeated blind reviews of the area `ui.components.Badge.geometry` (21 files, 981 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D5 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report ui.components.Badge.geometry` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.15 |    $0.07 |     0.1 |
|   2 | codex  |       13 |  13 |       15 |  15 |   0 |       67.5 |   52.5 |    87.5% | $0.34 |    $0.03 |     1.6 |
|   3 | codex  |       14 |   5 |       20 |  11 |   9 |       24.5 |    4.5 |    20.9% | $0.34 |    $0.04 |     1.5 |
|   4 | codex  |       10 |   0 |       20 |   8 |   5 |       24.8 |    4.8 |    14.5% | $0.34 |    $0.06 |     1.4 |
|   5 | codex  |       13 |   1 |       21 |   7 |   3 |       27.5 |    6.5 |    10.9% | $0.36 |    $0.07 |     1.7 |
|   6 | codex  |       11 |   3 |       24 |  10 |   2 |       44.8 |   20.8 |    14.5% | $0.31 |    $0.08 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       26 |       56.9 |   30.9 |    17.2% |       – |
| all sources | Chao2     |         7 |       26 |        6.0 |   30.9 |    17.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                              | where                                                                          | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Space keyup on the split label runs the badge action without a matching keydown, so a press begun elsewhere can activate it                                                         | packages/ui/src/components/Badge/BadgeLabel.tsx:74                             |     – |     0 | low      |
| D2  | Logical padding is lifted to physical sides assuming horizontal writing mode, putting spacing on the wrong axis in vertical-rl                                                      | packages/ui/src/components/Badge/paddingSides.ts:63                            |     – |     0 | low      |
| D3  | A Space keyup on the split badge label clicks it without checking that the same label accepted the keydown, so moving focus onto the label before release runs an unintended action | packages/ui/src/components/Badge/BadgeLabel.tsx:77                             |     1 |     1 | –        |
| D4  | Readable block padding is mapped to top and bottom and a single inline value to left and right, so vertical writing modes get badge padding on the wrong axis                       | packages/ui/src/components/Badge/paddingSides.ts:63                            |     1 |     1 | –        |
| D5  | CSS-wide padding resets fall back to the badge's size defaults                                                                                                                      | packages/ui/src/components/Badge/paddingSides.ts:26 (paddingStyle)             |     2 |     5 | medium   |
| D6  | Two-value inline padding leaves the removable label using stale hit-area dimensions                                                                                                 | packages/ui/src/components/Badge/paddingSides.ts:92 (liftPadding)              |     2 |     5 | medium   |
| D7  | Adding a tooltip stops content fitting from tracking text changes                                                                                                                   | packages/ui/src/components/Badge/useInsets.ts:48 (useMeasured)                 |     2 |     4 | medium   |
| D8  | Adding a tooltip stops composed outline geometry from tracking SVG size                                                                                                             | packages/ui/src/components/Badge/useSvgBox.ts:12 (useSvgBox)                   |     2 |     4 | medium   |
| D9  | Vertical writing swaps measured content width and height                                                                                                                            | packages/ui/src/components/Badge/useInsets.ts:63 (useMeasured)                 |     2 |     5 | medium   |
| D10 | Vertical writing swaps SVG geometry dimensions after resize                                                                                                                         | packages/ui/src/components/Badge/useSvgBox.ts:23 (useSvgBox)                   |     2 |     5 | medium   |
| D11 | Vertical padding is attributed to the wrong sides during fitting                                                                                                                    | packages/ui/src/components/Badge/useInsets.ts:33 (ownPadding)                  |     2 |     4 | medium   |
| D12 | Explicit Powerline base can report a different seam from the one it draws                                                                                                           | packages/ui/src/components/Badge/powerlineProps.ts:10 (usePowerlineProps)      |     2 |     5 | medium   |
| D13 | Inherited padding tokens go stale when CSS changes outside React                                                                                                                    | packages/ui/src/components/Badge/useResolvedPadding.ts:30 (useResolvedPadding) |     2 |     4 | medium   |
| D14 | A nested variable fallback loses the removable label's padding hit area                                                                                                             | packages/ui/src/components/Badge/useResolvedPadding.ts:35 (useResolvedPadding) |     2 |     2 | low      |
| D15 | Shape effects silently replace explicitly supplied effects                                                                                                                          | packages/ui/src/components/Badge/composeSpec.ts:36 (resolveCompose)            |     2 |     3 | medium   |
| D16 | Explicit base parameters are silently discarded without an explicit base                                                                                                            | packages/ui/src/components/Badge/composeSpec.ts:32 (resolveCompose)            |     2 |     1 | low      |
| D17 | A removable tooltip badge leaves aria-labelledby on its outer span                                                                                                                  | packages/ui/src/components/Badge/badgeRoles.ts:50 (useUnnamedImageWarning)     |     2 |     3 | medium   |
| D18 | Replaying a catalog composition changes the badge's fitted box                                                                                                                      | packages/ui/src/components/Badge/catalog.ts:53 (badgeShapeComposition)         |     3 |     2 | medium   |
| D19 | A removable action label discards its supplied tab index                                                                                                                            | packages/ui/src/components/Badge/BadgeLabel.tsx:71 (BadgeTarget)               |     3 |     1 | medium   |
| D20 | Offscreen crawling badges still render every frame                                                                                                                                  | packages/ui/src/components/Badge/useCrawlPhase.ts:26 (useCrawlPhase)           |     3 |     1 | medium   |
| D21 | Negative bloat can put a rounded-rectangle outline inside its label                                                                                                                 | packages/ui/src/components/Badge/useInsets.ts:117 (useInsets)                  |     3 |     3 | medium   |
| D22 | A split tooltip's fallback name hides the supplied label name                                                                                                                       | packages/ui/src/components/Badge/BadgeLabel.tsx:46 (BadgeTarget)               |     3 |     1 | medium   |
| D23 | Empty href changes a link badge into a non-link                                                                                                                                     | packages/ui/src/components/Badge/badgeRoles.ts:27 (chooseElement)              |     5 |     1 | low      |
| D24 | Editing a catalog default vertex changes subsequently rendered badges                                                                                                               | packages/ui/src/components/Badge/catalog.ts:22 (badgeBaseDefaults)             |     6 |     1 | medium   |
| D25 | Fitting ignores logical padding longhands that override the fitted insets                                                                                                           | packages/ui/src/components/Badge/useInsets.ts:30 (ownPadding)                  |     6 |     1 | medium   |
| D26 | A caller-supplied accessible label loses to automatically extracted text                                                                                                            | packages/ui/src/components/Badge/badgeRoles.ts:37 (badgeRoles)                 |     6 |     1 | medium   |
