# storage: saturation

Repeated blind reviews of the area `storage` (18 files, 1704 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.17, or 40 occasions have run.
Stopped: D8 has been found 8 times, so it goes to a spot fix first. The next defect should cost about $1.13. `skulkr scour report storage` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.23 |    $0.08 |     0.1 |
|   2 | claude |        4 |   4 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $1.12 |    $0.19 |     2.8 |
|   3 | claude |        6 |   4 |       11 |   9 |   2 |       24.5 |   13.5 |    56.6% | $0.63 |    $0.18 |     2.4 |
|   4 | claude |        8 |   4 |       15 |  10 |   4 |       24.4 |    9.4 |    37.6% | $0.78 |    $0.18 |     3.2 |
|   5 | claude |        6 |   2 |       17 |  11 |   3 |       33.1 |   16.1 |    35.9% | $0.75 |    $0.21 |     2.9 |
|   6 | claude |        3 |   0 |       17 |  10 |   4 |       27.4 |   10.4 |    28.7% | $0.90 |    $0.26 |     3.6 |
|   7 | claude |        4 |   1 |       18 |  10 |   4 |       28.7 |   10.7 |    26.0% | $0.87 |    $0.29 |     3.5 |
|   8 | claude |        5 |   1 |       19 |  11 |   3 |       36.6 |   17.6 |    26.2% | $0.89 |    $0.32 |     3.7 |
|   9 | claude |        5 |   0 |       19 |  10 |   3 |       33.8 |   14.8 |    21.1% | $0.71 |    $0.36 |     2.6 |
|  10 | claude |        4 |   0 |       19 |   9 |   4 |       28.1 |    9.1 |    17.1% | $0.96 |    $0.41 |     4.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |         9 |       16 |       20.0 |    4.0 |    11.4% |       – |
| all sources    | Chao2     |        10 |       19 |       28.1 |    9.1 |    17.1% |       – |
| codex × claude | Chapman   |         – |       19 |       67.0 |   48.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                        | where                                                                                                                 | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A closed record cache still reports writable and its explicit flush can send a queued failed write after close                                                | packages/storage/src/records.ts:134                                                                                   |     1 |     1 |      0 | medium   |
| D2  | cloneEqual overflows the stack on cyclic records, so remote reconciliation rejects without applying or retrying                                               | packages/storage/src/cloneEqual.ts:34 (cloneEqual)                                                                    |     1 |     1 |      0 | medium   |
| D3  | IndexedDB peer notification broadcasts the caller's object after commit, not the committed snapshot, and set can reject after the write landed                | packages/storage/src/indexedDb.ts:168                                                                                 |     1 |     1 |      0 | medium   |
| D4  | Reconcile compares a record read back after a contested write by structured-clone equality even on JSON substrates, so it reports a remote change nobody made | packages/storage/src/remote.ts:79 (reconcile)                                                                         |     2 |     0 |      2 | low      |
| D5  | cloneEqual treats every Blob, File, boxed primitive or Error as unequal to its own clone                                                                      | packages/storage/src/cloneEqual.ts:31 (cloneEqual)                                                                    |     2 |     0 |      4 | low      |
| D6  | cloneEqual's listEqual skips holes in the first array, so a sparse held array compares equal to a filled read                                                 | packages/storage/src/cloneEqual.ts:36 (listEqual)                                                                     |     2 |     0 |      6 | low      |
| D7  | pickFile never settles and leaves its input element in the page when the file dialog does not open                                                            | packages/storage/src/fileIO.ts:52 (pickFile)                                                                          |     2 |     0 |      3 | low      |
| D8  | pickFile's focus fallback races the change event even in browsers that fire cancel, so a slow pick is lost                                                    | packages/storage/src/fileIO.ts:46 (pickFile, onFocus)                                                                 |     3 |     0 |      8 | medium   |
| D9  | defaultStorage hangs forever when the IndexedDB open is blocked                                                                                               | packages/storage/src/defaultStorage.ts:13 (fallbackStorage)                                                           |     3 |     0 |      6 | low      |
| D10 | The remote taker's per-name taken counter is never pruned, so it grows without bound                                                                          | packages/storage/src/remote.ts:50 (createRemote, apply)                                                               |     3 |     0 |      1 | low      |
| D11 | A leave-flush queued behind a batch already in flight does not complete in the current tick                                                                   | packages/storage/src/writeQueue.ts:82 (flush)                                                                         |     3 |     0 |      1 | low      |
| D12 | A memory-adapter change notified during a first read's handoff is lost                                                                                        | packages/storage/src/firstRead.ts:84 (attempt), with packages/storage/src/memory.ts:20 (notify)                       |     4 |     0 |      2 | low      |
| D13 | A clear() in another tab does not report keys this tab wrote to localStorage outside the adapter                                                              | packages/storage/src/webStorage.ts:78 (subscribe handler, e.key === null branch)                                      |     4 |     0 |      1 | low      |
| D14 | Deleting the last record from the URL fragment leaves #e30= in the link                                                                                       | packages/storage/src/urlHashAdapter.ts:31 (writeHashMap)                                                              |     4 |     0 |      1 | low      |
| D15 | A stopped cache keeps its leave listeners attached until it is closed                                                                                         | packages/storage/src/records.ts:231 (stopWriting)                                                                     |     4 |     0 |      4 | low      |
| D16 | A cross-tab change heard after this cache's own later write has landed overwrites that write, so the cache disagrees with storage                             | packages/storage/src/remote.ts:47 (createRemote → apply)                                                              |     5 |     0 |      2 | medium   |
| D17 | A first read landing on a seeded cache reports every seeded record as a remote change, even unchanged ones                                                    | packages/storage/src/firstRead.ts:91 (attempt → take), packages/storage/src/records.ts:146 (take)                     |     5 |     0 |      1 | low      |
| D18 | A URL-hash cache drops every record when the fragment changes to an ordinary anchor                                                                           | packages/storage/src/urlHashAdapter.ts:66 (subscribe handler), packages/storage/src/urlHashAdapter.ts:9 (readHashMap) |     7 |     0 |      2 | medium   |
| D19 | onLeave registers the caller's fn itself as the pagehide listener, so two registrations of one function share it and the first stop removes both              | packages/storage/src/onLeave.ts:22 (onLeave)                                                                          |     8 |     0 |      1 | low      |
