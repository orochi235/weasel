# devtools.page.handlers: saturation

Repeated blind reviews of the area `devtools.page.handlers` (8 files, 759 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. `skulkr scour report devtools.page.handlers` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.5 |    0.5 |    33.3% |       – |
| claude      | Chao2     |         9 |        9 |       11.4 |    2.4 |    19.8% |       – |
| all sources | Chao2     |        11 |       11 |        1.0 |    5.5 |    28.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                   | where                                                                     | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------|------:|------:|----------|
| D1  | Reparenting a registered canvas under a differently labeled ancestor leaves its Devtools label stale because the observer only watches attribute changes | packages/devtools/src/page/canvasSubscribe.ts:83                          |     1 |     1 | low      |
| D2  | Re-registering a root under an existing ID leaves notice subscriptions on the old root, so the new root emits no change notices                          | packages/devtools/src/page/notices.ts:52 (notices.follow)                 |     – |     0 | medium   |
| D3  | A window `yo` from a second panel or another protocol silently ends the panel being served                                                               | packages/devtools/src/page/hook.ts:79 (serveWindow)                       |     – |     0 | medium   |
| D4  | A probe that throws a non-Error is reported as `[threw: undefined]`                                                                                      | packages/devtools/src/page/handlers.ts:68 (rootState)                     |     – |     0 | low      |
| D5  | History records give entry ids as numbers while the same slice's stack listing gives them as strings                                                     | packages/devtools/src/page/history.ts:24 (recordOf) vs :52 (historySlice) |     – |     0 | low      |
| D6  | get-trace and get-history accept NaN, Infinity and fractional cursors                                                                                    | packages/devtools/src/page/messageShape.ts:38 (isPanelMessage)            |     – |     0 | low      |
| D7  | While a journal is open, get-history reports position from the engine but canUndo/canRedo from the journal                                               | packages/devtools/src/page/history.ts:48 (historySlice)                   |     – |     0 | low      |
| D8  | canvasRoot reads the inspection dep once at attach, so a canvas whose inspection publishes later never follows a scene swap or republished trace         | packages/devtools/src/page/attach.ts:131 (canvasRoot)                     |     – |     0 | medium   |
| D9  | A root subscribed while the canvas has no inspection hears no view changes, though view needs no inspection                                              | packages/devtools/src/page/attach.ts:105 (canvasRoot, source.subscribe)   |     – |     0 | low      |
| D10 | A dep registry that cannot list itself makes every selection change emit a spurious `registry` notice                                                    | packages/devtools/src/page/attach.ts:105 (source.subscribe → onDeps)      |     – |     0 | low      |
| D11 | A root's label change emits no notice by itself; it is announced only when another area of the same root also changes                                    | packages/devtools/src/page/notices.ts:40 (flush)                          |     – |     0 | low      |
