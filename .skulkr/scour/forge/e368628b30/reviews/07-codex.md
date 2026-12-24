## A symlinked output directory can empty the source tree
- where: packages/forge/src/cli/policy.ts:15 (outDirPolicy)
- scenario: A project reuses a dist symlink pointing to its root after relocating build artifacts. The policy sees a strict descendant and enables emptying, although the output directory resolves to the source root.
- evidence: read
- severity: high
- fix: packages/forge/src/cli/cli.ts
- size: function
- cause: lexical containment checks ignore symlinks
- confidence: likely

## A literal dotted CSF arg prevents its story from loading
- where: packages/forge/src/csf/argsToSchema.ts:386 (argsToSchema)
- scenario: A component accepts a string prop named 'data.label' and its story supplies that prop in args. Forge creates a control for the literal key and passes it into the labkit schema, whose resolver rejects keys containing dots. The component could render with the literal prop and no control.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/argsToSchema.ts
- size: line
- cause: top-level arg keys bypass the dotted-key check used for object fields
- confidence: sure

## Editing an object arg loses its back-reference
- where: packages/forge/src/csf/portSafe.ts:135 (withUnsent)
- scenario: A story passes an object with a label, an onChange callback and a self reference, as can arise with a model that points back to its owner. The safe part drops both the callback and the back-reference. On reconstruction the callback is restored, but recomputing the part of the back-reference from a fresh traversal finds a nonempty object, so self stays missing.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/portSafe.ts
- size: design
- cause: reconstruction recomputes dropped fields without the original traversal context
- confidence: sure

## Config keys identify positive and negative zero as the same arg
- where: packages/forge/src/protocol/messages.ts:169 (taggedClone)
- scenario: A story derives orientation from Math.atan2 and uses a signed zero component of a vector. A panel edit that changes the value from 0 to -0 can leave a frame-local override or a cached answer active, because both values become the same JSON number in configKey even though Math.atan2 can distinguish them.
- evidence: read
- severity: low
- fix: packages/forge/src/protocol/messages.ts
- size: line
- cause: JSON serialization erases the sign of zero
- confidence: sure

## Schema keys can stay unchanged when a RegExp's cursor changes
- where: packages/forge/src/protocol/messages.ts:191 (taggedClone)
- scenario: A story uses a global RegExp and calls exec before replacing the arg with a fresh equivalent expression. The two values can produce different first matches, yet a config-keyed reader cannot distinguish them because the key records only the pattern and flags.
- evidence: read
- severity: low
- fix: packages/forge/src/protocol/messages.ts
- size: line
- cause: RegExp serialization drops lastIndex
- confidence: sure

## Concurrent story tests unmount each other's trials
- where: packages/forge/src/test/runStory.tsx:83 (runStory)
- scenario: A browser test starts two independent story checks with Promise.all, or two concurrent tests use runStory. The second call runs the first call's cleanup even when the first is within its normal lifetime. The first can resolve before its play or check runs, or resume against a detached host.
- evidence: read
- severity: medium
- fix: packages/forge/src/test/runStory.tsx
- size: design
- cause: one module-global cleanup slot treats every earlier active call as timed out
- confidence: sure

## An arg outside the select's options can silently turn into an option
- where: packages/forge/src/csf/argsToSchema.ts:105 (choiceValue)
- scenario: A component accepts either an ID string or a numeric size. Its story starts with ID '1' and offers numeric presets [1, 2]. The unmatched string default is left as '1', then decoded as the number 1 on the initial render. A useArgs update back to the string has the same ambiguity.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/argsToSchema.ts, packages/forge/src/csf/loadCsfModule.tsx
- size: design
- cause: raw strings and encoded choice labels share a namespace
- confidence: sure

## Shared JSON knob links corrupt nonfinite nested numbers
- where: packages/forge/src/route/encodeKnob.ts:5 (encodeJson)
- scenario: A story has a JSON control for thresholds and a caller shares an edit containing { max: Infinity } to represent an unlimited threshold. Encoding succeeds with max set to null. A JSON knob loads null, while a typed numeric field can reject the entire knob.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/encodeKnob.ts, packages/forge/src/route/url.ts
- size: design
- cause: plain JSON silently coerces nonfinite numbers
- confidence: sure

## An empty arg name writes to the entire trial config
- where: packages/forge/src/csf/shims/preview-api.ts:9 (isConfigArg)
- scenario: A story using a dynamic prop dictionary calls updateArgs({ '': 'Default label' }) for its unnamed entry. The shim forwards the key to setConfig, where an empty path replaces the entire config with the string instead of updating the entry. Other controls then lose their values.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/shims/preview-api.ts, packages/forge/src/csf/argsToSchema.ts
- size: function
- cause: the config path for the root is accepted as an arg key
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
