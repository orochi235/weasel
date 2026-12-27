# forge.shell.loupe.pixels: saturation

Repeated blind reviews of the area `forge.shell.loupe.pixels` (7 files, 781 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.36, or 40 occasions have run.
Stopped: D27 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.29. `skulkr ledger report forge.shell.loupe.pixels` rewrites this file from the ledger.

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
|   7 | codex  |       13 |   8 |       34 |  20 |   8 |       55.4 |   21.4 |    25.6% | $0.57 |    $0.08 |     3.8 |
|   8 | codex  |       14 |   4 |       38 |  19 |  13 |       50.1 |   12.1 |    19.1% | $0.51 |    $0.08 |     4.1 |
|   9 | codex  |       11 |   1 |       39 |  19 |  10 |       55.0 |   16.0 |    17.9% | $0.42 |    $0.09 |     3.5 |
|  10 | codex  |       10 |   1 |       40 |  20 |   9 |       60.0 |   20.0 |    17.5% | $0.43 |    $0.10 |     3.2 |
|  11 | codex  |       12 |   2 |       42 |  21 |   9 |       64.3 |   22.3 |    16.7% | $0.47 |    $0.11 |     3.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       21 |       35.4 |   14.4 |    14.2% |       – |
| all sources | Chao2     |        12 |       42 |       11.0 |   22.5 |    16.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                            | where                                                                           | first | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|------:|------:|----------|
| D1  | Replacing a cached capture closes the bitmap previously returned to a caller who may still be using it                                                            | packages/forge/src/shell/loupe/pixelsSource.ts:58                               |     1 |     1 | medium   |
| D2  | A late-finishing capture can replace a newer side's cached shot                                                                                                   | packages/forge/src/shell/loupe/pixelsSource.ts:124 (createPixelsSource.capture) |     2 |     2 | medium   |
| D3  | Live contrast skips translucent backgrounds when calculating the ratio                                                                                            | packages/forge/src/shell/loupe/readouts.tsx:86 (contrastAt)                     |     2 |     2 | medium   |
| D4  | The Token readout substitutes an input color for a derived color                                                                                                  | packages/forge/src/shell/loupe/readouts.tsx:203 (tokenAt)                       |     2 |     2 | medium   |
| D5  | Inactive var fallbacks appear in the token chain                                                                                                                  | packages/forge/src/shell/loupe/tokenChain.ts:315 (chainOf)                      |     2 |    10 | medium   |
| D6  | An explicit inherit hides the token supplying an inherited text color                                                                                             | packages/forge/src/shell/loupe/tokenChain.ts:218 (declarationOf)                |     2 |    10 | medium   |
| D7  | Inactive container rules can take credit for a story's color                                                                                                      | packages/forge/src/shell/loupe/tokenChain.ts:95 (applies)                       |     2 |    10 | medium   |
| D8  | Layered rules can take credit for a color set by an unlayered rule                                                                                                | packages/forge/src/shell/loupe/tokenChain.ts:199 (winning)                      |     2 |    10 | medium   |
| D9  | The cached token chain survives selector-state changes and goes stale                                                                                             | packages/forge/src/shell/loupe/tokenChain.ts:296 (tokenChain)                   |     2 |    10 | medium   |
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
| D27 | Token readout skips scoped rules inside shadow roots                                                                                                              | packages/forge/src/shell/loupe/styleRules.ts:178 (rootsOf)                      |     7 |     5 | medium   |
| D28 | Token readout rewrites ampersands inside nested attribute selectors                                                                                               | packages/forge/src/shell/loupe/styleRules.ts:130 (nest)                         |     7 |     5 | low      |
| D29 | Replacing the Pixels source strands capture-only bitmaps and revision listeners                                                                                   | packages/forge/src/shell/loupe/usePixelsSource.ts:31 (usePixelsSource)          |     7 |     3 | medium   |
| D30 | Capture-only Pixels requests hit-test the wrong document                                                                                                          | packages/forge/src/shell/loupe/pixelsSource.ts:92 (capture)                     |     7 |     3 | medium   |
| D31 | Pixels Contrast can keep the old size's reading after its lens recaptures                                                                                         | packages/forge/src/shell/loupe/pixelsSource.ts:50 (createPixelsSource)          |     7 |     5 | medium   |
| D32 | Token drops the color tokens behind currentColor backgrounds                                                                                                      | packages/forge/src/shell/loupe/tokenChain.ts:167 (chainOf)                      |     7 |     3 | medium   |
| D33 | Copy scroll stops short when nested overflow grows without resizing a watched box                                                                                 | packages/forge/src/shell/loupe/useCopyScroll.ts:26 (useCopyScroll)              |     7 |     1 | low      |
| D34 | Pixels Contrast reports a WCAG failure when the sample never reaches the background                                                                               | packages/forge/src/shell/loupe/readouts.tsx:57 (ofPixels)                       |     7 |     1 | medium   |
| D35 | Copy scroll offsets can be animated instead of synchronized                                                                                                       | packages/forge/src/shell/loupe/useCopyScroll.ts:9 (stand)                       |     8 |     1 | low      |
| D36 | Token lookup misses declarations on slotted elements from their shadow stylesheet                                                                                 | packages/forge/src/shell/loupe/tokenChain.ts:158 (chainOf)                      |     8 |     1 | low      |
| D37 | The Token readout on a Pixels lens misses local changes in the DOM it reads                                                                                       | packages/forge/src/shell/loupe/readouts.tsx:264 (TokenReadout)                  |     8 |     1 | medium   |
| D38 | A pending story with an interactive descendant can be selected by the loupe                                                                                       | packages/forge/src/shell/loupe/trialAt.ts:34 (trialAt)                          |     8 |     2 | low      |
| D39 | Scroll observer cleanup can discard the replacement observer                                                                                                      | packages/forge/src/shell/loupe/useCopyScroll.ts:30 (useCopyScroll)              |     9 |     1 | low      |
| D40 | The Token readout drops the terminal color and disables the final token link                                                                                      | packages/forge/src/shell/loupe/readouts.tsx:255 (tokenAt), :273 (TokenReadout)  |    10 |     1 | medium   |
| D41 | Token declarations on a shadow host from its own shadow stylesheet are missing from the token chain                                                               | packages/forge/src/shell/loupe/tokenChain.ts:158 (chainOf)                      |    11 |     1 | medium   |
| D42 | Pixels Contrast can report an AA pass on a graphic that contains no text                                                                                          | packages/forge/src/shell/loupe/readouts.tsx:60 (ofPixels)                       |    11 |     1 | medium   |
