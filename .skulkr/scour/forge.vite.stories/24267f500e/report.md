# forge.vite.stories: saturation

Repeated blind reviews of the area `forge.vite.stories` (10 files, 1033 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.10. `skulkr scour report forge.vite.stories` rewrites this file from the ledger.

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
| all sources | Chao2     |        33 |       42 |        5.0 |   21.8 |    10.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                         | where                                                                       | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|----------|
| D1  | An older story wrapper resolution can overwrite a newer result for the same file.                                                                                              | packages/forge/src/vite/storyIndex.ts (settle)                              |     1 |     5 | medium   |
| D2  | TypeDoc enrichment can omit metadata for props selected by a second Pick of the same source type.                                                                              | packages/forge/src/vite/typedoc/index.ts (collect)                          |     1 |     5 | medium   |
| D3  | A shell config can drop its whole capture allowlist without warning                                                                                                            | packages/forge/src/vite/shellTitle.ts:70 (shellAllowOrigins)                |     2 |     1 | medium   |
| D4  | A removed shell config leaves its dropped-origin warning suppressed                                                                                                            | packages/forge/src/vite/shellTitle.ts:92 (readShellFields)                  |     2 |     3 | low      |
| D5  | A newly added helper can change import resolution without re-indexing its stories                                                                                              | packages/forge/src/vite/storyIndex.ts:117 (createStoryIndex, update)        |     2 |     1 | medium   |
| D6  | A colliding story file can later appear in the index without a loaded importer                                                                                                 | packages/forge/src/vite/storyIndex.ts:132 (createStoryIndex, update)        |     2 |     4 | medium   |
| D7  | A file discovered in an outside brace alternative can be missed when added later                                                                                               | packages/forge/src/vite/storyGlob.ts:23 (globBase)                          |     2 |     2 | medium   |
| D8  | A repeated var declaration without an initializer erases its static value                                                                                                      | packages/forge/src/vite/topLevel.ts:24 (bindingsOf)                         |     2 |     4 | low      |
| D9  | Function body vars hide outer assignments in default parameter initializers                                                                                                    | packages/forge/src/vite/topLevel.ts:68 (scopeNames)                         |     2 |     4 | low      |
| D10 | Method locals hide outer assignments in computed method names                                                                                                                  | packages/forge/src/vite/topLevel.ts:114 (assignedNames)                     |     2 |     3 | low      |
| D11 | Case-local bindings hide outer assignments in the switch discriminant                                                                                                          | packages/forge/src/vite/topLevel.ts:104 (assignedNames)                     |     2 |     4 | low      |
| D12 | An ambiguous inner barrel can look like a successful export through an outer barrel                                                                                            | packages/forge/src/vite/trace.ts:68 (createTracer, declaring)               |     2 |     3 | low      |
| D13 | A qualified project type has no API definition                                                                                                                                 | packages/forge/src/vite/typeDefs.ts:52 (referencedNames)                    |     2 |     4 | medium   |
| D14 | A generic callback can pick up an unrelated API type definition                                                                                                                | packages/forge/src/vite/typeDefs.ts:55 (referencedNames)                    |     2 |     3 | low      |
| D15 | Spreading a local array of literal origins drops those origins from captures                                                                                                   | packages/forge/src/vite/shellTitle.ts:72 (shellAllowOrigins)                |     2 |     3 | medium   |
| D16 | A three-way ID collision is reported as a pair                                                                                                                                 | packages/forge/src/vite/titleReport.ts:64 (titleReport)                     |     2 |     4 | low      |
| D17 | Indexed-access props can inherit a comment from an unrelated property of the container                                                                                         | packages/forge/src/vite/typedoc/index.ts:137 (collect)                      |     2 |     4 | medium   |
| D18 | An inline ref handle loses its TypeDoc member documentation                                                                                                                    | packages/forge/src/vite/typedoc/index.ts:193 (handleOf)                     |     2 |     4 | medium   |
| D19 | Props passed through a generic component base lose their TypeDoc metadata                                                                                                      | packages/forge/src/vite/typedoc/index.ts:120 (propsTypeOf)                  |     2 |     4 | medium   |
| D20 | Overloaded function-valued ref properties lose their additional signatures                                                                                                     | packages/forge/src/vite/typedoc/index.ts:225 (memberDocs)                   |     2 |     2 | medium   |
| D21 | Ref member deprecation disappears during TypeDoc enrichment                                                                                                                    | packages/forge/src/vite/typedoc/index.ts:296 (withTypedoc)                  |     2 |     1 | medium   |
| D22 | TypeDoc enrichment can apply documentation from an omitted ref to its replacement.                                                                                             | packages/forge/src/vite/typedoc/index.ts:153 (collect)                      |     3 |     1 | medium   |
| D23 | TypeDoc comments are skipped when a source filename is already absolute                                                                                                        | packages/forge/src/vite/typedoc/index.ts:79 (suffixOf)                      |     4 |     1 | low      |
| D24 | Pick and Omit use the full base type for metadata when their keys are expressed with keyof.                                                                                    | packages/forge/src/vite/typedoc/index.ts:155 (collect)                      |     5 |     1 | medium   |
| D25 | Mapped props retain metadata under their original keys after key remapping.                                                                                                    | packages/forge/src/vite/typedoc/index.ts:139 (collect)                      |     5 |     1 | low      |
| D26 | Project types referenced through inline import types are missing from the API definitions.                                                                                     | packages/forge/src/vite/typeDefs.ts:57 (referencedNames)                    |     5 |     1 | low      |
| D27 | An in-flight wrapper resolution in settle can restore a story file removed by a concurrent unlink, inserting it back as an empty entry or overwriting a newer wrapper decision | packages/forge/src/vite/storyIndex.ts:105 (settle)                          |     – |     0 | medium   |
| D28 | Two separate implementations of the nearest package.json's name lookup disagree on the answer                                                                                  | packages/forge/src/vite/typedoc/index.ts:102 (packageNameOf)                |     – |     0 | low      |
| D29 | TypeDoc source paths written with `../` never match, so the component gets no TypeDoc docs                                                                                     | packages/forge/src/vite/typedoc/index.ts:76 (suffixOf)                      |     – |     0 | low      |
| D30 | A merged interface's definition prints only its first declaration                                                                                                              | packages/forge/src/vite/typeDefs.ts:55 (addTypeDef)                         |     – |     0 | low      |
| D31 | Workshop pages answer GET only, so HEAD for `/` or `/frame.html` falls through to vite's 404                                                                                   | packages/forge/src/vite/servePages.ts:27 (servePages middleware)            |     – |     0 | low      |
| D32 | TypeDoc prop docs keep the first declaration seen, so a prop redeclared after Omit<Base, 'x'> shows Base's comment instead of its own                                          | packages/forge/src/vite/typedoc/index.ts:141 (collect)                      |     – |     0 | medium   |
| D33 | addTypeDefs treats every identifier-shaped word in a type's text as a type reference, string literals and property names included                                              | packages/forge/src/vite/typeDefs.ts:39 (addTypeDefs)                        |     – |     0 | low      |
| D34 | TypeDoc lookup accepts a class component but reads no props from it, so its docs come out empty                                                                                | packages/forge/src/vite/typedoc/index.ts:84 (exportIn) / :118 (propsTypeOf) |     – |     0 | low      |
| D35 | A ref handle's accessor members lose their TypeDoc description                                                                                                                 | packages/forge/src/vite/typedoc/index.ts:205 (memberDocs)                   |     – |     0 | low      |
| D36 | A type definition declared `export default interface` prints with a stray `default` keyword                                                                                    | packages/forge/src/vite/typeDefs.ts:71 (addTypeDef)                         |     – |     0 | low      |
| D37 | Wrapper tracing stops at a local const alias, so a project helper re-exporting forge's meta that way is not recognized                                                         | packages/forge/src/vite/trace.ts:51 (declaring)                             |     – |     0 | low      |
| D38 | warnOnce's per-logger set of seen messages has no bound and never forgets, unlike registry's capped createWarnOnce                                                             | packages/forge/src/vite/warnOnce.ts:9 (warnOnce)                            |     – |     0 | low      |
| D39 | A component documented in one package hands its TypeDoc docs to a same-named component in an undocumented package                                                              | packages/forge/src/vite/typedoc/index.ts:81 (exportIn)                      |     – |     0 | medium   |
| D40 | TypeDoc prop docs are never found for a memo-wrapped component                                                                                                                 | packages/forge/src/vite/typedoc/index.ts:131 (collect)                      |     – |     0 | low      |
| D41 | A name exported by two `export *` modules resolves to the first one, where ES modules treat it as ambiguous and export neither                                                 | packages/forge/src/vite/trace.ts:61 (declaring)                             |     – |     0 | low      |
| D42 | A prop declared as a method signature gets no TypeDoc docs because entryDocs reads prop.comment while TypeDoc puts the comment on the signature                                | packages/forge/src/vite/typedoc/index.ts:62 (readTypedoc.component)         |     – |     0 | low      |
