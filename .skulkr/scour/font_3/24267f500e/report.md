# font_3: saturation

Repeated blind reviews of the area `font_3` (17 files, 1395 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.74, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.66. `skulkr scour report font_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.28 |    $0.43 |     2.6 |
|   2 | claude |        3 |   1 |        4 |   2 |   2 |        4.5 |    0.5 |    11.1% | $0.74 |    $0.50 |     2.2 |
|   3 | claude |        3 |   2 |        6 |   4 |   1 |        8.0 |    2.0 |    35.6% | $0.65 |    $0.44 |     2.0 |
|   4 | claude |        3 |   2 |        8 |   5 |   1 |       11.8 |    3.8 |    33.9% | $0.97 |    $0.45 |     2.9 |
|   5 | claude |        5 |   3 |       11 |   8 |   0 |       33.4 |   22.4 |    41.5% | $0.99 |    $0.42 |     3.2 |
|   6 | claude |        3 |   2 |       13 |  10 |   0 |       50.5 |   37.5 |    45.6% | $1.18 |    $0.45 |     2.4 |
|   7 | claude |        3 |   0 |       13 |   9 |   1 |       28.4 |   15.4 |    36.2% | $0.76 |    $0.50 |     2.2 |
|   8 | codex  |        1 |   1 |       14 |  10 |   1 |       33.7 |   19.7 |    38.9% | $0.15 |    $0.48 |     0.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        1 |          – |      – |        – |       – |
| all sources    | Chao2     |         9 |       15 |        8.0 |   48.9 |    39.7% |       – |
| claude × codex | Chapman   |         – |       14 |       27.0 |   13.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                           | where                                                                                                           | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | URL-equality-only gating lets a stale atlas fetch for the same URLs (after A→B→A) land over the newer bitmap or clear the newer request's claim on failure       | packages/font/src/registerFont.ts:205 (landFontUrls / releaseFontUrls)                                          |     – |      0 |     0 | medium   |
| D2  | Warmup stops at a failed outline registration and never loads the far lazy atlas fallback that resolveFontVariant selects                                        | packages/font/src/warmFonts.ts:68 (variantLoads)                                                                |     4 |      2 |     0 | medium   |
| D3  | A lazy registration whose load fails rejects a promise no caller holds, unlike an eager one, so the failure surfaces as an unhandled rejection                   | packages/font/src/registerFont.ts:143 (registerFont, lazy branch)                                               |     1 |      1 |     0 | medium   |
| D4  | The "never registered" warning fires for a default family that was registered, or for an outline or canvas family                                                | packages/font/src/resolveFontVariant.ts:119 (missResolveResult, `fallback === family` branch)                   |     1 |      5 |     0 | low      |
| D5  | warmFonts skips the family's own far atlas for an explicit canvas family when no canvas exists, so the atlas resolveFontVariant falls back to is never preloaded | packages/font/src/warmFonts.ts:68 (variantLoads)                                                                |     1 |      5 |     0 | low      |
| D6  | registerFont with { lazy: true, replace: true } on a landed or eagerly fetching variant fetches immediately, ignoring lazy                                       | packages/font/src/registerFont.ts:128 (registerFont → replaceVariant)                                           |     2 |      1 |     0 | low      |
| D7  | An eager registerFont(..., { replace: true }) over a lazy declaration fetches nothing                                                                            | packages/font/src/registerFont.ts:155 (replaceVariant)                                                          |     3 |      3 |     0 | medium   |
| D8  | Under 'substitute' with no usable fallback family, a font miss is silent with no warning                                                                         | packages/font/src/resolveFontVariant.ts:83 (missResolveResult)                                                  |     3 |      1 |     0 | low      |
| D9  | registerFont resolves immediately for already-held URLs while their replacement fetch is still in flight                                                         | packages/font/src/registerFont.ts:136 (registerFont)                                                            |     4 |      1 |     0 | low      |
| D10 | A failed replace fetch makes warmFonts(family) reject even though the family still renders from its already-landed face                                          | packages/font/src/registerFont.ts:178 (loadVariant failure handler)                                             |     5 |      1 |     0 | low      |
| D11 | resolveFontVariant picks a faux-bold atlas face over the real outline face registered for that weight in the same family                                         | packages/font/src/resolveFontVariant.ts:200 (resolveFontVariantInternal)                                        |     5 |      1 |     0 | low      |
| D12 | Fallback warn-once keys include the weight, so the key set grows without bound and the same family warns again for every distinct weight                         | packages/font/src/registerFontWarnings.ts:13 (warnMissingFamilyOnce and siblings)                               |     5 |      1 |     0 | low      |
| D13 | A failed atlas load fires its glyph-ready signal while the variant still counts as loading, so a microtask remeasure caches a pending miss permanently           | packages/font/src/registerFont.ts:204 (fetchVariant catch), packages/font/src/registerFont.ts:166 (loadVariant) |     6 |      1 |     0 | medium   |
| D14 | registerFont throws synchronously on a URL conflict instead of returning a rejected promise                                                                      | packages/font/src/registerFont.ts:131 (registerFont → claimFontUrls)                                            |     6 |      1 |     0 | low      |
| D15 | warmFonts resolves on a superseded atlas fetch whose bitmap was dropped, reporting the family warm while its replacement is still loading                        | packages/font/src/warmFonts.ts:86 (warmFonts), packages/font/src/registerFont.ts:158                            |     8 |      0 |     1 | medium   |
