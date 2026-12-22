# forge: saturation

Repeated blind reviews of the area `forge` (30 files, 2478 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.05. `skulkr scour report forge` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | codex  |        1 |   1 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.13 |    $0.08 |     0.2 |
|   3 | codex  |       17 |  17 |       21 |  21 |   0 |      161.0 |  140.0 |    95.2% | $0.56 |    $0.04 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         1 |       17 |          – |      – |        – |       – |
| all sources | Chao2     |         3 |       21 |        3.0 |  140.0 |    95.2% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                      | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------|------:|------:|----------|
| D1  | Story tests can render native stories with null state before initialState is seeded; runStory keeps the first render error               | packages/forge/src/test/runStory.tsx:37 (TestTrial)        |     1 |     1 | medium   |
| D2  | A timed-out story test whose setup.prepare is still pending mounts a React root into the detached container after the next run's cleanup | packages/forge/src/test/runStory.tsx:127                   |     1 |     1 | medium   |
| D3  | encodeKnob passes cyclic or BigInt-containing structured knobs to JSON.stringify, which throws instead of returning undefined            | packages/forge/src/route/url.ts:117 (encodeKnob)           |     1 |     1 | medium   |
| D4  | encodeKnob skips null for generic JSON knobs, so a shared explicit null reverts to the default when the link opens                       | packages/forge/src/route/url.ts:117 (encodeKnob)           |     2 |     1 | low      |
| D5  | The build output policy reads a different Vite configuration from the one the build uses                                                 | packages/forge/src/cli/cli.ts:21 (run)                     |     3 |     1 | medium   |
| D6  | A union control can collapse distinct variants into one choice                                                                           | packages/forge/src/csf/argsToSchema.ts:143 (variantsOf)    |     3 |     1 | medium   |
| D7  | Conditions on globals leave controls visible regardless of the toolbar                                                                   | packages/forge/src/csf/argsToSchema.ts:314 (conditionOf)   |     3 |     1 | medium   |
| D8  | Map and Set expandos are accepted as port-safe even though the port drops them                                                           | packages/forge/src/csf/portSafe.ts:73 (isPortSafe)         |     3 |     1 | medium   |
| D9  | Reset-all misses uncontrolled args that were previously cleared                                                                          | packages/forge/src/csf/shims/preview-api.ts:38 (resetArgs) |     3 |     1 | medium   |
| D10 | Conditions see a partial object while the story renders the restored object                                                              | packages/forge/src/csf/argsToSchema.ts:355 (argsToSchema)  |     3 |     1 | medium   |
| D11 | Stateful color matchers classify identical names differently                                                                             | packages/forge/src/csf/argsToSchema.ts:337 (matched)       |     3 |     1 | low      |
| D12 | CSF args with literal dotted names are written as nested config                                                                          | packages/forge/src/csf/shims/preview-api.ts:35 (useArgs)   |     3 |     1 | medium   |
| D13 | Removing a dated list item can attach the removed item's callback to its neighbor                                                        | packages/forge/src/csf/portSafe.ts:155 (listWithUnsent)    |     3 |     1 | medium   |
| D14 | Rebuilt schemas can overflow the stack while describing a cyclic nested default                                                          | packages/forge/src/protocol/schema.ts:113 (dataOf)         |     3 |     1 | medium   |
| D15 | A shared URL can lose a JSON knob set to a string                                                                                        | packages/forge/src/route/url.ts:326 (knobsToParams)        |     3 |     1 | medium   |
| D16 | JSON knobs can reject their own links after a valid change of value shape                                                                | packages/forge/src/route/url.ts:173 (fits)                 |     3 |     1 | medium   |
| D17 | Stories that use their timeline throw when run through the test helper                                                                   | packages/forge/src/test/runStory.tsx:137 (runStory)        |     3 |     1 | medium   |
| D18 | A render fault during the asynchronous check can pass the story test                                                                     | packages/forge/src/test/runStory.tsx:168 (runStory)        |     3 |     1 | medium   |
| D19 | A story that suspends before its first commit leaves a stopped run pending                                                               | packages/forge/src/test/runStory.tsx:152 (runStory)        |     3 |     1 | medium   |
| D20 | A bounded range control disappears when the component supplies its default                                                               | packages/forge/src/csf/argsToSchema.ts:261 (controlled)    |     3 |     1 | medium   |
| D21 | Config answer keys collapse shared and distinct object references into the same key                                                      | packages/forge/src/protocol/messages.ts:137 (configKey)    |     3 |     1 | low      |
