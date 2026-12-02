# ui.components.NumberField: saturation

Repeated blind reviews of the area `ui.components.NumberField` (10 files, 891 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.0%). The next defect should cost about $1.04. `skulkr scour report ui.components.NumberField` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     0.3 |
|   2 | claude |        3 |   3 |        5 |   5 |   0 |       10.0 |    5.0 |    66.7% | $1.08 |    $0.26 |     2.6 |
|   3 | claude |        6 |   4 |        9 |   7 |   2 |       17.2 |    8.2 |    49.5% | $1.16 |    $0.27 |     2.8 |
|   4 | claude |        5 |   2 |       11 |   6 |   5 |       13.7 |    2.7 |    24.1% | $0.96 |    $0.31 |     3.3 |
|   5 | claude |        4 |   1 |       12 |   7 |   2 |       21.8 |    9.8 |    30.6% | $0.87 |    $0.36 |     2.7 |
|   6 | claude |        6 |   3 |       15 |   9 |   2 |       31.9 |   16.9 |    31.8% | $0.83 |    $0.34 |     2.8 |
|   7 | claude |        3 |   1 |       16 |   9 |   3 |       27.6 |   11.6 |    27.9% | $0.66 |    $0.36 |     2.3 |
|   8 | claude |        5 |   1 |       17 |  10 |   1 |       36.7 |   19.7 |    28.6% | $0.76 |    $0.38 |     2.3 |
|   9 | claude |        4 |   1 |       18 |  11 |   1 |       42.4 |   24.4 |    28.3% | $0.84 |    $0.41 |     2.5 |
|  10 | claude |        3 |   0 |       18 |  10 |   2 |       40.5 |   22.5 |    23.4% | $0.77 |    $0.45 |     2.4 |
|  11 | claude |        7 |   0 |       18 |   9 |   2 |       36.4 |   18.4 |    18.0% | $0.85 |    $0.50 |     2.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |        10 |       17 |       31.4 |   14.4 |    16.5% |       – |
| all sources    | Chao2     |        11 |       18 |       36.4 |   18.4 |    18.0% |       – |
| codex × claude | Chapman   |         – |       18 |       26.0 |    8.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                               | where                                                                                                                                       | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A disabled named UnitField still submits its value through a hidden input that never gets the disabled state                                                         | packages/ui/src/components/NumberField/UnitField.tsx:144                                                                                    |     1 |     1 |      4 | low      |
| D2  | The wheel handler compares the input with the document's active element (the shadow host inside a shadow root), so a focused field there scrolls instead of stepping | packages/ui/src/components/NumberField/UnitField.tsx:257                                                                                    |     1 |     1 |      0 | low      |
| D3  | onClear fires for a field that began empty once an onInput preview has filled value                                                                                  | packages/ui/src/components/NumberField/useUnitTyping.ts:97 (leave)                                                                          |     2 |     0 |      5 | medium   |
| D4  | A held-disabled NumberField dims its steppers twice                                                                                                                  | packages/ui/src/components/NumberField/NumberField.module.css:75 (.frame[data-disabled] .stepper:disabled)                                  |     2 |     0 |      7 | low      |
| D5  | The wheel steps once per wheel event, so a trackpad swipe takes dozens of steps                                                                                      | packages/ui/src/components/NumberField/UnitField.tsx:252 (useWheelSteps)                                                                    |     2 |     0 |      6 | medium   |
| D6  | UnitField steps on modified Home/End/arrow keys, so Shift+Home/Shift+End jump the value to a bound instead of selecting text                                         | packages/ui/src/components/NumberField/useUnitTyping.ts:132 (fieldKey)                                                                      |     3 |     0 |      5 | medium   |
| D7  | A held UnitField stepper keeps repeating after the window loses focus mid-hold                                                                                       | packages/ui/src/components/NumberField/Steppers.tsx:54 (Stepper)                                                                            |     3 |     0 |      3 | medium   |
| D8  | Stepper labels are hard-coded English, overriding React Aria's localized ones                                                                                        | packages/ui/src/components/NumberField/NumberField.tsx:104 (NumberField); packages/ui/src/components/NumberField/Steppers.tsx:28 (Steppers) |     3 |     0 |      4 | low      |
| D9  | After an idle settle, Escape no longer reverts what was typed, contrary to the docs                                                                                  | packages/ui/src/components/NumberField/useUnitTyping.ts:56 (useUnitTyping, idle settle)                                                     |     3 |     0 |      2 | medium   |
| D10 | UnitField takes `ref` as a plain prop, which React 18 strips, though the package's peer range allows React 18                                                        | packages/ui/src/components/NumberField/UnitField.tsx:96 (UnitFieldProps.ref / UnitField)                                                    |     4 |     0 |      1 | low      |
| D11 | A draft typed before the field becomes refusing (disabled/read-only) still commits on blur or idle settle                                                            | packages/ui/src/components/NumberField/useUnitTyping.ts:93 (leave) and :56 (idle settle)                                                    |     4 |     0 |      1 | low      |
| D12 | UnitField's required only sets aria-required, so a form submits it empty, unlike NumberField                                                                         | packages/ui/src/components/NumberField/UnitField.tsx:201 (UnitFieldBody, aria-required)                                                     |     5 |     0 |      1 | low      |
| D13 | Wheel events arriving before the field re-renders all step from the same stale value, so steps are lost                                                              | packages/ui/src/components/NumberField/UnitField.tsx:177 (UnitFieldBody, latestSpin/latestSpent effect); useUnitTyping.ts:59 (from)         |     6 |     0 |      1 | medium   |
| D14 | Stepping a mixed UnitField sets every value to one absolute number instead of offsetting each                                                                        | packages/ui/src/components/NumberField/useUnitTyping.ts:59 (from / stepStart) and :60 (spin)                                                |     6 |     0 |      1 | medium   |
| D15 | A ctrl+wheel trackpad pinch over a focused UnitField steps the value and blocks page zoom                                                                            | packages/ui/src/components/NumberField/UnitField.tsx:247 (useWheelSteps)                                                                    |     6 |     0 |      2 | low      |
| D16 | A UnitField unmounted mid-typing neither withdraws its onInput preview nor commits its draft, so the preview value is left in place                                  | packages/ui/src/components/NumberField/useUnitTyping.ts:48 (useUnitTyping)                                                                  |     7 |     0 |      1 | low      |
| D17 | A UnitField's hidden form input submits the string "Infinity" when the value is endless                                                                              | packages/ui/src/components/NumberField/UnitField.tsx:159 (UnitField, hidden input)                                                          |     8 |     0 |      1 | low      |
| D18 | inputMode="decimal" gives touch keyboards no minus sign, so negative values and +=/-= offsets cannot be typed                                                        | packages/ui/src/components/NumberField/UnitField.tsx:209 (UnitFieldBody input)                                                              |     9 |     0 |      1 | low      |
