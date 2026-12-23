# forge.shell.loupe.pixels: saturation

Repeated blind reviews of the area `forge.shell.loupe.pixels` (5 files, 781 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.29, or 40 occasions have run.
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
|   4 | codex  |       13 |   8 |       20 |  12 |   3 |       38.0 |   18.0 |    31.2% | $0.41 |    $0.07 |     2.0 |
|   5 | codex  |       12 |   4 |       24 |  13 |   6 |       35.3 |   11.3 |    23.5% | $0.37 |    $0.07 |     2.2 |
|   6 | codex  |       11 |   2 |       26 |  12 |   8 |       33.5 |    7.5 |    16.9% | $0.33 |    $0.08 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |       19 |       23.3 |    4.3 |    13.7% |       – |
| all sources | Chao2     |         7 |       26 |        6.0 |    7.7 |    17.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                            | where                                                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Replacing a cached capture closes the bitmap previously returned to a caller who may still be using it                                                            | packages/forge/src/shell/loupe/pixelsSource.ts:58                               |     1 |     1 | medium   |
| D2  | A late-finishing capture can replace a newer side's cached shot                                                                                                   | packages/forge/src/shell/loupe/pixelsSource.ts:124 (createPixelsSource.capture) |     2 |     2 | medium   |
| D3  | Live contrast skips translucent backgrounds when calculating the ratio                                                                                            | packages/forge/src/shell/loupe/readouts.tsx:86 (contrastAt)                     |     2 |     2 | medium   |
| D4  | The Token readout substitutes an input color for a derived color                                                                                                  | packages/forge/src/shell/loupe/readouts.tsx:203 (tokenAt)                       |     2 |     2 | medium   |
| D5  | Inactive var fallbacks appear in the token chain                                                                                                                  | packages/forge/src/shell/loupe/tokenChain.ts:315 (chainOf)                      |     2 |     5 | medium   |
| D6  | An explicit inherit hides the token supplying an inherited text color                                                                                             | packages/forge/src/shell/loupe/tokenChain.ts:218 (declarationOf)                |     2 |     5 | medium   |
| D7  | Inactive container rules can take credit for a story's color                                                                                                      | packages/forge/src/shell/loupe/tokenChain.ts:95 (applies)                       |     2 |     5 | medium   |
| D8  | Layered rules can take credit for a color set by an unlayered rule                                                                                                | packages/forge/src/shell/loupe/tokenChain.ts:199 (winning)                      |     2 |     5 | medium   |
| D9  | The cached token chain survives selector-state changes and goes stale                                                                                             | packages/forge/src/shell/loupe/tokenChain.ts:296 (tokenChain)                   |     2 |     5 | medium   |
| D10 | Live color hit testing misses visible text that takes no pointer events                                                                                           | packages/forge/src/shell/loupe/tokenChain.ts:31 (topmostIn)                     |     2 |     1 | medium   |
| D11 | A literal var fallback is displayed as an unresolved expression                                                                                                   | packages/forge/src/shell/loupe/readouts.tsx:203 (tokenAt)                       |     2 |     1 | medium   |
| D12 | A pending Contrast capture repopulates the cache after its lens closes                                                                                            | packages/forge/src/shell/loupe/pixelsSource.ts:106 (capture)                    |     3 |     1 | medium   |
| D13 | Failed Difference captures leave entries in the side index, which grows without bound                                                                             | packages/forge/src/shell/loupe/pixelsSource.ts:127 (createPixelsSource.capture) |     4 |     3 | medium   |
| D14 | Contrast displays the previous aim's verdict while the new aim is pending                                                                                         | packages/forge/src/shell/loupe/readouts.tsx:175 (ContrastReadout)               |     4 |     2 | medium   |
| D15 | Live contrast ignores painted opacity, so it can pass text that fails AA as drawn                                                                                 | packages/forge/src/shell/loupe/readouts.tsx:88 (contrastAt)                     |     4 |     2 | medium   |
| D16 | Live contrast measures text against a background color that a gradient hides                                                                                      | packages/forge/src/shell/loupe/readouts.tsx:86 (contrastAt)                     |     4 |     2 | medium   |
| D17 | Token's sheet cache misses nested CSSOM rule replacement and serves stale rules                                                                                   | packages/forge/src/shell/loupe/tokenChain.ts:281 (sheetShape)                   |     4 |     2 | low      |
| D18 | Live copies round away layout dimensions that Pixels preserves                                                                                                    | packages/forge/src/shell/loupe/trialAt.ts:38 (trialAt)                          |     4 |     1 | low      |
| D19 | A stationary Pixels lens misses paused playhead changes and keeps showing the old frame                                                                           | packages/forge/src/shell/loupe/usePixelsSource.ts:25 (usePixelsSource)          |     4 |     1 | medium   |
| D20 | Story edits orphan the side keys of successful Difference captures                                                                                                | packages/forge/src/shell/loupe/pixelsSource.ts:89 (revised)                     |     4 |     1 | low      |
| D21 | Contrast can prevent a Pixels lens from painting its first capture                                                                                                | packages/forge/src/shell/loupe/pixelsSource.ts:143 (createPixelsSource.capture) |     5 |     1 | medium   |
| D22 | Polling a Live readout generates the mutations that poll it again                                                                                                 | packages/forge/src/shell/loupe/tokenChain.ts:34 (topmostIn)                     |     5 |     1 | medium   |
| D23 | Pixels Contrast keeps a verdict from before a story edit                                                                                                          | packages/forge/src/shell/loupe/readouts.tsx:175 (ContrastReadout)               |     5 |     1 | medium   |
| D24 | Difference-only captures survive a story revision when no lenses are attached                                                                                     | packages/forge/src/shell/loupe/pixelsSource.ts:109 (createPixelsSource.attach)  |     5 |     2 | medium   |
| D25 | Live Contrast measures text against the background color of an element whose background is invisible, so it can pass white text against a black that is not drawn | packages/forge/src/shell/loupe/readouts.tsx:85 (contrastAt)                     |     6 |     1 | medium   |
| D26 | Token reads rules inside @scope blocks whose scope does not contain the element, so an out-of-scope rule can take credit for the color                            | packages/forge/src/shell/loupe/tokenChain.ts:144 (collect)                      |     6 |     1 | medium   |
