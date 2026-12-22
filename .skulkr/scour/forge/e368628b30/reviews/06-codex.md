## A top-level dotted arg prevents the story controls from resolving
- where: packages/forge/src/csf/argsToSchema.ts:384 (argsToSchema)
- scenario: A story uses a string arg named 'button.label', a valid key in its CSF props type. Forge explicitly keeps such keys local in useArgs and skips dotted fields when generating nested controls, but emits this top-level key into f.schema. Labkit's resolveShape throws on that key. The story should render the original arg without a control for it.
- evidence: read
- severity: medium
- size: line
- cause: top-level field generation omits the nested-field path check
- confidence: sure

## Editing a partially portable list can attach a removed row's callback to another row
- where: packages/forge/src/csf/portSafe.ts:163 (listWithUnsent)
- scenario: A structured list starts with rows A and B that each include a different callback. The user deletes A and edits B's label so B no longer matches its original portable fields. On reconstruction the one remaining row is paired by index with A and receives A's callback. It should retain B's callback or omit the ambiguous callback.
- evidence: read
- severity: medium
- size: function
- cause: positional fallback after list length changes
- confidence: sure

## JSON knob links silently turn undefined list items into null
- where: packages/forge/src/route/url.ts:306 (knobsToParams)
- scenario: A CSF JSON knob holds [undefined, "label"] after an edit. Forge's port and knob comparison explicitly support undefined list members. Copying and reopening the URL produces [null, "label"] because JSON.stringify writes the member as null and the JSON knob decoder accepts it. The link should preserve the item or omit the value when it cannot represent it.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/encodeKnob.ts, packages/forge/src/route/url.ts
- size: function
- cause: lossy JSON encoding without a round-trip check
- confidence: sure

## A render fault during play can be masked by the pending play
- where: packages/forge/src/test/runStory.tsx:167 (runStory)
- scenario: A play function clicks a button that causes a render exception and then waits for the expected UI. The boundary records the exception, but the runner waits for play first. A timed UI query masks the render fault as a play fault. An event wait without its own timeout leaves the root mounted until another test starts. The original render fault should fail the test and release the root.
- evidence: read
- severity: medium
- size: function
- cause: render failure is checked only after successful play
- confidence: sure

## Passing --out builds only the first Vite environment
- where: packages/forge/src/cli/cli.ts:22 (run)
- scenario: A Vite config defines a buildApp that builds both its client and a server environment. The normal build delegates to Vite's full build entry point. Adding --out takes the manual builder path, picks the first environment, and calls builder.build on that environment alone. The build can exit successfully without the server output or the configured orchestration.
- evidence: read
- severity: medium
- size: function
- cause: output override bypasses app-level build orchestration
- confidence: sure

## Closing a retained channel keeps its subscribers alive
- where: packages/forge/src/protocol/channel.ts:45 (openChannel)
- scenario: A caller subscribes a callback that captures its controller, closes the channel during teardown, and retains the closed handle. close removes the MessagePort listener but leaves the emitter's subscriptions reachable through the returned channel object. The closed channel should release the callbacks it can no longer call.
- evidence: read
- severity: low
- size: line
- cause: close omits emitter cleanup
- confidence: sure

## Port-safe array properties disappear when a member needs partial transport
- where: packages/forge/src/csf/portSafe.ts:106 (portSafePart)
- scenario: A story supplies an array of action callbacks with a label attached by Object.assign(array, { label: "Actions" }), a normal typed intersection. The label can cross the port, but splitting via map copies only indexed elements. listWithUnsent also rebuilds only indexed elements, so the story loses the label as soon as the defaults are projected through config.
- evidence: read
- severity: low
- size: function
- cause: partial array projection and restoration handle only indices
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

<!-- done: 7 findings, files read: 32 -->
