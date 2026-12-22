# ui.components.part9_1: saturation

Repeated blind reviews of the area `ui.components.part9_1` (19 files, 1229 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D57 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.16. `skulkr scour report ui.components.part9_1` rewrites this file from the ledger.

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
|   6 | codex  |        7 |   7 |       25 |  16 |   1 |       75.0 |   50.0 |    33.9% | $0.35 |    $0.05 |     1.4 |
|   7 | codex  |        6 |   4 |       29 |  18 |   3 |       75.3 |   46.3 |    32.8% | $0.36 |    $0.05 |     1.5 |
|   8 | codex  |        8 |   3 |       32 |  18 |   5 |       60.4 |   28.4 |    28.3% | $0.34 |    $0.06 |     1.2 |
|   9 | codex  |        5 |   2 |       34 |  20 |   3 |       93.3 |   59.3 |    30.1% | $0.32 |    $0.07 |     1.0 |
|  10 | codex  |        4 |   1 |       35 |  20 |   3 |       95.0 |   60.0 |    28.5% | $0.31 |    $0.07 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       17 |       41.2 |   24.2 |    34.8% |       – |
| all sources | Chao2     |        10 |       35 |       10.0 |   60.0 |    28.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                                       | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Long unbroken notification text can overflow the toast.                                                                                     | packages/ui/src/components/Toast/Toast.tsx:55                                               |     1 |     5 | medium   |
| D2  | An empty conditional Switch label suppresses its enclosing Field name                                                                       | packages/ui/src/components/Switch/Switch.tsx:67 (Switch)                                    |     2 |     3 | medium   |
| D3  | An uncontrolled tab stays selected after the last eligible tab is disabled                                                                  | packages/ui/src/components/Tabs/Tabs.tsx:94 (KeepChosen)                                    |     2 |     4 | medium   |
| D4  | Controlled Tabs repeats a disabled-selection warning for a previously warned key                                                            | packages/ui/src/components/Tabs/Tabs.tsx:102 (WarnHeldShown)                                |     2 |     3 | low      |
| D5  | Horizontal tabs nested in a vertical tab panel inherit vertical styling                                                                     | packages/ui/src/components/Tabs/Tabs.module.css:23 (vertical list styles)                   |     2 |     3 | medium   |
| D6  | A vertical curved tab list draws a straight border in addition to its curved rule                                                           | packages/ui/src/components/Tabs/Tabs.module.css:23 (vertical list styles)                   |     2 |     3 | low      |
| D7  | The Interactive toast story keeps sticky notifications when reopened                                                                        | packages/ui/src/components/Toast/Toast.stories.tsx:14 (Interactive)                         |     2 |     3 | low      |
| D8  | A short viewport can leave toast dismiss controls out of reach                                                                              | packages/ui/src/components/Toast/Toast.module.css:1 (toast region)                          |     2 |     4 | medium   |
| D9  | Mixed switches leave the native checkbox state binary                                                                                       | packages/ui/src/components/Switch/Switch.tsx:56 (Switch)                                    |     3 |     1 | medium   |
| D10 | The curved tab rule goes outside the bend on part of an S-shaped track                                                                      | packages/ui/src/components/Tabs/TabRule.tsx:31 (TabRule)                                    |     3 |     1 | low      |
| D11 | The arc story reselects a removed section when the tab count grows                                                                          | packages/ui/src/components/Tabs/lab/TabsArcView.tsx:39 (TabsArcView)                        |     3 |     2 | low      |
| D12 | Default toast placement anchors to a transformed theme host instead of the viewport                                                         | packages/ui/src/components/Toast/Toast.tsx:81 (ToastRegion)                                 |     3 |     1 | medium   |
| D13 | Textarea line spacing depends on stylesheet order                                                                                           | packages/ui/src/components/TextArea/TextArea.module.css:5 (.frame)                          |     3 |     1 | low      |
| D14 | Replacing an older ToastRegion's queue causes that region to intercept command refusals.                                                    | packages/ui/src/components/Toast/Toast.tsx:84 (ToastRegion)                                 |     4 |     1 | low      |
| D15 | The Switch keyboard focus indicator disappears in forced-colors mode.                                                                       | packages/ui/src/components/Switch/Switch.module.css:34 (focused track)                      |     5 |     1 | low      |
| D16 | The initial tab fallback can select a key disabled through disabledKeys.                                                                    | packages/ui/src/components/Tabs/Tabs.tsx:93 (KeepChosen)                                    |     5 |     1 | medium   |
| D17 | React Aria SwitchContext cannot initialize or control the wrapped switch.                                                                   | packages/ui/src/components/Switch/Switch.tsx:73 (Switch)                                    |     5 |     1 | medium   |
| D18 | The curved tab selection marker disappears in forced-colors mode.                                                                           | packages/ui/src/components/Tabs/Tabs.module.css:175 (rule marker)                           |     5 |     1 | low      |
| D19 | Ring arrow keys include swatches from nested palettes.                                                                                      | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:129 (RingGroup)                       |     – |     0 | medium   |
| D20 | Switch thumb sits off-center because the content-box track's 1px border pushes the 12px thumb 2px high and 2px short of the "on" end        | packages/ui/src/components/Switch/Switch.module.css:12 (.track / .thumb)                    |     – |     0 | low      |
| D21 | Swatch previews stay active after the pointer moves off the swatch.                                                                         | packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:117 (SwatchGridLine)                   |     – |     0 | medium   |
| D22 | Leaving the swatch palette with one input clears a preview still held by the other.                                                         | packages/ui/src/components/SwatchGrid/SwatchGrid.tsx:115 (SwatchGridLine)                   |     – |     0 | low      |
| D23 | Ring spacing stays stale when a palette lead resizes on its own.                                                                            | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:57 (useSwatchMetrics)                 |     – |     0 | medium   |
| D24 | Arrow navigation can stall on an overflowing closed ring.                                                                                   | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:231 (ringKeyDown)                     |     – |     0 | low      |
| D25 | Switch thumbs move outside the track under CSS-only RTL direction.                                                                          | packages/ui/src/components/Switch/Switch.module.css:56 (selected thumb)                     |     – |     0 | low      |
| D26 | Moving from a swatch onto its ring's scroll band leaves a stale hover readout.                                                              | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:148 (RingGroup)                       |     – |     0 | low      |
| D27 | Inner-ring swatches can lose their only keyboard route back to the preceding ring.                                                          | packages/ui/src/components/SwatchGrid/SwatchRings.tsx:209 (ringStep)                        |     – |     0 | medium   |
| D28 | The switch's keyboard focus indicator can disappear in forced-colors mode.                                                                  | packages/ui/src/components/Switch/Switch.module.css:34 (.switch[data-focus-visible] .track) |     – |     0 | medium   |
| D29 | A tight curve causes separate palette groups to overlap.                                                                                    | packages/ui/src/components/SwatchGrid/ringPlan.ts:85 (ringsOf)                              |     – |     0 | medium   |
| D30 | The Switch keyboard focus indicator disappears in forced-colors mode.                                                                       | packages/ui/src/components/Switch/Switch.module.css:34 (focused track)                      |     – |     0 | low      |
| D31 | StatRow keys stats by label, so two stats with the same word collide                                                                        | packages/ui/src/components/StatRow/StatRow.tsx:64 (StatRow)                                 |     – |     0 | low      |
| D32 | A `clock` stat's fixed width holds only up to five characters, so an elapsed time past an hour moves what follows it                        | packages/ui/src/components/StatRow/StatRow.module.css:40 (.clock .value)                    |     – |     0 | low      |
| D33 | aria-label on StatRow's <dl> names an element with no role that can carry an accessible name                                                | packages/ui/src/components/StatRow/StatRow.tsx:62 (StatRow)                                 |     – |     0 | low      |
| D34 | A zero-valued stat tip is silently dropped.                                                                                                 | packages/ui/src/components/StatRow/StatRow.tsx:44 (StatItem)                                |     – |     0 | low      |
| D35 | Stat tooltips use a trigger that emits a warning because it lacks a role.                                                                   | packages/ui/src/components/StatRow/StatRow.tsx:46 (StatItem)                                |     – |     0 | low      |
| D36 | Multi-line stat labels misalign the figures within a row.                                                                                   | packages/ui/src/components/StatRow/StatRow.module.css:12 (StatRow styles)                   |     – |     0 | low      |
| D37 | The strip silently switches back to a previously unavailable palette when it returns, replacing the fallback swatches the user is browsing. | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:99                                   |     – |     0 | low      |
| D38 | The default story reloads with three recent colors                                                                                          | packages/ui/src/components/SwatchStrip/SwatchStrip.stories.tsx:46 (Default)                 |     – |     0 | low      |
| D39 | Nearly opaque recents lose their opacity in the accessible label                                                                            | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:60 (describeColor)                   |     – |     0 | low      |
| D40 | Switching palettes on an arc removes the focused picker                                                                                     | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:137 (SwatchStrip)                    |     – |     0 | medium   |
| D41 | Distinct CSS colors can mark the wrong swatch current                                                                                       | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)                        |     – |     0 | low      |
| D42 | A blank value can mark an unrelated blank swatch current                                                                                    | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:71 (same)                            |     – |     0 | low      |
| D43 | Equivalent spellings of currentColor fail to match                                                                                          | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)                        |     – |     0 | low      |
| D44 | Standard’s Green and Orange swatches apply CSS colors that differ from the colors their names identify.                                     | packages/ui/src/components/SwatchStrip/palettes.ts:27 (STANDARD_PALETTE)                    |     8 |     1 | low      |
| D45 | Applying a recent swatch on the inner ring drops keyboard focus.                                                                            | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:132 (SwatchStrip)                    |     – |     0 | medium   |
| D46 | Equivalent CSS color keyword aliases can leave the current swatch unmarked.                                                                 | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:66 (colorKey)                        |     – |     0 | low      |
| D47 | Adding a recents store remounts the existing palette controls.                                                                              | packages/ui/src/components/SwatchStrip/SwatchStrip.tsx:188 (SwatchStrip)                    |     – |     0 | low      |
| D48 | An empty conditional Switch label suppresses its enclosing Field name                                                                       | packages/ui/src/components/Switch/Switch.tsx:67 (Switch)                                    |     – |     0 | medium   |
| D49 | Mixed switches leave the native checkbox state binary                                                                                       | packages/ui/src/components/Switch/Switch.tsx:56 (Switch)                                    |     – |     0 | medium   |
| D50 | React Aria SwitchContext cannot initialize or control the wrapped switch.                                                                   | packages/ui/src/components/Switch/Switch.tsx:73 (Switch)                                    |     – |     0 | medium   |
| D51 | A long toast action label can squeeze out the notification and hide its dismiss button                                                      | packages/ui/src/components/Toast/Toast.module.css:66 (.content)                             |     6 |     3 | medium   |
| D52 | A later settings provider change can give an older toast region priority over a newer one                                                   | packages/ui/src/components/Toast/Toast.tsx:90 (ToastRegion)                                 |     6 |     1 | low      |
| D53 | The toast story can divert another surface's command refusal notifications                                                                  | packages/ui/src/components/Toast/Toast.stories.tsx:28 (InteractiveDemo)                     |     6 |     3 | medium   |
| D54 | Switch thumbs sit against the track border under the app's box-sizing reset                                                                 | packages/ui/src/components/Switch/Switch.module.css:14 (.track)                             |     6 |     2 | low      |
| D55 | A disabled link tab can still navigate                                                                                                      | packages/ui/src/components/Tabs/Tabs.tsx:163 (Tab)                                          |     6 |     1 | medium   |
| D56 | A curved tab list accepts vertical orientation but drops its vertical layout                                                                | packages/ui/src/components/Tabs/Tabs.tsx:135 (TabList)                                      |     6 |     1 | low      |
| D57 | The selected marker leaves the rule when a tab spans a change of bend side                                                                  | packages/ui/src/components/Tabs/TabRule.tsx:58 (TabRule)                                    |     6 |     5 | medium   |
| D58 | A toast action can execute twice while its dismissal waits for a view transition                                                            | packages/ui/src/components/Toast/Toast.tsx:63 (ToastItem)                                   |     7 |     1 | medium   |
| D59 | The interactive toast story silently ignores its queue argument                                                                             | packages/ui/src/components/Toast/Toast.stories.tsx:28 (InteractiveDemo)                     |     7 |     1 | low      |
| D60 | Numeric and string tab IDs share a curved placement slot                                                                                    | packages/ui/src/components/Tabs/Tabs.tsx:161 (Tab)                                          |     7 |     1 | low      |
| D61 | A long-lived controlled tab set retains all previously warned keys                                                                          | packages/ui/src/components/Tabs/Tabs.tsx:118 (WarnHeldShown)                                |     7 |     3 | low      |
| D62 | A curved tab list retains straight-list arrow navigation when set to vertical                                                               | packages/ui/src/components/Tabs/TabListAlong.tsx:35 (TabListAlong)                          |     8 |     1 | medium   |
| D63 | The toast region intercepts clicks in the transparent space around notifications                                                            | packages/ui/src/components/Toast/Toast.module.css:19 (.region)                              |     8 |     2 | medium   |
| D64 | A toast's manual popover can throw when the portal document is inactive                                                                     | packages/ui/src/components/Toast/Toast.tsx:127 (useTopLayer)                                |     8 |     1 | low      |
| D65 | A Switch thumb overlaps the track edge in vertical writing                                                                                  | packages/ui/src/components/Switch/Switch.module.css:43 (.thumb)                             |     9 |     1 | low      |
| D66 | A tab panel passes its enclosing curved track to nested tab sets                                                                            | packages/ui/src/components/Tabs/Tabs.tsx:200 (TabPanel)                                     |     9 |     1 | medium   |
| D67 | Vertical tab bevel opens on the wrong edge under CSS-only RTL                                                                               | packages/ui/src/components/Tabs/Tabs.module.css:58 (vertical tab ::before)                  |    10 |     1 | low      |
