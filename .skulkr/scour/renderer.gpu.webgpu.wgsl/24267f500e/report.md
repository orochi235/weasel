# renderer.gpu.webgpu.wgsl: saturation

Repeated blind reviews of the area `renderer.gpu.webgpu.wgsl` (19 files, 1145 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.23. `skulkr scour report renderer.gpu.webgpu.wgsl` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       18 |       32.3 |   14.3 |    23.9% |       – |
| all sources | Chao2     |         7 |       18 |        6.0 |   14.3 |    23.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                             | where                                                                  | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------|------:|------:|----------|
| D1  | the a_-prefixed alias of an unprefixed vertex input can override a real a_-named input, so its location depends on declaration order                               | packages/renderer/src/gpu/webgpu/wgslEntries.ts:70                     |     – |     0 | low      |
| D2  | A synthesized a_-prefixed alias of an unprefixed WGSL vertex input can replace an explicitly declared a_-named input, so its location depends on declaration order | packages/renderer/src/gpu/webgpu/wgslEntries.ts:68                     |     1 |     1 | –        |
| D3  | Non-batched patterns enlarge explicitly small tiles                                                                                                                | packages/renderer/src/gpu/webgpu/wgsl/patternFill.ts:10 (shadePaint)   |     2 |     1 | low      |
| D4  | A partial destination-out can leave a pick ID on a pixel below minAlpha                                                                                            | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:32 (fs)           |     2 |     2 | medium   |
| D5  | Source-in group picking can claim pixels the group never paints                                                                                                    | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:35 (fs)           |     2 |     1 | medium   |
| D6  | A semicolon in a directive comment breaks paint and custom shader assembly                                                                                         | packages/renderer/src/gpu/webgpu/wgslLexical.ts:112 (liftDirectives)   |     2 |     5 | medium   |
| D7  | Whitespace after var hides a uniform binding from reflection                                                                                                       | packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)      |     2 |     5 | medium   |
| D8  | A type alias makes a registered shader's uniform block unbindable                                                                                                  | packages/renderer/src/gpu/webgpu/wgslReflect.ts:119 (parseType)        |     2 |     5 | medium   |
| D9  | A vertex input struct alias hides its attribute locations                                                                                                          | packages/renderer/src/gpu/webgpu/wgslEntries.ts:56 (inputsOf)          |     2 |     4 | medium   |
| D10 | A fragment output struct alias hides its attachment locations                                                                                                      | packages/renderer/src/gpu/webgpu/wgslEntries.ts:80 (reflectEntries)    |     2 |     3 | medium   |
| D11 | A copy group leaves stale IDs where it clears the parent                                                                                                           | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:35 (fs)           |     2 |     1 | medium   |
| D12 | Named arithmetic array lengths fail uniform reflection                                                                                                             | packages/renderer/src/gpu/webgpu/wgslReflect.ts:119 (parseType)        |     2 |     2 | low      |
| D13 | Unicode texture names silently drop the binding from the pipeline layout                                                                                           | packages/renderer/src/gpu/webgpu/wgslReflect.ts:217 (reflectWgsl)      |     2 |     2 | low      |
| D14 | Carriage-return line endings hide shader declarations after a comment                                                                                              | packages/renderer/src/gpu/webgpu/wgslLexical.ts:12 (stripWgslComments) |     3 |     1 | low      |
| D15 | Constant expressions in shader attributes fail program creation                                                                                                    | packages/renderer/src/gpu/webgpu/wgslLexical.ts:65 (attributeInt)      |     4 |     1 | medium   |
| D16 | Entry reflection loses an attribute when two input scopes reuse its name                                                                                           | packages/renderer/src/gpu/webgpu/wgslEntries.ts:69 (reflectEntries)    |     4 |     1 | low      |
| D17 | Fully erased pixels retain their pick IDs when the alpha threshold is zero                                                                                         | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:32 (fs)           |     5 |     1 | medium   |
| D18 | A transparent source pixel makes the ID composite evaluate a zero denominator                                                                                      | packages/renderer/src/gpu/webgpu/wgsl/idComposite.ts:20 (fs)           |     6 |     1 | medium   |
