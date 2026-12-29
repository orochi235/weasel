# forge: saturation

Repeated blind reviews of the area `forge` (29 files, 2478 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.37, or 40 occasions have run.
Stopped: D101 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.38. `skulkr ledger report forge` rewrites this file from the ledger.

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
|   9 | codex  |        8 |   8 |       62 |  51 |   7 |      227.1 |  165.1 |    62.4% | $0.60 |    $0.06 |     3.2 |
|  10 | codex  |        8 |   6 |       68 |  55 |   9 |      219.3 |  151.3 |    61.0% | $0.60 |    $0.06 |     3.3 |
|  11 | codex  |       15 |   7 |       75 |  56 |  13 |      184.7 |  109.7 |    52.5% | $0.64 |    $0.07 |     3.9 |
|  12 | codex  |       12 |   7 |       82 |  61 |  13 |      213.2 |  131.2 |    51.5% | $0.61 |    $0.07 |     3.8 |
|  13 | codex  |        9 |   2 |       84 |  60 |  14 |      202.7 |  118.7 |    47.0% | $0.53 |    $0.07 |     3.0 |
|  14 | codex  |        7 |   7 |       91 |  67 |  14 |      239.9 |  148.9 |    49.9% | $0.54 |    $0.07 |     3.0 |
|  15 | codex  |        8 |   5 |       96 |  69 |  17 |      226.7 |  130.7 |    48.3% | $0.58 |    $0.08 |     2.8 |
|  16 | codex  |        8 |   7 |      103 |  75 |  18 |      249.5 |  146.5 |    49.8% | $0.61 |    $0.08 |     3.4 |
|  17 | codex  |        7 |   2 |      105 |  74 |  19 |      240.6 |  135.6 |    46.9% | $0.52 |    $0.08 |     2.7 |
|  18 | codex  |        8 |   1 |      106 |  73 |  18 |      245.8 |  139.8 |    44.1% | $0.51 |    $0.08 |     2.8 |
|  19 | codex  |        6 |   1 |      107 |  72 |  18 |      243.4 |  136.4 |    41.9% | $0.55 |    $0.09 |     2.8 |
|  20 | codex  |        9 |   2 |      109 |  72 |  18 |      245.8 |  136.8 |    39.9% | $0.65 |    $0.09 |     3.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       25 |       40.4 |   15.4 |    20.4% |       – |
| all sources | Chao2     |        20 |      109 |       20.0 |  136.8 |    39.9% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id   | defect                                                                                                                                   | where                                                                | first | codex | severity |
|------|------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------|------:|------:|----------|
| D1   | Story tests can render native stories with null state before initialState is seeded; runStory keeps the first render error               | packages/forge/src/test/runStory.tsx:37 (TestTrial)                  |     1 |     1 | medium   |
| D2   | A timed-out story test whose setup.prepare is still pending mounts a React root into the detached container after the next run's cleanup | packages/forge/src/test/runStory.tsx:127                             |     1 |     1 | medium   |
| D3   | encodeKnob passes cyclic or BigInt-containing structured knobs to JSON.stringify, which throws instead of returning undefined            | packages/forge/src/route/url.ts:117 (encodeKnob)                     |     1 |     1 | medium   |
| D4   | encodeKnob skips null for generic JSON knobs, so a shared explicit null reverts to the default when the link opens                       | packages/forge/src/route/url.ts:117 (encodeKnob)                     |     2 |     1 | low      |
| D5   | The build output policy reads a different Vite configuration from the one the build uses                                                 | packages/forge/src/cli/cli.ts:21 (run)                               |     3 |     1 | medium   |
| D6   | A union control can collapse distinct variants into one choice                                                                           | packages/forge/src/csf/argsToSchema.ts:143 (variantsOf)              |     3 |     1 | medium   |
| D7   | Conditions on globals leave controls visible regardless of the toolbar                                                                   | packages/forge/src/csf/argsToSchema.ts:314 (conditionOf)             |     3 |     1 | medium   |
| D8   | Map and Set expandos are accepted as port-safe even though the port drops them                                                           | packages/forge/src/csf/portSafe.ts:73 (isPortSafe)                   |     3 |     1 | medium   |
| D9   | Reset-all misses uncontrolled args that were previously cleared                                                                          | packages/forge/src/csf/shims/preview-api.ts:38 (resetArgs)           |     3 |     1 | medium   |
| D10  | Conditions see a partial object while the story renders the restored object                                                              | packages/forge/src/csf/argsToSchema.ts:355 (argsToSchema)            |     3 |     1 | medium   |
| D11  | Stateful color matchers classify identical names differently                                                                             | packages/forge/src/csf/argsToSchema.ts:337 (matched)                 |     3 |     1 | low      |
| D12  | CSF args with literal dotted names are written as nested config                                                                          | packages/forge/src/csf/shims/preview-api.ts:35 (useArgs)             |     3 |     1 | medium   |
| D13  | Removing a dated list item can attach the removed item's callback to its neighbor                                                        | packages/forge/src/csf/portSafe.ts:155 (listWithUnsent)              |     3 |     1 | medium   |
| D14  | Rebuilt schemas can overflow the stack while describing a cyclic nested default                                                          | packages/forge/src/protocol/schema.ts:113 (dataOf)                   |     3 |     1 | medium   |
| D15  | A shared URL can lose a JSON knob set to a string                                                                                        | packages/forge/src/route/url.ts:326 (knobsToParams)                  |     3 |     1 | medium   |
| D16  | JSON knobs can reject their own links after a valid change of value shape                                                                | packages/forge/src/route/url.ts:173 (fits)                           |     3 |     1 | medium   |
| D17  | Stories that use their timeline throw when run through the test helper                                                                   | packages/forge/src/test/runStory.tsx:137 (runStory)                  |     3 |     1 | medium   |
| D18  | A render fault during the asynchronous check can pass the story test                                                                     | packages/forge/src/test/runStory.tsx:168 (runStory)                  |     3 |     1 | medium   |
| D19  | A story that suspends before its first commit leaves a stopped run pending                                                               | packages/forge/src/test/runStory.tsx:152 (runStory)                  |     3 |     1 | medium   |
| D20  | A bounded range control disappears when the component supplies its default                                                               | packages/forge/src/csf/argsToSchema.ts:261 (controlled)              |     3 |     1 | medium   |
| D21  | Config answer keys collapse shared and distinct object references into the same key                                                      | packages/forge/src/protocol/messages.ts:137 (configKey)              |     3 |     1 | low      |
| D22  | A malformed option prevents an explicit help request from being honored                                                                  | packages/forge/src/cli/parse.ts:21 (parseCli)                        |     4 |     1 | low      |
| D23  | A dotted CSF arg reaches schema resolution as an invalid key                                                                             | packages/forge/src/csf/argsToSchema.ts:384 (argsToSchema)            |     4 |     5 | medium   |
| D24  | A new render with no local args can erase another render's answers                                                                       | packages/forge/src/csf/argsContext.ts:45 (createLocalsHolder)        |     4 |     1 | low      |
| D25  | A pending local arg can mask a later update in the same patch sequence                                                                   | packages/forge/src/csf/shims/preview-api.ts:28 (useArgs)             |     4 |     1 | medium   |
| D26  | Clearing an arg that has an explicit undefined choice bypasses the control                                                               | packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)             |     4 |     1 | medium   |
| D27  | A frame-local default suppresses a select whose replacement options are transferable                                                     | packages/forge/src/csf/argsToSchema.ts:369 (argsToSchema)            |     4 |     1 | medium   |
| D28  | A cyclic record can have its uncloneable fields restored only at the root                                                                | packages/forge/src/csf/portSafe.ts:126 (withUnsent)                  |     4 |     2 | low      |
| D29  | Config answer keys conflate a missing property with an explicit clear                                                                    | packages/forge/src/protocol/messages.ts:205 (taggedClone)            |     4 |     3 | medium   |
| D30  | A backslash in a group key breaks framed relative visibility                                                                             | packages/forge/src/protocol/schema.ts:85 (joinPath)                  |     4 |     1 | low      |
| D31  | A superseded play can run its post-play check on a detached host                                                                         | packages/forge/src/test/runStory.tsx:171 (runStory)                  |     4 |     3 | medium   |
| D32  | Starting two story runs together silently cancels the first                                                                              | packages/forge/src/test/runStory.tsx:83 (runStory)                   |     4 |     2 | medium   |
| D33  | A permalink loses an endless value inside an object or list control                                                                      | packages/forge/src/route/url.ts:306 (knobsToParams)                  |     4 |     3 | medium   |
| D34  | A cleared number in a compound knob can reopen at its default                                                                            | packages/forge/src/route/url.ts:306 (knobsToParams)                  |     4 |     1 | medium   |
| D35  | A port-safe useArgs update can restore a callback the story removed                                                                      | packages/forge/src/csf/loadCsfModule.tsx:228 (withArgs)              |     5 |     2 | medium   |
| D36  | Date equality conditions fail after a frame round trip                                                                                   | packages/forge/src/csf/argsToSchema.ts:325 (conditionOf)             |     5 |     1 | low      |
| D37  | Textarea controls render as single-line fields                                                                                           | packages/forge/src/csf/argsToSchema.ts:271 (controlled)              |     5 |     1 | medium   |
| D38  | A delayed config echo can discard a newer frame-local arg update                                                                         | packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)             |     5 |     1 | medium   |
| D39  | The play helper declares Vitest methods that its expect object never installs                                                            | packages/forge/src/test/play.ts:23 (expect)                          |     5 |     1 | medium   |
| D40  | Closing a channel retains all subscribers in a held channel object                                                                       | packages/forge/src/protocol/channel.ts:45 (openChannel)              |     5 |     2 | low      |
| D41  | An output path through a symlink can clear files outside the project                                                                     | packages/forge/src/cli/policy.ts:16 (outDirPolicy)                   |     5 |     2 | high     |
| D42  | Object knob validators are skipped in isolated frames                                                                                    | packages/forge/src/protocol/schema.ts:273 (answerSchema)             |     5 |     1 | medium   |
| D43  | Editing a partially portable list can attach a removed row's callback to another row                                                     | packages/forge/src/csf/portSafe.ts:163 (listWithUnsent)              |     6 |     1 | medium   |
| D44  | JSON knob links silently turn undefined list items into null                                                                             | packages/forge/src/route/url.ts:306 (knobsToParams)                  |     6 |     2 | medium   |
| D45  | A render fault during play can be masked by the pending play                                                                             | packages/forge/src/test/runStory.tsx:167 (runStory)                  |     6 |     1 | medium   |
| D46  | Passing --out builds only the first Vite environment                                                                                     | packages/forge/src/cli/cli.ts:22 (run)                               |     6 |     1 | medium   |
| D47  | Port-safe array properties disappear when a member needs partial transport                                                               | packages/forge/src/csf/portSafe.ts:106 (portSafePart)                |     6 |     1 | low      |
| D48  | Config keys identify positive and negative zero as the same arg                                                                          | packages/forge/src/protocol/messages.ts:169 (taggedClone)            |     7 |     1 | low      |
| D49  | Schema keys can stay unchanged when a RegExp's cursor (lastIndex) changes                                                                | packages/forge/src/protocol/messages.ts:191 (taggedClone)            |     7 |     1 | low      |
| D50  | An arg outside the select's options can silently turn into an option                                                                     | packages/forge/src/csf/argsToSchema.ts:105 (choiceValue)             |     7 |     1 | medium   |
| D51  | An empty arg name writes to the entire trial config                                                                                      | packages/forge/src/csf/shims/preview-api.ts:9 (isConfigArg)          |     7 |     2 | low      |
| D52  | An inline comment in an empty parameter list makes a render count as taking args, enabling inferred prop knobs                           | packages/forge/src/csf/loadCsfModule.tsx:115 (takesArgs)             |     8 |     1 | low      |
| D53  | Editing a cyclic config subobject can change its self reference to the old value                                                         | packages/forge/src/csf/portSafe.ts:135 (withUnsent)                  |     8 |     1 | low      |
| D54  | Cross-realm built-ins are judged not port-safe and become local args even though the port preserves them                                 | packages/forge/src/csf/portSafe.ts:72 (isPortSafe)                   |     8 |     1 | low      |
| D55  | Editing a projected arg breaks shared object references                                                                                  | packages/forge/src/csf/portSafe.ts:113 (restore)                     |     9 |     4 | medium   |
| D56  | Appending a row can remove callbacks from existing rows                                                                                  | packages/forge/src/csf/portSafe.ts:156 (matchRows)                   |     9 |     2 | medium   |
| D57  | A native union with a nested tag cannot restore its own knob link                                                                        | packages/forge/src/route/url.ts:133 (holds)                          |     9 |     2 | medium   |
| D58  | A flat dotted discriminator sends CSF controls to the wrong field                                                                        | packages/forge/src/csf/argsToSchema.ts:130 (variantsOf)              |     9 |     1 | low      |
| D59  | A story-side enum write produces a link that drops the written value                                                                     | packages/forge/src/route/url.ts:224 (parsedKnob)                     |     9 |     5 | medium   |
| D60  | Config keys equate views that expose different buffer layouts                                                                            | packages/forge/src/protocol/messages.ts:212 (taggedClone)            |     9 |     3 | low      |
| D61  | Stalled-command teardown leaves PATH set if it started unset                                                                             | packages/forge/src/testing/stalledCommand.ts:14 (withStalledCommand) |     9 |     2 | low      |
| D62  | Clearing a numeric list item produces a link that drops the entire list                                                                  | packages/forge/src/route/url.ts:145 (nestedHolds)                    |     9 |     3 | medium   |
| D63  | A list edit can discard a row's frame-only callback after another row moves                                                              | packages/forge/src/csf/portSafe.ts:145 (matchRows)                   |    10 |     2 | medium   |
| D64  | A discriminant with a literal dot can make a CSF story fail to load                                                                      | packages/forge/src/csf/argsToSchema.ts:189 (shaped)                  |    10 |     2 | medium   |
| D65  | Repeated writes of the current arg grow an unbounded pending queue                                                                       | packages/forge/src/csf/shims/preview-api.ts:31 (useArgs)             |    10 |     3 | medium   |
| D66  | A play interrupted by a new run can still act on the new story                                                                           | packages/forge/src/test/runStory.tsx:108 (phase)                     |    10 |     1 | medium   |
| D67  | Scroll followers miss content growth inside a shadow root                                                                                | packages/forge/src/watchContent.ts:5 (elementsIn)                    |    10 |     1 | medium   |
| D68  | A CSF arg can create a workshop control that cannot change the story                                                                     | packages/forge/src/csf/argsToSchema.ts:358 (argsToSchema)            |    10 |     3 | low      |
| D69  | Story tests lose their timeline clock at the lab boundary                                                                                | packages/forge/src/test/runStory.tsx:53 (TestTrial)                  |    11 |     1 | high     |
| D70  | Conditional equality ignores explicitly undefined fields in object args                                                                  | packages/forge/src/csf/argsToSchema.ts:314 (conditionOf)             |    11 |     1 | low      |
| D71  | Isolated stories lose the base schema and admitted selectors                                                                             | packages/forge/src/protocol/schema.ts:186 (describeSchema)           |    11 |     2 | medium   |
| D72  | A conditional auto resolver runs for pinned values in isolated stories                                                                   | packages/forge/src/protocol/schema.ts:269 (answerSchema)             |    11 |     1 | medium   |
| D73  | Scroll watchers miss border and padding changes on the watched element                                                                   | packages/forge/src/watchContent.ts:14 (watchContent)                 |    11 |     1 | low      |
| D74  | Overlapping stalled-command fixtures leave a deleted directory on PATH                                                                   | packages/forge/src/testing/stalledCommand.ts:14 (withStalledCommand) |    11 |     1 | low      |
| D75  | Repeated queued values can erase a later frame-local arg update                                                                          | packages/forge/src/csf/loadCsfModule.tsx:170 (Scoped)                |    11 |     1 | medium   |
| D76  | Resetting an object from the panel can leave its original callback missing                                                               | packages/forge/src/csf/loadCsfModule.tsx:183 (Scoped)                |    12 |     1 | medium   |
| D77  | A batched update back to the current value leaves stale overlay coverage                                                                 | packages/forge/src/csf/loadCsfModule.tsx:166 (Scoped)                |    12 |     1 | medium   |
| D78  | A list URL can supply too few entries for a declared tuple                                                                               | packages/forge/src/route/url.ts:123 (holds)                          |    12 |     1 | medium   |
| D79  | Encoded boolean knobs generate URLs that reject their stored values                                                                      | packages/forge/src/route/url.ts:90 (codecOf)                         |    12 |     1 | medium   |
| D80  | Story tests can stall when their browser document is hidden                                                                              | packages/forge/src/test/runStory.tsx:23 (settle)                     |    12 |     2 | medium   |
| D81  | The content watcher misses font-driven overflow in fixed-size content                                                                    | packages/forge/src/watchContent.ts:17 (watchContent)                 |    12 |     1 | low      |
| D82  | CSF play steps discard their reporting labels                                                                                            | packages/forge/src/csf/loadCsfModule.tsx:318 (loadCsfModule)         |    12 |     1 | low      |
| D83  | Editing a list row to match its neighbor transfers the neighbor's callback to the edited row                                             | packages/forge/src/csf/portSafe.ts:145 (matchRows)                   |    13 |     1 | medium   |
| D84  | Story tests run isolated stories in the workshop-style host instead of an isolated one                                                   | packages/forge/src/test/runStory.tsx:50 (TestTrial)                  |    13 |     1 | medium   |
| D85  | An isolated story evaluates encoded visibility conditions differently in its frame and panel                                             | packages/forge/src/protocol/schema.ts:164 (describeShape)            |    14 |     3 | medium   |
| D86  | The stalled command exits immediately when PATH was absent                                                                               | packages/forge/src/testing/stalledCommand.ts:11 (withStalledCommand) |    14 |     2 | low      |
| D87  | A clearable enum's empty-string option comes back as an unset value                                                                      | packages/forge/src/route/knobCodec.ts:200 (parsedKnob)               |    14 |     3 | medium   |
| D88  | Object knobs lose supported scalar storage when a shared trial reopens                                                                   | packages/forge/src/route/knobCodec.ts:89 (holds)                     |    14 |     4 | medium   |
| D89  | A story test can wait for an offscreen story indefinitely                                                                                | packages/forge/src/test/runStory.tsx:179 (runStory)                  |    14 |     1 | medium   |
| D90  | CSS transforms can change scroll reach without waking the content watcher                                                                | packages/forge/src/watchContent.ts:31 (watchContent)                 |    14 |     3 | low      |
| D91  | storyHref changes the type of a string in a JSON knob                                                                                    | packages/forge/src/route/url.ts:178 (storyHref)                      |    14 |     3 | medium   |
| D92  | A hidden control's enable predicate can fault an isolated story                                                                          | packages/forge/src/protocol/schema.ts:273 (answerSchema)             |    15 |     1 | medium   |
| D93  | Story play receives different globals from its rendered story                                                                            | packages/forge/src/test/runStory.tsx:185 (runStory)                  |    15 |     5 | medium   |
| D94  | Enabling a timeline remounts the story during its test                                                                                   | packages/forge/src/test/runStory.tsx:61 (TestTrial)                  |    15 |     1 | medium   |
| D95  | Build output cleanup can remove the symlink that names the Vite root                                                                     | packages/forge/src/cli/policy.ts:38 (outDirPolicy)                   |    15 |     1 | high     |
| D96  | Frame auto resolvers read stale pinned values instead of resolved dependencies                                                           | packages/forge/src/protocol/schema.ts:280 (answerSchema)             |    15 |     1 | medium   |
| D97  | A host link built by storyHref loses an encoded boolean's stored string                                                                  | packages/forge/src/route/url.ts:178 (storyHref)                      |    16 |     2 | medium   |
| D98  | A frame action receives an escaped path that config helpers cannot use                                                                   | packages/forge/src/protocol/schema.ts:201 (rebuildShape)             |    16 |     1 | low      |
| D99  | A story test can run a null-returning initializer twice                                                                                  | packages/forge/src/test/runStory.tsx:52 (TestTrial)                  |    16 |     4 | medium   |
| D100 | An offscreen story test can lose the canvas it needs for play                                                                            | packages/forge/src/test/runStory.tsx:179 (runStory)                  |    16 |     1 | medium   |
| D101 | A shadow subtree removed in the same task as its host can stay observed                                                                  | packages/forge/src/watchContent.ts:36 (watchContent)                 |    16 |     5 | medium   |
| D102 | Two buffer views with different backing data compare as the same frame default                                                           | packages/forge/src/protocol/messages.ts:215 (taggedClone)            |    16 |     3 | low      |
| D103 | The public number knob type omits the bounds that decoding uses                                                                          | packages/forge/src/route/knobCodec.ts:12 (KnobLeaf)                  |    16 |     1 | low      |
| D104 | The build output override (--out) loses to an explicit bundler output directory in the config                                            | packages/forge/src/cli/cli.ts:27 (run)                               |    17 |     2 | medium   |
| D105 | Buffers that differ only in capacity produce the same config answer key                                                                  | packages/forge/src/protocol/messages.ts:210 (taggedClone)            |    17 |     2 | low      |
| D106 | A timed-out final story test leaves its mounted trial active                                                                             | packages/forge/src/test/runStory.tsx:182 (runStory)                  |    18 |     1 | medium   |
| D107 | A refreshed frame schema ignores an explicitly added undefined field in a default, so the old default is kept                            | packages/forge/src/protocol/messages.ts:238 (taggedClone)            |    19 |     1 | low      |
| D108 | The story test runner skips the schema's initial auto settings                                                                           | packages/forge/src/test/runStory.tsx:50 (TestTrial)                  |    20 |     1 | medium   |
| D109 | Frame auto resolvers can mistake inherited names for configured values                                                                   | packages/forge/src/protocol/schema.ts:280 (answerSchema)             |    20 |     1 | medium   |
| D110 | Token readout skips scoped rules inside shadow roots                                                                                     | packages/forge/src/shell/loupe/styleRules.ts:178 (rootsOf)           |     – |     0 | medium   |
| D111 | Token readout rewrites ampersands inside nested attribute selectors                                                                      | packages/forge/src/shell/loupe/styleRules.ts:130 (nest)              |     – |     0 | low      |
