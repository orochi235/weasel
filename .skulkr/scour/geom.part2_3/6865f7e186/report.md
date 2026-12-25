# geom.part2_3: saturation

Repeated blind reviews of the area `geom.part2_3` (6 files, 591 lines) at the frozen commit
`6865f7e186`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.53, or 40 occasions have run.
Stopped: the next pass is expected to find fewer than 1 new defect (0.98). The next defect should cost about $0.93. `skulkr scour report geom.part2_3` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.08 |    $0.36 |     1.9 |
|   2 | claude |        2 |   0 |        3 |   1 |   2 |        3.1 |    0.1 |     4.0% | $0.90 |    $0.66 |     2.1 |
|   3 | claude |        3 |   0 |        3 |   0 |   1 |        3.0 |    0.0 |     0.0% | $0.73 |    $0.90 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |        4 |        4.0 |    0.0 |     6.0% |       – |
| claude      | Chao2     |         7 |        6 |        6.2 |    0.2 |     4.3% |       – |
| all sources | Chao2     |        13 |       10 |        3.0 |    0.6 |     6.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                         | where                                                                                              | first | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------|------:|-------:|----------|
| D1  | A JSON-compatible object whose toJSON returns itself overflows the tagger stack (RangeError) because toJSON is reinvoked indefinitely          | packages/geom/src/typedArrayJson.ts:126 (tagTypedArrays)                                           |     – |      0 | medium   |
| D2  | tagTypedArrays and typedArrayReplacer miss a __raw-only object whose other keys JSON drops                                                     | packages/geom/src/typedArrayJson.ts:92 (misreadAsWritten / onlyRawKey)                             |     – |      0 | low      |
| D3  | tagTypedArrays and typedArrayReplacer encode a typed array that has its own toJSON (such as a Node Buffer) differently                         | packages/geom/src/typedArrayJson.ts:136 (tagAt) vs :160 (typedArrayReplacerWrapping)               |     – |      0 | low      |
| D4  | The streaming JSON replacer can emit an unescaped typed-array lookalike                                                                        | packages/geom/src/typedArrayJson.ts:98 (misreadAsWritten)                                          |     – |      0 | medium   |
| D5  | Wrapping an already converted JSON record can run another toJSON                                                                               | packages/geom/src/typedArrayJson.ts:172 (typedArrayReplacerWrapping)                               |     – |      0 | low      |
| D6  | The prewalk changes boxed scalar metadata into objects                                                                                         | packages/geom/src/typedArrayJson.ts:145 (tagAt)                                                    |     – |      0 | low      |
| D7  | Uniform Catmull–Rom moves between two identical consecutive anchors                                                                            | packages/geom/src/spline/catmullRom.ts:41 (segmentSampleAt)                                        |     – |      0 | low      |
| D8  | tagTypedArrays and typedArrayReplacer write a Float16Array as a plain object of index keys, so it does not come back as a typed array          | packages/geom/src/typedArrayJson.ts:4 (TYPED_ARRAY_CONSTRUCTORS, read by tagTypedArray at line 50) |     1 |      3 | low      |
| D9  | An object whose Symbol.toStringTag is 'Boolean', 'Number', 'String' or 'BigInt' is taken for a boxed primitive, so it throws or loses its data | packages/geom/src/typedArrayJson.ts:139 (tagAt)                                                    |     1 |      3 | low      |
| D10 | typedArrayReplacer and tagTypedArrays break a JSON.rawJSON value, writing its wrapper object instead of the raw text                           | packages/geom/src/typedArrayJson.ts:148 (tagAt, via copyJSONRecord)                                |     1 |      2 | low      |
