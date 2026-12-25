# renderer.gpu.webgpu.wgsl: saturation

Repeated blind reviews of the area `renderer.gpu.webgpu.wgsl` (20 files, 1145 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: the next defect would cost about $0.36, over the limit of $0.34 (4× the $0.08 going rate). The next defect should cost about $0.36. `skulkr scour report renderer.gpu.webgpu.wgsl` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.14 |    $0.14 |     0.1 |
|   2 | codex  |       11 |  11 |       12 |  12 |   0 |       45.0 |   33.0 |    84.6% | $0.44 |    $0.05 |     2.1 |
|   3 | codex  |        7 |   1 |       13 |   7 |   6 |       15.7 |    2.7 |    19.8% | $0.35 |    $0.07 |     1.4 |
|   4 | codex  |        6 |   2 |       15 |   8 |   3 |       23.0 |    8.0 |    24.6% | $0.36 |    $0.09 |     1.4 |
|   5 | codex  |        6 |   1 |       16 |   8 |   3 |       24.5 |    8.5 |    20.4% | $0.41 |    $0.11 |     1.8 |
|   6 | codex  |        4 |   1 |       17 |   9 |   3 |       28.3 |   11.3 |    21.5% | $0.27 |    $0.12 |     0.9 |
|   7 | codex  |        8 |   0 |       17 |   7 |   4 |       22.3 |    5.3 |    13.1% | $0.33 |    $0.14 |     1.3 |
|   8 | codex  |        7 |   2 |       19 |   9 |   3 |       30.8 |   11.8 |    15.5% | $0.40 |    $0.14 |     2.0 |
|   9 | codex  |        7 |   1 |       20 |  10 |   1 |       40.0 |   20.0 |    16.0% | $0.38 |    $0.15 |     1.7 |
|  10 | codex  |        5 |   1 |       21 |  11 |   1 |       45.8 |   24.8 |    16.1% | $0.31 |    $0.16 |     1.3 |
|  11 | codex  |        6 |   1 |       22 |  11 |   2 |       49.5 |   27.5 |    14.2% | $0.45 |    $0.17 |     2.5 |
|  12 | codex  |        6 |   0 |       22 |  10 |   3 |       37.3 |   15.3 |    11.6% | $0.31 |    $0.19 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       14 |       16.2 |    2.2 |     6.8% |       – |
| all sources | Chao2     |        13 |       23 |       12.0 |   18.6 |    12.7% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                         | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|------:|------:|----------|
| D1  | the a_-prefixed alias of an unprefixed vertex input can override a real a_-named input, so its location depends on declaration order                               | packages/renderer/src/gpu/webgpu/wgslEntries.ts:70                            |     – |     0 | low      |
| D2  | A synthesized a_-prefixed alias of an unprefixed WGSL vertex input can replace an explicitly declared a_-named input, so its location depends on declaration order | packages/renderer/src/gpu/webgpu/wgslEntries.ts:68                            |     1 |     1 | –        |
| D3  | Non-batched patterns enlarge explicitly small tiles                                                                                                                | packages/renderer/src/gpu/webgpu/wgsl/patternFill.ts:10 (shadePaint)          |     2 |     1 | low      |
| D4  | A partial destination-out can leave a pick ID on a pixel below minAlpha                                                                                            | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:32 (fs)                  |     2 |     2 | medium   |
| D5  | Source-in group picking can claim pixels the group never paints                                                                                                    | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:35 (fs)                  |     2 |     1 | medium   |
| D6  | A semicolon in a directive comment breaks paint and custom shader assembly                                                                                         | packages/renderer/src/gpu/webgpu/wgslLexical.ts:112 (liftDirectives)          |     2 |     7 | medium   |
| D7  | Whitespace after var hides a uniform binding from reflection                                                                                                       | packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)             |     2 |    11 | medium   |
| D8  | A type alias makes a registered shader's uniform block unbindable                                                                                                  | packages/renderer/src/gpu/webgpu/wgslReflect.ts:119 (parseType)               |     2 |    11 | medium   |
| D9  | A vertex input struct alias hides its attribute locations                                                                                                          | packages/renderer/src/gpu/webgpu/wgslEntries.ts:56 (inputsOf)                 |     2 |    10 | medium   |
| D10 | A fragment output struct alias hides its attachment locations                                                                                                      | packages/renderer/src/gpu/webgpu/wgslEntries.ts:80 (reflectEntries)           |     2 |     9 | medium   |
| D11 | A copy group leaves stale IDs where it clears the parent                                                                                                           | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:35 (fs)                  |     2 |     1 | medium   |
| D12 | Named arithmetic array lengths fail uniform reflection                                                                                                             | packages/renderer/src/gpu/webgpu/wgslReflect.ts:119 (parseType)               |     2 |     3 | low      |
| D13 | Unicode texture names silently drop the binding from the pipeline layout                                                                                           | packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)             |     2 |     5 | low      |
| D14 | Carriage-return line endings hide shader declarations after a comment                                                                                              | packages/renderer/src/gpu/webgpu/wgslLexical.ts:12 (stripWgslComments)        |     3 |     6 | low      |
| D15 | Constant expressions in shader attributes fail program creation                                                                                                    | packages/renderer/src/gpu/webgpu/wgslLexical.ts:65 (attributeInt)             |     4 |     4 | medium   |
| D16 | Entry reflection loses an attribute when two input scopes reuse its name                                                                                           | packages/renderer/src/gpu/webgpu/wgslEntries.ts:69 (reflectEntries)           |     4 |     1 | low      |
| D17 | Fully erased pixels retain their pick IDs when the alpha threshold is zero                                                                                         | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:32 (fs)                  |     5 |     1 | medium   |
| D18 | A transparent source pixel makes the ID composite evaluate a zero denominator                                                                                      | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:20 (fs)                  |     6 |     1 | medium   |
| D19 | A compositing operator can assign an ID to an empty source pixel                                                                                                   | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:54 (fs)                  |     8 |     1 | medium   |
| D20 | Unicode shader entry-point names are rejected                                                                                                                      | packages/renderer/src/gpu/webgpu/wgslEntries.ts:41 (entry)                    |     8 |     2 | low      |
| D21 | A type alias for a fragment entry's input struct hides its position builtin, so retained rendering does not see that the shader reads position                     | packages/renderer/src/gpu/webgpu/wgslEntries.ts:58 (fragmentHasPositionInput) |     9 |     2 | medium   |
| D22 | A one-element sampler array disappears from WGSL name lookup                                                                                                       | packages/renderer/src/gpu/webgpu/wgslNames.ts:23 (wgslTextureArrays)          |    10 |     1 | low      |
| D23 | Arrays of uniform records cannot be set through command uniforms                                                                                                   | packages/renderer/src/gpu/webgpu/wgslUniforms.ts:134 (uniformElements)        |    11 |     1 | medium   |
