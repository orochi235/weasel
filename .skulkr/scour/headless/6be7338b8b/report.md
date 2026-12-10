# headless: saturation

Repeated blind reviews of the area `headless` (11 files, 630 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.44. `skulkr scour report headless` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.18 |    $0.09 |     0.2 |
|   2 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $1.20 |    $0.69 |     2.4 |
|   3 | claude |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |     0.0% | $0.60 |    $0.98 |     1.4 |
|   4 | claude |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |     0.0% | $0.73 |    $1.35 |     1.9 |
|   5 | claude |        3 |   2 |        4 |   3 |   0 |        6.4 |    2.4 |    30.0% | $0.63 |    $0.83 |     1.6 |
|   6 | claude |        1 |   1 |        5 |   4 |   0 |       10.0 |    5.0 |    39.2% | $0.91 |    $0.85 |     1.6 |
|   7 | claude |        3 |   2 |        7 |   5 |   1 |       11.3 |    4.3 |    39.1% | $0.88 |    $0.73 |     2.9 |
|   8 | claude |        1 |   1 |        8 |   6 |   1 |       14.6 |    6.6 |    44.1% | $0.85 |    $0.75 |     2.5 |
|   9 | claude |        4 |   3 |       11 |   9 |   0 |       43.0 |   32.0 |    51.3% | $0.64 |    $0.60 |     1.6 |
|  10 | claude |        1 |   0 |       11 |   9 |   0 |       43.4 |   32.4 |    48.6% | $0.60 |    $0.66 |     1.6 |
|  11 | claude |        2 |   0 |       11 |   8 |   1 |       23.7 |   12.7 |    39.0% | $1.12 |    $0.76 |     3.4 |
|  12 | claude |        1 |   0 |       11 |   8 |   0 |       36.7 |   25.7 |    37.1% | $1.07 |    $0.85 |     2.2 |
|  13 | claude |        2 |   1 |       12 |   8 |   1 |       24.9 |   12.9 |    34.1% | $0.96 |    $0.86 |     2.5 |
|  14 | claude |        0 |   0 |       12 |   8 |   1 |       25.0 |   13.0 |    34.1% | $0.36 |    $0.89 |     1.3 |
|  15 | claude |        2 |   1 |       13 |   9 |   0 |       46.6 |   33.6 |    35.4% | $0.70 |    $0.88 |     2.0 |
|  16 | claude |        2 |   1 |       14 |  10 |   0 |       56.2 |   42.2 |    36.5% | $1.43 |    $0.92 |     4.1 |
|  17 | claude |        3 |   1 |       15 |  10 |   1 |       36.2 |   21.2 |    32.9% | $0.95 |    $0.92 |     2.3 |
|  18 | claude |        0 |   0 |       15 |  10 |   1 |       36.3 |   21.3 |    32.9% | $0.58 |    $0.96 |     2.1 |
|  19 | claude |        1 |   0 |       15 |   9 |   2 |       34.2 |   19.2 |    28.3% | $1.13 |    $1.03 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude         | Chao2     |         8 |        8 |       14.6 |    6.6 |    52.1% |       – |
| all sources    | Chao2     |        19 |       15 |       19.0 |   19.2 |    28.3% |       – |
| codex × claude | Chapman   |         – |       15 |       21.5 |    6.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                              | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | holdsTypedArray spreads every array member into one push call, so a snapshot with a nodes array past the argument-count limit throws        | packages/headless/src/protocol.ts:67 (holdsTypedArray)                             |     1 |     1 |      4 | medium   |
| D2  | a second dispose call resolves immediately while the first is still closing the browser or context                                          | packages/headless/src/host.ts:162 (dispose)                                        |     1 |     1 |      0 | low      |
| D3  | a render retrying past a gone page can launch a browser after dispose, and nothing ever closes it                                           | packages/headless/src/host.ts:113 (call), packages/headless/src/host.ts:137 (live) |     5 |     0 |      1 | low      |
| D4  | usable() reports true right after a replaced session, so a page whose WebGL Chromium refused fails one more render before the host drops it | packages/headless/src/page.ts:44-53 (openSession / usable)                         |     5 |     0 |      1 | low      |
| D5  | any page error during the ready wait fails the open, even one raised after serveHeadlessPage was called or unrelated to it                  | packages/headless/src/host.ts:80 (open)                                            |     6 |     0 |      6 | low      |
| D6  | sceneToWire escapes tags already present in a snapshot once the snapshot also holds a typed array                                           | packages/headless/src/protocol.ts:59 (sceneToWire)                                 |     7 |     0 |      1 | low      |
| D7  | a page that never gets WebGL2 still reports itself usable, so the host keeps it and every render on it fails                                | packages/headless/src/page.ts:63 (serveHeadlessPage usable)                        |     7 |     0 |      3 | low      |
| D8  | dispose rejects when closing the page or browser fails, and every later dispose call rejects again                                          | packages/headless/src/host.ts:196 (dispose)                                        |     8 |     0 |      4 | medium   |
| D9  | README's install line runs a different package's CLI than the one the host launches with                                                    | packages/headless/README.md:15                                                     |     9 |     0 |      1 | medium   |
| D10 | README says the scene crosses by tagTypedArrays and omits that a plain snapshot is read as encoded                                          | packages/headless/README.md:55-57                                                  |     9 |     0 |      1 | low      |
| D11 | a render that never settles in the page hangs the host's render forever, with no timeout                                                    | packages/headless/src/host.ts:128-131 (call)                                       |     9 |     0 |      2 | medium   |
| D12 | a WebGL context lost during a render rejects that render even though the page has already recovered                                         | packages/headless/src/page.ts:72 (serveHeadlessPage → render)                      |    13 |     0 |      1 | low      |
| D13 | a single refused WebGL probe marks the page unusable for good, so a later ordinary render error makes the host relaunch the browser         | packages/headless/src/page.ts:59 (serveHeadlessPage → replaceIfLost / usable)      |    15 |     0 |      2 | low      |
| D14 | a toJSON() snapshot with no path has its node data's plain coords/commands arrays rewritten as Float32/Uint8 typed arrays                   | packages/headless/src/protocol.ts:60 (sceneToWire)                                 |    16 |     0 |      1 | low      |
| D15 | difference reads past the end of each pixel when the byte length is not a multiple of 4                                                     | packages/headless/src/testing/compareRaster.ts:26-31 (difference)                  |    17 |     0 |      1 | low      |
