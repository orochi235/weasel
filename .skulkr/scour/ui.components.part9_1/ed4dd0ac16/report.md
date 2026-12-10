# ui.components.part9_1: saturation

Repeated blind reviews of the area `ui.components.part9_1` (21 files, 1229 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.07. `skulkr scour report ui.components.part9_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        8 |   7 |        8 |   7 |   1 |       13.3 |    5.3 |    60.5% | $0.17 |    $0.02 |     1.6 |
|   3 | codex  |        9 |   5 |       13 |   9 |   3 |       22.0 |    9.0 |    37.5% | $0.25 |    $0.03 |     2.1 |
|   4 | codex  |        9 |   1 |       14 |   6 |   4 |       17.4 |    3.4 |    15.4% | $0.21 |    $0.05 |     1.6 |
|   5 | codex  |       12 |   4 |       18 |   9 |   1 |       32.4 |   14.4 |    21.9% | $0.22 |    $0.05 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         5 |       18 |        5.0 |   14.4 |    21.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                                                       | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Long unbroken notification text can overflow the toast.                                                                              | packages/ui/src/components/Toast/Toast.tsx:55                                               |     1 |     5 | medium   |
| D2  | An empty conditional Switch label suppresses its enclosing Field name                                                                | packages/ui/src/components/Switch/Switch.tsx:67 (Switch)                                    |     2 |     3 | medium   |
| D3  | An uncontrolled tab stays selected after the last eligible tab is disabled                                                           | packages/ui/src/components/Tabs/Tabs.tsx:94 (KeepChosen)                                    |     2 |     4 | medium   |
| D4  | Controlled Tabs repeats a disabled-selection warning for a previously warned key                                                     | packages/ui/src/components/Tabs/Tabs.tsx:102 (WarnHeldShown)                                |     2 |     3 | low      |
| D5  | Horizontal tabs nested in a vertical tab panel inherit vertical styling                                                              | packages/ui/src/components/Tabs/Tabs.module.css:23 (vertical list styles)                   |     2 |     3 | medium   |
| D6  | A vertical curved tab list draws a straight border in addition to its curved rule                                                    | packages/ui/src/components/Tabs/Tabs.module.css:23 (vertical list styles)                   |     2 |     3 | low      |
| D7  | The Interactive toast story keeps sticky notifications when reopened                                                                 | packages/ui/src/components/Toast/Toast.stories.tsx:14 (Interactive)                         |     2 |     3 | low      |
| D8  | A short viewport can leave toast dismiss controls out of reach                                                                       | packages/ui/src/components/Toast/Toast.module.css:1 (toast region)                          |     2 |     4 | medium   |
| D9  | Mixed switches leave the native checkbox state binary                                                                                | packages/ui/src/components/Switch/Switch.tsx:56 (Switch)                                    |     3 |     1 | medium   |
| D10 | The curved tab rule goes outside the bend on part of an S-shaped track                                                               | packages/ui/src/components/Tabs/TabRule.tsx:31 (TabRule)                                    |     3 |     1 | low      |
| D11 | The arc story reselects a removed section when the tab count grows                                                                   | packages/ui/src/components/Tabs/lab/TabsArcView.tsx:39 (TabsArcView)                        |     3 |     2 | low      |
| D12 | Default toast placement anchors to a transformed theme host instead of the viewport                                                  | packages/ui/src/components/Toast/Toast.tsx:81 (ToastRegion)                                 |     3 |     1 | medium   |
| D13 | Textarea line spacing depends on stylesheet order                                                                                    | packages/ui/src/components/TextArea/TextArea.module.css:5 (.frame)                          |     3 |     1 | low      |
| D14 | Replacing an older ToastRegion's queue causes that region to intercept command refusals.                                             | packages/ui/src/components/Toast/Toast.tsx:84 (ToastRegion)                                 |     4 |     1 | low      |
| D15 | The Switch keyboard focus indicator disappears in forced-colors mode.                                                                | packages/ui/src/components/Switch/Switch.module.css:34 (focused track)                      |     5 |     1 | low      |
| D16 | The initial tab fallback can select a key disabled through disabledKeys.                                                             | packages/ui/src/components/Tabs/Tabs.tsx:93 (KeepChosen)                                    |     5 |     1 | medium   |
| D17 | React Aria SwitchContext cannot initialize or control the wrapped switch.                                                            | packages/ui/src/components/Switch/Switch.tsx:73 (Switch)                                    |     5 |     1 | medium   |
| D18 | The curved tab selection marker disappears in forced-colors mode.                                                                    | packages/ui/src/components/Tabs/Tabs.module.css:175 (rule marker)                           |     5 |     1 | low      |
| D19 | Ring arrow keys include swatches from nested palettes.                                                                               | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:129 (RingGroup)                       |     – |     0 | medium   |
| D20 | Switch thumb sits off-center because the content-box track's 1px border pushes the 12px thumb 2px high and 2px short of the "on" end | packages/ui/src/components/Switch/Switch.module.css:12 (.track / .thumb)                    |     – |     0 | low      |
| D21 | Swatch previews stay active after the pointer moves off the swatch.                                                                  | packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:117 (SwatchGridLine)                   |     – |     0 | medium   |
| D22 | Leaving the swatch palette with one input clears a preview still held by the other.                                                  | packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:115 (SwatchGridLine)                   |     – |     0 | low      |
| D23 | Ring spacing stays stale when a palette lead resizes on its own.                                                                     | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:57 (useSwatchMetrics)                 |     – |     0 | medium   |
| D24 | Arrow navigation can stall on an overflowing closed ring.                                                                            | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:231 (ringKeyDown)                     |     – |     0 | low      |
| D25 | Switch thumbs move outside the track under CSS-only RTL direction.                                                                   | packages/ui/src/components/Switch/Switch.module.css:56 (selected thumb)                     |     – |     0 | low      |
| D26 | Moving from a swatch onto its ring's scroll band leaves a stale hover readout.                                                       | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:148 (RingGroup)                       |     – |     0 | low      |
| D27 | Inner-ring swatches can lose their only keyboard route back to the preceding ring.                                                   | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:209 (ringStep)                        |     – |     0 | medium   |
| D28 | The switch's keyboard focus indicator can disappear in forced-colors mode.                                                           | packages/ui/src/components/Switch/Switch.module.css:34 (.switch[data-focus-visible] .track) |     – |     0 | medium   |
| D29 | A tight curve causes separate palette groups to overlap.                                                                             | packages/ui/src/components/SwatchGrid/ringPlan.ts:85 (ringsOf)                              |     – |     0 | medium   |
| D30 | The Switch keyboard focus indicator disappears in forced-colors mode.                                                                | packages/ui/src/components/Switch/Switch.module.css:34 (focused track)                      |     – |     0 | low      |
