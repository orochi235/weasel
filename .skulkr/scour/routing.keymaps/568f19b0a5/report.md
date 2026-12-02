# routing.keymaps: saturation

Repeated blind reviews of the area `routing.keymaps` (10 files, 791 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.18, or 40 occasions have run.
Stopped: the next occasion's chance of a new finding is under 20% (18.9%). The next defect should cost about $1.20. `skulkr scour report routing.keymaps` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.24 |    $0.12 |     0.1 |
|   2 | claude |        4 |   4 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $1.39 |    $0.27 |     3.0 |
|   3 | claude |        5 |   3 |        9 |   6 |   3 |       13.0 |    4.0 |    33.3% | $1.37 |    $0.33 |     2.9 |
|   4 | claude |        5 |   3 |       12 |   8 |   3 |       20.0 |    8.0 |    37.6% | $1.30 |    $0.36 |     3.7 |
|   5 | claude |        5 |   1 |       13 |   7 |   3 |       19.5 |    6.5 |    25.1% | $0.95 |    $0.40 |     3.1 |
|   6 | claude |        7 |   3 |       16 |   8 |   4 |       22.7 |    6.7 |    22.2% | $0.86 |    $0.38 |     2.5 |
|   7 | claude |        4 |   1 |       17 |   8 |   5 |       22.5 |    5.5 |    18.9% | $0.90 |    $0.41 |     2.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         6 |       17 |       25.4 |    8.4 |    23.2% |       – |
| all sources    | Chao2     |         7 |       17 |       22.5 |    5.5 |    18.9% |       – |
| codex × claude | Chapman   |         – |       17 |       17.0 |    0.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                              | where                                                                                                                  | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A second pointer's release or cancel clears the shared drag-capture slot without matching pointer ID, settling or discarding the first pointer's drag early                         | packages/routing/src/keymaps/capturePointer.ts:151                                                                     |     1 |     1 |      3 | medium   |
| D2  | Keydown capture accepts IME composing events, recording keys like Process as a shortcut or treating a composing Escape as cancel                                                    | packages/routing/src/keymaps/captureGesture.ts:73                                                                      |     1 |     1 |      1 | low      |
| D3  | A secondary-button drag can never be captured on macOS or Linux because the browser's press-time contextmenu event settles the capture first                                        | packages/routing/src/keymaps/capturePointer.ts:166 (capturePointer, TRAILING listener)                                 |     2 |     0 |      6 | medium   |
| D4  | A click held back to wait for a double click is dropped when a drag or right-click follows inside the double-click window                                                           | packages/routing/src/keymaps/capturePointer.ts:142 (capturePointer, pointerup handler) and :166 (contextmenu listener) |     2 |     0 |      2 | low      |
| D5  | A dead key is captured as the literal key 'Dead' instead of being ignored or resolved                                                                                               | packages/routing/src/keymaps/captureGesture.ts:66 (captureGesture, keydown listener)                                   |     2 |     0 |      3 | medium   |
| D6  | An autorepeat keydown from a key held down before capture started is captured as the shortcut                                                                                       | packages/routing/src/keymaps/captureGesture.ts:66 (captureGesture, keydown listener)                                   |     2 |     0 |      1 | low      |
| D7  | Captured key is the raw KeyboardEvent.key rather than the key the dispatcher matches on, so a Mac Option chord records a composed character like 'å' that the binding never matches | packages/routing/src/keymaps/captureGesture.ts:72 (captureGesture, keydown listener)                                   |     3 |     0 |      2 | medium   |
| D8  | describeKeymap labels a middle- or right-button drag as plain "Drag", omitting the button                                                                                           | packages/routing/src/keymaps/describeKeymap.ts:58 (gestureWords)                                                       |     3 |     0 |      4 | low      |
| D9  | A held keymap level is not marked used when an input opens a level above it, so releasing its leader leaves the level open                                                          | packages/routing/src/keymaps/keymapStack.ts:118 (settle)                                                               |     3 |     0 |      1 | low      |
| D10 | An AltGr-typed character is captured as a Ctrl+Alt chord, which never fires inside a keymap                                                                                         | packages/routing/src/keymaps/captureGesture.ts:69 (captureGesture keydown) → captureSpec.ts:13 (modSpecOf)             |     4 |     0 |      1 | medium   |
| D11 | Escape pressed during the double-click wait cancels the capture and discards the click already made                                                                                 | packages/routing/src/keymaps/captureGesture.ts:66 (captureGesture keydown)                                             |     4 |     0 |      1 | low      |
| D12 | A close queued while batch applies its pending ops is left unapplied until the next input arrives                                                                                   | packages/routing/src/keymaps/keymapStack.ts:178 (createKeymapStack batch)                                              |     4 |     0 |      2 | low      |
| D13 | A keyHeld override of a keymap leader is not read as its key form, so the leader binding is not derived from it                                                                     | packages/routing/src/keymaps/createKeymapContribution.ts:42 (leaderBindings)                                           |     5 |     0 |      1 | low      |
| D14 | A second click outside the double-click distance replaces the first click as the captured gesture                                                                                   | packages/routing/src/keymaps/capturePointer.ts:97 (capturePointer, click case)                                         |     6 |     0 |      2 | low      |
| D15 | describeKeymap names a binding's variant from its raw params, so tuning params change the label, unlike actionShortcuts                                                             | packages/routing/src/keymaps/describeKeymap.ts:84 (describeKeymap, labelOf)                                            |     6 |     0 |      1 | low      |
| D16 | keymapShortcuts assigns every variant's key to one action id, so a variant's menu row can't show its own key                                                                        | packages/routing/src/keymaps/describeKeymap.ts:118 (keymapShortcuts)                                                   |     6 |     0 |      1 | low      |
| D17 | describeKeymap gives wheel-up and wheel-down the same label, dropping the wheel direction                                                                                           | packages/routing/src/keymaps/describeKeymap.ts:62 (gestureWords)                                                       |     7 |     0 |      1 | low      |
