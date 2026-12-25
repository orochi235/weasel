# ui.components.Properties.controls: saturation

Repeated blind reviews of the area `ui.components.Properties.controls` (13 files, 1349 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D8 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report ui.components.Properties.controls` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       11 |  10 |       11 |  10 |   1 |       22.3 |   11.3 |    69.4% | $0.37 |    $0.05 |     1.7 |
|   3 | codex  |        9 |   6 |       17 |  14 |   2 |       49.7 |   32.7 |    58.3% | $0.36 |    $0.05 |     1.6 |
|   4 | codex  |       11 |   5 |       22 |  15 |   4 |       43.1 |   21.1 |    39.8% | $0.40 |    $0.06 |     2.1 |
|   5 | codex  |        8 |   2 |       24 |  14 |   5 |       39.7 |   15.7 |    29.7% | $0.44 |    $0.07 |     2.2 |
|   6 | codex  |       14 |   3 |       27 |  12 |   7 |       35.6 |    8.6 |    18.0% | $0.44 |    $0.08 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       28 |       38.3 |   10.3 |    20.0% |       – |
| all sources | Chao2     |         7 |       28 |        6.0 |   10.3 |    20.0% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                         | where                                                                                                 | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Picking black on a mixed or unset color field with separate opacity is never committed, because the change check's baseline falls back to black                                                                | packages/ui/src/components/Properties/ColorControls.tsx:47                                            |     – |     0 | low      |
| D2  | A dialog row that becomes disabled while its modal is open can still confirm the draft, because only the summary trigger honors the disabled state and the default Done path still invokes the commit callback | packages/ui/src/components/Properties/DialogRow.tsx:63                                                |     1 |     3 | medium   |
| D3  | Pressing outside a property dialog leaves it open                                                                                                                                                              | packages/ui/src/components/Properties/DialogRow.tsx:109 (DialogRow)                                   |     2 |     2 | medium   |
| D4  | A dialog trigger with a formatted row label is named only by its value                                                                                                                                         | packages/ui/src/components/Properties/DialogRow.tsx:72 (DialogRow)                                    |     2 |     3 | medium   |
| D5  | Enabling opacity turns valid CSS colors black                                                                                                                                                                  | packages/ui/src/components/Properties/ColorControls.tsx:18 (splitAlpha)                               |     2 |     1 | medium   |
| D6  | Canceling an opacity drag rounds away the original separate alpha                                                                                                                                              | packages/ui/src/components/Properties/ColorControls.tsx:46 (ColorControl)                             |     2 |     2 | medium   |
| D7  | Dragging one curve point also changes untouched off-grid points                                                                                                                                                | packages/ui/src/components/Properties/CurveField.tsx:80 (CurveField)                                  |     2 |     2 | medium   |
| D8  | An unset enum can still appear to have a selected value                                                                                                                                                        | packages/ui/src/components/Properties/EnumControl.tsx:37 (EnumControl)                                |     2 |     5 | medium   |
| D9  | Typing a finite number near an endless stop can store infinity                                                                                                                                                 | packages/ui/src/components/Properties/NumberControls.tsx:314 (EditableReadout)                        |     2 |     4 | medium   |
| D10 | Readout keys can land on stops that the track omits                                                                                                                                                            | packages/ui/src/components/Properties/NumberControls.tsx:375 (EditableReadout)                        |     2 |     3 | low      |
| D11 | Editable slider readouts interpret Enter as form submission                                                                                                                                                    | packages/ui/src/components/Properties/NumberControls.tsx:363 (EditableReadout)                        |     2 |     1 | medium   |
| D12 | The gallery's grid overflows its host on narrow screens                                                                                                                                                        | packages/ui/src/components/Properties/Properties.gallery.stories.module.css:9 (.gallery)              |     2 |     4 | low      |
| D13 | A horizontal flip alters the heights of off-grid curve points                                                                                                                                                  | packages/ui/src/components/Properties/CurveField.tsx:94 (handleFlip)                                  |     3 |     1 | medium   |
| D14 | Canceling a curve drag can overwrite the exact starting curve                                                                                                                                                  | packages/ui/src/components/Properties/CurveField.tsx:90 (handleInput)                                 |     3 |     3 | medium   |
| D15 | Curve flip and reset buttons commit edits that change nothing                                                                                                                                                  | packages/ui/src/components/Properties/CurveField.tsx:94 (handleFlip, handleFlipVertical, handleReset) |     3 |     2 | low      |
| D16 | Slider readout text can exceed the width reserved for the displayed value                                                                                                                                      | packages/ui/src/components/Properties/NumberControls.tsx:321 (EditableReadout)                        |     3 |     1 | medium   |
| D17 | An endless readout can announce a current value above its accessible maximum                                                                                                                                   | packages/ui/src/components/Properties/NumberControls.tsx:330 (EditableReadout)                        |     3 |     1 | low      |
| D18 | Opacity-only drags send RGB previews to callers without a live alpha callback                                                                                                                                  | packages/ui/src/components/Properties/ColorControls.tsx:52 (ColorControl)                             |     3 |     3 | medium   |
| D19 | A slider can announce a different numerical value from the one its readout shows                                                                                                                               | packages/ui/src/components/Properties/NumberControls.tsx:330 (EditableReadout)                        |     4 |     1 | low      |
| D20 | The dialog's native editor remains editable when the row becomes disabled while open                                                                                                                           | packages/ui/src/components/Properties/DialogRow.tsx:135 (DialogRow)                                   |     4 |     2 | medium   |
| D21 | Disabling an open paint swatch drops its cancellation callback                                                                                                                                                 | packages/ui/src/components/Properties/ColorControls.tsx:85 (PaintControl)                             |     4 |     2 | medium   |
| D22 | A labeled curve row can leave its keyboard-focusable plot without an accessible name                                                                                                                           | packages/ui/src/components/Properties/CurveField.tsx:113 (CurveField)                                 |     4 |     1 | low      |
| D23 | The dialog trigger stays focusable when disabled without exposing its disabled reason                                                                                                                          | packages/ui/src/components/Properties/DialogRow.tsx:95 (DialogRow)                                    |     4 |     1 | medium   |
| D24 | Curve drags within a single step can commit an unchanged value                                                                                                                                                 | packages/ui/src/components/Properties/CurveField.tsx:91 (CurveField)                                  |     5 |     2 | medium   |
| D25 | Preference sliders silently drop their relative-edit callback                                                                                                                                                  | packages/ui/src/components/Properties/NumberControls.tsx:238 (SliderReadout)                          |     5 |     1 | low      |
| D26 | A bounded slider readout commits a key step that cannot move the value                                                                                                                                         | packages/ui/src/components/Properties/NumberControls.tsx:377 (EditableReadout)                        |     6 |     1 | low      |
| D27 | A slider readout ignores the requested idle settling policy                                                                                                                                                    | packages/ui/src/components/Properties/NumberControls.tsx:225 (SliderReadout)                          |     6 |     1 | medium   |
| D28 | Home and End use different bounds in the readout and the track                                                                                                                                                 | packages/ui/src/components/Properties/NumberControls.tsx:373 (EditableReadout)                        |     6 |     1 | low      |
