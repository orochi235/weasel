# icons-plugin: saturation

Repeated blind reviews of the area `icons-plugin` (12 files, 1172 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.16, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $2.28. `skulkr scour report icons-plugin` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.08 |     0.2 |
|   2 | claude |        5 |   5 |        7 |   7 |   0 |       17.5 |   10.5 |    75.0% | $1.74 |    $0.27 |     6.1 |
|   3 | claude |        2 |   2 |        9 |   8 |   1 |       18.3 |    9.3 |    71.1% | $2.03 |    $0.44 |     7.6 |
|   4 | claude |        3 |   2 |       11 |   9 |   2 |       26.2 |   15.2 |    60.3% | $1.08 |    $0.46 |     4.8 |
|   5 | claude |        2 |   0 |       11 |   8 |   2 |       23.8 |   12.8 |    47.4% | $1.30 |    $0.57 |     6.0 |
|   6 | claude |        4 |   2 |       13 |   9 |   3 |       24.3 |   11.3 |    41.8% | $1.27 |    $0.58 |     5.7 |
|   7 | claude |        4 |   1 |       14 |   8 |   4 |       20.9 |    6.9 |    28.6% | $1.47 |    $0.65 |     6.4 |
|   8 | claude |        4 |   1 |       15 |   8 |   4 |       22.0 |    7.0 |    25.0% | $1.36 |    $0.69 |     6.5 |
|   9 | claude |        4 |   2 |       17 |   9 |   5 |       24.2 |    7.2 |    24.7% | $1.53 |    $0.70 |     7.3 |
|  10 | claude |        3 |   2 |       19 |  11 |   5 |       29.9 |   10.9 |    28.5% | $1.56 |    $0.71 |     6.9 |
|  11 | claude |        3 |   1 |       20 |  12 |   5 |       33.1 |   13.1 |    29.9% | $1.36 |    $0.74 |     6.1 |
|  12 | claude |        3 |   0 |       20 |  11 |   5 |       31.1 |   11.1 |    25.4% | $1.52 |    $0.82 |     6.8 |
|  13 | claude |        2 |   0 |       20 |  11 |   4 |       34.0 |   14.0 |    24.7% | $1.42 |    $0.89 |     6.8 |
|  14 | claude |        6 |   3 |       23 |  14 |   3 |       53.3 |   30.3 |    28.2% | $2.77 |    $0.89 |     8.6 |
|  15 | claude |        3 |   0 |       23 |  13 |   4 |       42.7 |   19.7 |    24.4% | $1.88 |    $0.98 |     6.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |        14 |       22 |       35.4 |   13.4 |    23.0% |       – |
| all sources    | Chao2     |        15 |       23 |       42.7 |   19.7 |    24.4% |       – |
| codex × claude | Chapman   |         – |       23 |       33.5 |   10.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                    | where                                                                                                                                                                 | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Chunk substitution rewrites ordinary app string literals that match a placeholder marker, injecting icon data or failing the build on an unknown variant                  | packages/icons-plugin/src/index.ts:151                                                                                                                                |     1 |     1 |      0 | medium   |
| D2  | Production watch builds do not add icon table JSON to the watch list, so catalog edits leave stale glyphs in the output                                                   | packages/icons-plugin/src/index.ts:189                                                                                                                                |     1 |     1 |      2 | medium   |
| D3  | Dev load emits the variant as an object literal, so a glyph named `__proto__` becomes the prototype and disappears                                                        | packages/icons-plugin/src/index.ts:226 (load)                                                                                                                         |     2 |     0 |      1 | low      |
| D4  | A dynamic import() of an icons.gen module is not followed and draws no warning, unlike every other unfollowed form                                                        | packages/icons-plugin/src/rewrite.ts:55 (rewriteIconCalls)                                                                                                            |     2 |     0 |      5 | medium   |
| D5  | workspacePackageDirs reads only `dir/*` patterns and the `workspaces` field, so other workspace layouts lose their packages and the upward walk passes the workspace root | packages/icons-plugin/src/tables.ts:96 (workspacePackageDirs), packages/icons-plugin/src/tables.ts:127 (reachableTables)                                              |     2 |     0 |     11 | low      |
| D6  | The dev table watcher takes in any regenerated table under the watched tree, including namespaces the app never uses                                                      | packages/icons-plugin/src/index.ts:73 (watchTables)                                                                                                                   |     2 |     0 |      2 | low      |
| D7  | settle reports a multi-colon ref as an unknown namespace, naming the whole ref as the namespace                                                                           | packages/icons-plugin/src/catalog.ts:84 (settle)                                                                                                                      |     2 |     0 |      3 | low      |
| D8  | A require() of an icons.gen module is neither rewritten nor warned about                                                                                                  | packages/icons-plugin/src/rewrite.ts:55 (rewriteIconCalls)                                                                                                            |     3 |     0 |      2 | medium   |
| D9  | buildEnd prunes and settles the catalog against the partial module graph left by a failed build                                                                           | packages/icons-plugin/src/index.ts:212 (buildEnd)                                                                                                                     |     3 |     0 |      5 | medium   |
| D10 | reachableTables walks past a project root with no `workspaces` field and merges an enclosing checkout's tables over the app's own                                         | packages/icons-plugin/src/tables.ts:113 (reachableTables)                                                                                                             |     4 |     0 |      1 | low      |
| D11 | Library renderChunk annotates a ref literal in a JSX attribute, producing invalid JSX in a jsx-preserving build                                                           | packages/icons-plugin/src/annotate.ts:27 (annotateRefs)                                                                                                               |     4 |     0 |      1 | low      |
| D12 | When the dev catalog merges tables, a package copy in an outer node_modules overrides the glyphs of the nearer copy                                                       | packages/icons-plugin/src/tables.ts:113 (reachableTables), packages/icons-plugin/src/catalog.ts:60 (iconCatalog add)                                                  |     6 |     0 |      2 | low      |
| D13 | A bare icons.gen specifier is first resolved as a path relative to the importer instead of as a package                                                                   | packages/icons-plugin/src/index.ts:43 (genFiles), packages/icons-plugin/src/index.ts:179 (transform's namespaceOf), packages/icons-plugin/src/tables.ts:131 (genFile) |     6 |     0 |      1 | low      |
| D14 | Dev and build disagree on which tables the app holds: dev takes every reachable table, build only those of transformed modules                                            | packages/icons-plugin/src/index.ts:220 (configResolved), packages/icons-plugin/src/catalog.ts:80 (settle)                                                             |     7 |     0 |      3 | medium   |
| D15 | Reading a table while it is being rewritten fails the dev transform, though the watcher's read of the same file tolerates a partial file                                  | packages/icons-plugin/src/tables.ts:10 (tableBeside)                                                                                                                  |     8 |     0 |      2 | low      |
| D16 | namespaceIn misses a compiled icons.gen module whose call is not spelled `scopedIcon(`                                                                                    | packages/icons-plugin/src/tables.ts:16 (namespaceIn)                                                                                                                  |     9 |     0 |      1 | low      |
| D17 | The fallback for modules that fail to parse drops an annotated ref that contains a CRLF line continuation                                                                 | packages/icons-plugin/src/collect.ts:5 (ANNOTATED, used by collectIconRefs)                                                                                           |     9 |     0 |      1 | low      |
| D18 | Library-mode annotation check throws on a chunk that is not a strict ES module when it holds a \u or \x escape                                                            | packages/icons-plugin/src/annotate.ts:10 (unannotated)                                                                                                                |    10 |     0 |      1 | low      |
| D19 | A package.json with a UTF-8 BOM makes every transform under it throw                                                                                                      | packages/icons-plugin/src/tables.ts:40 (named), :30 (declaredTables), :97 (workspacePackageDirs)                                                                      |    10 |     0 |      1 | low      |
| D20 | A rewritten icon call placed right after a `/` forms `//` and turns the rest of the line into a comment                                                                   | packages/icons-plugin/src/rewrite.ts:94 (rewriteIconCalls)                                                                                                            |    11 |     0 |      1 | low      |
| D21 | Under esbuild, the post-order compiled-module plugin turns every non-JS asset into JS, breaking the library build                                                         | packages/icons-plugin/src/index.ts:119 (compiledPlugin)                                                                                                               |    14 |     0 |      1 | high     |
| D22 | Under esbuild, every source module the plugin passes over gets a loader guessed from its extension, overriding the build's `loader` option                                | packages/icons-plugin/src/index.ts:229 (weasel-icons plugin object, esbuild key)                                                                                      |    14 |     0 |      1 | medium   |
| D23 | pnpm-workspace.yaml parsing drops a `packages:` list written at column 0 or containing a column-0 comment                                                                 | packages/icons-plugin/src/tables.ts:91 (pnpmWorkspacePatterns)                                                                                                        |    14 |     0 |      1 | low      |
