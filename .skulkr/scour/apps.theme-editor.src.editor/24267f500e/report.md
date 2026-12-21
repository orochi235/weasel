# apps.theme-editor.src.editor: saturation

Repeated blind reviews of the area `apps.theme-editor.src.editor` (6 files, 968 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.12. `skulkr scour report apps.theme-editor.src.editor` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   0 |        1 |   1 |   0 |          – |      – |        – | $0.22 |    $0.22 |     0.2 |
|   2 | codex  |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.14 |    $0.18 |     0.1 |
|   3 | codex  |        5 |   5 |        7 |   7 |   0 |       21.0 |   14.0 |    85.7% | $0.39 |    $0.11 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |        5 |          – |      – |        – |       – |
| all sources | Chao2     |        17 |        9 |        3.0 |   13.2 |    78.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                         | where                                                                                                                           | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Reload completion increments a generation shared by every workbench key, so a pending reload of theme A remounts theme B's workbench and drops its local state | apps/theme-editor/src/ThemeEditor.tsx:106                                                                                       |     1 |     1 | low      |
| D2  | A draft left for a theme whose file was deleted becomes an undiscardable theme entry that can only fail to reload                                              | apps/theme-editor/src/ThemeEditor.tsx:23 (withUnsavedDrafts); apps/theme-editor/src/ThemeWorkbench.tsx:220 (dead-draft actions) |     – |     0 | medium   |
| D3  | The hex Pin button pins an already-pinned color, giving the generator two identical anchors                                                                    | apps/theme-editor/src/SwatchPanel.tsx:172 (Pin button / add)                                                                    |     – |     0 | low      |
| D4  | Saving a preset under an existing custom name silently overwrites it with no prompt or undo                                                                    | apps/theme-editor/src/PresetBar.tsx:37                                                                                          |     2 |     1 | p3       |
| D5  | Replacing the API leaves the workbench using the previous API's save base                                                                                      | apps/theme-editor/src/ThemeEditor.tsx:120 (ThemeEditor)                                                                         |     3 |     1 | medium   |
| D6  | Theme preferences layout squeezes out the form on phone-width screens                                                                                          | apps/theme-editor/src/ThemePrefs.module.css:3 (.layout)                                                                         |     3 |     1 | medium   |
| D7  | Copied built-in preset entries still behave like deletable user presets                                                                                        | apps/theme-editor/src/PresetBar.tsx:72 (PresetBar)                                                                              |     3 |     1 | low      |
| D8  | A named swatch and its displayed hex can both be pinned, so the same color occupies two pin slots                                                              | apps/theme-editor/src/SwatchPanel.tsx:125 (SwatchPanel)                                                                         |     3 |     1 | low      |
| D9  | Following a token reference can silently fail while a filter is active                                                                                         | apps/theme-editor/src/ThemePrefs.tsx:61 (ThemePrefs)                                                                            |     3 |     1 | low      |
