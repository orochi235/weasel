# ui.components.Along.textRuns: saturation

Repeated blind reviews of the area `ui.components.Along.textRuns` (13 files, 1361 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D39 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.14. `skulkr scour report ui.components.Along.textRuns` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       21 |  21 |       22 |  22 |   0 |      137.5 |  115.5 |    91.3% | $0.32 |    $0.02 |     2.8 |
|   3 | codex  |       20 |   4 |       26 |  12 |  14 |       29.4 |    3.4 |    13.8% | $0.27 |    $0.02 |     2.3 |
|   4 | codex  |       17 |   3 |       29 |  11 |   8 |       34.7 |    5.7 |    13.0% | $0.28 |    $0.03 |     2.2 |
|   5 | codex  |       17 |   3 |       32 |  14 |   3 |       58.1 |   26.1 |    17.1% | $0.32 |    $0.04 |     2.5 |
|   6 | codex  |       11 |  11 |       43 |  25 |   3 |      129.8 |   86.8 |    28.1% | $0.36 |    $0.04 |     1.7 |
|   7 | codex  |       10 |   5 |       48 |  25 |   8 |       81.5 |   33.5 |    23.8% | $0.34 |    $0.04 |     1.7 |
|   8 | codex  |       12 |   8 |       56 |  30 |  10 |       95.4 |   39.4 |    25.6% | $0.36 |    $0.04 |     1.6 |
|   9 | codex  |        6 |   1 |       57 |  29 |   9 |       98.5 |   41.5 |    23.8% | $0.35 |    $0.05 |     1.1 |
|  10 | codex  |       13 |   5 |       62 |  30 |  11 |       98.8 |   36.8 |    21.8% | $0.39 |    $0.05 |     1.6 |
|  11 | codex  |        8 |   3 |       65 |  33 |   9 |      120.0 |   55.0 |    23.2% | $0.39 |    $0.05 |     1.9 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       33 |       58.1 |   25.1 |    27.7% |       – |
| all sources | Chao2     |        12 |       65 |       11.0 |   55.5 |    23.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                          | where                                                                               | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Along-track item measurements lose fractional widths, which can shift control placement and change whether scrolling is needed. | packages/ui/src/components/Along/useItemLengths.ts:41                               |     1 |     1 | low      |
| D2  | Pointer moves from different targets or pointers are merged in the trace.                                                       | packages/ui/src/components/Along/lab/useEventLog.ts:73 (useEventLog)                |     2 |     4 | low      |
| D3  | The event log leaves pending claim checks after teardown.                                                                       | packages/ui/src/components/Along/lab/useEventLog.ts:82 (useEventLog)                |     2 |     2 | low      |
| D4  | The lab lists controls that Tab skips.                                                                                          | packages/ui/src/components/Along/lab/useEventLog.ts:102 (tabOrder)                  |     2 |     4 | low      |
| D5  | Fractional station counts leave the final station short of the endpoint.                                                        | packages/ui/src/components/Along/lab/trackGeometry.ts:103 (measureTrack)            |     2 |     3 | low      |
| D6  | Nested curved rows draw their labels twice.                                                                                     | packages/ui/src/components/Along/runText.ts:72 (bendText)                           |     2 |     4 | medium   |
| D7  | A wrapped label is redrawn as one line.                                                                                         | packages/ui/src/components/Along/runText.ts:75 (bendText)                           |     2 |     4 | medium   |
| D8  | Curved text keeps stale geometry after child-only style changes.                                                                | packages/ui/src/components/Along/runText.ts:49 (useRunText)                         |     2 |     4 | medium   |
| D9  | Curved text can point backward on a tightly curved track.                                                                       | packages/ui/src/components/Along/runText.ts:182 (lay)                               |     2 |     1 | low      |
| D10 | A replaced slot stops reporting height-only resizes.                                                                            | packages/ui/src/components/Along/runSlots.ts:139 (useRunSlotHost)                   |     2 |     1 | medium   |
| D11 | Padding and border changes can leave measured item widths stale.                                                                | packages/ui/src/components/Along/useItemLengths.ts:27 (rewatch)                     |     2 |     4 | medium   |
| D12 | An ancestor direction change leaves a memoized curved row in its old order.                                                     | packages/ui/src/components/Along/useRowRun.ts:10 (useInlineDirection)               |     2 |     4 | medium   |
| D13 | A partially overhanging slot can report the wrong inside edge.                                                                  | packages/ui/src/components/Along/runBend.ts:19 (insideOf)                           |     2 |     4 | medium   |
| D14 | Cancelling a row drag leaves explicit pointer capture held.                                                                     | packages/ui/src/components/Along/useRunScroll.ts:139 (useRunScroll)                 |     2 |     4 | medium   |
| D15 | Horizontal trackpad scrolling loses its direction when there is vertical drift.                                                 | packages/ui/src/components/Along/useRunScroll.ts:107 (useRunScroll)                 |     2 |     2 | medium   |
| D16 | Pinch-to-zoom over an overflowing row can scroll the row and block browser zoom.                                                | packages/ui/src/components/Along/useRunScroll.ts:103 (useRunScroll)                 |     2 |     2 | medium   |
| D17 | A nested overflowing row can scroll both rows with one wheel event.                                                             | packages/ui/src/components/Along/useRunScroll.ts:103 (useRunScroll)                 |     2 |     3 | medium   |
| D18 | A nested scrolling row opens competing pointer sessions.                                                                        | packages/ui/src/components/Along/useRunScroll.ts:124 (useRunScroll)                 |     2 |     3 | medium   |
| D19 | An active drag jumps if the run reverses underneath it.                                                                         | packages/ui/src/components/Along/useRunScroll.ts:134 (useRunScroll)                 |     2 |     1 | medium   |
| D20 | The pointer band covers portions omitted from a sliced run.                                                                     | packages/ui/src/components/Along/useRunRow.tsx:106 (RunBand)                        |     2 |     1 | low      |
| D21 | A zero-length row can consume scrolling without moving any item.                                                                | packages/ui/src/components/Along/useRunRow.tsx:67 (useRunRow)                       |     2 |     3 | medium   |
| D22 | Percentage gaps are interpreted as pixel counts.                                                                                | packages/ui/src/components/Along/useItemLengths.ts:97 (useRunGap)                   |     2 |     3 | low      |
| D23 | The event log stays attached to the old element when its root is replaced.                                                      | packages/ui/src/components/Along/lab/useEventLog.ts:90 (useEventLog)                |     3 |     1 | low      |
| D24 | Dragging across an open arc's gap can jump by the entire track length.                                                          | packages/ui/src/components/Along/useRunScroll.ts:191 (positionAt)                   |     3 |     3 | medium   |
| D25 | Disabled Along tabs fail to fade as they scroll off the run.                                                                    | packages/ui/src/components/Along/runRow.module.css:16 (item)                        |     3 |     1 | medium   |
| D26 | Replacing a Bar's root can disable wheel scrolling.                                                                             | packages/ui/src/components/Along/useRunScroll.ts:118 (useRunScroll)                 |     3 |     1 | medium   |
| D27 | The whole-circle preset stacks two editing handles at the same point.                                                           | packages/ui/src/components/Along/lab/trackGeometry.ts:57 (handlesFor)               |     4 |     1 | low      |
| D28 | Nested controls in invisible overflow items can still receive pointer input.                                                    | packages/ui/src/components/Along/runRow.module.css:20 (.item[data-clipped='past'])  |     4 |     1 | medium   |
| D29 | Dragging along a closed SVG path loses continuity after enough laps.                                                            | packages/ui/src/components/Along/useRunScroll.ts:188 (positionAt)                   |     4 |     1 | low      |
| D30 | A zero-length run initially hides every positive-width item.                                                                    | packages/ui/src/components/Along/useRunRow.tsx:67 (useRunRow)                       |     5 |     1 | low      |
| D31 | Focus following a pending jump uses two different scroll offsets in its calculation.                                            | packages/ui/src/components/Along/useRunScroll.ts:162 (useRunScroll)                 |     5 |     1 | low      |
| D32 | The rule that hides a bent label can also hide its generated text.                                                              | packages/ui/src/components/Along/runText.module.css:3 (data-run-text-hides rule)    |     5 |     1 | low      |
| D33 | Slot ownership changes can leave the old host's layout in place.                                                                | packages/ui/src/components/Along/runSlots.ts:143 (useRunSlotHost)                   |     6 |     3 | low      |
| D34 | Bent labels lose CSS text transformations.                                                                                      | packages/ui/src/components/Along/runText.ts:274 (lay)                               |     6 |     2 | medium   |
| D35 | Bent text can stay detached after its parent replaces its children.                                                             | packages/ui/src/components/Along/runText.ts:105 (bendText)                          |     6 |     1 | low      |
| D36 | Curved text does not redraw when a label's layout changes without a DOM mutation.                                               | packages/ui/src/components/Along/runText.ts:57 (useRunText)                         |     6 |     4 | medium   |
| D37 | Bent glyph placement uses the run item's rotation for every descendant.                                                         | packages/ui/src/components/Along/runText.ts:113 (bendText)                          |     6 |     1 | medium   |
| D38 | A row can draw a nested row's text a second time.                                                                               | packages/ui/src/components/Along/runText.ts:94 (bendText)                           |     6 |     2 | medium   |
| D39 | A calculated percentage gap becomes zero on a curved row.                                                                       | packages/ui/src/components/Along/useItemLengths.ts:129 (gapPx)                      |     6 |     5 | medium   |
| D40 | A rotated row interprets horizontal wheel movement in its local direction.                                                      | packages/ui/src/components/Along/useRunScroll.ts:116 (useRunScroll)                 |     6 |     1 | medium   |
| D41 | A new slot can make focus reveal scroll to a different item.                                                                    | packages/ui/src/components/Along/useRunScroll.ts:135 (useRunScroll)                 |     6 |     1 | medium   |
| D42 | A retained row loses text observation when its root is replaced.                                                                | packages/ui/src/components/Along/runText.ts:72 (useRunText)                         |     6 |     4 | medium   |
| D43 | Centered arc overflow reports the inside of a bend the item never follows.                                                      | packages/ui/src/components/Along/runBend.ts:23 (insideOf)                           |     6 |     3 | medium   |
| D44 | CSS direction changes leave the run reading in the old direction                                                                | packages/ui/src/components/Along/useRowRun.ts:34 (dirChangesIn)                     |     7 |     4 | medium   |
| D45 | A small overflow can collapse an end item's spacing                                                                             | packages/ui/src/components/Along/useRunRow.tsx:78 (useRunRow)                       |     7 |     2 | low      |
| D46 | Tangent-extended labels are redrawn back on the curve                                                                           | packages/ui/src/components/Along/runText.ts:254 (lay)                               |     7 |     4 | medium   |
| D47 | A selected label keeps its normal glyph color                                                                                   | packages/ui/src/components/Along/runText.ts:198 (make)                              |     7 |     1 | low      |
| D48 | Moving focus between descendants of a wide item scrolls it back and forth                                                       | packages/ui/src/components/Along/useRunScroll.ts:140 (reveal)                       |     7 |     3 | medium   |
| D49 | A curved label loses inherited text-fill colors.                                                                                | packages/ui/src/components/Along/runText.module.css:8 (descendant text-fill reset)  |     8 |     1 | low      |
| D50 | Curved labels discard significant spaces.                                                                                       | packages/ui/src/components/Along/runText.ts:157 (linesIn)                           |     8 |     2 | low      |
| D51 | The straight text's shadow can remain visible behind the curved copy.                                                           | packages/ui/src/components/Along/runText.ts:109 (bendText)                          |     8 |     1 | low      |
| D52 | Replacing a slot host's root leaves independent slot mutations unwatched.                                                       | packages/ui/src/components/Along/runSlots.ts:138 (useRunSlotHost)                   |     8 |     1 | medium   |
| D53 | Replacing the run root loses gap updates from the new root.                                                                     | packages/ui/src/components/Along/useItemLengths.ts:111 (useRunGap)                  |     8 |     2 | medium   |
| D54 | A touch drag's dead zone persists after reversing at the scroll limit.                                                          | packages/ui/src/components/Along/useRunScroll.ts:191 (scrollDrag)                   |     8 |     2 | medium   |
| D55 | A drag can jump on a near-complete arc when it reaches the other endpoint.                                                      | packages/ui/src/components/Along/useRunScroll.ts:246 (positionAt)                   |     8 |     1 | medium   |
| D56 | A nested non-scrolling item can suppress touch panning outside the scroll band.                                                 | packages/ui/src/components/Along/runRow.module.css:59 (scrolling touch-action rule) |     8 |     1 | low      |
| D57 | A scroll drag stays captured after the row stops overflowing.                                                                   | packages/ui/src/components/Along/useRunScroll.ts:193 (scrollDrag)                   |     9 |     1 | medium   |
| D58 | Ellipsized labels are copied in full onto the curve and can paint over their neighbors.                                         | packages/ui/src/components/Along/runText.ts:140 (linesIn)                           |    10 |     1 | medium   |
| D59 | A text node's SVG can be positioned against an ancestor outside its angled item frame, misplacing the curved text.              | packages/ui/src/components/Along/runText.ts:263 (lay)                               |    10 |     1 | low      |
| D60 | Curved copies can lose the styling that made the original labels legible.                                                       | packages/ui/src/components/Along/runText.ts:230 (sheetFor)                          |    10 |     1 | medium   |
| D61 | Inserting the curved text copies changes which selectors match the existing label, altering its styling.                        | packages/ui/src/components/Along/runText.ts:198 (make)                              |    10 |     1 | medium   |
| D62 | Text at a point where the track crosses itself can bend along the other branch.                                                 | packages/ui/src/components/Along/runText.ts:253 (lay)                               |    10 |     1 | medium   |
| D63 | A drag that reaches an in-flight wheel target can leave the glide running.                                                      | packages/ui/src/components/Along/useRunScroll.ts:98 (scrollTo)                      |    11 |     1 | low      |
| D64 | Tab rules bridge the gaps between disconnected path segments.                                                                   | packages/ui/src/components/Along/runBend.ts:30 (runStretchD)                        |    11 |     1 | medium   |
| D65 | A label's explicit text fill can defeat the hiding rule and leave both the straight and curved copies visible.                  | packages/ui/src/components/Along/runText.module.css:2 ([data-run-text-hides])       |    11 |     1 | medium   |
