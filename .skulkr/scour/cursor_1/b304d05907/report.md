# cursor_1: saturation

Repeated blind reviews of the area `cursor_1` (7 files, 968 lines) at the frozen commit
`b304d05907`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.40, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.40. `skulkr ledger report cursor_1` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.37 |    $0.12 |     1.8 |
|   2 | codex  |        5 |   2 |        5 |   2 |   3 |        5.3 |    0.3 |     6.3% | $0.39 |    $0.15 |     2.1 |
|   3 | codex  |        5 |   2 |        7 |   3 |   2 |        8.5 |    1.5 |    13.8% | $0.45 |    $0.17 |     2.5 |
|   4 | codex  |        4 |   1 |        8 |   2 |   3 |        8.5 |    0.5 |     5.9% | $0.42 |    $0.20 |     2.1 |
|   5 | codex  |        3 |   0 |        8 |   2 |   2 |        8.8 |    0.8 |     6.7% | $0.38 |    $0.25 |     2.0 |
|   6 | codex  |        3 |   0 |        8 |   2 |   1 |        8.4 |    0.4 |     7.2% | $0.32 |    $0.29 |     1.4 |
|   7 | codex  |        1 |   1 |        9 |   3 |   1 |       10.3 |    1.3 |    11.3% | $0.41 |    $0.30 |     2.5 |
|   8 | codex  |        2 |   1 |       10 |   4 |   1 |       12.6 |    2.6 |    14.9% | $0.41 |    $0.31 |     2.7 |
|   9 | codex  |        1 |   0 |       10 |   3 |   2 |       12.0 |    2.0 |     9.9% | $0.38 |    $0.35 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         3 |        2 |        2.0 |    0.0 |    16.7% |       – |
| all sources | Chao2     |        42 |       47 |        9.0 |   14.4 |    15.5% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                               | where                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | brushRing draws a negative or NaN radius as the default 24px ring, and turns a negative world radius into a fixed-px CSS cursor      | packages/cursor/src/brushRing.ts:20 (brushRing)                        |     – |     0 | low      |
| D2  | bakeFallback rejects valid url(…) hotspots that use a + sign, an exponent, or no space after the closing paren                       | packages/cursor/src/bake.ts:40 (IMAGE_ENTRY / bakeFallback)            |     – |     0 | low      |
| D3  | bakeFallback refuses a fallback with an image-set() entry, though that is a valid cursor value                                       | packages/cursor/src/bake.ts:39 (IMAGE_ENTRY / bakeFallback)            |     – |     0 | low      |
| D4  | A cursor sink overwrites another writer's painted override and, on release, clears it to null instead of restoring the earlier value | packages/cursor/src/cursorSink.ts:75 (createCursorSink → writePainted) |     – |     0 | medium   |
| D5  | bakeFallback refuses -webkit- prefixed cursor keyword aliases (e.g. -webkit-grab) that Chrome accepts                                | packages/cursor/src/bake.ts:35 (CURSOR_KEYWORDS / bakeFallback)        |     – |     0 | low      |
| D6  | A px-unit brushRing draws its ring line thicker as the radius grows, while the same ring in world units stays at chrome weight       | packages/cursor/src/brushRing.ts:21 (brushRing)                        |     – |     0 | medium   |
| D7  | bakeFallback refuses a valid url(…) fallback whose unquoted URL contains a CSS escape                                                | packages/cursor/src/bake.ts:40 (IMAGE_ENTRY, used by bakeFallback)     |     – |     0 | low      |
| D8  | Small baked brush rings lose their outer halo at the image boundary                                                                  | packages/cursor/src/bake.ts:124 (bakeCursor)                           |     – |     0 | medium   |
| D9  | World-unit brush rings throw for the documented NaN default radius                                                                   | packages/cursor/src/brushRing.ts:21 (brushRing)                        |     – |     0 | low      |
| D10 | A CSS comment in a valid fallback makes cursor resolution throw                                                                      | packages/cursor/src/bake.ts:59 (bakeFallback)                          |     – |     0 | low      |
| D11 | An empty image-set() fallback is accepted and invalidates the entire baked cursor declaration                                        | packages/cursor/src/bake.ts:46 (bakeFallback)                          |     – |     0 | medium   |
| D12 | Releasing a cursor loses the original inline CSS priority (!important)                                                               | packages/cursor/src/cursorSink.ts:70 (giveBack)                        |     – |     0 | medium   |
| D13 | Clearing a painted override from inside a subscription can leave a ghost cursor                                                      | packages/cursor/src/cursorSink.ts:94 (createCursorSink)                |     – |     0 | medium   |
| D14 | bakeFallback rejects a valid fallback whose image-set() contains nested functions                                                    | packages/cursor/src/bake.ts:46 (bakeFallback)                          |     – |     0 | low      |
| D15 | Fallback validation accepts an image-set() with an invalid resolution expression                                                     | packages/cursor/src/fallback.ts:69 (fallbackKeyword)                   |     – |     0 | medium   |
| D16 | Fallback validation rejects url(…) hotspots written as valid CSS math expressions                                                    | packages/cursor/src/fallback.ts:106 (fallbackKeyword)                  |     – |     0 | low      |
| D17 | A padded bake can exceed the native cursor image size cap                                                                            | packages/cursor/src/bake.ts:130 (bakeCursor)                           |     – |     0 | low      |
| D18 | Acquiring the base after a target change clears slots on the old store                                                               | packages/cursor/src/cursorSink.ts:95 (createCursorSink)                |     – |     0 | medium   |
| D19 | Rotating a glyph can move its hotspot outside the baked image                                                                        | packages/cursor/src/bake.ts:143 (bakeCursor)                           |     – |     0 | low      |
| D20 | Uppercase hex escapes can invalidate an otherwise valid URL fallback                                                                 | packages/cursor/src/fallback.ts:25 (scan)                              |     – |     0 | low      |
| D21 | CRLF after a hexadecimal escape is not consumed as one whitespace, so it can split a valid fallback keyword                          | packages/cursor/src/fallback.ts:3 (scan)                               |     – |     0 | low      |
| D22 | Retargeting the painted sink during detachment can leave an old painted state active                                                 | packages/cursor/src/cursorSink.ts:94 (writePainted)                    |     – |     0 | medium   |
| D23 | A failed image-set() resolution parse is treated as a missing resolution, so an invalid entry can be accepted                        | packages/cursor/src/fallback.ts:96 (imageSet)                          |     – |     0 | low      |
| D24 | Editing a reusable custom glyph leaves its cached rotation validation stale                                                          | packages/cursor/src/bake.ts:71 (rotationStep)                          |     – |     0 | medium   |
| D25 | Valid typed CSS arithmetic is refused in cursor fallbacks                                                                            | packages/cursor/src/cssMath.ts:101 (product)                           |     – |     0 | low      |
| D26 | An upright custom cursor can clip an ordinary stroke at the viewBox edge                                                             | packages/cursor/src/bake.ts:138 (bakeFrame)                            |     – |     0 | medium   |
| D27 | Screen-space brush rings round the requested radius, so the drawn ring does not match the radius asked for                           | packages/cursor/src/brushRing.ts:25 (brushRing)                        |     – |     0 | low      |
| D28 | Padding on the positive side can still leave the hotspot outside the baked image                                                     | packages/cursor/src/bake.ts:127 (bakeFrame)                            |     – |     0 | low      |
| D29 | A trailing CSS comment in a valid fallback can make cursor resolution throw                                                          | packages/cursor/src/cssTokens.ts:23 (scan via SPACE)                   |     – |     0 | low      |
| D30 | An invalid CSS override hides the painted base and leaves the pointer invisible                                                      | packages/cursor/src/cursorSink.ts:157 (createCursorSink)               |     – |     0 | medium   |
| D31 | A fallback made of nonbreaking spaces silently becomes the default cursor instead of being refused                                   | packages/cursor/src/bake.ts:54 (bakeFallback)                          |     – |     0 | low      |
| D32 | A released cursor sink keeps a reference to an idle painted state instead of letting it go                                           | packages/cursor/src/cursorSink.ts:101 (paintedWriter)                  |     – |     0 | low      |
| D33 | A replacement element inherits the old element's CSS acceptance verdict                                                              | packages/cursor/src/cursorSink.ts:170 (takes)                          |     – |     0 | medium   |
| D34 | A CSS override can erase a newer painted-state override                                                                              | packages/cursor/src/cursorSink.ts:69 (clearOverride)                   |     – |     0 | medium   |
| D35 | CSS clamp() with a single open (none) bound is rejected as a fallback hotspot                                                        | packages/cursor/src/cssMath.ts:73 (mathFunction)                       |     – |     0 | low      |
| D36 | Fallback hotspots using custom properties are refused before CSS can resolve them                                                    | packages/cursor/src/cssMath.ts:147 (readCssValue)                      |     8 |     1 | medium   |
| D37 | Clearing an override can leave its native cursor visible when the rest value is refused                                              | packages/cursor/src/cursorSink.ts:195 (write)                          |     – |     0 | medium   |
| D38 | A style change callback that runs during a sink write can cause the older write to replace a newer override                          | packages/cursor/src/cursorSink.ts:168 (takes)                          |     – |     0 | low      |
| D39 | CSS math rejects a numeric fallback hotspot calculated by dividing percentages                                                       | packages/cursor/src/cssMath.ts:17 (unitType)                           |     – |     0 | low      |
| D40 | Reasserting a cursor from its style observer repeats the probe until the stack overflows                                             | packages/cursor/src/cursorSink.ts:182 (elementWriter.takes)            |     1 |     5 | medium   |
| D41 | A malformed unquoted URL with repeated CSS escapes can stall fallback validation                                                     | packages/cursor/src/cssTokens.ts:22 (scan)                             |     1 |     4 | medium   |
| D42 | Unicode case folding accepts identifiers that CSS does not recognize as cursor keywords                                              | packages/cursor/src/cssTokens.ts:29 (identifier)                       |     1 |     3 | low      |
| D43 | Hotspots that round onto the far edge of the baked image lose a pixel                                                                | packages/cursor/src/bake.ts:161 (bakeFrame)                            |     2 |     4 | low      |
| D44 | Clearing a sink override also erases an override written later by another owner                                                      | packages/cursor/src/cursorSink.ts:70 (paintedWriter)                   |     2 |     3 | medium   |
| D45 | Releasing the sink overwrites a cursor set by a synchronous style observer                                                           | packages/cursor/src/cursorSink.ts:215 (elementWriter.show)             |     3 |     2 | medium   |
| D46 | A synchronous target callback can move painted state back to an obsolete target                                                      | packages/cursor/src/cursorSink.ts:242 (createCursorSink.write)         |     3 |     1 | low      |
| D47 | Changing a sink's base moves its existing override ahead of newer overrides                                                          | packages/cursor/src/cursorSink.ts:104 (paintedWriter)                  |     4 |     1 | medium   |
| D48 | Escaped percent units pass fallback math validation, so an invalid hotspot expression is accepted                                    | packages/cursor/src/cssTokens.ts:61 (scan)                             |     7 |     2 | low      |
| D49 | A target adapter can expose an inline cursor priority that the sink has no way to restore, so the priority is lost on release        | packages/cursor/src/cursorSink.ts:159 (restore)                        |     8 |     1 | low      |
