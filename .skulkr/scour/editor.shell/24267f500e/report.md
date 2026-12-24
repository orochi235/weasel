# editor.shell: saturation

Repeated blind reviews of the area `editor.shell` (21 files, 812 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.31, or 40 occasions have run.
Stopped: D16 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.49. `skulkr scour report editor.shell` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        4 |   3 |        5 |   5 |   0 |          – |      – |        – | $1.40 |    $0.28 |     3.0 |
|   2 | claude |        4 |   1 |        6 |   2 |   4 |        6.3 |    0.3 |     4.0% | $0.92 |    $0.39 |     1.7 |
|   3 | claude |        2 |   1 |        7 |   3 |   3 |        8.0 |    1.0 |    12.5% | $0.94 |    $0.47 |     2.0 |
|   4 | claude |        2 |   0 |        7 |   3 |   2 |        8.7 |    1.7 |    14.8% | $0.65 |    $0.56 |     1.2 |
|   5 | claude |        2 |   0 |        7 |   3 |   2 |        8.8 |    1.8 |    14.1% | $0.54 |    $0.64 |     1.3 |
|   6 | codex  |        1 |   1 |        8 |   4 |   2 |       11.3 |    3.3 |    19.6% | $0.14 |    $0.57 |     0.2 |
|   7 | codex  |        2 |   2 |       10 |   6 |   2 |       17.7 |    7.7 |    28.4% | $0.15 |    $0.47 |     0.2 |
|   8 | codex  |        8 |   5 |       15 |  10 |   2 |       36.9 |   21.9 |    35.0% | $0.37 |    $0.34 |     2.4 |
|   9 | codex  |        7 |   6 |       21 |  16 |   2 |       77.9 |   56.9 |    45.6% | $0.35 |    $0.26 |     1.5 |
|  10 | codex  |        8 |   3 |       24 |  14 |   7 |       36.6 |   12.6 |    30.0% | $0.36 |    $0.24 |     1.6 |
|  11 | codex  |        7 |   1 |       25 |  14 |   3 |       54.7 |   29.7 |    27.4% | $0.41 |    $0.25 |     2.1 |
|  12 | codex  |        6 |   0 |       25 |  13 |   4 |       44.4 |   19.4 |    22.4% | $0.33 |    $0.26 |     1.4 |
|  13 | codex  |        6 |   0 |       25 |  12 |   3 |       47.2 |   22.2 |    18.9% | $0.36 |    $0.28 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       11 |       12.2 |    1.2 |     7.6% |       – |
| all sources    | Chao2     |        14 |       25 |       13.0 |   22.3 |    18.3% |       – |
| claude × codex | Chapman   |         – |       25 |       43.0 |   18.0 |        – |       3 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                              | where                                                                                  | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | writeSlots ignores flushAll's false result when deleting an old dependent, so storage can keep the old dependent beside a newly saved primary                                                       | packages/editor/src/sessionStore.ts:179 (writeSlots)                                   |     1 |      5 |     1 | medium   |
| D2  | Strict Mode double-invokes the state initializer calling openPrefsSync, leaving the discarded prefs store's record cache, storage subscription and version watcher open with no owner to close them | packages/editor/src/editorPrefs.tsx:30                                                 |     1 |      2 |     1 | medium   |
| D3  | Keeping an unreadable entry aside overwrites an earlier unreadable copy still stored under `<key>:unreadable`, losing it                                                                            | packages/editor/src/sessionStore.ts:111 (keepUnreadable); also :132 (secureUnreadable) |     1 |      1 |     0 | low      |
| D4  | useOpenedPrefs never closes the prefs store it keeps, so its cache, subscription and watcher outlive the component on unmount                                                                       | packages/editor/src/editorPrefs.tsx:30 (useOpenedPrefs)                                |     1 |      2 |     0 | low      |
| D5  | A publisher that passes a new `toolSets` array on every render takes the shortcut sheet back from a newer publisher                                                                                 | packages/editor/src/shortcutSheet.tsx:25 (usePublishEditorTools)                       |     1 |      4 |     1 | medium   |
| D6  | writeSlots with an undefined document value still writes the dependents, leaving them orphaned with no primary                                                                                      | packages/editor/src/sessionStore.ts:190 (writeSlots)                                   |     2 |      1 |     0 | low      |
| D7  | A failed writeSession rollback restores old values over a newer save made through another localStorage cache, overwriting it                                                                        | packages/editor/src/sessionStore.ts:149 (replace), :186 (writeSlots failure path)      |     3 |      1 |     0 | low      |
| D8  | A failed fallback migration is treated as success, so the older primary session opens while the newer one stays stranded in fallback storage                                                        | packages/editor/src/openSessionRecords.ts (openSessionRecords, moveFromFallback)       |     6 |      0 |     1 | medium   |
| D9  | Fallback migration promotes a dependent record as primary when the scene is missing, leaving history without its scene in the new backend                                                           | packages/editor/src/openSessionRecords.ts:64                                           |     7 |      0 |     1 | medium   |
| D10 | Concurrent writeSession calls let an older save's dependents land beside a newer saved scene                                                                                                        | packages/editor/src/sessionStore.ts:187 (writeSlots)                                   |     7 |      0 |     2 | high     |
| D11 | A menu title with a numeric key can move ahead of earlier titles.                                                                                                                                   | packages/editor/src/menuBar.ts:50 (editorMenuBar)                                      |     8 |      0 |     1 | low      |
| D12 | A session save can delete an unreadable dependent before its backup is saved.                                                                                                                       | packages/editor/src/sessionStore.ts:179 (writeSlots)                                   |     8 |      0 |     1 | medium   |
| D13 | Unreadable localStorage values accumulate in memory after backup.                                                                                                                                   | packages/editor/src/sessionStore.ts:109 (keepUnreadable)                               |     8 |      0 |     1 | low      |
| D14 | IndexedDB recovery can accept a backup containing different data.                                                                                                                                   | packages/editor/src/sessionStore.ts:99 (keptAside)                                     |     8 |      0 |     1 | medium   |
| D15 | The preferences command stays active after its configuration is removed.                                                                                                                            | packages/editor/src/editorPrefs.tsx:31 (useOpenedPrefs)                                |     8 |      0 |     1 | low      |
| D16 | A Page Setup action can open for a page that has been deleted                                                                                                                                       | packages/editor/src/pageCommands.ts:117 (usePageSetupCommand)                          |     9 |      0 |     5 | medium   |
| D17 | Re-enabling the shortcut sheet can reopen a surface that was previously dismissed                                                                                                                   | packages/editor/src/shortcutSheet.tsx:84 (ShortcutSheetHost)                           |     9 |      0 |     4 | low      |
| D18 | A partial fallback migration can permanently lose undo history and document settings                                                                                                                | packages/editor/src/openSessionRecords.ts:74 (moveFromFallback)                        |     9 |      0 |     4 | high     |
| D19 | Migration cleanup can delete a newer save made to fallback storage                                                                                                                                  | packages/editor/src/openSessionRecords.ts:93 (clearFallback)                           |     9 |      0 |     5 | high     |
| D20 | A failed fallback read can discard records from an intact session                                                                                                                                   | packages/editor/src/openSessionRecords.ts:57 (moveFromFallback)                        |     9 |      0 |     5 | medium   |
| D21 | An empty omission report warns that zero shapes were left out                                                                                                                                       | packages/editor/src/pasteOmissions.ts:21 (reportPasteOmissions)                        |     9 |      0 |     1 | low      |
| D22 | Opening a session already in localStorage can delete it                                                                                                                                             | packages/editor/src/openSessionRecords.ts:67 (moveFromFallback)                        |    10 |      0 |     3 | high     |
| D23 | Separate caches can save an undo stack beside the wrong scene                                                                                                                                       | packages/editor/src/sessionStore.ts:191 (savesOf)                                      |    10 |      0 |     1 | high     |
| D24 | Paper helpers can claim the default list contains only a caller's custom keys                                                                                                                       | packages/editor/src/paper.ts:52 (isPaperKey, paperSetupOf, paperKeyOf, paperOptions)   |    10 |      0 |     2 | low      |
| D25 | Updating an older publisher's tool registry takes the shortcut sheet over from a newer publisher                                                                                                    | packages/editor/src/shortcutSheet.tsx:35 (usePublishEditorTools)                       |    11 |      0 |     3 | medium   |
