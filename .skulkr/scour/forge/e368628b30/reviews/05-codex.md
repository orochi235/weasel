## A port-safe useArgs update can restore a callback the story removed
- where: packages/forge/src/csf/loadCsfModule.tsx:228 (withArgs)
- scenario: A story starts with an object arg containing a label and callback. It calls useArgs with a replacement object containing only the new label. The replacement goes through config, and withUnsent restores the original callback as if the update had edited a knob. The story should see the replacement object without the callback.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts
- size: design
- cause: replacement and partial control edits share one representation
- confidence: sure

## A CSF control for a dotted arg key can make the story schema fail to load
- where: packages/forge/src/csf/argsToSchema.ts:386 (argsToSchema)
- scenario: A story with a string prop named 'data.test' supplies a default arg for it. Forge builds a schema entry under the literal dotted name, which labkit rejects when resolving the schema. The story should still render the arg even if Forge cannot offer a control for it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: top-level arg keys bypass path validation
- confidence: sure

## Date equality conditions fail after a frame round trip
- where: packages/forge/src/csf/argsToSchema.ts:325 (conditionOf)
- scenario: A CSF story uses a Date constant as an eq condition and calls updateArgs with that constant on a date arg. The workshop retains the instance while the isolated frame receives a clone through config. The condition passes by identity in the workshop and fails in the frame, even though the timestamps match.
- evidence: read
- severity: low
- fix:
- size: function
- cause: URL knob comparison uses identity for dates
- confidence: sure

## Textarea controls render as single-line fields
- where: packages/forge/src/csf/argsToSchema.ts:271 (controlled)
- scenario: A CSF story declares control: 'textarea' for a multiline description. Forge builds the same single-line leaf as for 'text', so the panel cannot edit line breaks through the requested control.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: both text control variants use the same builder call
- confidence: sure

## A delayed config echo can discard a newer frame-local arg update
- where: packages/forge/src/csf/shims/preview-api.ts:33 (useArgs)
- scenario: In an isolated frame, a handler calls updateArgs first with a string label and then with a JSX label. The string goes over the port while the JSX override records the pre-update config. When the string echoes back, the override stops applying and is pruned. The later JSX update should win.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx, packages/forge/src/csf/argsContext.ts
- size: design
- cause: frame-local updates cover stale config while a write is in flight
- confidence: sure

## Links lose nested numbers set to an endless bound
- where: packages/forge/src/route/url.ts:306 (knobsToParams)
- scenario: An object knob has a numeric child with endless enabled, like the endless number in url.test.ts. The user sets the child to Infinity. The share link writes that child as null. The decoder rejects the whole object because the child must be a number, so other changed fields in the object are lost too.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/encodeKnob.ts
- size: function
- cause: compound encoding uses JSON's non-finite-to-null conversion
- confidence: sure

## Frame answer keys conflate absent fields with explicitly cleared fields
- where: packages/forge/src/protocol/messages.ts:205 (taggedClone)
- scenario: A native story has an optional nested knob and a showIf predicate checking whether that field is present, using Object.hasOwn. Going from an absent field to an own field set to undefined leaves configKey unchanged. The session reuses the previous answer even though the predicate changed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: object members holding undefined are removed from the answer key
- confidence: sure

## The play helper declares Vitest methods that its expect object never installs
- where: packages/forge/src/test/play.ts:23 (expect)
- scenario: A CSF play callback uses expect.poll to wait for asynchronously loaded text. This typechecks against ExpectStatic, but Forge exports chai.expect with matcher plugins and no poll method, so play fails with a TypeError.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: the cast advertises the full Vitest expect API
- confidence: sure

## Closing a channel retains all subscribers in a held channel object
- where: packages/forge/src/protocol/channel.ts:45 (openChannel)
- scenario: A controller retains its channel object after closing it. The port listener is removed, but each subscribed callback and its captured state stays in the emitter for as long as the channel is retained, even though the closed channel cannot deliver any more messages.
- evidence: read
- severity: low
- fix:
- size: function
- cause: close tears down the port and leaves the subscriber table populated
- confidence: sure

## An output path through a symlink can clear files outside the project
- where: packages/forge/src/cli/policy.ts:16 (outDirPolicy)
- scenario: A project keeps its output on another volume and has a symlink named dist pointing to that external directory. Running build --out dist with no explicit emptyOutDir marks it safe to empty because the lexical path is within the root. The policy should recognize the actual external destination and preserve its existing files by default.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: containment checks use lexical paths only
- confidence: sure

## A superseded story test can still run its check on a detached host
- where: packages/forge/src/test/runStory.tsx:171 (runStory)
- scenario: A play callback is still pending when its test times out and the next run removes the old story. If play completes afterward, the old run proceeds into check with its detached host, and the check can still change document state during the next test.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the stop flag is checked before play and ignored after it
- confidence: sure

## Object knob validators are skipped in isolated frames
- where: packages/forge/src/protocol/schema.ts:273 (answerSchema)
- scenario: A native story puts a validator on an object knob to check that its start field precedes its end field. The resolved object leaf has children, so the frame skips its validator and reports no error for an invalid range. The inline lab can run the leaf validator.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: a structural branch check also matches object-valued leaves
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

<!-- done: 12 findings, files read: 32 -->
