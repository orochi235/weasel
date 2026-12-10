# ui.components.part3: saturation

Repeated blind reviews of the area `ui.components.part3` (46 files, 2902 lines) at the frozen commit
`e30a802c50`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.33. `skulkr scour report ui.components.part3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   4 |        4 |   4 |   0 |          – |      – |        – | $1.01 |    $0.25 |     1.9 |
|   2 | claude |        3 |   2 |        6 |   5 |   1 |        8.5 |    2.5 |    51.0% | $1.24 |    $0.37 |     1.7 |
|   3 | claude |        4 |   1 |        7 |   4 |   2 |        9.7 |    2.7 |    24.2% | $0.76 |    $0.43 |     2.1 |
|   4 | claude |        3 |   0 |        7 |   2 |   4 |        7.4 |    0.4 |     6.1% | $0.64 |    $0.52 |     1.9 |
|   5 | claude |        3 |   1 |        8 |   3 |   3 |        9.2 |    1.2 |    11.8% | $0.70 |    $0.54 |     2.2 |
|   6 | codex  |        1 |   1 |        9 |   4 |   3 |       11.2 |    2.2 |    17.1% | $0.24 |    $0.51 |     0.5 |
|   7 | codex  |       18 |  14 |       23 |  15 |   6 |       39.1 |   16.1 |    36.8% | $0.60 |    $0.23 |     2.4 |
|   8 | codex  |       21 |   9 |       32 |  17 |   9 |       46.0 |   14.0 |    25.9% | $0.64 |    $0.18 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources    | Chao2     |         8 |       32 |        8.0 |   14.0 |    25.9% |       – |
| claude × codex | Chapman   |         – |       32 |       44.0 |   12.0 |        – |       5 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                             | where                                                                                                                      | first | claude | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | A FitLabel whose forms change at the same length never refits its scope                                                                            | packages/ui/src/components/FitLabel/FitLabel.tsx:218 (FitLabel), with useFitScope's layout effect at :170                  |     1 |      1 |     2 | medium   |
| D2  | A nested scope measures `--fit-natural` at the outer scope's shortened forms                                                                       | packages/ui/src/components/FitLabel/FitLabel.tsx:181 (useFitScope, `prepareRoom(el, room, depth, own === 0)`)              |     1 |      2 |     1 | low      |
| D3  | FillStrokeSwatch's open paint editor keeps changing paints after the swatch becomes held                                                           | packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:98 (Chip, PaintEditorPopover onInput/onChange)            |     1 |      5 |     0 | medium   |
| D4  | A held control's reason tooltip closes on pointer-out while focus is still inside it, and on blur while the pointer is still over it               | packages/ui/src/components/Disabled/HoldReason.tsx:65 (follow, `leave`)                                                    |     1 |      3 |     2 | medium   |
| D5  | Disclosure inside a ReadOnly scope describes itself with the read-only reason, though read-only does not hold it                                   | packages/ui/src/components/Disclosure/Disclosure.tsx:86 (Disclosure)                                                       |     2 |      2 |     0 | low      |
| D6  | Read-only FillStrokeSwatch chips are marked aria-disabled and dimmed, though they still pick the target                                            | packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:139 (FillStrokeSwatch, held.attrs from hold.button(true)) |     2 |      1 |     2 | medium   |
| D7  | EffectList's focus fallback after a removal queries a composed CSS-module class as a single selector, so it never finds the card's number to focus | packages/ui/src/components/EffectList/EffectList.tsx:91 (useRemovedRowFocus callback in EffectList)                        |     3 |      2 |     0 | medium   |
| D8  | EasingPicker's curve preview clips the overshoot of Back and similar easings                                                                       | packages/ui/src/components/EasingPicker/EasingPicker.tsx:44 (EasingPicker)                                                 |     5 |      1 |     2 | medium   |
| D9  | Fit scope never creates or detaches its shared scale stage when options toggle after mount, so it keeps the old scaling mode                       | packages/ui/src/components/FitLabel/fitScale.ts:210                                                                        |     6 |      0 |     1 | low      |
| D10 | DisclosureRow's disabled prop leaves its child controls enabled                                                                                    | packages/ui/src/components/Disclosure/Disclosure.tsx:120 (DisclosureRow)                                                   |     7 |      0 |     1 | medium   |
| D11 | DragGhost can put controls that should be hidden into the tab order                                                                                | packages/ui/src/components/DragGhost/DragGhost.tsx:36 (DragGhost)                                                          |     7 |      0 |     2 | medium   |
| D12 | A held EasingPicker's menu still opens and lets users try to change the easing                                                                     | packages/ui/src/components/EasingPicker/EasingPicker.tsx:49 (EasingPicker)                                                 |     7 |      0 |     1 | medium   |
| D13 | A pending EffectList press can open a card after the list becomes disabled                                                                         | packages/ui/src/components/EffectList/EffectList.tsx:91 (EffectList)                                                       |     7 |      0 |     2 | medium   |
| D14 | Clicking the fill chip through the stroke chip's visible hole activates stroke instead                                                             | packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.module.css:100 (trigger)                                      |     7 |      0 |     2 | medium   |
| D15 | Changing the hold reason while the control is focused hides the tooltip                                                                            | packages/ui/src/components/Disabled/HoldReason.tsx:33 (useHoldReason)                                                      |     7 |      0 |     1 | medium   |
| D16 | A padded DragGhost renders wider than the row width it is given                                                                                    | packages/ui/src/components/DragGhost/DragGhost.module.css:7 (ghost)                                                        |     7 |      0 |     1 | low      |
| D17 | After a removal, focus can go from the next EffectList card into a nested list's element                                                           | packages/ui/src/components/EffectList/EffectList.tsx:97 (EffectList)                                                       |     7 |      0 |     1 | medium   |
| D18 | A fit scope can keep observing its old DOM element after the element changes                                                                       | packages/ui/src/components/FitLabel/FitLabel.tsx:87 (useRoomObserver)                                                      |     7 |      0 |     2 | medium   |
| D19 | The last measurable scale stays in force after its member becomes unmeasurable                                                                     | packages/ui/src/components/FitLabel/fitScale.ts:161 (ScaleStage.flush)                                                     |     7 |      0 |     2 | medium   |
| D20 | FitScale can round the published scale above the largest value that fits                                                                           | packages/ui/src/components/FitLabel/fitScale.ts:168 (ScaleStage.resolve)                                                   |     7 |      0 |     1 | low      |
| D21 | FloatingPanel blocks text selection in children that opt out of dragging                                                                           | packages/ui/src/components/FloatingPanel/FloatingPanel.module.css:4 (panel)                                                |     7 |      0 |     2 | medium   |
| D22 | Removing a fit scope leaves its sizing marks on a host it does not own                                                                             | packages/ui/src/components/FitLabel/FitLabel.tsx:168 (useFitScope)                                                         |     7 |      0 |     1 | low      |
| D23 | FitScale can miss a resize that happens before its observer's first delivery                                                                       | packages/ui/src/components/FitLabel/fitScale.ts:199 (ScaleStage.resized)                                                   |     7 |      0 |     2 | medium   |
| D24 | A control that already has focus when it becomes held never shows its hold-reason tooltip                                                          | packages/ui/src/components/Disabled/HoldReason.tsx:36 (useHoldReason)                                                      |     8 |      0 |     1 | medium   |
| D25 | The shared hold tests never check that an enabled control's edit path works, so a broken one passes                                                | packages/ui/src/components/Disabled/testing/holdCases.fixtures.tsx:57 (describeHold)                                       |     8 |      0 |     1 | low      |
| D26 | In the FacetTree story, closed disclosures point aria-controls at panels that are not rendered                                                     | packages/ui/src/components/Disclosure/Disclosure.stories.tsx:57 (FacetTree)                                                |     8 |      0 |     1 | low      |
| D27 | Alt+clicking an effect switch's label can lose the Alt modifier, so the effect toggles instead of soloing                                          | packages/ui/src/components/EffectList/EffectCard.tsx:60 (EffectCard)                                                       |     8 |      0 |     1 | medium   |
| D28 | A held nested effect list passes reorder keys up to its editable parent list                                                                       | packages/ui/src/components/EffectList/EffectList.tsx:110 (EffectList)                                                      |     8 |      0 |     1 | medium   |
| D29 | One pointer press can report the fill/stroke target change twice                                                                                   | packages/ui/src/components/FillStrokeSwatch/FillStrokeSwatch.tsx:82 (Chip)                                                 |     8 |      0 |     1 | low      |
| D30 | An effect card that has been removed can still trigger a reorder callback                                                                          | packages/ui/src/components/EffectList/EffectList.tsx:89 (EffectList)                                                       |     8 |      0 |     1 | low      |
| D31 | After a keyboard reorder, a later unrelated render can take focus                                                                                  | packages/ui/src/components/EffectList/EffectList.tsx:105 (EffectList)                                                      |     8 |      0 |     1 | medium   |
| D32 | The DragGhost story's chip starts a drag on a right-button press                                                                                   | packages/ui/src/components/DragGhost/DragGhost.stories.tsx:25 (Chip)                                                       |     8 |      0 |     1 | low      |
| D33 | Pressing the read-only story's action button has no observable effect.                                                                             | packages/ui/src/components/Disabled/Disabled.stories.tsx:25 (Controls)                                                     |     – |      0 |     0 | low      |
| D34 | An inline Dialog can render a close button that does nothing.                                                                                      | packages/ui/src/components/Dialog/Dialog.tsx:117 (Dialog)                                                                  |     – |      0 |     0 | low      |
| D35 | The dialog's documented custom header scrolls away with the body.                                                                                  | packages/ui/src/components/Dialog/Dialog.tsx:99 (Dialog)                                                                   |     – |      0 |     0 | low      |
| D36 | Mounting an inline dialog preview can steal keyboard focus.                                                                                        | packages/ui/src/components/Dialog/Dialog.tsx:116 (Dialog)                                                                  |     – |      0 |     0 | medium   |
| D37 | A dialog's accessible description never reaches the dialog element.                                                                                | packages/ui/src/components/Dialog/Dialog.tsx:162 (Dialog)                                                                  |     – |      0 |     0 | medium   |
