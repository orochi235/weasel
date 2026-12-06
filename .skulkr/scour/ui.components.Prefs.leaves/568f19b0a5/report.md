# ui.components.Prefs.leaves: saturation

Repeated blind reviews of the area `ui.components.Prefs.leaves` (39 files, 2775 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.10. `skulkr scour report ui.components.Prefs.leaves` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.21 |    $0.21 |     0.2 |
|   2 | claude |        5 |   4 |        5 |   4 |   1 |        6.5 |    1.5 |    44.4% | $1.26 |    $0.30 |     2.1 |
|   3 | claude |        3 |   2 |        7 |   5 |   2 |       11.2 |    4.2 |    39.7% | $0.75 |    $0.32 |     2.1 |
|   4 | claude |        3 |   0 |        7 |   4 |   1 |        9.3 |    2.3 |    28.6% | $0.65 |    $0.41 |     2.3 |
|   5 | claude |        4 |   1 |        8 |   5 |   0 |       16.0 |    8.0 |    27.8% | $0.67 |    $0.44 |     1.9 |
|   6 | claude |        2 |   0 |        8 |   5 |   0 |       16.3 |    8.3 |    25.3% | $0.63 |    $0.52 |     1.9 |
|   7 | claude |        4 |   0 |        8 |   3 |   2 |        9.9 |    1.9 |    11.2% | $0.68 |    $0.61 |     2.0 |
|   8 | codex  |        1 |   1 |        9 |   4 |   2 |       12.5 |    3.5 |    15.2% | $0.02 |    $0.54 |     0.1 |
|   9 | codex  |       19 |  18 |       27 |  21 |   3 |       92.3 |   65.3 |    48.3% | $0.47 |    $0.20 |     3.7 |
|  10 | codex  |       13 |   7 |       34 |  22 |   9 |       58.2 |   24.2 |    36.7% | $0.47 |    $0.17 |     2.9 |
|  11 | codex  |       20 |   6 |       40 |  20 |  11 |       56.5 |   16.5 |    24.0% | $0.51 |    $0.16 |     3.9 |
|  12 | codex  |       12 |   4 |       44 |  22 |  11 |       64.2 |   20.2 |    23.2% | $0.41 |    $0.15 |     2.1 |
|  13 | codex  |       19 |   1 |       45 |  18 |  11 |       58.6 |   13.6 |    15.4% | $0.45 |    $0.16 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       39 |       51.0 |   12.0 |    16.4% |       – |
| all sources    | Chao2     |        13 |       45 |       13.0 |   74.0 |    62.2% |       – |
| codex × claude | Chapman   |         – |       45 |      119.0 |   74.0 |        – |       2 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                                              | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A selection report the controlled parent ignores leaves the local-report marker set, so a later external selection skips scrolling the new row into view | packages/ui/src/components/Prefs/selection.ts:133                                                  |     1 |     2 |      3 | medium   |
| D2  | A union variant's drafted fields lose the drafts' cancel, so a canceled slider drag in a union leaves its drafts written                                 | packages/ui/src/components/Prefs/renderLeaf.tsx:121 (renderLeaf, union branch)                     |     2 |     0 |      6 | medium   |
| D3  | An entry's disabledAt ignores the entry's own disabled, so fields of a disabled object entry can stay enabled                                            | packages/ui/src/components/Prefs/entry.ts:48 (entryConditions)                                     |     2 |     0 |      2 | medium   |
| D4  | An entry's hidden ignores the conditions over the entry itself, unlike its disabled and active                                                           | packages/ui/src/components/Prefs/entry.ts:51 (entryConditions)                                     |     2 |     0 |      2 | low      |
| D5  | A row inside nested sticky sections is tested against the outermost section's title, not the one stuck over it                                           | packages/ui/src/components/Prefs/dropTarget.ts:107 (measure)                                       |     2 |     0 |      1 | low      |
| D6  | An offset typed into a mixed object field in a form erases the field                                                                                     | packages/ui/src/components/Prefs/objectFieldContext.ts:42 (objectFieldContext, update at own path) |     3 |     0 |      5 | medium   |
| D7  | A font field inside an object leaf never reads its own object's weight, slant or family                                                                  | packages/ui/src/components/Prefs/leafField.ts:27 (leafField)                                       |     3 |     2 |      1 | medium   |
| D8  | A --wzl-motion-fast of 0ms still animates drop reflows for 120 ms                                                                                        | packages/ui/src/components/Prefs/dropMotion.ts:94 (useDropMotion)                                  |     5 |     0 |      1 | low      |
| D9  | Horizontal preference drops can reverse before and after placement or miss fragment boundaries in right-to-left layouts.                                 | packages/ui/src/components/Prefs/dropTarget.ts:206, 140–146                                        |     8 |     1 |      0 | medium   |
| D10 | Drop targeting can return a mark from a form outside the supplied root                                                                                   | packages/ui/src/components/Prefs/dropTarget.ts:221 (prefDropTargetAt)                              |     9 |     3 |      0 | low      |
| D11 | Drop preview reorders numeric schema keys around the placeholder                                                                                         | packages/ui/src/components/Prefs/drop.ts:81 (withDrop)                                             |     9 |     3 |      0 | low      |
| D12 | A disabled map item still allows structural edits to every entry                                                                                         | packages/ui/src/components/Prefs/renderLeaf.tsx:105 (renderLeaf)                                   |     9 |     2 |      0 | medium   |
| D13 | Compound readouts still expose editing controls                                                                                                          | packages/ui/src/components/Prefs/renderLeaf.tsx:85 (renderLeaf)                                    |     9 |     4 |      0 | medium   |
| D14 | A renderer for a specific string-list entry is bypassed                                                                                                  | packages/ui/src/components/Prefs/renderLeaf.tsx:93 (renderLeaf)                                    |     9 |     5 |      0 | medium   |
| D15 | Renderer validation flags valid collection-entry paths                                                                                                   | packages/ui/src/components/Prefs/unmatchedRenderers.ts:22 (pathsAndKinds)                          |     9 |     5 |      0 | low      |
| D16 | The log scale cache grows with every distinct caller label                                                                                               | packages/ui/src/components/Prefs/prefNumberScale.ts:21 (guardedLog)                                |     9 |     5 |      0 | low      |
| D17 | Unmatched renderer warnings retain arbitrary schema paths for the page lifetime                                                                          | packages/ui/src/components/Prefs/unmatchedRenderers.ts:39 (warnUnmatchedRenderers)                 |     9 |     3 |      0 | low      |
| D18 | Selection leaves document listeners attached when a press loses its release                                                                              | packages/ui/src/components/Prefs/selection.ts:177 (useSelectedRow)                                 |     9 |     5 |      0 | low      |
| D19 | Right-click changes the preference selection                                                                                                             | packages/ui/src/components/Prefs/selection.ts:180 (useSelectedRow)                                 |     9 |     1 |      0 | medium   |
| D20 | Number entries ignore value-dependent bounds                                                                                                             | packages/ui/src/components/Prefs/renderLeaf.tsx:48 (entryContext)                                  |     9 |     4 |      0 | medium   |
| D21 | A disabled alias of an object can leave its fields enabled                                                                                               | packages/ui/src/components/Prefs/objectFieldContext.ts:73 (objectFieldContext)                     |     9 |     1 |      0 | medium   |
| D22 | Gaps between loose rows in list layout have no drop target                                                                                               | packages/ui/src/components/Prefs/dropTarget.ts:187 (hit)                                           |     9 |     2 |      0 | medium   |
| D23 | Drag autoscroll misaligns cached targets under a scaled ancestor                                                                                         | packages/ui/src/components/Prefs/dropTarget.ts:160 (hit)                                           |     9 |     2 |      0 | low      |
| D24 | Selecting an outer fragment leaves rows in an inner fragment unmarked                                                                                    | packages/ui/src/components/Prefs/selection.css:6 (fragment selection selector)                     |     9 |     3 |      0 | low      |
| D25 | Scrollbar tracking leaves the last attribute behind at teardown                                                                                          | packages/ui/src/components/Prefs/scrollbar.ts:18 (markScrollbar)                                   |     9 |     4 |      0 | low      |
| D26 | A nested form's row can select a path in the outer form                                                                                                  | packages/ui/src/components/Prefs/selection.ts:155 (useSelectedRow)                                 |     9 |     1 |      0 | medium   |
| D27 | A selection arriving before its tab exists never opens that tab                                                                                          | packages/ui/src/components/Prefs/selection.ts:86 (useHeldTab)                                      |     9 |     2 |      0 | low      |
| D28 | An unnamed panel loses the field designated for its heading                                                                                              | packages/ui/src/components/Prefs/groupHeading.tsx:64 (groupHeading)                                |    10 |     1 |      0 | medium   |
| D29 | A section containing only a subpage keeps its parent from forwarding to that subpage                                                                     | packages/ui/src/components/Prefs/schema.ts:81 (prefPageHasOwn)                                     |    10 |     1 |      0 | medium   |
| D30 | Editable map entries lose draft writes in scene selection panels                                                                                         | packages/ui/src/components/Prefs/renderLeaf.tsx:59 (entryContext)                                  |    10 |     1 |      0 | medium   |
| D31 | A live text policy cannot override an existing debounce to zero                                                                                          | packages/ui/src/components/Prefs/commitPolicy.ts:72 (withCommitPolicy)                             |    10 |     1 |      0 | low      |
| D32 | Sticky heading measurement misses changes confined to padding and border                                                                                 | packages/ui/src/components/Prefs/stuckHeading.ts:13 (trackStuckHeading)                            |    10 |     3 |      0 | low      |
| D33 | A field marked for an object section's heading stays in the body                                                                                         | packages/ui/src/components/Prefs/objectRows.tsx:72 (drawnChildren)                                 |    10 |     1 |      0 | low      |
| D34 | Font-family previews ignore stored CSS weight strings                                                                                                    | packages/ui/src/components/Prefs/prefField.tsx:163 (fontFamilyProps)                               |    10 |     1 |      0 | low      |
| D35 | Disabling drop motion leaves the previous layout in its history.                                                                                         | packages/ui/src/components/Prefs/dropMotion.ts:56 (useDropMotion)                                  |    11 |     2 |      0 | low      |
| D36 | A fragment that contains only pages creates a blank default General page.                                                                                | packages/ui/src/components/Prefs/schema.ts:126 (prefRailItems)                                     |    11 |     1 |      0 | medium   |
| D37 | An explicitly mixed object field displays a unanimous encoded option.                                                                                    | packages/ui/src/components/Prefs/objectFieldContext.ts:60 (objectFieldContext)                     |    11 |     2 |      0 | medium   |
| D38 | Relative edits to a sparse form number ignore its displayed default.                                                                                     | packages/ui/src/components/Prefs/prefField.tsx:110 (numberFieldProps)                              |    11 |     1 |      0 | medium   |
| D39 | Offsetting an object field creates a missing object on a selected node.                                                                                  | packages/ui/src/components/Prefs/objectFieldContext.ts:40 (objectFieldContext)                     |    11 |     2 |      0 | medium   |
| D40 | A stored union tag that no longer exists leaves the picker blank.                                                                                        | packages/ui/src/components/Prefs/UnionPicker.tsx:23 (UnionPicker)                                  |    11 |     2 |      0 | medium   |
| D41 | A root bar rejects drops on its empty space.                                                                                                             | packages/ui/src/components/Prefs/dropTarget.ts:93 (measure)                                        |    12 |     2 |      0 | medium   |
| D42 | A stored scalar object's lifted fields disappear from the controls.                                                                                      | packages/ui/src/components/Prefs/objectFieldContext.ts:24 (objectFieldContext)                     |    12 |     1 |      0 | medium   |
| D43 | Nested fragments can consume a scroll request without scrolling.                                                                                         | packages/ui/src/components/Prefs/selection.ts:150 (useSelectedRow)                                 |    12 |     1 |      0 | low      |
| D44 | Clearing a paint entry in a list or map restores its default paint.                                                                                      | packages/ui/src/components/Prefs/renderLeaf.tsx:69 (renderNestedLeaf)                              |    12 |     1 |      0 | medium   |
| D45 | A string field displays stored text longer than its maxLength.                                                                                           | packages/ui/src/components/Prefs/prefField.tsx:247 (enabledFieldProps)                             |    13 |     1 |      0 | low      |
