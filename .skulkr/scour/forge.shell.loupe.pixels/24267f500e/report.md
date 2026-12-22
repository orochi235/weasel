# forge.shell.loupe.pixels: saturation

Repeated blind reviews of the area `forge.shell.loupe.pixels` (5 files, 781 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.09. `skulkr scour report forge.shell.loupe.pixels` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       10 |  10 |       11 |  11 |   0 |       38.5 |   27.5 |    83.3% | $0.44 |    $0.05 |     1.6 |
|   3 | codex  |       10 |   1 |       12 |   4 |   8 |       12.7 |    0.7 |     6.7% | $0.41 |    $0.08 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |       12 |       12.8 |    0.8 |     8.6% |       – |
| all sources | Chao2     |         4 |       12 |        3.0 |    0.8 |     8.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                 | where                                                                           | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Replacing a cached capture closes the bitmap previously returned to a caller who may still be using it | packages/forge/src/shell/loupe/pixelsSource.ts:58                               |     1 |     1 | medium   |
| D2  | A late-finishing capture can replace a newer side's cached shot                                        | packages/forge/src/shell/loupe/pixelsSource.ts:124 (createPixelsSource.capture) |     2 |     2 | medium   |
| D3  | Live contrast skips translucent backgrounds when calculating the ratio                                 | packages/forge/src/shell/loupe/readouts.tsx:86 (contrastAt)                     |     2 |     2 | medium   |
| D4  | The Token readout substitutes an input color for a derived color                                       | packages/forge/src/shell/loupe/readouts.tsx:203 (tokenAt)                       |     2 |     2 | medium   |
| D5  | Inactive var fallbacks appear in the token chain                                                       | packages/forge/src/shell/loupe/tokenChain.ts:315 (chainOf)                      |     2 |     2 | medium   |
| D6  | An explicit inherit hides the token supplying an inherited text color                                  | packages/forge/src/shell/loupe/tokenChain.ts:218 (declarationOf)                |     2 |     2 | medium   |
| D7  | Inactive container rules can take credit for a story's color                                           | packages/forge/src/shell/loupe/tokenChain.ts:95 (applies)                       |     2 |     2 | medium   |
| D8  | Layered rules can take credit for a color set by an unlayered rule                                     | packages/forge/src/shell/loupe/tokenChain.ts:199 (winning)                      |     2 |     2 | medium   |
| D9  | The cached token chain survives selector-state changes and goes stale                                  | packages/forge/src/shell/loupe/tokenChain.ts:296 (tokenChain)                   |     2 |     2 | medium   |
| D10 | Live color hit testing misses visible text that takes no pointer events                                | packages/forge/src/shell/loupe/tokenChain.ts:31 (topmostIn)                     |     2 |     1 | medium   |
| D11 | A literal var fallback is displayed as an unresolved expression                                        | packages/forge/src/shell/loupe/readouts.tsx:203 (tokenAt)                       |     2 |     1 | medium   |
| D12 | A pending Contrast capture repopulates the cache after its lens closes                                 | packages/forge/src/shell/loupe/pixelsSource.ts:106 (capture)                    |     3 |     1 | medium   |
