## A dotted CSF arg can prevent the story from loading
- where: packages/forge/src/csf/argsToSchema.ts:365 (argsToSchema)
- scenario: A component takes a string prop named 'data.theme', declared in the story's args. Forge infers a string leaf under that literal key and hands it to labkit's schema resolver, which rejects dotted keys. The story should keep passing its literal prop even when it cannot offer a knob for it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: top-level args bypass the schema key check used for nested fields
- confidence: sure

## Updating an empty-name arg writes to the whole config
- where: packages/forge/src/csf/shims/preview-api.ts:9 (isConfigArg)
- scenario: A story calls updateArgs with an empty key in a dynamically built args record. The shim sends it through setConfig, where labkit interprets the empty path as the whole config. An unaddressable arg should stay frame-local, as a dotted arg does.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the root path is accepted as an arg address
- confidence: sure

## An inline comment in an empty parameter list enables inferred prop knobs
- where: packages/forge/src/csf/loadCsfModule.tsx:115 (takesArgs)
- scenario: A story supplies a renderer written as '(/* intentionally static */) => <Example />' and its meta names Example as the component. The comment prevents the empty-parameter test from matching, so inferred controls appear for props the render never reads.
- evidence: read
- severity: low
- fix:
- size: function
- cause: textual arity heuristic treats comments as parameters
- confidence: sure

## A sync-free play check can run on a host removed by the next test
- where: packages/forge/src/test/runStory.tsx:171 (runStory)
- scenario: A play waits on an interaction beyond the test timeout. The next run invokes leftover cleanup and removes the first host. When the first play eventually resolves, the old run invokes its check on the detached host, where the check can still change browser state during the next test.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stopped guard is missing after play
- confidence: sure

## An explicit null update can restore an old callback
- where: packages/forge/src/csf/portSafe.ts:128 (withUnsent)
- scenario: A story has a nullable callback arg starting at a function, and calls updateArgs({ onClose: null }) to turn it off. Null crosses the port, then withUnsent interprets it as an omitted original and restores the callback. The top-level value was explicitly set to null.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: list placeholder semantics also apply to explicit top-level edits
- confidence: sure

## Editing a cyclic config subobject can change its self reference to the old value
- where: packages/forge/src/csf/portSafe.ts:135 (withUnsent)
- scenario: The cyclic object from portSafe.test.ts has n, cancel, and self pointing back to itself. Editing n in its safe part produces a new object, but its dropped self field is restored with the original object, so result.self.n still reads the pre-edit value.
- evidence: read
- severity: low
- fix:
- size: design
- cause: reconstruction copies omitted references without remapping them
- confidence: sure

## A shared link replaces undefined list members with null
- where: packages/forge/src/route/url.ts:306 (knobsToParams)
- scenario: A CSF JSON knob holds a list of optional labels. The story updates it to ['first', undefined] to leave the second item unset, which the port carries intact. Link generation writes ['first', null] and reopening applies null, changing what the story receives.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/encodeKnob.ts
- size: design
- cause: JSON silently coerces undefined array members
- confidence: sure

## Schema answer keys merge an absent field with an explicitly cleared field
- where: packages/forge/src/protocol/messages.ts:205 (taggedClone)
- scenario: A native story has a clearable numeric knob with a default and a conditional leaf that uses Object.hasOwn to detect whether the knob was set. Configs {} and { amount: undefined } produce the same answer key even though the predicate answers differently. Forge's URL code already uses that distinction when identifying a cleared knob.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: explicitly undefined object fields are discarded before keying
- confidence: sure

## Cross-realm built-ins become local args even when the port preserves them
- where: packages/forge/src/csf/portSafe.ts:72 (isPortSafe)
- scenario: A story obtains a Date or Map from a same-origin iframe and passes it to updateArgs. The prototype identity check fails even though structured clone preserves the built-in data, so the update stays frame-local and the trial config never receives it. Plain arrays and records from the same iframe are already supported.
- evidence: read
- severity: low
- fix:
- size: function
- cause: built-in recognition depends on current-realm prototype identity
- confidence: sure

## Files read
packages/forge/src/actionParamSchema.ts
packages/forge/src/cli/cli.ts
packages/forge/src/cli/parse.ts
packages/forge/src/cli/policy.ts
packages/forge/src/config.ts
packages/forge/src/csf/argsContext.ts
packages/forge/src/csf/argsToSchema.ts
packages/forge/src/csf/globalAnswers.ts
packages/forge/src/csf/loadCsfModule.tsx
packages/forge/src/csf/portSafe.ts
packages/forge/src/csf/propArgTypes.ts
packages/forge/src/csf/shims/preview-api.ts
packages/forge/src/csf/types.ts
packages/forge/src/icons.gen.ts
packages/forge/src/index.ts
packages/forge/src/kitIcons.tsx
packages/forge/src/messageOf.ts
packages/forge/src/pbt.fixture.ts
packages/forge/src/play.ts
packages/forge/src/protocol/channel.ts
packages/forge/src/protocol/messages.ts
packages/forge/src/protocol/schema.ts
packages/forge/src/route/encodeKnob.ts
packages/forge/src/route/url.ts
packages/forge/src/test/index.ts
packages/forge/src/test/play.ts
packages/forge/src/test/runStory.tsx
packages/forge/src/testing/frame.ts
packages/forge/src/testing/loupe.ts
packages/forge/src/testing/shell.ts
packages/forge/src/testing/stalledCommand.ts
packages/forge/src/title.ts

<!-- done: 9 findings, files read: 32 -->
