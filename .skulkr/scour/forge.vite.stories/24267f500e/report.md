# forge.vite.stories: saturation

Repeated blind reviews of the area `forge.vite.stories` (10 files, 1033 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D1 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.10. `skulkr scour report forge.vite.stories` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.02 |    $0.01 |     0.2 |
|   2 | codex  |       21 |  19 |       21 |  19 |   2 |       66.1 |   45.1 |    68.2% | $0.32 |    $0.02 |     3.2 |
|   3 | codex  |       17 |   1 |       22 |   6 |  14 |       22.9 |    0.9 |     4.5% | $0.22 |    $0.03 |     2.0 |
|   4 | codex  |       16 |   1 |       23 |   6 |   3 |       27.5 |    4.5 |     8.0% | $0.25 |    $0.04 |     2.3 |
|   5 | codex  |       17 |   3 |       26 |   8 |   2 |       38.8 |   12.8 |     9.7% | $0.30 |    $0.04 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         6 |       26 |       39.3 |   13.3 |    10.0% |       – |
| claude      | Chao2     |        27 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        33 |       26 |        5.0 |   15.5 |    10.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                            | where                                                                | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1  | An older story wrapper resolution can overwrite a newer result for the same file.                 | packages/forge/src/vite/storyIndex.ts (settle)                       |     1 |     5 | medium   |
| D2  | TypeDoc enrichment can omit metadata for props selected by a second Pick of the same source type. | packages/forge/src/vite/typedoc/index.ts (collect)                   |     1 |     5 | medium   |
| D3  | A shell config can drop its whole capture allowlist without warning                               | packages/forge/src/vite/shellTitle.ts:70 (shellAllowOrigins)         |     2 |     1 | medium   |
| D4  | A removed shell config leaves its dropped-origin warning suppressed                               | packages/forge/src/vite/shellTitle.ts:92 (readShellFields)           |     2 |     3 | low      |
| D5  | A newly added helper can change import resolution without re-indexing its stories                 | packages/forge/src/vite/storyIndex.ts:117 (createStoryIndex, update) |     2 |     1 | medium   |
| D6  | A colliding story file can later appear in the index without a loaded importer                    | packages/forge/src/vite/storyIndex.ts:132 (createStoryIndex, update) |     2 |     4 | medium   |
| D7  | A file discovered in an outside brace alternative can be missed when added later                  | packages/forge/src/vite/storyGlob.ts:23 (globBase)                   |     2 |     2 | medium   |
| D8  | A repeated var declaration without an initializer erases its static value                         | packages/forge/src/vite/topLevel.ts:24 (bindingsOf)                  |     2 |     4 | low      |
| D9  | Function body vars hide outer assignments in default parameter initializers                       | packages/forge/src/vite/topLevel.ts:68 (scopeNames)                  |     2 |     4 | low      |
| D10 | Method locals hide outer assignments in computed method names                                     | packages/forge/src/vite/topLevel.ts:114 (assignedNames)              |     2 |     3 | low      |
| D11 | Case-local bindings hide outer assignments in the switch discriminant                             | packages/forge/src/vite/topLevel.ts:104 (assignedNames)              |     2 |     4 | low      |
| D12 | An ambiguous inner barrel can look like a successful export through an outer barrel               | packages/forge/src/vite/trace.ts:68 (createTracer, declaring)        |     2 |     3 | low      |
| D13 | A qualified project type has no API definition                                                    | packages/forge/src/vite/typeDefs.ts:52 (referencedNames)             |     2 |     4 | medium   |
| D14 | A generic callback can pick up an unrelated API type definition                                   | packages/forge/src/vite/typeDefs.ts:55 (referencedNames)             |     2 |     3 | low      |
| D15 | Spreading a local array of literal origins drops those origins from captures                      | packages/forge/src/vite/shellTitle.ts:72 (shellAllowOrigins)         |     2 |     3 | medium   |
| D16 | A three-way ID collision is reported as a pair                                                    | packages/forge/src/vite/titleReport.ts:64 (titleReport)              |     2 |     4 | low      |
| D17 | Indexed-access props can inherit a comment from an unrelated property of the container            | packages/forge/src/vite/typedoc/index.ts:137 (collect)               |     2 |     4 | medium   |
| D18 | An inline ref handle loses its TypeDoc member documentation                                       | packages/forge/src/vite/typedoc/index.ts:193 (handleOf)              |     2 |     4 | medium   |
| D19 | Props passed through a generic component base lose their TypeDoc metadata                         | packages/forge/src/vite/typedoc/index.ts:120 (propsTypeOf)           |     2 |     4 | medium   |
| D20 | Overloaded function-valued ref properties lose their additional signatures                        | packages/forge/src/vite/typedoc/index.ts:225 (memberDocs)            |     2 |     2 | medium   |
| D21 | Ref member deprecation disappears during TypeDoc enrichment                                       | packages/forge/src/vite/typedoc/index.ts:296 (withTypedoc)           |     2 |     1 | medium   |
| D22 | TypeDoc enrichment can apply documentation from an omitted ref to its replacement.                | packages/forge/src/vite/typedoc/index.ts:153 (collect)               |     3 |     1 | medium   |
| D23 | TypeDoc comments are skipped when a source filename is already absolute                           | packages/forge/src/vite/typedoc/index.ts:79 (suffixOf)               |     4 |     1 | low      |
| D24 | Pick and Omit use the full base type for metadata when their keys are expressed with keyof.       | packages/forge/src/vite/typedoc/index.ts:155 (collect)               |     5 |     1 | medium   |
| D25 | Mapped props retain metadata under their original keys after key remapping.                       | packages/forge/src/vite/typedoc/index.ts:139 (collect)               |     5 |     1 | low      |
| D26 | Project types referenced through inline import types are missing from the API definitions.        | packages/forge/src/vite/typeDefs.ts:57 (referencedNames)             |     5 |     1 | low      |
