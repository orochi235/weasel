## A malformed option prevents an explicit help request
- where: packages/forge/src/cli/parse.ts:21 (parseCli)
- scenario: Run `weaselforge build --unknown --help`. Strict parsing throws and the CLI exits with a usage error, even though the documented parser contract gives help precedence wherever it is requested.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: strict parsing precedes help detection
- confidence: sure

## A dotted CSF arg reaches schema resolution as an invalid key
- where: packages/forge/src/csf/argsToSchema.ts:384 (argsToSchema)
- scenario: A CSF render reads an arg named `'border.width'` with a numeric default. Forge generates a top-level leaf for it and labkit's resolveShape throws on that key, preventing the story from opening. The literal arg can still be passed to the render without generating a dotted-path control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing top-level path-key check
- confidence: sure

## A new render with no local args can erase another render's answers
- where: packages/forge/src/csf/argsContext.ts:45 (createLocalsHolder)
- scenario: Render the same loaded story in two standalone mounts, which both report under null. After the first records a local callback or a cleared arg, the second mount reports its empty locals and deletes the first mount's entry. Unmounting the second cannot restore the first mount's answers, so a play or predicate can observe defaults while the first render still uses the local arg.
- evidence: read
- severity: low
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: design
- cause: one report slot shared by standalone mounts
- confidence: sure

## A pending local arg can mask a later update in the same patch sequence
- where: packages/forge/src/csf/shims/preview-api.ts:28 (useArgs)
- scenario: One event calls updateArgs({ value: 2 }) and then updateArgs({ value: undefined }) while the current controlled value is 1. The first call queues a config write, but the second records the local clear over 1. When config becomes 2 the local clear is ignored and pruned, so the earlier update wins.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: design
- cause: local overlays use the render's stale config
- confidence: sure

## Clearing an arg with an explicit undefined choice bypasses the control
- where: packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)
- scenario: A select offers `['auto', undefined]` and currently holds `'auto'`. A story calls updateArgs({ mode: undefined }). The render clears the value but the workshop still shows auto. The select already has a transport representation for the undefined choice, which the shim bypasses by keeping every undefined update local.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: undefined checked before choice encoding
- confidence: sure

## A frame-local default suppresses a select with transferable replacements
- where: packages/forge/src/csf/argsToSchema.ts:369 (argsToSchema)
- scenario: A CSF render starts with `args: { icon: <DefaultIcon /> }` and declares a select with transferable replacement values `[null, 'star']`. Forge skips the whole control because the default cannot cross the port, so neither replacement can be selected even though the default could stay in the frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: default transportability gates explicit controls
- confidence: sure

## A cyclic record can restore its uncloneable fields only at the root
- where: packages/forge/src/csf/portSafe.ts:126 (withUnsent)
- scenario: A story supplies a tree node with a parent link back to itself and a callback, then edits a cloneable label in its JSON control. portSafePart drops the parent edge when it sees the cycle. withUnsent also drops the edge because portSafePart called on the original parent as a fresh root returns a partial record. The story loses the parent link after the label edit.
- evidence: read
- severity: low
- fix:
- size: design
- cause: restore recomputes parts without the original traversal context
- confidence: sure

## Config answer keys conflate a missing property with an explicit clear
- where: packages/forge/src/protocol/messages.ts:205 (taggedClone)
- scenario: A story has a clearable size and an enableIf that uses Object.hasOwn to distinguish a reset from an explicit clear. Labkit's withConfigValueAt can write an own undefined and hasConfigPath explicitly distinguishes it from absence. configKey drops the own undefined, so the frame's answer cache can treat those two inputs as the same config.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: undefined record members omitted from answer keys
- confidence: sure

## A backslash in a group key breaks framed relative visibility
- where: packages/forge/src/protocol/schema.ts:85 (joinPath)
- scenario: Declare a group with a literal backslash in its key and a child whose declarative showIf reads a sibling. The local panel resolves the sibling using the literal group key. The framed visibility walker doubles the backslash before calling isConfigNodeShown, which uses the resulting parent path to qualify the sibling. The frame therefore evaluates the condition against the wrong path.
- evidence: read
- severity: low
- fix:
- size: function
- cause: protocol and labkit use different path grammars
- confidence: sure

## A superseded play can run its post-play check on a detached host
- where: packages/forge/src/test/runStory.tsx:171 (runStory)
- scenario: A play awaits a promise long enough for its test to time out. The next run cleans up the first story, then the old play resolves. The old run proceeds to settle and calls its check with the removed host, allowing stale assertions or check side effects during the next run.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: stopped checked before play only
- confidence: sure

## Starting two story runs together silently cancels the first
- where: packages/forge/src/test/runStory.tsx:83 (runStory)
- scenario: A test invokes two documented runStory calls in Promise.all. The second invokes the first's cleanup while it awaits prepare, and the first resolves successfully at its stopped guard without mounting or running any assertions.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: every active run is assumed to have timed out
- confidence: sure

## A permalink loses an endless value inside an object or list control
- where: packages/forge/src/route/url.ts:306 (knobsToParams)
- scenario: A story exposes an object with an endless numeric timeout field, and a reader chooses the never option, which the number node stores as Infinity. The enclosing knob uses JSON.stringify, so the URL contains null for timeout. On reopening, holds rejects the whole object because its numeric field contains null, losing the timeout and its sibling edits.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/encodeKnob.ts
- size: design
- cause: compound JSON encoding erases nonfinite numbers
- confidence: sure

## A cleared number in a compound knob can reopen at its default
- where: packages/forge/src/route/url.ts:306 (knobsToParams)
- scenario: A story has an object control with a clearable numeric field whose default is 12. An explicit undefined on that field is omitted when the object is written to the URL. On reopening the field is absent, which the compound schema treats as its default, so the cleared control returns to 12.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/encodeKnob.ts
- size: design
- cause: compound encoder drops explicit undefined
- confidence: likely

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

<!-- done: 13 findings, files read: 32 -->
