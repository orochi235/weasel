# forge: saturation

Repeated blind reviews of the area `forge` (32 files, 2478 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.26, or 40 occasions have run.
Stopped: D23 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.12. `skulkr scour report forge` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.17 |    $0.06 |     0.1 |
|   2 | codex  |        1 |   1 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $0.13 |    $0.08 |     0.2 |
|   3 | codex  |       17 |  17 |       21 |  21 |   0 |      161.0 |  140.0 |    95.2% | $0.56 |    $0.04 |     2.6 |
|   4 | codex  |       13 |  13 |       34 |  34 |   0 |      454.8 |  420.8 |    98.0% | $0.50 |    $0.04 |     2.5 |
|   5 | codex  |       12 |   8 |       42 |  38 |   4 |      186.4 |  144.4 |    78.5% | $0.50 |    $0.04 |     2.7 |
|   6 | codex  |        7 |   5 |       47 |  42 |   4 |      230.8 |  183.8 |    76.3% | $0.40 |    $0.05 |     1.9 |
|   7 | codex  |        9 |   4 |       51 |  43 |   6 |      183.1 |  132.1 |    66.3% | $0.43 |    $0.05 |     2.0 |
|   8 | codex  |        9 |   3 |       54 |  43 |   7 |      169.6 |  115.6 |    57.9% | $0.43 |    $0.06 |     2.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         5 |       33 |       60.7 |   27.7 |    38.0% |       – |
| all sources | Chao2     |         8 |       54 |        8.0 |  115.6 |    57.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                   | where                                                         | first | codex | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------:|------:|----------|
| D1  | Story tests can render native stories with null state before initialState is seeded; runStory keeps the first render error               | packages/forge/src/test/runStory.tsx:37 (TestTrial)           |     1 |     1 | medium   |
| D2  | A timed-out story test whose setup.prepare is still pending mounts a React root into the detached container after the next run's cleanup | packages/forge/src/test/runStory.tsx:127                      |     1 |     1 | medium   |
| D3  | encodeKnob passes cyclic or BigInt-containing structured knobs to JSON.stringify, which throws instead of returning undefined            | packages/forge/src/route/url.ts:117 (encodeKnob)              |     1 |     1 | medium   |
| D4  | encodeKnob skips null for generic JSON knobs, so a shared explicit null reverts to the default when the link opens                       | packages/forge/src/route/url.ts:117 (encodeKnob)              |     2 |     1 | low      |
| D5  | The build output policy reads a different Vite configuration from the one the build uses                                                 | packages/forge/src/cli/cli.ts:21 (run)                        |     3 |     1 | medium   |
| D6  | A union control can collapse distinct variants into one choice                                                                           | packages/forge/src/csf/argsToSchema.ts:143 (variantsOf)       |     3 |     1 | medium   |
| D7  | Conditions on globals leave controls visible regardless of the toolbar                                                                   | packages/forge/src/csf/argsToSchema.ts:314 (conditionOf)      |     3 |     1 | medium   |
| D8  | Map and Set expandos are accepted as port-safe even though the port drops them                                                           | packages/forge/src/csf/portSafe.ts:73 (isPortSafe)            |     3 |     1 | medium   |
| D9  | Reset-all misses uncontrolled args that were previously cleared                                                                          | packages/forge/src/csf/shims/preview-api.ts:38 (resetArgs)    |     3 |     1 | medium   |
| D10 | Conditions see a partial object while the story renders the restored object                                                              | packages/forge/src/csf/argsToSchema.ts:355 (argsToSchema)     |     3 |     1 | medium   |
| D11 | Stateful color matchers classify identical names differently                                                                             | packages/forge/src/csf/argsToSchema.ts:337 (matched)          |     3 |     1 | low      |
| D12 | CSF args with literal dotted names are written as nested config                                                                          | packages/forge/src/csf/shims/preview-api.ts:35 (useArgs)      |     3 |     1 | medium   |
| D13 | Removing a dated list item can attach the removed item's callback to its neighbor                                                        | packages/forge/src/csf/portSafe.ts:155 (listWithUnsent)       |     3 |     1 | medium   |
| D14 | Rebuilt schemas can overflow the stack while describing a cyclic nested default                                                          | packages/forge/src/protocol/schema.ts:113 (dataOf)            |     3 |     1 | medium   |
| D15 | A shared URL can lose a JSON knob set to a string                                                                                        | packages/forge/src/route/url.ts:326 (knobsToParams)           |     3 |     1 | medium   |
| D16 | JSON knobs can reject their own links after a valid change of value shape                                                                | packages/forge/src/route/url.ts:173 (fits)                    |     3 |     1 | medium   |
| D17 | Stories that use their timeline throw when run through the test helper                                                                   | packages/forge/src/test/runStory.tsx:137 (runStory)           |     3 |     1 | medium   |
| D18 | A render fault during the asynchronous check can pass the story test                                                                     | packages/forge/src/test/runStory.tsx:168 (runStory)           |     3 |     1 | medium   |
| D19 | A story that suspends before its first commit leaves a stopped run pending                                                               | packages/forge/src/test/runStory.tsx:152 (runStory)           |     3 |     1 | medium   |
| D20 | A bounded range control disappears when the component supplies its default                                                               | packages/forge/src/csf/argsToSchema.ts:261 (controlled)       |     3 |     1 | medium   |
| D21 | Config answer keys collapse shared and distinct object references into the same key                                                      | packages/forge/src/protocol/messages.ts:137 (configKey)       |     3 |     1 | low      |
| D22 | A malformed option prevents an explicit help request from being honored                                                                  | packages/forge/src/cli/parse.ts:21 (parseCli)                 |     4 |     1 | low      |
| D23 | A dotted CSF arg reaches schema resolution as an invalid key                                                                             | packages/forge/src/csf/argsToSchema.ts:384 (argsToSchema)     |     4 |     5 | medium   |
| D24 | A new render with no local args can erase another render's answers                                                                       | packages/forge/src/csf/argsContext.ts:45 (createLocalsHolder) |     4 |     1 | low      |
| D25 | A pending local arg can mask a later update in the same patch sequence                                                                   | packages/forge/src/csf/shims/preview-api.ts:28 (useArgs)      |     4 |     1 | medium   |
| D26 | Clearing an arg that has an explicit undefined choice bypasses the control                                                               | packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)      |     4 |     1 | medium   |
| D27 | A frame-local default suppresses a select whose replacement options are transferable                                                     | packages/forge/src/csf/argsToSchema.ts:369 (argsToSchema)     |     4 |     1 | medium   |
| D28 | A cyclic record can have its uncloneable fields restored only at the root                                                                | packages/forge/src/csf/portSafe.ts:126 (withUnsent)           |     4 |     2 | low      |
| D29 | Config answer keys conflate a missing property with an explicit clear                                                                    | packages/forge/src/protocol/messages.ts:205 (taggedClone)     |     4 |     3 | medium   |
| D30 | A backslash in a group key breaks framed relative visibility                                                                             | packages/forge/src/protocol/schema.ts:85 (joinPath)           |     4 |     1 | low      |
| D31 | A superseded play can run its post-play check on a detached host                                                                         | packages/forge/src/test/runStory.tsx:171 (runStory)           |     4 |     3 | medium   |
| D32 | Starting two story runs together silently cancels the first                                                                              | packages/forge/src/test/runStory.tsx:83 (runStory)            |     4 |     2 | medium   |
| D33 | A permalink loses an endless value inside an object or list control                                                                      | packages/forge/src/route/url.ts:306 (knobsToParams)           |     4 |     3 | medium   |
| D34 | A cleared number in a compound knob can reopen at its default                                                                            | packages/forge/src/route/url.ts:306 (knobsToParams)           |     4 |     1 | medium   |
| D35 | A port-safe useArgs update can restore a callback the story removed                                                                      | packages/forge/src/csf/loadCsfModule.tsx:228 (withArgs)       |     5 |     2 | medium   |
| D36 | Date equality conditions fail after a frame round trip                                                                                   | packages/forge/src/csf/argsToSchema.ts:325 (conditionOf)      |     5 |     1 | low      |
| D37 | Textarea controls render as single-line fields                                                                                           | packages/forge/src/csf/argsToSchema.ts:271 (controlled)       |     5 |     1 | medium   |
| D38 | A delayed config echo can discard a newer frame-local arg update                                                                         | packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)      |     5 |     1 | medium   |
| D39 | The play helper declares Vitest methods that its expect object never installs                                                            | packages/forge/src/test/play.ts:23 (expect)                   |     5 |     1 | medium   |
| D40 | Closing a channel retains all subscribers in a held channel object                                                                       | packages/forge/src/protocol/channel.ts:45 (openChannel)       |     5 |     2 | low      |
| D41 | An output path through a symlink can clear files outside the project                                                                     | packages/forge/src/cli/policy.ts:16 (outDirPolicy)            |     5 |     2 | high     |
| D42 | Object knob validators are skipped in isolated frames                                                                                    | packages/forge/src/protocol/schema.ts:273 (answerSchema)      |     5 |     1 | medium   |
| D43 | Editing a partially portable list can attach a removed row's callback to another row                                                     | packages/forge/src/csf/portSafe.ts:163 (listWithUnsent)       |     6 |     1 | medium   |
| D44 | JSON knob links silently turn undefined list items into null                                                                             | packages/forge/src/route/url.ts:306 (knobsToParams)           |     6 |     2 | medium   |
| D45 | A render fault during play can be masked by the pending play                                                                             | packages/forge/src/test/runStory.tsx:167 (runStory)           |     6 |     1 | medium   |
| D46 | Passing --out builds only the first Vite environment                                                                                     | packages/forge/src/cli/cli.ts:22 (run)                        |     6 |     1 | medium   |
| D47 | Port-safe array properties disappear when a member needs partial transport                                                               | packages/forge/src/csf/portSafe.ts:106 (portSafePart)         |     6 |     1 | low      |
| D48 | Config keys identify positive and negative zero as the same arg                                                                          | packages/forge/src/protocol/messages.ts:169 (taggedClone)     |     7 |     1 | low      |
| D49 | Schema keys can stay unchanged when a RegExp's cursor (lastIndex) changes                                                                | packages/forge/src/protocol/messages.ts:191 (taggedClone)     |     7 |     1 | low      |
| D50 | An arg outside the select's options can silently turn into an option                                                                     | packages/forge/src/csf/argsToSchema.ts:105 (choiceValue)      |     7 |     1 | medium   |
| D51 | An empty arg name writes to the entire trial config                                                                                      | packages/forge/src/csf/shims/preview-api.ts:9 (isConfigArg)   |     7 |     2 | low      |
| D52 | An inline comment in an empty parameter list makes a render count as taking args, enabling inferred prop knobs                           | packages/forge/src/csf/loadCsfModule.tsx:115 (takesArgs)      |     8 |     1 | low      |
| D53 | Editing a cyclic config subobject can change its self reference to the old value                                                         | packages/forge/src/csf/portSafe.ts:135 (withUnsent)           |     8 |     1 | low      |
| D54 | Cross-realm built-ins are judged not port-safe and become local args even though the port preserves them                                 | packages/forge/src/csf/portSafe.ts:72 (isPortSafe)            |     8 |     1 | low      |
