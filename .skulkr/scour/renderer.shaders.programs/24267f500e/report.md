# renderer.shaders.programs: saturation

Repeated blind reviews of the area `renderer.shaders.programs` (6 files, 1154 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D22 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.30. `skulkr ledger report renderer.shaders.programs` rewrites this file from the ledger.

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
|   7 | codex  |        5 |   5 |       16 |   8 |   1 |       28.0 |   12.0 |    20.2% | $0.36 |    $0.13 |     1.5 |
|   8 | codex  |        6 |   3 |       19 |   9 |   3 |       30.8 |   11.8 |    19.1% | $0.39 |    $0.13 |     1.9 |
|   9 | codex  |        5 |   0 |       19 |   7 |   3 |       26.3 |    7.3 |    13.5% | $0.37 |    $0.15 |     1.6 |
|  10 | codex  |        4 |   0 |       19 |   6 |   3 |       24.4 |    5.4 |    10.6% | $0.34 |    $0.17 |     1.6 |
|  11 | codex  |        4 |   2 |       21 |   8 |   2 |       35.5 |   14.5 |    14.1% | $0.44 |    $0.17 |     2.2 |
|  12 | codex  |        3 |   1 |       22 |   7 |   4 |       27.6 |    5.6 |    11.1% | $0.43 |    $0.19 |     2.0 |
|  13 | codex  |        2 |   0 |       22 |   7 |   2 |       33.3 |   11.3 |    11.3% | $0.43 |    $0.20 |     2.1 |
|  14 | codex  |        3 |   2 |       24 |   9 |   2 |       42.8 |   18.8 |    14.0% | $0.42 |    $0.21 |     2.3 |
|  15 | codex  |        4 |   3 |       27 |  12 |   2 |       60.6 |   33.6 |    17.8% | $0.49 |    $0.20 |     2.8 |
|  16 | codex  |        4 |   1 |       28 |  10 |   5 |       37.4 |    9.4 |    13.4% | $0.57 |    $0.21 |     3.1 |
|  17 | codex  |        2 |   1 |       29 |  11 |   5 |       40.4 |   11.4 |    14.5% | $0.53 |    $0.22 |     3.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       11 |       16.1 |    5.1 |    24.5% |       – |
| all sources | Chao2     |        18 |       30 |       17.0 |   13.6 |    15.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                                              | where                                                                               | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | conditional struct redefinitions merge members by name, dropping a later branch's larger array slots from uniform lookup                                                                                            | packages/renderer/src/shaders/extractUniformNames.ts:214                            |     – |     0 | low      |
| D2  | Merging struct declarations across preprocessor branches keeps the first member of a given name, so a larger array in the active branch loses its later slots from uniform lookup and those inputs can remain unset | packages/renderer/src/shaders/extractUniformNames.ts:214                            |     1 |     1 | –        |
| D3  | Failed shader sources remain cached after their registrations are released                                                                                                                                          | packages/renderer/src/shaders/CustomPrograms.ts:140 (ensure)                        |     2 |     5 | medium   |
| D4  | The custom shader contract forbids the fragment declaration needed to read the view matrix                                                                                                                          | packages/renderer/src/shaders/customPrelude.ts:75 (CUSTOM_KIT_UNIFORMS)             |     2 |     4 | medium   |
| D5  | Batched image mip selection uses implicit derivatives inside a slot-dependent branch                                                                                                                                | packages/renderer/src/shaders/batchFill.ts:271 (batchFragSrc)                       |     2 |     5 | medium   |
| D6  | Conditional array sizes can be underestimated even when every expression is supported                                                                                                                               | packages/renderer/src/shaders/extractUniformNames.ts:68 (scanUniforms)              |     2 |     3 | medium   |
| D7  | Conditional array element types can select the wrong uniform upload                                                                                                                                                 | packages/renderer/src/shaders/extractUniformNames.ts:236 (expand)                   |     2 |     5 | medium   |
| D8  | Negative named constants make valid positive array sizes disappear                                                                                                                                                  | packages/renderer/src/shaders/extractUniformNames.ts:103 (recordConstInt)           |     2 |     1 | medium   |
| D9  | Macro aliases for uniform names cause writes to the linked names to be skipped                                                                                                                                      | packages/renderer/src/shaders/extractUniformNames.ts:134 (uniformDeclaration)       |     2 |     3 | medium   |
| D10 | Uniform array sizing evaluates macro bodies before their surrounding operators                                                                                                                                      | packages/renderer/src/shaders/extractUniformNames.ts:72 (scanUniforms)              |     2 |     3 | medium   |
| D11 | A function-local struct can add the wrong layout to a global uniform type                                                                                                                                           | packages/renderer/src/shaders/extractUniformNames.ts:84 (scanUniforms)              |     3 |     1 | low      |
| D12 | A retained layer can stay blank after its shader first compiles successfully                                                                                                                                        | packages/renderer/src/shaders/CustomPrograms.ts:79 (install)                        |     5 |     2 | medium   |
| D13 | An inactive uniform declaration in the fragment shader can overwrite the active vertex shader array of the same name when the two stages' uniforms are combined                                                     | packages/renderer/src/shaders/CustomPrograms.ts:29 (compileCustomProgram)           |     6 |     1 | low      |
| D14 | A released WGSL replacement can take over after its source has reverted                                                                                                                                             | packages/renderer/src/shaders/CustomPrograms.ts:114 (settlePending)                 |     7 |     4 | medium   |
| D15 | A rejected replacement can change where the previous shader is drawn                                                                                                                                                | packages/renderer/src/shaders/CustomPrograms.ts:167 (refresh)                       |     7 |     2 | medium   |
| D16 | WGSL replacement can discard the working program before pipeline validation                                                                                                                                         | packages/renderer/src/shaders/CustomPrograms.ts:126 (settlePending)                 |     7 |     4 | medium   |
| D17 | Invalid WGSL replacements are logged twice                                                                                                                                                                          | packages/renderer/src/shaders/CustomPrograms.ts:123 (settlePending)                 |     7 |     1 | low      |
| D18 | Batched conic gradients use an undefined angle on their vertical axis                                                                                                                                               | packages/renderer/src/shaders/batchFill.ts:287 (batchFragSrc)                       |     7 |     4 | low      |
| D19 | A static WebGPU canvas can keep showing the old shader after a successful replacement                                                                                                                               | packages/renderer/src/shaders/CustomPrograms.ts:90 (install)                        |     8 |     3 | medium   |
| D20 | Skipped shader IDs accumulate even after their draws leave the scene                                                                                                                                                | packages/renderer/src/shaders/CustomPrograms.ts:182 (ensure)                        |     8 |     3 | low      |
| D21 | A documented kit uniform can make a mediump custom fragment fail to link                                                                                                                                            | packages/renderer/src/shaders/customPrelude.ts:13 (CUSTOM_VERT_SRC public contract) |     8 |     1 | low      |
| D22 | A superseded WebGPU shader replacement can reject its registration promise                                                                                                                                          | packages/renderer/src/shaders/CustomPrograms.ts:81 (settled)                        |    11 |     5 | medium   |
| D23 | Long GLSL preprocessor sums can overflow the JavaScript call stack                                                                                                                                                  | packages/renderer/src/shaders/glslInteger.ts:107 (binary)                           |    11 |     4 | low      |
| D24 | Readiness reports completion while a custom WebGPU draw's pipeline is still unanswered                                                                                                                              | packages/renderer/src/shaders/CustomPrograms.ts:255 (programsReady)                 |    12 |     1 | medium   |
| D25 | Releasing a WebGPU shader replacement leaves its asynchronous registration promise waiting                                                                                                                          | packages/renderer/src/shaders/CustomPrograms.ts:147 (settled)                       |    14 |     2 | medium   |
| D26 | Registering during a WebGL context loss overwrites the last working shader source                                                                                                                                   | packages/renderer/src/shaders/CustomPrograms.ts:141 (register)                      |    14 |     2 | medium   |
| D27 | Registering an existing shader during context loss reports compilation success though nothing was compiled                                                                                                          | packages/renderer/src/shaders/CustomPrograms.ts:135 (register)                      |    15 |     1 | medium   |
| D28 | The default GLSL prelude describes the group transform as the renderer view                                                                                                                                         | packages/renderer/src/shaders/customPrelude.ts:17 (CUSTOM_VERT_SRC)                 |    15 |     1 | low      |
| D29 | A custom mesh paint can link its position input to a location away from the mesh buffer                                                                                                                             | packages/renderer/src/shaders/CustomPrograms.ts:23 (compileCustomProgram)           |    15 |     2 | medium   |
| D30 | The documented world-space modulo can shift a pattern by several pixels                                                                                                                                             | packages/renderer/src/shaders/customPrelude.ts:29 (CUSTOM_VERT_SRC contract)        |    16 |     1 | low      |
| D31 | Readiness skips pipelines started by picking with the last rendered shader, so it can report completion while they are still pending                                                                                | packages/renderer/src/shaders/CustomPrograms.ts:327 (programsReady)                 |    17 |     1 | low      |
