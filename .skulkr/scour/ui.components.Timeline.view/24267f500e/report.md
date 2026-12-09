# ui.components.Timeline.view: saturation

Repeated blind reviews of the area `ui.components.Timeline.view` (4 files, 625 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report ui.components.Timeline.view` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.1 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.29 |    $0.03 |     1.9 |
|   3 | codex  |       15 |  10 |       19 |  14 |   5 |       32.1 |   13.1 |    43.0% | $0.35 |    $0.03 |     2.4 |
|   4 | codex  |       10 |   2 |       21 |  11 |   7 |       27.5 |    6.5 |    22.7% | $0.24 |    $0.04 |     1.6 |
|   5 | codex  |        9 |   0 |       21 |   9 |   4 |       29.1 |    8.1 |    17.1% | $0.26 |    $0.05 |     1.7 |
|   6 | codex  |       13 |   3 |       24 |  10 |   5 |       32.3 |    8.3 |    14.9% | $0.28 |    $0.06 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| all sources | Chao2     |        44 |       34 |        6.0 |   31.7 |    23.1% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                   | where                                                                                                                                                      | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Pressing Escape during an active scrub can move the playhead after timeline edits are held.                              | packages/ui/src/components/Timeline/TimeRuler.tsx:69; packages/ui/src/components/Timeline/Timeline.tsx:151                                                 |     1 |     1 | low      |
| D2  | A dope drag can replace a different track after the track list is reordered.                                             | packages/ui/src/components/Timeline/Timeline.tsx:216 (bindLaneEdits)                                                                                       |     2 |     5 | high     |
| D3  | Deeply nested labels shift their tracks out of alignment with the ruler.                                                 | packages/ui/src/components/Timeline/Timeline.module.css:17 (.laneLabel)                                                                                    |     2 |     5 | medium   |
| D4  | Marks outside the visible zoom range remain keyboard tab stops.                                                          | packages/ui/src/components/Timeline/Timeline.tsx:125 (Timeline)                                                                                            |     2 |     3 | medium   |
| D5  | The Graph switch cannot change modes in the Graph and GraphBezier stories.                                               | packages/ui/src/components/Timeline/Timeline.stories.tsx:24 (Harness)                                                                                      |     2 |     4 | low      |
| D6  | Pressing the ruler on an infinite-duration timeline sends an invalid seek.                                               | packages/ui/src/components/Timeline/Timeline.tsx:148 (Timeline)                                                                                            |     2 |     1 | medium   |
| D7  | On a zero-duration timeline, the playhead and the key at time zero are misaligned.                                       | packages/ui/src/components/Timeline/Timeline.tsx:147 (Timeline)                                                                                            |     2 |     2 | low      |
| D8  | Pressing Delete on an inner timeline can delete a key on the outer timeline.                                             | packages/ui/src/components/Timeline/Timeline.tsx:115 (Timeline)                                                                                            |     2 |     4 | medium   |
| D9  | Expanded retimed tracks supply snap points at incorrect playback times.                                                  | packages/ui/src/components/Timeline/Timeline.tsx:290 (snapTimesOf)                                                                                         |     2 |     2 | medium   |
| D10 | Folding a nested row mid-drag leaves the last drag preview in caller state.                                              | packages/ui/src/components/Timeline/Timeline.tsx:161 (Timeline)                                                                                            |     3 |     4 | medium   |
| D11 | The lane press guard leaves window listeners registered after unmount.                                                   | packages/ui/src/components/Timeline/Timeline.tsx:157 (Timeline)                                                                                            |     3 |     2 | medium   |
| D12 | The fixed-height story frame fails to constrain the timeline.                                                            | packages/ui/src/components/Timeline/Timeline.stories.module.css:3 (.frame)                                                                                 |     3 |     4 | medium   |
| D13 | The lane clips the outer half of right-edge key marks and their focus rings.                                             | packages/ui/src/components/Timeline/Timeline.module.css:182 (.lanes)                                                                                       |     3 |     1 | low      |
| D14 | Losing window focus during a drag can leave keyboard edits blocked.                                                      | packages/ui/src/components/Timeline/Timeline.tsx:132 (Timeline)                                                                                            |     3 |     1 | medium   |
| D15 | Dragging a key back to its original time can reorder equal-time entries in the preview.                                  | packages/ui/src/components/Timeline/Timeline.tsx:221 (bindLaneEdits)                                                                                       |     3 |     1 | low      |
| D16 | A press that starts while the ruler is held can begin scrubbing after the hold lifts.                                    | packages/ui/src/components/Timeline/Timeline.tsx:151 (Timeline)                                                                                            |     3 |     2 | low      |
| D17 | An unlimited playback duration produces an unusable default time window.                                                 | packages/ui/src/components/Timeline/Timeline.tsx:82 (Timeline)                                                                                             |     3 |     2 | medium   |
| D18 | Graph value labels can be clipped in a right-to-left timeline.                                                           | packages/ui/src/components/Timeline/Timeline.module.css:123 (.lane[data-graph='true'] .laneLabel)                                                          |     3 |     4 | medium   |
| D19 | A pen eraser can start a drag without activating the keyboard edit guard.                                                | packages/ui/src/components/Timeline/Timeline.tsx:157 (Timeline)                                                                                            |     3 |     1 | low      |
| D20 | Changing the playhead in the story controls leaves the displayed playhead at its previous position.                      | packages/ui/src/components/Timeline/Timeline.stories.tsx:18 (Harness)                                                                                      |     4 |     1 | low      |
| D21 | Applying a hold during a graph drag leaves the preview committed in caller state.                                        | packages/ui/src/components/Timeline/Timeline.tsx:170 (Timeline)                                                                                            |     4 |     3 | medium   |
| D22 | Marks outside the visible zoom range can still receive pointer presses in the label gutter.                              | packages/ui/src/components/Timeline/Timeline.module.css:49 (.laneTrack)                                                                                    |     6 |     1 | low      |
| D23 | A dope drag discards other changes to the track it edits.                                                                | packages/ui/src/components/Timeline/Timeline.tsx:215 (bindLaneEdits)                                                                                       |     6 |     1 | medium   |
| D24 | A zero-valued label bypasses the Timeline label wrapper.                                                                 | packages/ui/src/components/Timeline/Timeline.tsx:135 (Timeline)                                                                                            |     6 |     1 | low      |
| D25 | A graph lane's value-axis labels are clipped away by the lane track's overflow: clip                                     | packages/ui/src/components/Timeline/Timeline.module.css:47 (.laneTrack)                                                                                    |     – |     0 | medium   |
| D26 | Pressing Delete while a segment or disclosure has focus deletes the selected key on a different row                      | packages/ui/src/components/Timeline/Timeline.tsx:118 (onRootKeyDown)                                                                                       |     – |     0 | low      |
| D27 | A dope-sheet drag echoed through onInput commits against the previewed tracks, so crossing a neighbor moves the neighbor | packages/ui/src/components/Timeline/Timeline.tsx:216 (bindLaneEdits, onKeyChange / onKeyInput)                                                             |     – |     0 | high     |
| D28 | An echoed dope-sheet drag never fires onChange                                                                           | packages/ui/src/components/Timeline/Timeline.tsx:219 (bindLaneEdits, onKeyChange)                                                                          |     – |     0 | high     |
| D29 | Canceling an echoed dope-sheet drag reverts to the last preview instead of the drag's starting position                  | packages/ui/src/components/Timeline/Timeline.tsx:212 (bindLaneEdits, onKeyRevert)                                                                          |     – |     0 | high     |
| D30 | A graph-mode key drag never sets the preview, so the inspector shows the neighbor key while the dragged key is past it   | packages/ui/src/components/Timeline/Timeline.tsx:225 (bindLaneEdits, onKeysInput)                                                                          |     – |     0 | medium   |
| D31 | Escape pressed anywhere in the timeline, including the inspector and transport, drops the selected segment               | packages/ui/src/components/Timeline/Timeline.tsx:105 (onRootKeyDown)                                                                                       |     – |     0 | low      |
| D32 | A dope-sheet key drag commits against the tracks captured at press, so any edit that landed during the drag is undone    | packages/ui/src/components/Timeline/Timeline.tsx:236 (bindLaneEdits, onKeyChange), packages/ui/src/components/Timeline/useKeyDrag.ts:70 (onKeyPointerDown) |     – |     0 | medium   |
| D33 | The ruler swallows the page's wheel and does nothing when window is controlled without onWindowChange                    | packages/ui/src/components/Timeline/Timeline.tsx:158 (Timeline → TimeRuler onWindowChange)                                                                 |     – |     0 | low      |
| D34 | The ruler keeps its ew-resize scrub cursor while the timeline is read-only or disabled, though nothing scrubs            | packages/ui/src/components/Timeline/Timeline.module.css:5 (.ruler)                                                                                         |     – |     0 | low      |
