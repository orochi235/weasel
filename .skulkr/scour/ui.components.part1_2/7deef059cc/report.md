# ui.components.part1_2: saturation

Repeated blind reviews of the area `ui.components.part1_2` (27 files, 1297 lines) at the frozen commit
`7deef059cc`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (14.5%). The next defect should cost about $1.19. `skulkr scour report ui.components.part1_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $0.98 |    $0.24 |     2.5 |
|   2 | claude |        5 |   3 |        7 |   5 |   2 |       10.1 |    3.1 |    30.9% | $1.22 |    $0.31 |     4.0 |
|   3 | claude |        4 |   1 |        8 |   5 |   1 |       11.3 |    3.3 |    32.1% | $0.84 |    $0.38 |     2.7 |
|   4 | claude |        3 |   1 |        9 |   5 |   1 |       12.8 |    3.8 |    27.6% | $0.66 |    $0.41 |     1.9 |
|   5 | claude |        4 |   1 |       10 |   4 |   3 |       12.1 |    2.1 |    14.5% | $1.30 |    $0.50 |     4.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         5 |       10 |       12.1 |    2.1 |    14.5% |       – |
| all sources | Chao2     |         5 |       10 |        5.0 |    2.1 |    14.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                | where                                                                                                                                                        | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | CodeBlock's added `literal-property` rule paints a switch's `default:` (and any statement label) as an object key                                                     | packages/ui/src/components/CodeBlock/CodeBlock.tsx:30 (module-level grammar patch)                                                                           |     1 |      2 | low      |
| D2  | `language="css"` renders unhighlighted: prism-react-renderer 2's bundled Prism carries no CSS grammar                                                                 | packages/ui/src/components/CodeBlock/CodeBlock.tsx:7 (CodeLanguage), :55 (CodeText)                                                                          |     1 |      3 | low      |
| D3  | A ColorChip unmounted mid-pick leaves the consumer's `onInput` preview applied with no `onChange` or `onCancel`                                                       | packages/ui/src/components/ColorField/ColorChip.tsx:47 (ColorChip)                                                                                           |     1 |      3 | low      |
| D4  | Inside a `Field`, CheckboxGroup's every box also takes the field's description and `aria-invalid`                                                                     | packages/ui/src/components/CheckboxGroup/CheckboxGroup.tsx:46, packages/ui/src/components/Checkbox/Checkbox.tsx:80 (useFieldControl)                         |     1 |      4 | medium   |
| D5  | Callout treats a false/null title or footer as present, drawing empty chrome and labeling the dialog by an empty heading                                              | packages/ui/src/components/Callout/CalloutBody.tsx:21 (CalloutBody); packages/ui/src/components/Callout/Callout.tsx:113,155 (popoverAriaLabelledby, titleId) |     2 |      1 | low      |
| D6  | Checkbox counts a false/null child as its own label, so inside a Field it loses the field's accessible name                                                           | packages/ui/src/components/Checkbox/Checkbox.tsx:80,111 (Checkbox)                                                                                           |     2 |      1 | low      |
| D7  | Callout's onOpenChange fires under CalloutTrigger only for the close button, not for Escape or an outside click                                                       | packages/ui/src/components/Callout/Callout.tsx:127,163 (Callout)                                                                                             |     2 |      2 | low      |
| D8  | A programmatic Callout (open/triggerRef/anchorRect) inside a dialog closes the enclosing dialog when its close button is pressed                                      | packages/ui/src/components/Callout/useEscapeDismissal.ts:36 (useEscapeDismissal), packages/ui/src/components/Callout/Callout.tsx:198 (CalloutDialog)         |     3 |      2 | medium   |
| D9  | A modal Callout with a title takes its popover's name from the heading but its alertdialog's name from the consumer's aria-label/aria-labelledby, so the two disagree | packages/ui/src/components/Callout/Callout.tsx:117 (popoverAriaLabelledby), :147–149                                                                         |     4 |      1 | low      |
| D10 | A ColorField disabled for a reason other than the native attribute draws as enabled, because `.color` dims only on `:disabled`                                        | packages/ui/src/components/ColorField/ColorField.module.css:26 (.color:disabled)                                                                             |     5 |      1 | medium   |
| D11 | A pending color pick can commit after the field becomes read-only                                                                                                     | packages/ui/src/components/ColorField/ColorField.tsx:113 (ColorField)                                                                                        |     – |      0 | medium   |
| D12 | The color conversion comment incorrectly lists OKLCH as falling back to black                                                                                         | packages/ui/src/components/ColorField/ColorField.tsx:49 (hex8Of)                                                                                             |     – |      0 | low      |
| D13 | Resolving a mixed color during live preview changes the picker commit.                                                                                                | packages/ui/src/components/ColorField/ColorField.tsx:87 (ColorField)                                                                                         |     – |      0 | medium   |
| D14 | A picker preview can cancel a real mixed-to-black edit.                                                                                                               | packages/ui/src/components/ColorField/ColorField.tsx:105 (ColorField)                                                                                        |     – |      0 | medium   |
| D15 | Removing a color field during a picker preview leaves the preview active.                                                                                             | packages/ui/src/components/ColorField/ColorField.tsx:109 (ColorField)                                                                                        |     – |      0 | medium   |
| D16 | A read-only color swatch still exposes an enabled native input.                                                                                                       | packages/ui/src/components/ColorField/ColorField.tsx:92 (ColorField)                                                                                         |     – |      0 | medium   |
