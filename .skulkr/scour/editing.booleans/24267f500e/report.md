# editing.booleans: saturation

Repeated blind reviews of the area `editing.booleans` (28 files, 1541 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.14. `skulkr ledger report editing.booleans` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   1 |        2 |   2 |   0 |          – |      – |        – | $0.14 |    $0.07 |     0.2 |
|   2 | codex  |        8 |   8 |       10 |  10 |   0 |       32.5 |   22.5 |    81.8% | $0.37 |    $0.05 |     1.7 |
|   3 | codex  |        7 |   1 |       11 |   5 |   6 |       12.4 |    1.4 |    13.4% | $0.39 |    $0.08 |     1.6 |
|   4 | codex  |       10 |   5 |       16 |   8 |   5 |       20.8 |    4.8 |    20.9% | $0.47 |    $0.09 |     2.3 |
|   5 | codex  |        9 |   5 |       21 |  12 |   5 |       32.5 |   11.5 |    27.6% | $0.39 |    $0.08 |     1.6 |
|   6 | codex  |        7 |   1 |       22 |  10 |   6 |       28.9 |    6.9 |    18.8% | $0.34 |    $0.10 |     1.3 |
|   7 | codex  |       10 |   9 |       31 |  19 |   6 |       56.8 |   25.8 |    32.4% | $0.58 |    $0.09 |     3.8 |
|   8 | codex  |        8 |   1 |       32 |  14 |  12 |       39.1 |    7.1 |    18.4% | $0.48 |    $0.10 |     3.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |       11 |       11.6 |    0.6 |     4.9% |       – |
| all sources | Chao2     |         9 |       32 |        8.0 |    5.8 |    16.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                        | where                                                                                          | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Deferred-insert clipboard fallback stores parent-relative created nodes in place of world-space snapshot records, so the next paste places items relative to the wrong origin | packages/editing/src/clipboard/clipboardOps.ts:77                                              |     1 |     1 | medium   |
| D2  | Custom initial fill/stroke only reaches the active-paints reader, so shape tools use their own defaults and the first shape disagrees with the shown swatch                   | packages/editing/src/activePaints/activePaints.ts:99                                           |     1 |     1 | low      |
| D3  | Explicitly null initialFill/initialStroke (no paint) is replaced by the default white paint because the fallback uses nullish coalescing                                      | apps/draw/src/tools/colorContext/ColorContextProvider.tsx:104                                  |     – |     0 | low      |
| D4  | Pressing `/` twice sets the fill to white instead of restoring the fill it had before the first toggle                                                                        | apps/draw/src/tools/colorContext/ColorContextProvider.tsx:167 (toggleNone)                     |     – |     0 | medium   |
| D5  | swap/reset write fill and stroke as two separate store sets, so subscribers see a half-applied state in between                                                               | apps/draw/src/tools/colorContext/ColorContextProvider.tsx:117 (setPaints)                      |     – |     0 | low      |
| D6  | setFill, setStroke and setFocused store paints without the `spelled` normalization the other setters apply                                                                    | apps/draw/src/tools/colorContext/ColorContextProvider.tsx:122 (setFill, setStroke, setFocused) |     – |     0 | low      |
| D7  | Merge treats equal fills as different when their properties were assigned in a different order, so it keeps them separate                                                     | packages/editing/src/booleans/booleans.ts:176 (planBooleanOp)                                  |     2 |     5 | medium   |
| D8  | Short pencil strokes are closed on commit                                                                                                                                     | packages/editing/src/deps/insert.ts:131 (kitData)                                              |     2 |     4 | medium   |
| D9  | A provider rerender can discard the paint saved by the none toggle                                                                                                            | packages/editing/src/activePaints/ActivePaintsProvider.tsx:34 (ActivePaintsProvider)           |     2 |     3 | medium   |
| D10 | A none toggle after an explicit reset can resurrect the paint saved before the reset                                                                                          | packages/editing/src/activePaints/activePaints.ts:144 (toggleNone)                             |     2 |     3 | medium   |
| D11 | Stroked Boolean modes can drop operands whose only visible ink is markers                                                                                                     | packages/editing/src/booleans/operands.ts:52 (inkOf)                                           |     2 |     5 | medium   |
| D12 | Custom Boolean commit records the selection from operand capture for undo instead of the selection at commit                                                                  | packages/editing/src/booleans/custom.ts:67 (commitBooleanPieces)                               |     2 |     2 | medium   |
| D13 | SVG clipboard extraction repeatedly scans the remaining payload                                                                                                               | packages/editing/src/clipboard/wireFormat.ts:80 (extractWeaselClipboardFromSvg)                |     2 |     1 | low      |
| D14 | A rejected paste can discard the world-space form of the clipboard needed for a retry                                                                                         | packages/editing/src/clipboard/clipboardOps.ts:72 (useClipboardOps)                            |     2 |     2 | medium   |
| D15 | Rapid cascaded pastes can treat a page-local pose as a world pose                                                                                                             | packages/editing/src/clipboard/clipboardOps.ts:71 (useClipboardOps)                            |     3 |     3 | medium   |
| D16 | Rendering the provider seeds an external store before React commits it                                                                                                        | packages/editing/src/activePaints/ActivePaintsProvider.tsx:39 (ActivePaintsProvider)           |     4 |     2 | medium   |
| D17 | A stroke-only closed shape with no surviving ribbon contributes its whole interior to a Boolean operation                                                                     | packages/editing/src/booleans/operands.ts:55 (inkOf)                                           |     4 |     1 | medium   |
| D18 | A saved Boolean plan can overwrite later edits to its inputs when committed                                                                                                   | packages/editing/src/booleans/custom.ts:57 (commitBooleanPieces)                               |     4 |     2 | medium   |
| D19 | The Boolean adapter type permits a commit with no mutation implementation                                                                                                     | packages/editing/src/booleans/booleans.ts:86 (BooleansAdapter)                                 |     4 |     2 | medium   |
| D20 | An older copy can retry its OS clipboard write after a newer copy                                                                                                             | packages/editing/src/clipboard/osClipboard.ts:55 (writeOsClipboard)                            |     4 |     1 | medium   |
| D21 | With strokes included, a path with no paint at all still contributes its area to a Boolean operation and cuts visible shapes                                                  | packages/editing/src/booleans/operands.ts:52 (inkOf)                                           |     5 |     1 | medium   |
| D22 | ClipboardItem flavors that already carry the prefix get prefixed a second time                                                                                                | packages/editing/src/clipboard/osClipboard.ts:35 (writeOsClipboard)                            |     5 |     1 | low      |
| D23 | Clipboard sniffing rejects wire JSON that the parser accepts                                                                                                                  | packages/editing/src/clipboard/wireFormat.ts:32 (sniffWeaselClipboardText)                     |     5 |     1 | low      |
| D24 | Insertions that are declined still advance the palette                                                                                                                        | packages/editing/src/deps/insert.ts:210 (make)                                                 |     5 |     2 | low      |
| D25 | A deferred clipboard snapshot can replace the copied geometry with edits made after the copy                                                                                  | packages/editing/src/clipboard/clipboardOps.ts:107 (flushedSnapshot)                           |     5 |     1 | medium   |
| D26 | Repeated paste can lose items that were temporarily omitted from an earlier paste                                                                                             | packages/editing/src/clipboard/clipboardOps.ts:84 (useClipboardOps)                            |     6 |     1 | medium   |
| D27 | The none toggle can restore an obsolete paint after external tool-option edits                                                                                                | packages/editing/src/activePaints/activePaints.ts:195 (createActivePaints)                     |     7 |     2 | medium   |
| D28 | Saved Boolean operands accept a source paint change in the default mode                                                                                                       | packages/editing/src/booleans/custom.ts:83 (commitBooleanPieces)                               |     7 |     2 | medium   |
| D29 | A paste that creates nothing can skip the omission callback                                                                                                                   | packages/editing/src/clipboard/materializePaste.ts:50 (materializePaste)                       |     7 |     1 | low      |
| D30 | Polygon and star inserts disappear when carried across parallax planes                                                                                                        | packages/editing/src/deps/insert.ts:134 (kitData)                                              |     7 |     2 | medium   |
| D31 | Swapping the paint store and defaults together seeds the old colors                                                                                                           | packages/editing/src/activePaints/ActivePaintsProvider.tsx:45 (ActivePaintsProvider)           |     7 |     1 | low      |
| D32 | Merge combines separate bounds-relative gradients into one gradient                                                                                                           | packages/editing/src/booleans/booleans.ts:181 (planBooleanOp)                                  |     7 |     1 | medium   |
| D33 | A refused clipboard paste advances the cascade and reports new IDs                                                                                                            | packages/editing/src/clipboard/clipboardOps.ts:102 (useClipboardOps)                           |     7 |     2 | medium   |
| D34 | A refused Boolean batch reports an applied result                                                                                                                             | packages/editing/src/booleans/commit.ts:71 (commitPieces)                                      |     7 |     2 | medium   |
| D35 | Clipboard serialization changes can split the cascade for the same copy                                                                                                       | packages/editing/src/clipboard/clipboardOps.ts:83 (useClipboardOps)                            |     7 |     2 | low      |
| D36 | Paste omission callback can invalidate the selection snapshot used for undo                                                                                                   | packages/editing/src/clipboard/materializePaste.ts:50 (materializePaste)                       |     8 |     1 | low      |
