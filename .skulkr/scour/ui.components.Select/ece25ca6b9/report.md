# ui.components.Select: saturation

Repeated blind reviews of the area `ui.components.Select` (11 files, 1349 lines) at the frozen commit
`ece25ca6b9`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.22, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.10. `skulkr scour report ui.components.Select` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $1.42 |    $0.35 |     5.2 |
|   2 | claude |        2 |   2 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $1.20 |    $0.44 |     4.8 |
|   3 | claude |        2 |   2 |        8 |   8 |   0 |       26.7 |   18.7 |    87.5% | $1.08 |    $0.46 |     3.4 |
|   4 | claude |        3 |   1 |        9 |   7 |   2 |       18.2 |    9.2 |    53.5% | $1.19 |    $0.54 |     4.7 |
|   5 | claude |        3 |   1 |       10 |   7 |   2 |       19.8 |    9.8 |    43.8% | $0.81 |    $0.57 |     2.9 |
|   6 | claude |        4 |   1 |       11 |   7 |   2 |       21.2 |   10.2 |    34.9% | $1.07 |    $0.62 |     4.2 |
|   7 | claude |        3 |   2 |       13 |   9 |   2 |       30.4 |   17.4 |    39.9% | $1.62 |    $0.65 |     6.2 |
|   8 | claude |        2 |   0 |       13 |   9 |   0 |       44.5 |   31.5 |    37.8% | $1.02 |    $0.72 |     3.6 |
|   9 | claude |        4 |   2 |       15 |  10 |   1 |       35.0 |   20.0 |    34.8% | $1.30 |    $0.71 |     4.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |         9 |       15 |        9.0 |   20.0 |    34.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                              | where                                                                                                                                                                          | first | claude | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | An 'over' list that has to scroll to its selected row lands that row off the trigger                                                                                                                | packages/ui/src/components/Select/alignOverTrigger.tsx:56 (AlignOverTrigger, layout effect)                                                                                    |     1 |      1 | medium   |
| D2  | A `width='fit'` select that mounts with a value never measures React Aria's placeholder, so it grows once the value is cleared                                                                      | packages/ui/src/components/Select/Select.tsx:245 (TriggerValue / Report), 173 (keepsHint/ownHint)                                                                              |     1 |      5 | medium   |
| D3  | The opening press is cleared, and its release swallowed, by any pointer's lift, not the pointer that pressed                                                                                        | packages/ui/src/components/Select/alignOverTrigger.tsx:186 (useTriggerPress `lifted`), 160 (useKeepOpeningRelease `onUp`)                                                      |     1 |      1 | low      |
| D4  | An `options` section's React key `section-<i>` can collide with an option whose value is that text                                                                                                  | packages/ui/src/components/Select/Select.tsx:290 (SelectList)                                                                                                                  |     1 |      1 | low      |
| D5  | A stacked `width='fit'` Select still fills a block or stretching parent because `.trigger { width: 100% }` overrides the fit rule                                                                   | packages/ui/src/components/Select/Select.module.css:3 (`.row.fit .trigger`), :7 (`.trigger`)                                                                                   |     2 |      1 | medium   |
| D6  | A `children` list gets a new `content` identity on every parent render, which re-arms AlignOverTrigger's pass cap each time                                                                         | packages/ui/src/components/Select/alignOverTrigger.tsx:59 (AlignOverTrigger layout effect); packages/ui/src/components/Select/Select.tsx:233 (`content={options ?? children}`) |     2 |      1 | low      |
| D7  | A bare or property-row select still draws the theme's sunken bevel at rest                                                                                                                          | packages/ui/src/components/Select/Select.module.css:66 (`.bare .trigger`), :5 (`.trigger`)                                                                                     |     3 |      2 | medium   |
| D8  | A fit select whose chevron is hidden by the hook keeps an empty column and its gap                                                                                                                  | packages/ui/src/components/Select/Select.module.css:197 (`.fit .trigger` / `.fit.underlined .trigger, .fit.plain .trigger`)                                                    |     3 |      3 | low      |
| D9  | An open list near the viewport's bottom hangs off-screen because the list's fixed 280px max-height ignores React Aria's popover max-height, and the over-trigger clamp measures the clamped popover | packages/ui/src/components/Select/listbox.module.css:6 (.list max-height); Select.module.css:119 (.popover max-height: inherit); alignOverTrigger.tsx:112 (lowest)             |     4 |      4 | medium   |
| D10 | A bare select's focus ring ignores the `--wzl-select-focus-*` hooks                                                                                                                                 | packages/ui/src/components/Select/Select.module.css:72 (.bare .trigger[data-focus-visible])                                                                                    |     5 |      4 | low      |
| D11 | Trigger padding uses physical sides, so in RTL the value takes the caret's padding and the caret takes the value's                                                                                  | packages/ui/src/components/Select/Select.module.css:16 (.trigger)                                                                                                              |     6 |      1 | low      |
| D12 | A width='fit' sizer measures no labels for items a consumer wraps in their own component, so the trigger is not sized to them                                                                       | packages/ui/src/components/Select/optionLabels.tsx:24 (optionLabels)                                                                                                           |     7 |      1 | low      |
| D13 | An end- or start-aligned list placed over its trigger lines its rows up on the wrong edge when the trigger's text direction differs from the popover's                                              | packages/ui/src/components/Select/alignOverTrigger.tsx:89 (AlignOverTrigger)                                                                                                   |     7 |      1 | low      |
| D14 | A width='fit' select changes width when it goes mixed, because the sizer never measures the mixed label                                                                                             | packages/ui/src/components/Select/Select.tsx:180 (Select, keepsHint / FitSizer placeholder)                                                                                    |     9 |      1 | medium   |
| D15 | A shortcut tooltip on a Select named only by its enclosing Field shows a bare shortcut ("⌘K") with no name                                                                                          | packages/ui/src/components/Select/Select.tsx:205 (Select, tooltipContent call)                                                                                                 |     9 |      1 | low      |
