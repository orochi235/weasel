# gestures.ui_2: saturation

Repeated blind reviews of the area `gestures.ui_2` (18 files, 1629 lines) at the frozen commit
`3f6be2b753`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.37. `skulkr ledger report gestures.ui_2` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |       10 |   9 |       10 |  10 |   0 |          – |      – |        – | $0.54 |    $0.05 |     3.3 |
|   2 | codex  |       11 |   8 |       18 |  15 |   3 |       36.8 |   18.8 |    51.0% | $0.55 |    $0.06 |     3.0 |
|   3 | codex  |        8 |   1 |       19 |  11 |   6 |       25.7 |    6.7 |    24.5% | $0.56 |    $0.09 |     3.2 |
|   4 | codex  |        7 |   2 |       21 |  12 |   5 |       31.8 |   10.8 |    26.1% | $0.57 |    $0.11 |     3.0 |
|   5 | codex  |       10 |   1 |       22 |  11 |   4 |       34.1 |   12.1 |    20.2% | $0.51 |    $0.12 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        15 |       32 |        5.0 |   15.0 |    21.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                 | where                                                                                             | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | focusedControlOwnsKey reads the retargeted target, so page shortcuts steal Space/arrow keys from focused shadow-root controls          | packages/gestures/src/ui/keyOwner.ts:88 (focusedControlOwnsKey)                                   |     – |     0 | medium   |
| D2  | held('Shift') / key('Alt') sugar builds a spec that its own modifier key event can never match                                         | packages/gestures/src/ui/keySugar.ts:45 (held); packages/gestures/src/ui/match.ts:217 (matchSpec) |     – |     0 | low      |
| D3  | ARIA slider/radio widgets don't own their arrow keys, though native range and radio inputs do, so page shortcuts take arrows from them | packages/gestures/src/ui/keyOwner.ts:62 (stepperOwnsKey)                                          |     – |     0 | low      |
| D4  | keySpecRoute returns null for a spec spelled `Esc` or `space`, though the route grammar accepts those spellings                        | packages/gestures/src/ui/keySugar.ts:95 (readsBack)                                               |     – |     0 | low      |
| D5  | matchKey does not resolve the `Esc`/`Space` aliases its legend doc says it reads, so a hand-written KeySpec naming them never matches  | packages/gestures/src/ui/match.ts:76 (matchKey)                                                   |     – |     0 | medium   |
| D6  | matchSpec accepts a multitouch termination as a new gesture match                                                                      | packages/gestures/src/ui/match.ts:295 (matchSpec)                                                 |     – |     0 | low      |
| D7  | A focused select blocks modifier shortcuts that use Space or Enter                                                                     | packages/gestures/src/ui/keyOwner.ts:50 (activatesFocusedControl)                                 |     – |     0 | medium   |
| D8  | matchSpec fails to match a crossing made with a modifier held, so hover UI can stay visible over the wrong target                      | packages/gestures/src/ui/match.ts:283 (matchSpec)                                                 |     – |     0 | medium   |
| D9  | isEditableTarget does not recognize SVG descendants of an editable region, so they escape typing ownership                             | packages/gestures/src/ui/keyOwner.ts:27 (isEditableTarget)                                        |     – |     0 | low      |
| D10 | Blank MIME filters are given catch-all specificity                                                                                     | packages/gestures/src/ui/specificity.ts:102 (exactRank)                                           |     – |     0 | low      |
| D11 | Press-end subscriptions can survive a pointer release that happens outside the window                                                  | packages/gestures/src/ui/pointerEnd.ts:6 (onPointerEnd)                                           |     – |     0 | medium   |
| D12 | Double-click binding documentation presents default thresholds as fixed ones                                                           | packages/gestures/src/ui/spec.ts:152 (DoubleClickSpec)                                            |     – |     0 | low      |
| D13 | A custom body kind ending in :selected cannot be targeted literally                                                                    | packages/gestures/src/ui/matchTarget.ts:55 (parseTargetSpec)                                      |     1 |     1 | low      |
| D14 | Keyboard and paste events can escape a modal in an open shadow root.                                                                   | packages/routing/src/interactions/dispatcher/channels/modal.ts:49 (inModalOver)                   |     – |     0 | medium   |
| D15 | A sibling canvas that a modal hides with ARIA can still take keys through a shadow root.                                               | packages/routing/src/interactions/dispatcher/channels/modal.ts:23 (hiddenBy)                      |     – |     0 | medium   |
| D16 | A canvas-less dispatcher misses React Aria-style modals, so page keys fire behind the dialog                                           | packages/routing/src/interactions/dispatcher/channels/modal.ts:33 (inModalOver)                   |     – |     0 | low      |
| D17 | A non-modal ARIA dialog is treated as modal whenever any ancestor of the canvas is aria-hidden or inert                                | packages/routing/src/interactions/dispatcher/channels/modal.ts:33 (inModalOver)                   |     – |     0 | low      |
| D18 | A released secondary press can consume a different pointer's context-menu action.                                                      | packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:50 (nativeMenus.take)        |     – |     0 | low      |
| D19 | A canvasless keyboard dispatcher misses inert-backed dialogs in a shadow tree                                                          | packages/routing/src/interactions/dispatcher/channels/modal.ts:35 (hiddenOutside)                 |     – |     0 | medium   |
| D20 | The page-only modal check counts a forwarded dialog as content outside itself                                                          | packages/routing/src/interactions/dispatcher/channels/modal.ts:37 (hiddenOutside)                 |     – |     0 | low      |
| D21 | A context menu opened from the keyboard can be swallowed during a secondary drag                                                       | packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:49 (nativeMenus.take)        |     – |     0 | low      |
| D22 | A native modal dialog in an XHTML document is not recognized as modal, so background canvas shortcuts stay active                      | packages/routing/src/interactions/dispatcher/channels/modal.ts:59 (inModalOver)                   |     – |     0 | low      |
| D23 | An interactive live region can make a nonmodal dialog look modal to the page dispatcher                                                | packages/routing/src/interactions/dispatcher/channels/modal.ts:39 (hiddenOutside)                 |     – |     0 | low      |
| D24 | A modeless native dialog marked aria-modal is not recognized as modal, so it does not shield the canvas behind it                      | packages/routing/src/interactions/dispatcher/channels/modal.ts:58 (inModalOver)                   |     – |     0 | medium   |
| D25 | A context menu arriving after the release with the right pointer ID can be treated as a fresh menu instead of the released press's own | packages/routing/src/interactions/dispatcher/channels/nativeMenus.ts:53 (nativeMenus.take)        |     – |     0 | medium   |
| D26 | The app-level modal check treats a slot whose assigned content is inert as interactive background, so the modal is not recognized      | packages/routing/src/interactions/dispatcher/channels/modal.ts:39 (hiddenOutside)                 |     – |     0 | low      |
| D27 | A canvas that is itself accessibility-hidden loses its shortcuts to a modeless dialog, which is wrongly treated as modal               | packages/routing/src/interactions/dispatcher/channels/modal.ts:27 (hiddenBy)                      |     – |     0 | medium   |
| D28 | German Mac Option+L cannot match an Alt+L binding                                                                                      | packages/gestures/src/ui/keyLetter.ts:32 (chordKey)                                               |     1 |     1 | medium   |
| D29 | A closed native dialog can expose a modal's keyboard events to page shortcuts                                                          | packages/gestures/src/ui/modal.ts:66 (isHidden)                                                   |     1 |     5 | medium   |
| D30 | A shared aria-hidden ancestor makes a modeless dialog count as modal                                                                   | packages/gestures/src/ui/modal.ts:44 (hiddenBy)                                                   |     1 |     1 | low      |
| D31 | NumberField keeps stepping after its initiating mouse button is released                                                               | packages/gestures/src/ui/pointerEnd.ts:23 (onPointerEnd)                                          |     1 |     4 | medium   |
| D32 | Native right-click drops the modifiers declared by ContextMenuSpec                                                                     | packages/gestures/src/ui/spec.ts:170 (ContextMenuSpec)                                            |     1 |     3 | medium   |
| D33 | An always-matching named phase can change the winning binding                                                                          | packages/gestures/src/ui/specificity.ts:83 (phaseRank)                                            |     1 |     4 | medium   |
| D34 | Capturing canvas shortcuts can take arrow navigation from focused tabs                                                                 | packages/gestures/src/ui/keyOwner.ts:109 (focusedControlOwnsKey)                                  |     1 |     2 | medium   |
| D35 | Slotted items can be found by delegation but omitted from the owned item list                                                          | packages/gestures/src/ui/ownElements.ts:22 (ownMatches)                                           |     1 |     3 | low      |
| D36 | A second device's press discards a pending native menu from the first device                                                           | packages/gestures/src/ui/nativeMenus.ts:57 (nativeMenus)                                          |     1 |     5 | low      |
| D37 | A target predicate written as a method loses its receiver when matchTarget calls it                                                    | packages/gestures/src/ui/matchTarget.ts:102 (matchTarget)                                         |     2 |     1 | low      |
| D38 | Capitalized input types lose activation-key ownership in XHTML documents                                                               | packages/gestures/src/ui/keyOwner.ts:64 (activatesFocusedControl)                                 |     2 |     1 | low      |
| D39 | Greek final sigma and capital sigma fail a case-insensitive key binding match                                                          | packages/gestures/src/ui/match.ts:73 (matchKey)                                                   |     2 |     2 | low      |
| D40 | AltGr type-ahead on a focused native select can trigger a canvas binding                                                               | packages/gestures/src/ui/keyOwner.ts:91 (selectOwnsKey)                                           |     2 |     3 | medium   |
| D41 | A closed shadow root hides the modal ancestry of slotted controls, so they are not recognized as inside the modal                      | packages/gestures/src/ui/modal.ts:91 (inModalOver)                                                |     2 |     2 | low      |
| D42 | A recovered (missed) release is recorded as a real release that will produce a native context menu                                     | packages/gestures/src/ui/nativeMenus.ts:62 (nativeMenus)                                          |     2 |     1 | low      |
| D43 | PasteSpec accepts required modifiers that the paste channel cannot supply, so such a binding never matches                             | packages/gestures/src/ui/spec.ts:304 (PasteSpec)                                                  |     2 |     1 | medium   |
| D44 | A pointer press dispatched on a foreign document has its end listeners attached to the wrong document                                  | packages/gestures/src/ui/pointerEnd.ts:13 (onPointerEnd)                                          |     2 |     2 | low      |
| D45 | The physical-key option (KeySpec.code) promises a modifier-independent match that it does not provide                                  | packages/gestures/src/ui/spec.ts:100 (KeySpec.code)                                               |     3 |     1 | low      |
| D46 | A shifted non-ASCII digit-row symbol also fires the shortcut for the digit                                                             | packages/gestures/src/ui/keyLetter.ts:32 (chordKey)                                               |     4 |     1 | low      |
| D47 | Canvas shortcuts can take the arrow keys from a focused menu bar                                                                       | packages/gestures/src/ui/keyOwner.ts:113 (menuOwnsKeys)                                           |     4 |     1 | medium   |
| D48 | A focusable descendant of a summary loses its activation key                                                                           | packages/gestures/src/ui/keyOwner.ts:69 (activatesFocusedControl)                                 |     5 |     1 | low      |
