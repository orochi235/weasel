# apps.theme-editor.src.workbench: saturation

Repeated blind reviews of the area `apps.theme-editor.src.workbench` (9 files, 1156 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: fewer than 1 defect per thousand lines estimated unseen (0.54). The next defect should cost about $0.46. `skulkr scour report apps.theme-editor.src.workbench` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.00 |        – |     0.0 |
|   2 | codex  |        1 |   1 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.14 |    $0.14 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude      | Chao2     |        13 |        4 |        4.2 |    0.2 |     9.5% |       – |
| all sources | Chao2     |        16 |        5 |        2.0 |    0.6 |    20.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                     | where                                                         | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | A categorical ramp's plain `surface` gate is neither editable nor shown in the gates editor                | apps/theme-editor/src/layers/RampsLayer.tsx:118 (GatesEditor) |     – |     0 | low      |
| D2  | Jump-to-token builds an unescaped attribute selector that throws on a token name containing `"` or `\`     | apps/theme-editor/src/TokenLayer.tsx:35 (TokenLayer effect)   |     – |     0 | low      |
| D3  | A reference field being edited closes mid-typing when the store normalizes the value that was set          | apps/theme-editor/src/TokenReference.tsx:32 (TokenReference)  |     – |     0 | low      |
| D4  | The app root never sets overflow: hidden, so the narrow workbench makes the whole document grow and scroll | apps/theme-editor/src/app.css:1 (html, body, #root)           |     – |     0 | low      |
| D5  | Invalid drafts skip persistence with no warning, so edits made while derivation fails are lost on reopen   | apps/theme-editor/src/ThemeWorkbench.tsx:163                  |     2 |     1 | low      |
