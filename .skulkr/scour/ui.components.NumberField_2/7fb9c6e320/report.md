# ui.components.NumberField_2: saturation

Repeated blind reviews of the area `ui.components.NumberField_2` (8 files, 494 lines) at the frozen commit
`7fb9c6e320`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D21 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.17. `skulkr scour report ui.components.NumberField_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.30 |    $0.05 |     1.3 |
|   2 | codex  |        8 |   3 |        9 |   4 |   5 |        9.8 |    0.8 |     8.2% | $0.33 |    $0.07 |     1.6 |
|   3 | codex  |        6 |   2 |       11 |   6 |   1 |       16.0 |    5.0 |    25.7% | $0.28 |    $0.08 |     1.1 |
|   4 | codex  |        4 |   2 |       13 |   8 |   0 |       34.0 |   21.0 |    30.4% | $0.30 |    $0.09 |     1.2 |
|   5 | codex  |        7 |   1 |       14 |   6 |   3 |       18.8 |    4.8 |    15.0% | $0.29 |    $0.11 |     1.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        12 |       28 |       57.3 |   29.3 |    27.8% |       – |
| claude      | Chao2     |        10 |        6 |        7.3 |    1.4 |    18.6% |       – |
| all sources | Chao2     |        22 |       34 |        5.0 |   34.5 |    26.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                     | where                                                                                        | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | onClear fires for a field that began empty once an onInput preview has filled value                                                                        | packages/ui/src/components/NumberField/useUnitTyping.ts:97 (leave)                           |     – |     0 | medium   |
| D2  | UnitField steps on modified Home/End/arrow keys, so Shift+Home/Shift+End jump the value to a bound instead of selecting text                               | packages/ui/src/components/NumberField/useUnitTyping.ts:132 (fieldKey)                       |     – |     0 | medium   |
| D3  | After an idle settle, Escape no longer reverts what was typed, contrary to the docs                                                                        | packages/ui/src/components/NumberField/useUnitTyping.ts:56 (useUnitTyping, idle settle)      |     – |     0 | medium   |
| D4  | A draft typed before the field becomes refusing (disabled/read-only) still commits on blur or idle settle                                                  | packages/ui/src/components/NumberField/useUnitTyping.ts:93 (leave) and :56 (idle settle)     |     – |     0 | low      |
| D5  | Stepping a mixed UnitField sets every value to one absolute number instead of offsetting each                                                              | packages/ui/src/components/NumberField/useUnitTyping.ts:59 (from / stepStart) and :60 (spin) |     – |     0 | medium   |
| D6  | A UnitField unmounted mid-typing neither withdraws its onInput preview nor commits its draft, so the preview value is left in place                        | packages/ui/src/components/NumberField/useUnitTyping.ts:48 (useUnitTyping)                   |     – |     0 | low      |
| D7  | The idle settle timer commits a parseable draft while an IME composition is still in progress, because the composition guard covers only keyboard commands | packages/ui/src/components/NumberField/useUnitTyping.ts:56 (useUnitTyping, idle settle)      |     – |     0 | medium   |
| D8  | A completed step repeat can leave its window blur listener attached                                                                                        | packages/ui/src/components/NumberField/useStepRepeat.ts:33 (useStepRepeat)                   |     – |     0 | low      |
| D9  | An idle commit can leave the draft showing a value the controller rejected                                                                                 | packages/ui/src/components/NumberField/useUnitTyping.ts:71 (useUnitTyping)                   |     – |     0 | medium   |
| D10 | Several wheel notches can step from the same draft, so steps are lost                                                                                      | packages/ui/src/components/NumberField/useUnitTyping.ts:83 (useUnitTyping)                   |     – |     0 | medium   |
| D11 | Valid uppercase locale tags can produce English stepper names                                                                                              | packages/ui/src/components/NumberField/stepperLabels.ts:51 (stepperLabelsFor)                |     – |     0 | low      |
| D12 | A released hold can restart after a bound is lifted                                                                                                        | packages/ui/src/components/NumberField/useStepRepeat.ts:30 (useStepRepeat)                   |     – |     0 | medium   |
| D13 | Relative temperature edits add the absolute unit origin                                                                                                    | packages/ui/src/components/NumberField/useUnitTyping.ts:188 (offsetIn)                       |     – |     0 | medium   |
| D14 | An empty bounded input can step by keyboard in a direction its button disables                                                                             | packages/ui/src/components/NumberField/useUnitTyping.ts:113 (useUnitTyping)                  |     – |     0 | medium   |
| D15 | Slovenian decrement labels use the wrong verb                                                                                                              | packages/ui/src/components/NumberField/stepperLabels.ts:38 (LABELS)                          |     – |     0 | low      |
| D16 | Relative edits after an idle commit can be computed from a value the caller did not keep                                                                   | packages/ui/src/components/NumberField/useUnitTyping.ts:69 (useUnitTyping)                   |     – |     0 | medium   |
| D17 | An arrow key at a bound discards an unreadable draft, while the stepper button refuses the same step                                                       | packages/ui/src/components/NumberField/useUnitTyping.ts:100 (useUnitTyping)                  |     – |     0 | low      |
| D18 | Escape from a typing edit also reaches the enclosing keyboard handler                                                                                      | packages/ui/src/components/NumberField/useUnitTyping.ts:167 (fieldKey)                       |     – |     0 | medium   |
| D19 | Settling an offset and immediately blurring can apply it twice                                                                                             | packages/ui/src/components/NumberField/useUnitTyping.ts:132 (useUnitTyping)                  |     – |     0 | medium   |
| D20 | A region's numbering extension can change its stepper labels to another region's                                                                           | packages/ui/src/components/NumberField/stepperLabels.ts:49 (stepperLabelsFor)                |     – |     0 | low      |
| D21 | Adding or retargeting an external label can leave stepper names stale                                                                                      | packages/ui/src/components/NumberField/useNativeLabel.ts:21 (useNativeLabel)                 |     1 |     5 | medium   |
| D22 | Native naming puts hidden label text into stepper names                                                                                                    | packages/ui/src/components/NumberField/useNativeLabel.ts:9 (labelText)                       |     1 |     4 | medium   |
| D23 | Serbian Cyrillic locales receive Latin-script stepper labels                                                                                               | packages/ui/src/components/NumberField/stepperLabels.ts:41 (stepperLabelsFor)                |     1 |     3 | low      |
| D24 | An arrow step ignores an infinity draft that the field clamps to a finite value                                                                            | packages/ui/src/components/NumberField/typedNumber.ts:24 (stepFor)                           |     1 |     2 | low      |
| D25 | A nonfinite offset can commit an absolute value even when onOffset is provided                                                                             | packages/ui/src/components/NumberField/useUnitTyping.ts:87 (leave)                           |     1 |     4 | low      |
| D26 | Wheel and pointer steps can commit provisional input-method text during a composition                                                                      | packages/ui/src/components/NumberField/useUnitTyping.ts:60 (spin)                            |     1 |     4 | medium   |
| D27 | Required-value cleanup clears custom validation the caller set on the input                                                                                | packages/ui/src/components/NumberField/useRequiredValue.ts:18 (useRequiredValue)             |     2 |     1 | medium   |
| D28 | A settled draft stays shown and hides later controlled value updates                                                                                       | packages/ui/src/components/NumberField/useTypedDraft.ts:63 (useTypedDraft)                   |     2 |     1 | medium   |
| D29 | A typed offset is applied to a controlled value that has since been superseded                                                                             | packages/ui/src/components/NumberField/useUnitTyping.ts:91 (leave)                           |     2 |     1 | medium   |
| D30 | Native labels with adjacent block children lose word boundaries in stepper names                                                                           | packages/ui/src/components/NumberField/useNativeLabel.ts:9 (labelText)                       |     3 |     1 | low      |
| D31 | Native image labels lose their alternative text in stepper names                                                                                           | packages/ui/src/components/NumberField/useNativeLabel.ts:8 (labelText)                       |     3 |     2 | medium   |
| D32 | Removing a field during an IME composition commits the provisional composition text                                                                        | packages/ui/src/components/NumberField/useUnitTyping.ts:77 (leave)                           |     4 |     2 | medium   |
| D33 | Suspense hiding a field settles its unfinished edit as though the field had been unmounted                                                                 | packages/ui/src/components/NumberField/useUnitTyping.ts:36 (useUnitTyping)                   |     4 |     1 | medium   |
| D34 | Japanese stepper names break a possessive particle away from the field name                                                                                | packages/ui/src/components/NumberField/stepperLabels.ts:54 (stepperName)                     |     5 |     1 | low      |
