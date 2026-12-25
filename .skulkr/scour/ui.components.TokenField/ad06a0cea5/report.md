# ui.components.TokenField: saturation

Repeated blind reviews of the area `ui.components.TokenField` (10 files, 677 lines) at the frozen commit
`ad06a0cea5`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D17 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report ui.components.TokenField` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        8 |   8 |        8 |   8 |   0 |          – |      – |        – | $0.27 |    $0.03 |     1.1 |
|   2 | codex  |        6 |   2 |       10 |   6 |   4 |       12.3 |    2.3 |    18.4% | $0.26 |    $0.05 |     1.0 |
|   3 | codex  |        7 |   1 |       11 |   5 |   2 |       15.2 |    4.2 |    17.0% | $0.32 |    $0.08 |     1.3 |
|   4 | codex  |        6 |   1 |       12 |   6 |   0 |       23.3 |   11.3 |    19.6% | $0.29 |    $0.09 |     1.1 |
|   5 | codex  |        7 |   5 |       17 |  11 |   0 |       61.0 |   44.0 |    30.8% | $0.27 |    $0.08 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        10 |       33 |       49.9 |   16.9 |    19.4% |       – |
| all sources | Chao2     |        10 |       33 |        5.0 |   16.9 |    19.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                                          | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A focused token chip can consume Meta- or Control-modified horizontal arrow shortcuts and move chip focus. | packages/ui/src/components/TokenField/tokenFocus.ts:17                         |     – |     0 | low      |
| D2  | Focus requests miss tokens rendered as native buttons.                                                     | packages/ui/src/components/TokenField/tokenFocus.ts:9 (labelOf)                |     – |     0 | medium   |
| D3  | Replacing the controlled list mid-drag can cause the reorder to move a different token.                    | packages/ui/src/components/TokenField/tokenDrag.ts:20 (useTokenDrag)           |     – |     0 | medium   |
| D4  | Keyboard navigation and pointer reordering stop working at the TokenField minimum.                         | packages/ui/src/components/TokenField/TokenChip.tsx:44 (TokenChip)             |     – |     0 | medium   |
| D5  | A TokenField editor stays writable after the field becomes read-only.                                      | packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)          |     – |     0 | medium   |
| D6  | A removed token's editor can reopen on a later addition.                                                   | packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)          |     – |     0 | medium   |
| D7  | Removing an earlier token can make the editor overwrite a neighboring token.                               | packages/ui/src/components/TokenField/TokenField.tsx:114 (TokenField)          |     – |     0 | medium   |
| D8  | The add input treats IME preedit commas as committed delimiters.                                           | packages/ui/src/components/TokenField/tokenDraft.ts:38 (useTokenDraft)         |     – |     0 | medium   |
| D9  | The TokenField input overflows a field narrower than seven rem.                                            | packages/ui/src/components/TokenField/TokenField.module.css:59 (.input)        |     – |     0 | low      |
| D10 | The default token editor displays an empty draft while keeping the old token.                              | packages/ui/src/components/TokenField/TokenEditor.tsx:52 (TokenText)           |     – |     0 | medium   |
| D11 | The documented token placeholder behavior disagrees with the rendered field.                               | packages/ui/src/components/TokenField/TokenField.tsx:35 (TokenFieldProps)      |     – |     0 | low      |
| D12 | A read-only TokenField makes its values inaccessible by keyboard.                                          | packages/ui/src/components/TokenField/TokenField.tsx:150 (TokenField)          |     – |     0 | medium   |
| D13 | A reorder already in progress can commit after the field is disabled.                                      | packages/ui/src/components/TokenField/TokenField.tsx:83 (TokenField)           |     – |     0 | medium   |
| D14 | Locked tokens advertise an edit button that does nothing.                                                  | packages/ui/src/components/TokenField/TokenField.tsx:135 (TokenField)          |     – |     0 | low      |
| D15 | The text editor can overwrite a newer controlled token value with stale text.                              | packages/ui/src/components/TokenField/TokenEditor.tsx:44 (TokenText)           |     – |     0 | medium   |
| D16 | TokenField hides the reason it is held.                                                                    | packages/ui/src/components/TokenField/TokenField.tsx:77 (TokenField)           |     – |     0 | medium   |
| D17 | Pasting one overlength token silently shortens the token                                                   | packages/ui/src/components/TokenField/tokenDraft.ts:56 (useTokenDraft)         |     1 |     5 | medium   |
| D18 | The default token editor commits unfinished IME composition text                                           | packages/ui/src/components/TokenField/TokenEditor.tsx:57 (TokenText)           |     1 |     1 | medium   |
| D19 | Tabbing out of the add input during IME composition can add provisional text as a token                    | packages/ui/src/components/TokenField/tokenDraft.ts:39 (useTokenDraft)         |     1 |     3 | medium   |
| D20 | A disabled chip with a tooltip still joins the tab order                                                   | packages/ui/src/components/TokenField/TokenChip.tsx:32 (TokenChip)             |     1 |     4 | medium   |
| D21 | A typed comma ignores the input's current selection                                                        | packages/ui/src/components/TokenField/tokenFocus.ts:39 (fieldKey)              |     1 |     3 | medium   |
| D22 | A plain locked chip can capture presses on its remove button                                               | packages/ui/src/components/TokenField/TokenField.tsx:144 (TokenField)          |     1 |     1 | medium   |
| D23 | Right Arrow at capacity tries to focus the disabled add input                                              | packages/ui/src/components/TokenField/TokenField.tsx:115 (TokenField)          |     1 |     3 | low      |
| D24 | An asynchronous editor update can restore an obsolete token list                                           | packages/ui/src/components/TokenField/TokenField.tsx:100 (TokenField)          |     1 |     5 | medium   |
| D25 | Modified comma shortcuts (comma pressed with a modifier key) commit the draft as a token                   | packages/ui/src/components/TokenField/tokenFocus.ts:39 (fieldKey)              |     2 |     1 | low      |
| D26 | The Default story ignores its reorder argument                                                             | packages/ui/src/components/TokenField/TokenField.stories.tsx:15 (Strings)      |     2 |     1 | low      |
| D27 | A long unbroken token label can overflow the field                                                         | packages/ui/src/components/TokenField/TokenField.module.css:46 (.field .token) |     3 |     1 | low      |
| D28 | Revalidating or refreshing another record can dismiss an active token editor                               | packages/ui/src/components/TokenField/openToken.ts:4 (changedBesides)          |     4 |     1 | medium   |
| D29 | A rejected pasted token puts the input past its own typing limit                                           | packages/ui/src/components/TokenField/tokenDraft.ts:50 (type)                  |     5 |     1 | medium   |
| D30 | A held field can swallow Enter from its containing form                                                    | packages/ui/src/components/TokenField/TokenField.tsx:105 (onInputKey)          |     5 |     1 | low      |
| D31 | The open editor can keep a detached anchor when removal becomes unavailable                                | packages/ui/src/components/TokenField/TokenField.tsx:169 (TokenField)          |     5 |     1 | medium   |
| D32 | Dismissing the editor can pull focus away from the clicked control                                         | packages/ui/src/components/TokenField/TokenField.tsx:175 (TokenField onClose)  |     5 |     1 | medium   |
| D33 | A drag can survive a temporary read-only transition                                                        | packages/ui/src/components/TokenField/TokenField.tsx:92 (TokenField)           |     5 |     1 | low      |
