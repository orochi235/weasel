# ui.components.Prefs.views: saturation

Repeated blind reviews of the area `ui.components.Prefs.views` (41 files, 3922 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
Stopped: D10 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.13. `skulkr scour report ui.components.Prefs.views` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     0.3 |
|   2 | claude |        4 |   4 |        6 |   6 |   0 |       13.5 |    7.5 |    71.4% | $1.54 |    $0.29 |     2.8 |
|   3 | claude |        2 |   1 |        7 |   6 |   1 |       12.0 |    5.0 |    64.3% | $0.63 |    $0.34 |     2.1 |
|   4 | claude |        2 |   0 |        7 |   5 |   1 |       10.8 |    3.8 |    44.1% | $0.65 |    $0.43 |     1.9 |
|   5 | claude |        4 |   1 |        8 |   4 |   3 |       10.1 |    2.1 |    20.8% | $0.81 |    $0.48 |     2.5 |
|   6 | codex  |        1 |   1 |        9 |   5 |   3 |       12.5 |    3.5 |    26.9% | $0.15 |    $0.44 |     0.1 |
|   7 | codex  |        9 |   9 |       18 |  14 |   3 |       46.0 |   28.0 |    54.4% | $0.39 |    $0.24 |     1.5 |
|   8 | codex  |        8 |   6 |       24 |  18 |   5 |       52.4 |   28.4 |    52.1% | $0.47 |    $0.20 |     1.8 |
|   9 | codex  |       11 |   6 |       30 |  20 |   8 |       52.2 |   22.2 |    42.3% | $0.54 |    $0.18 |     2.1 |
|  10 | codex  |        9 |   4 |       34 |  21 |  10 |       53.8 |   19.8 |    36.5% | $0.52 |    $0.17 |     2.1 |
|  11 | codex  |       11 |   4 |       38 |  24 |   7 |       75.4 |   37.4 |    36.0% | $0.53 |    $0.17 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |       30 |       71.7 |   41.7 |    37.8% |       – |
| all sources    | Chao2     |        11 |       38 |       11.0 |   93.0 |    71.0% |       – |
| codex × claude | Chapman   |         – |       38 |      131.0 |   93.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                   | where                                                                             | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | GroupTabs throws on an empty tabs array by reading tabs[0].id                                                                                                                            | packages/ui/src/components/Prefs/GroupTabs.tsx:32 (GroupTabs)                     |     1 |     1 |      0 | low      |
| D2  | SplitRow keys terminal rows by display label, giving duplicate keys and misrouted local state when options share a label                                                                 | packages/ui/src/components/Prefs/SplitRow.tsx:120 (SplitRow)                      |     1 |     1 |      1 | low      |
| D3  | A filterable bar-root form remounts its filter field, losing focus, when the query starts or stops matching                                                                              | packages/ui/src/components/Prefs/PrefsForm.tsx:254 (PrefsFormBody)                |     2 |     0 |      4 | medium   |
| D4  | A non-text list's add and remove controls stay enabled while its item's enableIf disables every entry                                                                                    | packages/ui/src/components/Prefs/ListLeaf.tsx:67 (ListLeaf)                       |     2 |     0 |      2 | medium   |
| D5  | MapEditor drops a just-added or half-typed row whenever the owner's echoed value isn't reference-equal                                                                                   | packages/ui/src/components/Prefs/MapEditor.tsx:19 (holds)                         |     2 |     0 |      2 | low      |
| D6  | The resizable rail's width is not kept across reloads                                                                                                                                    | packages/ui/src/components/Prefs/RailLayout.tsx:39 (RailLayout)                   |     2 |     0 |      1 | low      |
| D7  | A pane's run of rows is keyed by its first entry, so a condition hiding or revealing a group or the leading leaf remounts the rows after it                                              | packages/ui/src/components/Prefs/PrefsPane.tsx:69 (PrefsPane / paneRuns)          |     3 |     0 |      1 | low      |
| D8  | A rail page's as: 'panel' group heads itself h5 directly under the page's h3, skipping h4                                                                                                | packages/ui/src/components/Prefs/PrefsPane.tsx:255 (PanePanel)                    |     5 |     0 |      1 | low      |
| D9  | Uncontrolled GroupTabs keeps a disappeared tab's id in state, so when a condition restores that tab it becomes selected again and replaces the visible fallback panel without user input | packages/ui/src/components/Prefs/GroupTabs.tsx:33 (GroupTabs)                     |     6 |     1 |      0 | low      |
| D10 | Removing the filter field can leave the form filtered                                                                                                                                    | packages/ui/src/components/Prefs/PrefsForm.tsx:230 (PrefsFormBody)                |     7 |     5 |      0 | medium   |
| D11 | Custom dropdown in the preferences stories ignores disabled state                                                                                                                        | packages/ui/src/components/Prefs/Prefs.stories.tsx:175 (STORY_RENDERERS)          |     7 |     1 |      0 | low      |
| D12 | Hiding the first section remounts the rail page's following rows                                                                                                                         | packages/ui/src/components/Prefs/PrefsPane.tsx:105 (paneRuns)                     |     7 |     1 |      0 | medium   |
| D13 | A path-specific alias renderer is skipped in a bar                                                                                                                                       | packages/ui/src/components/Prefs/PrefsPane.tsx:226 (PaneBar)                      |     7 |     3 |      0 | medium   |
| D14 | Split alias members bypass the renderer used by the main row                                                                                                                             | packages/ui/src/components/Prefs/PrefsRow.tsx:211 (LeafRow)                       |     7 |     3 |      0 | medium   |
| D15 | Extra DOM ids can break group tab selection                                                                                                                                              | packages/ui/src/components/Prefs/GroupTabs.tsx:47 (GroupTabs)                     |     7 |     2 |      0 | low      |
| D16 | Fold controls record hidden changes while filtering                                                                                                                                      | packages/ui/src/components/Prefs/PrefsRail.tsx:119 (PrefsRail)                    |     7 |     3 |      0 | low      |
| D17 | Choosing a page resets scroll even when the controlled owner keeps the current page                                                                                                      | packages/ui/src/components/Prefs/RailLayout.tsx:72 (RailLayout)                   |     7 |     4 |      0 | medium   |
| D18 | RTL rail puts the divider and scrollbar clearance on the wrong edge                                                                                                                      | packages/ui/src/components/Prefs/Prefs.module.css:230 (.rail)                     |     7 |     1 |      0 | low      |
| D19 | Compound Kinds story drops every edit                                                                                                                                                    | packages/ui/src/components/Prefs/Prefs.kinds.stories.tsx:101 (CompoundKindsStory) |     8 |     1 |      0 | medium   |
| D20 | Hiding the first tab resets the active tab even when the active tab survives                                                                                                             | packages/ui/src/components/Prefs/PrefsPane.tsx:136 (paneChildren)                 |     8 |     2 |      0 | medium   |
| D21 | Selecting the loose-settings rail entry cannot mark it as selected                                                                                                                       | packages/ui/src/components/Prefs/PrefsForm.tsx:245 (PrefsFormBody)                |     8 |     1 |      0 | low      |
| D22 | Selecting a different tab can reuse the previous tab's map draft                                                                                                                         | packages/ui/src/components/Prefs/GroupTabs.tsx:49 (GroupTabs)                     |     8 |     2 |      0 | medium   |
| D23 | A renderer registered for the target path is lost on the row of an alias to it                                                                                                           | packages/ui/src/components/Prefs/PrefsRow.tsx:193 (LeafRow)                       |     8 |     1 |      0 | medium   |
| D24 | A list of readout strings makes its item values editable                                                                                                                                 | packages/ui/src/components/Prefs/ListLeaf.tsx:71 (ListLeaf)                       |     8 |     2 |      0 | medium   |
| D25 | A map edit the controlled owner rejects stays visible in MapEditor instead of reverting to the owner's value                                                                             | packages/ui/src/components/Prefs/MapEditor.tsx:68 (MapEditor)                     |     9 |     1 |      0 | medium   |
| D26 | MapEditor discards unfinished entries when the owner echoes a written map back as a copy with its keys reordered                                                                         | packages/ui/src/components/Prefs/MapEditor.tsx:24 (holds)                         |     9 |     3 |      0 | medium   |
| D27 | A list edited as plain text bypasses its item's character limit                                                                                                                          | packages/ui/src/components/Prefs/ListLeaf.tsx:15 (prefListIsText)                 |     9 |     1 |      0 | medium   |
| D28 | The active root rail entry can open an empty page above matching nested pages                                                                                                            | packages/ui/src/components/Prefs/RailLayout.tsx:49 (RailLayout)                   |     9 |     1 |      0 | medium   |
| D29 | A bare number PrefControl ignores bounds derived from the supplied values                                                                                                                | packages/ui/src/components/Prefs/PrefControl.tsx:41 (PrefControl)                 |     9 |     1 |      0 | medium   |
| D30 | An object field whose renderer returns null still leaves a labeled empty row                                                                                                             | packages/ui/src/components/Prefs/ObjectLeaf.tsx:61 (ObjectLeaf)                   |     9 |     1 |      0 | low      |
| D31 | A renderer registered for an alias's path cannot override the alias when its target is missing                                                                                           | packages/ui/src/components/Prefs/PrefsRow.tsx:105 (shownLeaf)                     |    10 |     1 |      0 | medium   |
| D32 | Validation errors are not shown for block controls and action rows                                                                                                                       | packages/ui/src/components/Prefs/PrefsRow.tsx:216 (LeafRow)                       |    10 |     1 |      0 | medium   |
| D33 | Resizing a narrow rail can change the stored width while the divider stays still                                                                                                         | packages/ui/src/components/Prefs/RailLayout.tsx:121 (RailLayout)                  |    10 |     1 |      0 | medium   |
| D34 | Resettable groups shown as tabs omit their group reset control                                                                                                                           | packages/ui/src/components/Prefs/PrefsPane.tsx:300 (PaneTabs)                     |    10 |     1 |      0 | medium   |
| D35 | Hidden leaves stay hidden in a form's bar even when showHidden is set                                                                                                                    | packages/ui/src/components/Prefs/PrefsPane.tsx:216 (PaneBar)                      |    11 |     1 |      0 | medium   |
| D36 | A disabled menu in a form bar still opens and edits settings                                                                                                                             | packages/ui/src/components/Prefs/PrefsPane.tsx:242 (PaneBar)                      |    11 |     1 |      0 | medium   |
| D37 | Replace all in the Mixed story leaves the editor inaccessible                                                                                                                            | packages/ui/src/components/Prefs/Prefs.kinds.stories.tsx:173 (MixedStory)         |    11 |     1 |      0 | low      |
| D38 | The rail resize handle moves against the pointer in right-to-left layouts                                                                                                                | packages/ui/src/components/Prefs/RailLayout.tsx:121 (RailLayout)                  |    11 |     1 |      0 | medium   |
