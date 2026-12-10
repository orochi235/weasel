# ui.components.part5_1: saturation

Repeated blind reviews of the area `ui.components.part5_1` (25 files, 1110 lines) at the frozen commit
`ed4dd0ac16`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report ui.components.part5_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |       17 |  16 |       17 |  16 |   1 |       47.0 |   30.0 |    79.0% | $0.26 |    $0.02 |     2.5 |
|   3 | codex  |       16 |   5 |       22 |  11 |  10 |       26.0 |    4.0 |    16.9% | $0.29 |    $0.03 |     2.1 |
|   4 | codex  |       17 |   3 |       25 |  10 |   5 |       32.5 |    7.5 |    14.7% | $0.31 |    $0.03 |     2.5 |
|   5 | codex  |       12 |   1 |       26 |   8 |   5 |       31.1 |    5.1 |     9.7% | $0.29 |    $0.04 |     2.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       26 |       31.1 |    5.1 |     9.7% |       – |
| all sources | Chao2     |         5 |       26 |        5.0 |    5.1 |     9.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                      | where                                                                                              | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Settling a list text draft can overwrite a different entry after the list changes.          | packages/ui/src/components/ListEditor/entryDraft.ts:11 (commit at line 15)                         |     1 |     5 | medium   |
| D2  | Legend loses its list semantics in Safari.                                                  | packages/ui/src/components/Legend/Legend.tsx:25 (Legend)                                           |     2 |     2 | low      |
| D3  | KeymapHint strips the semantic grouping of shortcut rows.                                   | packages/ui/src/components/KeymapHint/KeymapHint.module.css:26 (.row)                              |     2 |     3 | low      |
| D4  | An open add menu writes from stale list state.                                              | packages/ui/src/components/ListEditor/AddEntry.tsx:38 (AddEntry)                                   |     2 |     3 | medium   |
| D5  | Disabling reordering mid-drag still allows a drop.                                          | packages/ui/src/components/ListEditor/listEntries.ts:50 (useEntryMoves)                            |     2 |     4 | medium   |
| D6  | A custom entry can still write through a disabled list.                                     | packages/ui/src/components/ListEditor/ListEditor.tsx:125 (ListEditor)                              |     2 |     3 | medium   |
| D7  | Adding or removing an entry can send focus to a disabled text input.                        | packages/ui/src/components/ListEditor/listEntries.ts:21 (useListFocus)                             |     2 |     3 | medium   |
| D8  | Removing entries down to minItems can leave no focus target in a full list configuration.   | packages/ui/src/components/ListEditor/listEntries.ts:27 (useListFocus)                             |     2 |     2 | medium   |
| D9  | A short curved Jog can stack all three transport buttons at one endpoint.                   | packages/ui/src/components/Jog/JogAlong.tsx:42 (JogAlong)                                          |     2 |     1 | medium   |
| D10 | LiveQuantity initially shows stale text when measurement is delayed.                        | packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:51 (LiveQuantity)                         |     2 |     1 | low      |
| D11 | A scaled LiveQuantity feeds its own transformed width back into layout.                     | packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:73 (LiveQuantity)                         |     2 |     4 | medium   |
| D12 | The timed LiveQuantity stories start running before they are opened.                        | packages/ui/src/components/LiveQuantity/LiveQuantity.stories.tsx:12 (module-level story arguments) |     2 |     4 | low      |
| D13 | Editing the menu items in ReadsItsValue can crash the story.                                | packages/ui/src/components/MenuButton/MenuButton.stories.tsx:45 (ReadsItsValue)                    |     2 |     4 | low      |
| D14 | MenuButton's asymmetric padding swaps its intended sides in RTL.                            | packages/ui/src/components/MenuButton/MenuButton.module.css:6 (.trigger)                           |     2 |     3 | low      |
| D15 | An idle text draft can commit after the list becomes read-only.                             | packages/ui/src/components/ListEditor/ListEditor.tsx:100 (ListEditor)                              |     2 |     3 | medium   |
| D16 | Inserting a row above an active drag changes which entry is dropped.                        | packages/ui/src/components/ListEditor/listEntries.ts:46 (useEntryMoves)                            |     2 |     2 | medium   |
| D17 | A bare current menu label ignores its hover foreground.                                     | packages/ui/src/components/MenuButton/MenuButton.module.css:16 (.trigger[data-current] .label)     |     2 |     1 | low      |
| D18 | The bottom-rim Jog scrubber increases in the opposite direction to the row's reading order. | packages/ui/src/components/Jog/JogAlong.tsx:83 (scrubStretch)                                      |     3 |     3 | medium   |
| D19 | A deferred controlled update can consume the add-focus request before the new row exists.   | packages/ui/src/components/ListEditor/listEntries.ts:17 (useListFocus)                             |     3 |     1 | low      |
| D20 | ListEditor rows lose list semantics in Safari and VoiceOver.                                | packages/ui/src/components/ListEditor/ListEditor.tsx:132 (ListEditor)                              |     3 |     1 | low      |
| D21 | The curved Jog fails to preserve the minimum scrub length on short arcs.                    | packages/ui/src/components/Jog/JogAlong.tsx:78 (scrubStretch)                                      |     3 |     3 | medium   |
| D22 | A wider LiveQuantity shifts the inline content that follows it.                             | packages/ui/src/components/LiveQuantity/LiveQuantity.module.css:3 (live)                           |     3 |     2 | low      |
| D23 | Dot entries shift the legend's label column.                                                | packages/ui/src/components/Legend/Legend.module.css:35 (dot swatch)                                |     4 |     1 | low      |
| D24 | A delayed reading can move the displayed count backward despite the hold window.            | packages/ui/src/components/LiveQuantity/LiveQuantity.tsx:54 (LiveQuantity)                         |     4 |     1 | medium   |
| D25 | Pressing Alt+Down in a nested list reorders both lists.                                     | packages/ui/src/components/ListEditor/listEntries.ts:57 (useEntryMoves)                            |     4 |     2 | medium   |
| D26 | Long action names can make the keymap hint overflow a narrow canvas.                        | packages/ui/src/components/KeymapHint/KeymapHint.module.css:40 (.label)                            |     5 |     1 | low      |
| D27 | Jog stories switch to Pause without advancing.                                              | packages/ui/src/components/Jog/Jog.stories.tsx:15 (useLive)                                        |     – |     0 | medium   |
| D28 | Live Jog stories ignore updates to the index and playing args.                              | packages/ui/src/components/Jog/Jog.stories.tsx:17 (useLive)                                        |     – |     0 | low      |
| D29 | An empty caption takes up space that the Jog scrubber could use.                            | packages/ui/src/components/Jog/Jog.tsx:152 (jogParts)                                              |     – |     0 | low      |
| D30 | A long Jog caption shrinks the scrubber and shifts the readout.                             | packages/ui/src/components/Jog/Jog.module.css:24 (.caption)                                        |     – |     0 | medium   |
