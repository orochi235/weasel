# apps.guide-stoat.src.steps.part3_1: saturation

Repeated blind reviews of the area `apps.guide-stoat.src.steps.part3_1` (21 files, 1418 lines) at the frozen commit
`2fdcc29f02`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.35, or 40 occasions have run.
Stopped: the next defect would cost about $0.42, over the limit of $0.35 (4× the $0.09 going rate). The next defect should cost about $0.42. `skulkr scour report apps.guide-stoat.src.steps.part3_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        6 |   6 |        6 |   6 |   0 |          – |      – |        – | $0.69 |    $0.11 |     4.1 |
|   2 | codex  |        6 |   4 |       10 |   8 |   2 |       18.0 |    8.0 |    44.4% | $0.72 |    $0.14 |     3.5 |
|   3 | codex  |        9 |   6 |       16 |  11 |   5 |       24.1 |    8.1 |    36.0% | $0.76 |    $0.14 |     4.3 |
|   4 | codex  |        9 |   4 |       20 |  12 |   6 |       29.0 |    9.0 |    30.0% | $0.78 |    $0.15 |     3.9 |
|   5 | codex  |        4 |   1 |       21 |  11 |   7 |       27.9 |    6.9 |    24.5% | $0.74 |    $0.18 |     3.6 |
|   6 | codex  |        7 |   0 |       21 |   9 |   6 |       26.6 |    5.6 |    17.3% | $0.66 |    $0.21 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |        11 |       31 |       43.8 |   12.8 |    22.2% |       – |
| all sources | Chao2     |        11 |       31 |        6.0 |   12.8 |    22.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                    | where                                                                      | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------|----------------------------------------------------------------------------|------:|------:|----------|
| D1  | A second touch can erase the first box's drag                                             | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:39 (BoxHandle)    |     – |     0 | medium   |
| D2  | Hidden boxes still intercept canvas drags                                                 | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:91 (BoxHandles)   |     – |     0 | medium   |
| D3  | A positive horizontal gap can pick a stub longer than the gap                             | apps/guide-stoat/src/steps/33-routing-lab/route.ts:98 (route)              |     – |     0 | medium   |
| D4  | Auto stub values can exceed the range a reader can pin                                    | apps/guide-stoat/src/steps/33-routing-lab/config.ts:19 (routingConfig)     |     – |     0 | low      |
| D5  | Returning a setting to Auto can leave its quote blank                                     | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:86 (BoxHandles)   |     – |     0 | medium   |
| D6  | Clicking a box handle does not focus it for arrow-key movement                            | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:38 (BoxHandle)    |     – |     0 | low      |
| D7  | An elbow pinned away from an aligned destination doubles back through its source          | apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)             |     – |     0 | medium   |
| D8  | Arrow keys settle an in-flight pointer drag and their movement can be lost                | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:65 (BoxHandle)    |     – |     0 | low      |
| D9  | Path readout reports group-local coordinates as world coordinates                         | apps/guide-stoat/src/steps/24-paths/PathReadout.tsx:26 (PathReadout)       |     – |     0 | medium   |
| D10 | An oversized pinned stub makes an elbow enter the destination through its body            | apps/guide-stoat/src/steps/33-routing-lab/route.ts:110 (route)             |     – |     0 | medium   |
| D11 | The minimum sidebar width clips the overview canvas                                       | apps/guide-stoat/src/steps/22-editing/prefs.ts:9 (SIDE)                    |     – |     0 | medium   |
| D12 | History rows offer jumps that the scene refuses during mode editing                       | apps/guide-stoat/src/steps/29-modes/HistoryPanel.tsx:16 (HistoryPanel)     |     – |     0 | low      |
| D13 | Drawing an open path increments the Connectors count                                      | apps/guide-stoat/src/steps/29-modes/Modes.tsx:92 (ModesEditor)             |     – |     0 | medium   |
| D14 | Short viewports collapse the history list                                                 | apps/guide-stoat/src/steps/29-modes/Modes.css:22 (.modes-history)          |     – |     0 | medium   |
| D15 | The Allows readout omits navigation in Connect and Path Edit                              | apps/guide-stoat/src/steps/29-modes/ModeReadout.tsx:15 (allowsText)        |     – |     0 | low      |
| D16 | A selected group can enter Path Edit without a path                                       | apps/guide-stoat/src/steps/29-modes/modeDefs.ts:41 (entryTargetFor)        |     – |     0 | medium   |
| D17 | Start’s color control reports blue for a gradient or an absent box                        | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:233 (StoatEditor)          |     – |     0 | low      |
| D18 | Add box advertises availability on a locked layer                                         | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:173 (StoatEditor)          |     – |     0 | medium   |
| D19 | Canceling a color drag discards the redo branch                                           | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:234 (StoatEditor)          |     – |     0 | medium   |
| D20 | Resizing through the Overview bypasses Stoat's minimum box size                           | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:293 (StoatEditor)          |     – |     0 | medium   |
| D21 | Hiding the rulers removes existing guides from drawing and snapping                       | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:157 (StoatEditor)          |     – |     0 | low      |
| D22 | A non-box hit can veto a connection to a box beneath it                                   | apps/guide-stoat/src/steps/22-editing/connect.ts:50 (connectAction)        |     – |     0 | low      |
| D23 | Modifier-clicking a connection handle leaves its claimed press without a binding          | apps/guide-stoat/src/steps/22-editing/connect.ts:108 (connectContribution) |     – |     0 | low      |
| D24 | A covered box center can redirect a connection to the box in front                        | apps/guide-stoat/src/steps/22-editing/connect.ts:67 (connectAction)        |     1 |     2 | medium   |
| D25 | A constrained connector preview can commit at a different angle                           | apps/guide-stoat/src/steps/22-editing/connect.ts:89 (connectAction)        |     1 |     3 | medium   |
| D26 | Moving the routing lab's viewport during a box drag displaces the box from the pointer    | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:58 (BoxHandle)    |     1 |     4 | medium   |
| D27 | A lever edit can split a box drag into multiple undo steps                                | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:67 (BoxHandle)    |     1 |     2 | medium   |
| D28 | A connection can still start from a box hidden or locked during the drag                  | apps/guide-stoat/src/steps/22-editing/connect.ts:62 (connectAction)        |     1 |     3 | medium   |
| D29 | The Style panel can show Mixed for two identical solid fills                              | apps/guide-stoat/src/steps/22-editing/StylePanel.tsx:23 (PaintRow)         |     1 |     1 | low      |
| D30 | Connect mode records an invisible connector between coincident ports                      | apps/guide-stoat/src/steps/29-modes/connect.ts:33 (connectAction)          |     2 |     4 | low      |
| D31 | The path readout can say Closed while another selected path has its anchors open          | apps/guide-stoat/src/steps/24-paths/PathReadout.tsx:24 (PathReadout)       |     2 |     2 | low      |
| D32 | Connect mode draws and accepts ports on hidden shapes                                     | apps/guide-stoat/src/steps/29-modes/ports.ts:30 (shapesOf)                 |     2 |     2 | medium   |
| D33 | Routing box drags move the wrong distance in a scaled lab embed                           | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:58 (BoxHandle)    |     2 |     1 | low      |
| D34 | The overview omits the document's ruler guides and their snap targets                     | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:290 (StoatEditor)          |     3 |     1 | medium   |
| D35 | Changing the selection during a style edit leaves its preview and commit on the old boxes | apps/guide-stoat/src/steps/22-editing/StylePanel.tsx:52 (StylePanel)       |     3 |     1 | medium   |
| D36 | Shift has no constraining effect on the connection drag                                   | apps/guide-stoat/src/steps/22-editing/connect.ts:65 (connectAction.start)  |     3 |     3 | medium   |
| D37 | A guide just outside a box can swallow a drop inside the box                              | apps/guide-stoat/src/steps/22-editing/connect.ts:87 (connectAction.start)  |     3 |     1 | medium   |
| D38 | Canceling a routing lab box drag discards the previous Redo                               | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:67 (BoxHandle)    |     3 |     2 | medium   |
| D39 | Undo during a box drag can be overwritten by releasing the same drag                      | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:74 (BoxHandle)    |     3 |     3 | medium   |
| D40 | Resizing Start leaves its label off center                                                | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:92 (label)                 |     4 |     2 | medium   |
| D41 | A connection can snap to a box that the drop cannot reach                                 | apps/guide-stoat/src/steps/22-editing/connect.ts:65 (connectAction)        |     4 |     1 | medium   |
| D42 | Canceling a routing drag can put the canceled movement into Undo history                  | apps/guide-stoat/src/steps/33-routing-lab/BoxHandles.tsx:81 (BoxHandle)    |     4 |     1 | medium   |
| D43 | Opening Stoat in a narrow frame can fit the page to the pre-stack width                   | apps/guide-stoat/src/steps/22-editing/Stoat.tsx:189 (StoatEditor)          |     4 |     1 | low      |
| D44 | The panel-width preference accepts widths the sidebar can never use                       | apps/guide-stoat/src/steps/22-editing/prefs.ts:25 (STOAT_PREFS)            |     5 |     1 | low      |
