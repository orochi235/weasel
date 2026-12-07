# ui.testing: saturation

Repeated blind reviews of the area `ui.testing` (16 files, 842 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D9 has been found 8 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report ui.testing` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       20 |  20 |       21 |  21 |   0 |      126.0 |  105.0 |    90.9% | $0.22 |    $0.01 |     2.1 |
|   3 | codex  |       19 |   8 |       29 |  18 |  11 |       38.8 |    9.8 |    27.9% | $0.30 |    $0.02 |     2.0 |
|   4 | codex  |       20 |   3 |       32 |  11 |  14 |       35.2 |    3.2 |     9.9% | $0.23 |    $0.02 |     2.0 |
|   5 | codex  |       23 |   9 |       41 |  18 |   8 |       57.2 |   16.2 |    17.5% | $0.22 |    $0.02 |     2.3 |
|   6 | codex  |       23 |   4 |       45 |  18 |   8 |       61.9 |   16.9 |    14.3% | $0.56 |    $0.03 |     3.1 |
|   7 | codex  |       19 |   6 |       51 |  23 |   6 |       88.8 |   37.8 |    16.8% | $0.54 |    $0.04 |     2.1 |
|   8 | codex  |       20 |   6 |       57 |  25 |   9 |       87.4 |   30.4 |    15.5% | $0.60 |    $0.05 |     2.8 |
|   9 | codex  |       19 |   3 |       60 |  25 |   7 |       99.7 |   39.7 |    14.1% | $0.66 |    $0.06 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         9 |       60 |       99.7 |   39.7 |    14.1% |       – |
| all sources | Chao2     |         9 |       60 |        9.0 |   39.7 |    14.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                         | where                                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------:|------:|----------|
| D1  | The visibility test helper counts controls under an opacity-zero ancestor as visible.                          | packages/ui/src/testing/shown.ts:5                                |     1 |     3 | medium   |
| D2  | Story parameters set to undefined erase inherited values in the harness                                        | packages/ui/src/testing/composeStory.tsx:43 (combine)             |     2 |     5 | medium   |
| D3  | CSF story context carries the export name in place of the story ID                                             | packages/ui/src/testing/composeStory.tsx:69 (csf)                 |     2 |     5 | medium   |
| D4  | Font cascade coverage skips portals mounted into existing containers                                           | packages/ui/src/testing/fontCascade.tsx:191 (describeFontCascade) |     2 |     5 | medium   |
| D5  | Font cascade coverage skips hardcoded inline font families on kit elements                                     | packages/ui/src/testing/fontCascade.tsx:112 (strays)              |     2 |     5 | medium   |
| D6  | Font cascade settling can finish before the first delayed update                                               | packages/ui/src/testing/fontCascade.tsx:171 (settle)              |     2 |     3 | medium   |
| D7  | A failed font cascade render or settle can leave its host in the document                                      | packages/ui/src/testing/fontCascade.tsx:187 (describeFontCascade) |     2 |     5 | medium   |
| D8  | Params text checks miss font-size overrides on text inside a label                                             | packages/ui/src/testing/paramsText.ts:53 (rowTexts)               |     2 |     4 | medium   |
| D9  | The CSS reader tries to inline imports written inside string values                                            | packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)               |     2 |     8 | medium   |
| D10 | Unquoted CSS import URLs with trailing whitespace resolve to the wrong path                                    | packages/ui/src/testing/readModuleCss.ts:55 (assemble)            |     2 |     7 | medium   |
| D11 | Quoted parentheses inside an import condition break its generated supports block                               | packages/ui/src/testing/readModuleCss.ts:13 (group)               |     2 |     6 | low      |
| D12 | Relative stylesheet entry paths can hide an import cycle                                                       | packages/ui/src/testing/readModuleCss.ts:46 (readModuleCss)       |     2 |     1 | low      |
| D13 | Select-row lookup mistakes ordinary buttons for select triggers                                                | packages/ui/src/testing/selectRow.ts:17 (trigger)                 |     2 |     3 | medium   |
| D14 | The visibility helper counts fully transparent text as visible                                                 | packages/ui/src/testing/shown.ts:9 (shown)                        |     2 |     6 | low      |
| D15 | Sweep move events report a fresh primary button change                                                         | packages/ui/src/testing/sweep.ts:15 (fireAt)                      |     2 |     3 | low      |
| D16 | A failed teardown cycle skips removal of the test host                                                         | packages/ui/src/testing/teardown.tsx:73 (cycle)                   |     2 |     7 | medium   |
| D17 | A direct interactive story root consumes two poke slots                                                        | packages/ui/src/testing/teardown.tsx:33 (poke)                    |     2 |     7 | medium   |
| D18 | Native story controls cannot update config in a composed story                                                 | packages/ui/src/testing/composeStory.tsx:88 (native)              |     2 |     4 | medium   |
| D19 | Cross-realm story parameters replace inherited nested options instead of merging them                          | packages/ui/src/testing/composeStory.tsx:36 (isPlain)             |     2 |     1 | low      |
| D20 | A continuously updating story can hang the font cascade settle loop                                            | packages/ui/src/testing/fontCascade.tsx:162 (wait)                |     2 |     4 | medium   |
| D21 | CSF story parameters named __proto__ are lost during composition                                               | packages/ui/src/testing/composeStory.tsx:43 (combine)             |     2 |     2 | low      |
| D22 | Font coverage credits components whose names are unknown.                                                      | packages/ui/src/testing/fontCascade.tsx:200 (describeFontCascade) |     3 |     1 | medium   |
| D23 | Composed CSF stories drop decorators when no render is declared.                                               | packages/ui/src/testing/composeStory.tsx:72 (csf)                 |     3 |     1 | medium   |
| D24 | Empty text controls are counted as visible row text.                                                           | packages/ui/src/testing/paramsText.ts:50 (rowTexts)               |     3 |     1 | low      |
| D25 | The params text fixtures omit the token list control.                                                          | packages/ui/src/testing/paramsText.ts:123 (LEAVES_BY_KIND)        |     3 |     3 | low      |
| D26 | CSS import deduplication treats unconditioned nesting as a condition.                                          | packages/ui/src/testing/readModuleCss.ts:58 (assemble)            |     3 |     3 | medium   |
| D27 | Select-row lookup skips a row when its chosen value starts with About.                                         | packages/ui/src/testing/selectRow.ts:16 (trigger)                 |     3 |     7 | medium   |
| D28 | Sweeps use stale hit points after a press moves the controls.                                                  | packages/ui/src/testing/sweep.ts:23 (sweepAcross)                 |     3 |     3 | medium   |
| D29 | The teardown check drains leaked timeouts before looking for them.                                             | packages/ui/src/testing/teardown.tsx:79 (cycle)                   |     3 |     2 | medium   |
| D30 | Composed CSF args retain keys that Forge removes.                                                              | packages/ui/src/testing/composeStory.tsx:65 (csf)                 |     4 |     2 | low      |
| D31 | Nested parameters with a null prototype replace inherited settings instead of merging with them.               | packages/ui/src/testing/composeStory.tsx:36 (isPlain)             |     4 |     1 | low      |
| D32 | A valid CSS import is left unexpanded when a comment follows the import keyword.                               | packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)               |     4 |     1 | low      |
| D33 | Composed native stories share one config defaults object across mounts.                                        | packages/ui/src/testing/composeStory.tsx:85 (native)              |     5 |     1 | low      |
| D34 | The text audit checks the live textarea value after it has replaced the default text.                          | packages/ui/src/testing/paramsText.ts:45 (rowTexts)               |     5 |     4 | low      |
| D35 | CSS import conditions are truncated at semicolons inside quoted values.                                        | packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)               |     5 |     1 | low      |
| D36 | Selecting a row option fails when another listbox is present.                                                  | packages/ui/src/testing/selectRow.ts:27 (pick)                    |     5 |     3 | medium   |
| D37 | The visibility probe rejects thin inline boxes that cannot clip overflow.                                      | packages/ui/src/testing/shown.ts:12 (shown)                       |     5 |     1 | low      |
| D38 | A sweep can leave a gesture pressed when hit testing fails.                                                    | packages/ui/src/testing/sweep.ts:27 (sweepAcross)                 |     5 |     5 | medium   |
| D39 | Teardown can establish its baseline after the first mount has already leaked DOM nodes.                        | packages/ui/src/testing/teardown.tsx:95 (describeTeardown)        |     5 |     1 | medium   |
| D40 | The params fixtures omit supported action control variants.                                                    | packages/ui/src/testing/paramsText.ts:77 (LEAVES_BY_KIND)         |     5 |     1 | low      |
| D41 | CSF export selection drops double-underscore stories that Forge accepts.                                       | packages/ui/src/testing/composeStory.tsx:110 (storiesOf)          |     5 |     2 | low      |
| D42 | A comment after an import path is taken as a media condition and wraps the inlined CSS in a bogus @media block | packages/ui/src/testing/readModuleCss.ts:30 (wrap)                |     6 |     1 | low      |
| D43 | A native render that uses hooks can break when a decorator does not render its child                           | packages/ui/src/testing/composeStory.tsx:89 (native)              |     6 |     1 | medium   |
| D44 | Input buttons that carry text are missing from TEXT_CONTROLS, so the font cascade probe never checks them      | packages/ui/src/testing/fontCascade.tsx:36 (TEXT_CONTROLS)        |     6 |     3 | medium   |
| D45 | Uppercase @IMPORT rules are not matched by the import pattern and stay unresolved                              | packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)               |     6 |     1 | low      |
| D46 | One component export can silently overwrite another export's font coverage entry                               | packages/ui/src/testing/fontCascade.tsx:74 (exportedComponents)   |     7 |     2 | medium   |
| D47 | Native story hooks share the harness trial's hook list                                                         | packages/ui/src/testing/composeStory.tsx:92 (native)              |     7 |     1 | medium   |
| D48 | Text placed directly in a portal loses its React owner, so the font check cannot attribute it                  | packages/ui/src/testing/fontCascade.tsx:129 (strays)              |     7 |     3 | low      |
| D49 | A nested params row's value is checked against its outer row's label                                           | packages/ui/src/testing/paramsText.ts:40 (rowTexts)               |     7 |     1 | low      |
| D50 | The font suite can pass a story that rendered only its Suspense fallback                                       | packages/ui/src/testing/fontCascade.tsx:219 (settle)              |     7 |     3 | medium   |
| D51 | Teardown never interacts with controls rendered only in a portal                                               | packages/ui/src/testing/teardown.tsx:78 (cycle)                   |     7 |     2 | medium   |
| D52 | A CSF story called from inside a decorator runs its hooks on the decorator's fiber                             | packages/ui/src/testing/composeStory.tsx:70 (csf)                 |     8 |     1 | medium   |
| D53 | The font audit accepts a fallback stack that replaces the consumer's own fallbacks                             | packages/ui/src/testing/fontCascade.tsx:124 (strays)              |     8 |     1 | medium   |
| D54 | The teardown check passes when each mount replaces one leaked listener with another, so the count never grows  | packages/ui/src/testing/teardown.tsx:102 (describeTeardown)       |     8 |     1 | medium   |
| D55 | Row text checks skip visible readouts placed beside the label                                                  | packages/ui/src/testing/paramsText.ts:45 (rowTexts)               |     8 |     2 | medium   |
| D56 | A font-related custom property on an element exempts that element's actual font reset from the audit           | packages/ui/src/testing/fontCascade.tsx:123 (strays)              |     8 |     1 | low      |
| D57 | Teardown snapshots miss leftover portal nodes under a target that persists across mounts                       | packages/ui/src/testing/teardown.tsx:103 (describeTeardown)       |     8 |     1 | medium   |
| D58 | Repeated imports into anonymous layers are deduplicated, collapsing separate anonymous layers into one         | packages/ui/src/testing/readModuleCss.ts:59 (assemble)            |     9 |     1 | low      |
| D59 | Native story renders run above the providers their decorators supply, so the render misses that context        | packages/ui/src/testing/composeStory.tsx:92 (native)              |     9 |     1 | medium   |
| D60 | Legitimate themed font roots are checked against the outer probe's font and flagged as strays                  | packages/ui/src/testing/fontCascade.tsx:34 (strays)               |     9 |     1 | medium   |
