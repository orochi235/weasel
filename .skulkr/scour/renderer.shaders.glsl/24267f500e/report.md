# renderer.shaders.glsl: saturation

Repeated blind reviews of the area `renderer.shaders.glsl` (14 files, 914 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: the next defect would cost about $0.44, over the limit of $0.37 (4× the $0.09 going rate). The next defect should cost about $0.44. `skulkr ledger report renderer.shaders.glsl` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $1.13 |    $1.13 |     2.6 |
|   2 | claude |        0 |   0 |        1 |   1 |   0 |        1.0 |    0.0 |     0.0% | $0.74 |    $1.87 |     2.2 |
|   3 | claude |        2 |   1 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.74 |    $1.31 |     1.9 |
|   4 | claude |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    37.5% | $0.94 |    $1.18 |     2.4 |
|   5 | claude |        0 |   0 |        3 |   2 |   1 |        3.4 |    0.4 |    40.0% | $1.36 |    $1.64 |     3.4 |
|   6 | claude |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    41.7% | $0.81 |    $1.91 |     1.9 |
|   7 | claude |        2 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |    12.5% | $0.77 |    $2.16 |     2.2 |
|   8 | codex  |        2 |   1 |        4 |   2 |   1 |        4.4 |    0.4 |    25.0% | $0.15 |    $1.66 |     0.1 |
|   9 | codex  |        6 |   6 |       10 |   8 |   1 |       22.4 |   12.4 |    59.7% | $0.34 |    $0.70 |     1.3 |
|  10 | codex  |        6 |   3 |       13 |   8 |   4 |       20.2 |    7.2 |    37.9% | $0.26 |    $0.56 |     1.0 |
|  11 | codex  |        6 |   2 |       15 |   7 |   6 |       18.7 |    3.7 |    23.9% | $0.31 |    $0.50 |     1.2 |
|  12 | codex  |        7 |   2 |       17 |   7 |   6 |       20.7 |    3.7 |    18.9% | $0.34 |    $0.46 |     1.7 |
|  13 | codex  |        7 |   3 |       20 |   9 |   6 |       26.2 |    6.2 |    20.8% | $0.41 |    $0.42 |     1.8 |
|  14 | codex  |        6 |   6 |       25 |  14 |   6 |       40.2 |   15.2 |    29.9% | $0.43 |    $0.35 |     2.6 |
|  15 | codex  |        7 |   3 |       28 |  13 |  10 |       35.9 |    7.9 |    23.0% | $0.45 |    $0.33 |     2.7 |
|  16 | codex  |        7 |   1 |       29 |  13 |   7 |       40.3 |   11.3 |    21.3% | $0.57 |    $0.34 |     3.7 |
|  17 | codex  |        5 |   1 |       30 |  13 |   8 |       39.9 |    9.9 |    19.8% | $0.43 |    $0.34 |     2.2 |
|  18 | codex  |        4 |   0 |       30 |  13 |   8 |       40.0 |   10.0 |    18.6% | $0.40 |    $0.35 |     2.2 |
|  19 | codex  |        3 |   2 |       32 |  15 |   8 |       45.3 |   13.3 |    21.1% | $0.49 |    $0.35 |     3.2 |
|  20 | codex  |        3 |   2 |       34 |  16 |   9 |       47.5 |   13.5 |    21.6% | $0.63 |    $0.34 |     3.4 |
|  21 | codex  |        3 |   1 |       35 |  16 |   9 |       48.5 |   13.5 |    20.8% | $0.56 |    $0.35 |     2.9 |
|  22 | codex  |        3 |   0 |       35 |  14 |  11 |       43.5 |    8.5 |    17.1% | $0.46 |    $0.36 |     2.7 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         4 |        5 |        5.1 |    0.1 |     3.0% |       – |
| all sources    | Chao2     |        23 |       37 |       22.0 |   94.0 |    71.8% |       – |
| claude × codex | Chapman   |         – |       35 |      131.0 |   96.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                | where                                                                                                                   | first | claude | codex | severity |
|-----|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | ID injection's collision check omits weasel_main, so a shader already defining that helper gets a duplicate definition and fails to compile                           | packages/renderer/src/shaders/idOutput.ts:58                                                                            |     – |      0 |     0 | medium   |
| D2  | pickId 0 passes validation and is written with opaque alpha, overwriting an earlier positive ID with the no-claim value                                               | packages/renderer/src/shaders/idOutput.ts:74                                                                            |     – |      0 |     0 | medium   |
| D3  | Text layer decides area coverage from the model's x/y columns, ignoring the glyph's own turn and oblique                                                              | packages/renderer/src/shaders/glyphLayer.ts:84 (glyphLayerVertSrc, area branch)                                         |     1 |      3 |     0 | low      |
| D4  | Id output rewrite silently does nothing when the color output declaration does not start its own line                                                                 | packages/renderer/src/shaders/idOutput.ts:31 (COLOR_OUT / ANY_OUT, withIdOutput)                                        |     3 |      1 |     0 | low      |
| D5  | ANY_OUT matches a function's `out` parameter written on its own line, so withIdOutput counts a second output and skips the rewrite, leaving the shader writing no ids | packages/renderer/src/shaders/idOutput.ts:31 (ANY_OUT, used by withIdOutput at :46)                                     |     4 |      2 |     0 | medium   |
| D6  | Pattern fill applies u_opacity after the color matrix, while gradient and batch fills apply it before, so pattern opacity comes out inconsistent with the other fills | packages/renderer/src/shaders/patternFill.ts:46 (PATTERN_PAINT_GLSL shadePaint)                                         |     6 |      1 |     1 | low      |
| D7  | The picking ID rewrite's collision check omits weasel_main, so a shader already declaring a no-argument helper of that name can fail compilation after the rewrite    | packages/renderer/src/shaders/idOutput.ts:50                                                                            |     8 |      0 |     1 | –        |
| D8  | stripComments does not end a line comment at a lone CR, so a CR-only line comment swallows the rest of a valid shader                                                 | packages/renderer/src/shaders/glslSource.ts:7 (stripComments)                                                           |     9 |      0 |     3 | low      |
| D9  | A forward declaration of main makes wrappableFrag refuse the shader, disabling picking and group color                                                                | packages/renderer/src/shaders/idOutput.ts:59 (wrappableFrag)                                                            |     9 |      0 |     1 | low      |
| D10 | Group color wrapping can make fragment shaders with explicit qualifiers fail to compile                                                                               | packages/renderer/src/shaders/kitColor.ts:36 (withKitColor)                                                             |     9 |      0 |     2 | medium   |
| D11 | Declarations in alternate GLSL preprocessor branches are all counted, which can disable picking and group color on the active shader                                  | packages/renderer/src/shaders/idOutput.ts:59 (wrappableFrag)                                                            |     9 |      0 |     5 | medium   |
| D12 | Rewriting multiline GLSL declarations changes the line count, so compile errors point to the wrong source line                                                        | packages/renderer/src/shaders/idOutput.ts:62 (wrappableFrag)                                                            |     9 |      0 |     4 | low      |
| D13 | An identifier in the custom vertex stage can collide with a kit uniform injected by withKitColor                                                                      | packages/renderer/src/shaders/kitColor.ts:23 (withKitColor)                                                             |     9 |      0 |     3 | low      |
| D14 | A small radial gradient fails to reach its final stop at its radius                                                                                                   | packages/renderer/src/shaders/gradFill.ts:56 (shadePaint)                                                               |    10 |      0 |     2 | low      |
| D15 | A color output whose location 0 is given by a macro is not recognized, so the shader is not wrapped                                                                   | packages/renderer/src/shaders/idOutput.ts:41 (COLOR_OUT)                                                                |    10 |      0 |     1 | low      |
| D16 | A custom variable whose name contains the fade uniform's name disables group color                                                                                    | packages/renderer/src/shaders/kitColor.ts:25 (withKitColor)                                                             |    10 |      0 |     2 | low      |
| D17 | A user shader name that merely resembles a kit picking name, without actually colliding, makes withIdOutput skip the rewrite and suppresses picking                   | packages/renderer/src/shaders/idOutput.ts:91 (withIdOutput)                                                             |    11 |      0 |     2 | low      |
| D18 | stripComments ends a line comment at a backslash-continued newline, so the comment's continuation is exposed as code in the rewritten shader                          | packages/renderer/src/shaders/glslSource.ts:6 (stripComments)                                                           |    11 |      0 |     1 | low      |
| D19 | Editing a registered shader source in place defeats replacement, so re-registering the mutated program is not seen as a change                                        | packages/renderer/src/shaders/registerProgram.ts:168 (registerProgram)                                                  |    12 |      0 |     2 | medium   |
| D20 | Unpremultiplication darkens translucent texture edges before an alpha-raising color matrix                                                                            | packages/renderer/src/shaders/straightRgb.ts:8 (straightRgb)                                                            |    12 |      0 |     1 | low      |
| D21 | A fragment shader that declares its own color-bias uniform collides with the one withKitColor injects, so the custom program fails to compile                         | packages/renderer/src/shaders/kitColor.ts:25 (withKitColor)                                                             |    13 |      0 |     1 | low      |
| D22 | A uniform in the custom vertex stage can collide with the picking uniform withIdOutput generates in the fragment stage                                                | packages/renderer/src/shaders/idOutput.ts:91 (withIdOutput)                                                             |    13 |      0 |     1 | low      |
| D23 | The WGSL registration contract overstates which fragment entry points are accepted                                                                                    | packages/renderer/src/shaders/registerProgram.ts:71 (ProgramSource)                                                     |    13 |      0 |     1 | medium   |
| D24 | Function-like macros can hide raw framebuffer coordinates from retained-layer detection                                                                               | packages/renderer/src/shaders/glslSource.ts:205 (expandedGlsl)                                                          |    14 |      0 |     5 | medium   |
| D25 | A scoped output-name macro makes a valid fragment shader fail to compile after wrapping                                                                               | packages/renderer/src/shaders/idOutput.ts:70 (colorOutput)                                                              |    14 |      0 |     5 | medium   |
| D26 | Macro-generated fragment declarations are not recognized, silently dropping group color and picking                                                                   | packages/renderer/src/shaders/idOutput.ts:54 (entryPoints), packages/renderer/src/shaders/idOutput.ts:65 (colorOutput)  |    14 |      0 |     4 | medium   |
| D27 | An irrelevant extension macro can disable both fragment wrappers                                                                                                      | packages/renderer/src/shaders/glslSource.ts:102 (glslInteger)                                                           |    14 |      0 |     1 | low      |
| D28 | Unwrapped custom shaders can have their own user uniforms overwritten by group setup                                                                                  | packages/renderer/src/shaders/kitColor.ts:55 (setKitColor), packages/renderer/src/shaders/kitUniforms.ts:7 (kitUniform) |    14 |      0 |     4 | low      |
| D29 | Conic gradient sampling is undefined on the vertical line through its center                                                                                          | packages/renderer/src/shaders/gradFill.ts:58 (GRAD_PAINT_GLSL shadePaint)                                               |    14 |      0 |     3 | low      |
| D30 | An unsigned preprocessor condition is evaluated wrongly, so the wrapper can rename the inactive entry point                                                           | packages/renderer/src/shaders/glslSource.ts:91 (glslInteger)                                                            |    15 |      0 |     1 | medium   |
| D31 | The documented whole-module WGSL vertex override makes the program fail to draw                                                                                       | packages/renderer/src/shaders/registerProgram.ts:71 (ProgramSource)                                                     |    15 |      0 |     2 | low      |
| D32 | The registration docs promise an immediate exception for a backend mismatch that only comes up during lazy drawing                                                    | packages/renderer/src/shaders/registerProgram.ts:176 (registerProgram)                                                  |    15 |      0 |     2 | low      |
| D33 | Instanced glyph coverage uses the horizontal device scale for both axes, so coverage is wrong when the vertical scale differs                                         | packages/renderer/src/shaders/glyphLayer.ts:99 (glyphLayerVertSrc)                                                      |    16 |      0 |     1 | low      |
| D34 | Function-like macros in GLSL preprocessor conditionals are not evaluated, which disables shader wrapping                                                              | packages/renderer/src/shaders/glslSource.ts:68 (expand)                                                                 |    17 |      0 |     1 | medium   |
| D35 | Layout qualifiers injected by the fragment wrapper can be rewritten by the shader's own macros                                                                        | packages/renderer/src/shaders/idOutput.ts:123 (wrappableFrag)                                                           |    19 |      0 |     4 | medium   |
| D36 | An empty macro before an output qualifier can disable shader wrapping                                                                                                 | packages/renderer/src/shaders/glslSource.ts:156 (expandTokens)                                                          |    19 |      0 |     2 | low      |
| D37 | A __LINE__ read in shader code makes the shader unwrappable, disabling group color and picking                                                                        | packages/renderer/src/shaders/glslSource.ts:291 (scanGlsl)                                                              |    20 |      0 |     2 | low      |
| D38 | The documented uniform upload table gives the wrong GL calls for untyped integer values                                                                               | packages/renderer/src/shaders/registerProgram.ts:22 (ShaderUniform)                                                     |    20 |      0 |     2 | low      |
| D39 | Renaming a macro-spelled entry point rewrites one of two identical macro definitions, making the redefinition invalid so the shader fails to compile                  | packages/renderer/src/shaders/idOutput.ts:120 (wrappableFrag)                                                           |    21 |      0 |     1 | low      |
