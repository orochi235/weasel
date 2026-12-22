# renderer.shaders.programs: saturation

Repeated blind reviews of the area `renderer.shaders.programs` (6 files, 1154 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D3 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.32. `skulkr scour report renderer.shaders.programs` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |        8 |   8 |        9 |   9 |   0 |       27.0 |   18.0 |    80.0% | $0.30 |    $0.05 |     1.2 |
|   3 | codex  |        7 |   1 |       10 |   4 |   6 |       10.9 |    0.9 |    10.0% | $0.34 |    $0.08 |     1.3 |
|   4 | codex  |        5 |   0 |       10 |   3 |   3 |       11.1 |    1.1 |     8.6% | $0.28 |    $0.11 |     0.9 |
|   5 | codex  |        7 |   1 |       11 |   4 |   1 |       13.4 |    2.4 |    12.7% | $0.34 |    $0.13 |     1.5 |
|   6 | codex  |        6 |   1 |       12 |   4 |   1 |       14.5 |    2.5 |    10.7% | $0.35 |    $0.15 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       13 |       17.3 |    4.3 |    13.4% |       – |
| all sources | Chao2     |         7 |       13 |        6.0 |    4.3 |    13.4% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                              | where                                                                         | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | conditional struct redefinitions merge members by name, dropping a later branch's larger array slots from uniform lookup                                                                                            | packages/renderer/src/shaders/extractUniformNames.ts:214                      |     – |     0 | low      |
| D2  | Merging struct declarations across preprocessor branches keeps the first member of a given name, so a larger array in the active branch loses its later slots from uniform lookup and those inputs can remain unset | packages/renderer/src/shaders/extractUniformNames.ts:214                      |     1 |     1 | –        |
| D3  | Failed shader sources remain cached after their registrations are released                                                                                                                                          | packages/renderer/src/shaders/CustomPrograms.ts:140 (ensure)                  |     2 |     5 | medium   |
| D4  | The custom shader contract forbids the fragment declaration needed to read the view matrix                                                                                                                          | packages/renderer/src/shaders/customPrelude.ts:75 (CUSTOM_KIT_UNIFORMS)       |     2 |     4 | medium   |
| D5  | Batched image mip selection uses implicit derivatives inside a slot-dependent branch                                                                                                                                | packages/renderer/src/shaders/batchFill.ts:271 (batchFragSrc)                 |     2 |     5 | medium   |
| D6  | Conditional array sizes can be underestimated even when every expression is supported                                                                                                                               | packages/renderer/src/shaders/extractUniformNames.ts:68 (scanUniforms)        |     2 |     3 | medium   |
| D7  | Conditional array element types can select the wrong uniform upload                                                                                                                                                 | packages/renderer/src/shaders/extractUniformNames.ts:236 (expand)             |     2 |     5 | medium   |
| D8  | Negative named constants make valid positive array sizes disappear                                                                                                                                                  | packages/renderer/src/shaders/extractUniformNames.ts:103 (recordConstInt)     |     2 |     1 | medium   |
| D9  | Macro aliases for uniform names cause writes to the linked names to be skipped                                                                                                                                      | packages/renderer/src/shaders/extractUniformNames.ts:134 (uniformDeclaration) |     2 |     3 | medium   |
| D10 | Uniform array sizing evaluates macro bodies before their surrounding operators                                                                                                                                      | packages/renderer/src/shaders/extractUniformNames.ts:72 (scanUniforms)        |     2 |     3 | medium   |
| D11 | A function-local struct can add the wrong layout to a global uniform type                                                                                                                                           | packages/renderer/src/shaders/extractUniformNames.ts:84 (scanUniforms)        |     3 |     1 | low      |
| D12 | A retained layer can stay blank after its shader first compiles successfully                                                                                                                                        | packages/renderer/src/shaders/CustomPrograms.ts:79 (install)                  |     5 |     2 | medium   |
| D13 | An inactive uniform declaration in the fragment shader can overwrite the active vertex shader array of the same name when the two stages' uniforms are combined                                                     | packages/renderer/src/shaders/CustomPrograms.ts:29 (compileCustomProgram)     |     6 |     1 | low      |
