# ui.components.NumberField_2: saturation

Repeated blind reviews of the area `ui.components.NumberField_2` (8 files, 494 lines) at the frozen commit
`7fb9c6e320`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D35 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.28. `skulkr ledger report ui.components.NumberField_2` rewrites this file from the ledger.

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
|   6 | codex  |        8 |   8 |       22 |  14 |   3 |       49.2 |   27.2 |    32.2% | $0.36 |    $0.08 |     2.9 |
|   7 | codex  |        9 |   4 |       26 |  13 |   8 |       35.1 |    9.1 |    22.0% | $0.39 |    $0.09 |     3.2 |
|   8 | codex  |        9 |   1 |       27 |  10 |   8 |       32.5 |    5.5 |    14.0% | $0.39 |    $0.10 |     4.1 |
|   9 | codex  |        7 |   0 |       27 |  10 |   5 |       35.9 |    8.9 |    13.7% | $0.39 |    $0.11 |     3.5 |
|  10 | codex  |       10 |   3 |       30 |  12 |   5 |       43.0 |   13.0 |    14.6% | $0.47 |    $0.12 |     3.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       16 |       23.2 |    7.2 |    12.0% |       – |
| all sources | Chao2     |        27 |       50 |       10.0 |   43.0 |    21.7% |       – |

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
| D35 | Stepper names lose the field name when its labelled-by target is absent                                                                                    | packages/ui/src/components/NumberField/stepperLabels.ts:60 (steppedField)                    |     6 |     5 | medium   |
| D36 | A caller's existing custom error is erased on a read-only field                                                                                            | packages/ui/src/components/NumberField/useRequiredValue.ts:28 (useRequiredValue)             |     6 |     5 | medium   |
| D37 | Submit settling stops working when a detached form is inserted into the document                                                                           | packages/ui/src/components/NumberField/useSettleOnSubmit.ts:17 (useSettleOnSubmit)           |     6 |     4 | low      |
| D38 | Form data applies a typed offset to the live preview instead of its starting value                                                                         | packages/ui/src/components/NumberField/useUnitTyping.ts:122 (pending)                        |     6 |     5 | medium   |
| D39 | An offset back to the original value can be dropped after an outside write                                                                                 | packages/ui/src/components/NumberField/useTypedDraft.ts:88 (commit)                          |     6 |     3 | medium   |
| D40 | Provisional IME text is sent to the live-value callback                                                                                                    | packages/ui/src/components/NumberField/useUnitTyping.ts:133 (useUnitTyping)                  |     6 |     3 | medium   |
| D41 | A hold that starts during composition can step after composition ends                                                                                      | packages/ui/src/components/NumberField/useStepRepeat.ts:55 (useStepRepeat)                   |     6 |     1 | low      |
| D42 | Required validation can pass on provisional IME text and submit an empty value                                                                             | packages/ui/src/components/NumberField/useUnitTyping.ts:119 (pending)                        |     6 |     5 | medium   |
| D43 | Required validation can reject the same draft that submit would commit                                                                                     | packages/ui/src/components/NumberField/useUnitTyping.ts:123 (pending)                        |     7 |     1 | medium   |
| D44 | Required submission can send an empty value when the host declines a commit                                                                                | packages/ui/src/components/NumberField/useSettleOnSubmit.ts:19 (onSubmit)                    |     7 |     2 | medium   |
| D45 | A held stepper can keep editing while Suspense hides the field                                                                                             | packages/ui/src/components/NumberField/useStepRepeat.ts:64 (useStepRepeat)                   |     7 |     3 | medium   |
| D46 | A synchronous preview echo changes the base of a later offset                                                                                              | packages/ui/src/components/NumberField/useTypedDraft.ts:84 (preview)                         |     7 |     2 | medium   |
| D47 | The offset operator rejects the same minus sign the field displays                                                                                         | packages/ui/src/components/NumberField/typedNumber.ts:41 (offsetIn)                          |     8 |     1 | low      |
| D48 | Submit capture handlers can see the draft before it settles                                                                                                | packages/ui/src/components/NumberField/useSettleOnSubmit.ts:22 (useSettleOnSubmit)           |    10 |     1 | low      |
| D49 | Blurring before an IME composition ends commits unconfirmed text                                                                                           | packages/ui/src/components/NumberField/useUnitTyping.ts:151 (blur)                           |    10 |     1 | medium   |
| D50 | A draft can still commit after Suspense has canceled its edit                                                                                              | packages/ui/src/components/NumberField/useTypedDraft.ts:89 (commit)                          |    10 |     1 | medium   |
