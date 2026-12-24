# font.registry: saturation

Repeated blind reviews of the area `font.registry` (17 files, 1395 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.27, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report font.registry` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.28 |    $0.43 |     2.6 |
|   2 | claude |        3 |   1 |        4 |   2 |   2 |        4.5 |    0.5 |    11.1% | $0.74 |    $0.50 |     2.2 |
|   3 | claude |        3 |   2 |        6 |   4 |   1 |        8.0 |    2.0 |    35.6% | $0.65 |    $0.44 |     2.0 |
|   4 | claude |        3 |   1 |        8 |   5 |   1 |       11.8 |    3.8 |    33.9% | $0.97 |    $0.45 |     2.9 |
|   5 | claude |        5 |   3 |       11 |   8 |   0 |       33.4 |   22.4 |    41.5% | $0.99 |    $0.42 |     3.2 |
|   6 | claude |        3 |   2 |       13 |  10 |   0 |       50.5 |   37.5 |    45.6% | $1.18 |    $0.45 |     2.4 |
|   7 | claude |        3 |   0 |       13 |   9 |   1 |       28.4 |   15.4 |    36.2% | $0.76 |    $0.50 |     2.2 |
|   8 | codex  |        1 |   1 |       14 |  10 |   1 |       33.7 |   19.7 |    38.9% | $0.15 |    $0.48 |     0.2 |
|   9 | codex  |       16 |  11 |       26 |  19 |   4 |       66.1 |   40.1 |    44.0% | $0.24 |    $0.27 |     2.1 |
|  10 | codex  |       17 |   3 |       29 |  12 |  12 |       34.4 |    5.4 |    16.9% | $0.26 |    $0.25 |     1.9 |
|  11 | codex  |       16 |   2 |       31 |  14 |   1 |       72.4 |   41.4 |    18.7% | $0.26 |    $0.24 |     2.2 |
|  12 | codex  |       13 |   1 |       32 |  13 |   3 |       57.8 |   25.8 |    14.2% | $0.23 |    $0.24 |     2.5 |
|  13 | codex  |        7 |   6 |       38 |  19 |   3 |       93.5 |   55.5 |    19.5% | $0.35 |    $0.21 |     1.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        7 |          – |      – |        – |       – |
| all sources    | Chao2     |        14 |       38 |       13.0 |   83.8 |    19.3% |       – |
| claude × codex | Chapman   |         – |       38 |       63.0 |   25.0 |        – |       6 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                           | where                                                                                                           | first | claude | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | URL-equality-only gating lets a stale atlas fetch for the same URLs (after A→B→A) land over the newer bitmap or clear the newer request's claim on failure       | packages/font/src/registerFont.ts:205 (landFontUrls / releaseFontUrls)                                          |     9 |      0 |     4 | medium   |
| D2  | Warmup stops at a failed outline registration and never loads the far lazy atlas fallback that resolveFontVariant selects                                        | packages/font/src/warmFonts.ts:68 (variantLoads)                                                                |     4 |      2 |     0 | medium   |
| D3  | A lazy registration whose load fails rejects a promise no caller holds, unlike an eager one, so the failure surfaces as an unhandled rejection                   | packages/font/src/registerFont.ts:143 (registerFont, lazy branch)                                               |     1 |      1 |     0 | medium   |
| D4  | The "never registered" warning fires for a default family that was registered, or for an outline or canvas family                                                | packages/font/src/resolveFontVariant.ts:119 (missResolveResult, `fallback === family` branch)                   |     1 |      5 |     5 | low      |
| D5  | warmFonts skips the family's own far atlas for an explicit canvas family when no canvas exists, so the atlas resolveFontVariant falls back to is never preloaded | packages/font/src/warmFonts.ts:68 (variantLoads)                                                                |     1 |      5 |     0 | low      |
| D6  | registerFont with { lazy: true, replace: true } on a landed or eagerly fetching variant fetches immediately, ignoring lazy                                       | packages/font/src/registerFont.ts:128 (registerFont → replaceVariant)                                           |     2 |      1 |     0 | low      |
| D7  | An eager registerFont(..., { replace: true }) over a lazy declaration fetches nothing                                                                            | packages/font/src/registerFont.ts:155 (replaceVariant)                                                          |     3 |      3 |     2 | medium   |
| D8  | Under 'substitute' with no usable fallback family, a font miss is silent with no warning                                                                         | packages/font/src/resolveFontVariant.ts:83 (missResolveResult)                                                  |     3 |      1 |     0 | low      |
| D9  | registerFont resolves immediately for already-held URLs while their replacement fetch is still in flight                                                         | packages/font/src/registerFont.ts:136 (registerFont)                                                            |     4 |      1 |     4 | medium   |
| D10 | A failed replace fetch makes warmFonts(family) reject even though the family still renders from its already-landed face                                          | packages/font/src/registerFont.ts:178 (loadVariant failure handler)                                             |     5 |      1 |     1 | medium   |
| D11 | resolveFontVariant picks a faux-bold atlas face over the real outline face registered for that weight in the same family                                         | packages/font/src/resolveFontVariant.ts:200 (resolveFontVariantInternal)                                        |     5 |      1 |     0 | low      |
| D12 | Fallback warn-once keys include the weight, so the key set grows without bound and the same family warns again for every distinct weight                         | packages/font/src/registerFontWarnings.ts:13 (warnMissingFamilyOnce and siblings)                               |     5 |      1 |     2 | low      |
| D13 | A failed atlas load fires its glyph-ready signal while the variant still counts as loading, so a microtask remeasure caches a pending miss permanently           | packages/font/src/registerFont.ts:204 (fetchVariant catch), packages/font/src/registerFont.ts:166 (loadVariant) |     6 |      1 |     4 | medium   |
| D14 | registerFont throws synchronously on a URL conflict instead of returning a rejected promise                                                                      | packages/font/src/registerFont.ts:131 (registerFont → claimFontUrls)                                            |     6 |      1 |     0 | low      |
| D15 | warmFonts resolves on a superseded atlas fetch whose bitmap was dropped, reporting the family warm while its replacement is still loading                        | packages/font/src/warmFonts.ts:86 (warmFonts), packages/font/src/registerFont.ts:158                            |     8 |      0 |     3 | medium   |
| D16 | Eager registration leaves cached fallback metrics valid while the new face loads.                                                                                | packages/font/src/registerFont.ts:134 (registerFont)                                                            |     9 |      0 |     4 | medium   |
| D17 | Warmup can wait for an outline load even though the renderer selects a drawable variant.                                                                         | packages/font/src/warmFonts.ts:61 (variantLoads)                                                                |     9 |      0 |     4 | medium   |
| D18 | An early warmFonts error can leave a previously started variant load's rejection unhandled.                                                                      | packages/font/src/warmFonts.ts:48 (warmFonts)                                                                   |     9 |      0 |     4 | medium   |
| D19 | Reusing a missing family after changing defaults can suppress a new failure diagnostic.                                                                          | packages/font/src/registerFontWarnings.ts:56 (warnUnusableDefaultOnce)                                          |     9 |      0 |     3 | low      |
| D20 | Resetting the atlas registry leaves previously cached layouts valid.                                                                                             | packages/font/src/registerFont.ts:63 (_resetFontRegistryForTests)                                               |     9 |      0 |     1 | low      |
| D21 | Resetting the atlas registry drops decoded bitmaps without closing them.                                                                                         | packages/font/src/registerFont.ts:64 (_resetFontRegistryForTests)                                               |     9 |      0 |     4 | low      |
| D22 | Shearing can select the point shader where the area shader would take extra samples.                                                                             | packages/font/src/textSdf.ts:52 (glyphNeedsArea)                                                                |     9 |      0 |     4 | medium   |
| D23 | Resolved canvas and outline results direct consumers to a baked atlas that can be absent.                                                                        | packages/font/src/resolveResult.ts:15 (ResolveResult.resolved)                                                  |     9 |      0 |     1 | low      |
| D24 | resolveGlyph can throw while reporting an invalid code point.                                                                                                    | packages/font/src/resolveGlyph.ts:77 (resolveGlyph)                                                             |     9 |      0 |     1 | low      |
| D25 | A stalled superseded atlas fetch can suppress fallback indefinitely.                                                                                             | packages/font/src/registerFont.ts:158 (replaceVariant)                                                          |     9 |      0 |     4 | medium   |
| D26 | Table-targeted property tests can overwrite bytes outside the selected table.                                                                                    | packages/font/src/pbt.fixture.ts:82 (mutate)                                                                    |     9 |      0 |     3 | low      |
| D27 | Depending on the requested weight, warmup can wait for a replacement even though the selected atlas face is already usable.                                      | packages/font/src/warmFonts.ts:84 (pickedLoad)                                                                  |    10 |      0 |     2 | medium   |
| D28 | Font atlas cache keys can collide with and overwrite registered image textures.                                                                                  | packages/font/src/textureCacheKey.ts:10 (textureCacheKey)                                                       |    10 |      0 |     1 | medium   |
| D29 | ResolveResult documents the requested identity for substituted outline and canvas faces instead of the resolved face identity.                                   | packages/font/src/resolveResult.ts:21 (ResolveResult)                                                           |    10 |      0 |     1 | low      |
| D30 | At extreme minification, the area shader counts zero field values as ink.                                                                                        | packages/font/src/textSdf.ts:63 (glyphCoverageGlsl area taps)                                                   |    11 |      0 |     1 | low      |
| D31 | Missing-glyph advice can name a canvas family that fallback escalation never tries.                                                                              | packages/font/src/resolveGlyph.ts:77 (resolveGlyph)                                                             |    11 |      0 |     1 | low      |
| D32 | Font fuzzing silently truncates a four-byte overwrite when fewer than four bytes remain in the input.                                                            | packages/font/src/pbt.fixture.ts:85 (mutate)                                                                    |    12 |      0 |     1 | low      |
| D33 | Resetting the font registry strands callers awaiting a lazy atlas registration, whose promise never settles                                                      | packages/font/src/registerFont.ts:32 (_resetFontRegistryForTests)                                               |    13 |      0 |     1 | low      |
| D34 | A superseded registration can report success before any atlas is usable                                                                                          | packages/font/src/registerFont.ts:142 (loadVariant)                                                             |    13 |      0 |     1 | medium   |
| D35 | The synthetic sfnt builder leaves the directory header and checksums inconsistent                                                                                | packages/font/src/pbt.fixture.ts:106 (withTable)                                                                |    13 |      0 |     1 | low      |
| D36 | A failed exact outline changes which atlas fallback wins                                                                                                         | packages/font/src/resolveFontVariant.ts:213 (resolveFontVariantInternal)                                        |    13 |      0 |     1 | medium   |
| D37 | Warming a far atlas fallback skips the outline used to shape its text                                                                                            | packages/font/src/warmFonts.ts:91 (farLoads)                                                                    |    13 |      0 |     1 | medium   |
| D38 | Warming a first load can miss a replacement failure that already settled                                                                                         | packages/font/src/warmFonts.ts:54 (warmFonts)                                                                   |    13 |      0 |     1 | medium   |
