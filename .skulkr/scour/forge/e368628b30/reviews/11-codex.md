## Deleting a list item can remove the callbacks from every surviving item
- where: packages/forge/src/csf/portSafe.ts:145 (matchRows)
- scenario: A story exposes a list of three rows with the same visible fields and a shared click callback. The projection strips each callback, so the visible rows are equal. Delete one row in the list control. Both survivors have multiple matches and become ambiguous, leaving neither paired to an original. The render receives two rows without the callback, although it is identical across all possible matches.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: discards omitted fields even when all candidate rows agree
- confidence: sure

## Editing an unrelated field breaks sharing between callback-bearing arg fields
- where: packages/forge/src/csf/portSafe.ts:118 (restore)
- scenario: Two fields of one object arg reference the same callback-bearing object. Editing an unrelated field of the arg in the panel rebuilds each reference independently. The render receives two different objects where it previously received one shared object.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reconstruction tracks ancestors but does not preserve sibling aliases
- confidence: sure

## Story tests lose their timeline clock at the lab boundary
- where: packages/forge/src/test/runStory.tsx:53 (TestTrial)
- scenario: A story declares a timeline and calls `usePlayhead()` in its render, as in the forge timeline stories. The test wraps StoryTrial in HeldClock, but TrialHost mounts the story through LabBoundary, which resets HeldClockContext. StoryTrial reads the trial clock before the boundary, but the test is outside any registered trial. The story throws that it has no timeline instead of rendering paused at the start of its span.
- evidence: read
- severity: high
- fix: packages/forge/src/shell/StoryTrial.tsx
- size: function
- cause: test clock provider is outside the boundary that clears it
- confidence: sure

## Repeated no-op useArgs updates accumulate pending writes
- where: packages/forge/src/csf/loadCsfModule.tsx:166 (Scoped)
- scenario: An unframed story starts with a string arg set to "ready", then a button repeatedly calls `updateArgs({ status: 'ready' })`. Each call appends to pending. StoryTrial reuses the previous config object when its entries are identical, so the reconciliation effect never runs again for those writes and the array keeps growing for the lifetime of the trial.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts
- size: function
- cause: pending acknowledgments require a config identity change
- confidence: sure

## Off-menu string args written by useArgs disappear on reload
- where: packages/forge/src/route/url.ts:223 (parsedKnob)
- scenario: A story has a choice with options `[1, 2]` and calls `updateArgs({ value: '1' })` to set a string. Forge stores an escaped label such as `~1` so the render receives the string, and knobsToParams writes that label into the URL. On reload the enum decoder rejects it because only `1` and `2` occur in the declared options, so the story goes back to its default.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/choiceArgs.ts
- size: function
- cause: enum URL decoding ignores the CSF choice's escape format
- confidence: sure

## Generated controls for reserved CSF args cannot change those args
- where: packages/forge/src/csf/argsToSchema.ts:358 (argsToSchema)
- scenario: A CSF story declares an ordinary string prop named `$playhead` in its args. Forge exposes a control and its default, but StoryTrial strips all forge-owned keys before calling the renderer. Editing this control leaves the story on its original value. A frame-local useArgs update can change the same prop because the shim recognizes the name as reserved.
- evidence: read
- severity: low
- fix:
- size: line
- cause: control generation omits the reserved-key check used by rendering and writes
- confidence: sure

## Conditional equality ignores explicitly undefined fields in object args
- where: packages/forge/src/csf/argsToSchema.ts:314 (conditionOf)
- scenario: A story uses `if: { arg: 'mode', eq: { detail: undefined } }` to distinguish an explicit nested field from an absent field. The condition uses sameKnob's URL-oriented default equality and also accepts `{}`, even though the render can distinguish the two with Object.hasOwn and JSON knob encoding preserves that distinction.
- evidence: read
- severity: low
- fix:
- size: line
- cause: conditional equality omits own undefined fields
- confidence: likely

## Isolated stories lose the base schema and admitted selectors
- where: packages/forge/src/protocol/schema.ts:186 (describeSchema)
- scenario: A native story declares its panel with `f.schema(nodes, { over: base })` and sets isolate because its layout depends on the frame window. The descriptor sends only nodes. The panel rebuilt in the workshop has no base schema, so rows and aliases that rely on the base resolve differently from the same story rendered in the workshop document. The descriptor also drops selectors declared through `.admits()`.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: schema description only represents nodes
- confidence: sure

## A conditional auto resolver runs for pinned values in isolated stories
- where: packages/forge/src/protocol/schema.ts:269 (answerSchema)
- scenario: A story has an auto leaf whose resolver reads a second auto leaf to compute its result. Labkit's resolveAutoConfig only calls the resolver when that path is auto and supplies a config that resolves dependencies on demand. The frame invokes it even when pinned and passes the raw config, so the resolver reads a pinned or missing dependency where the workshop resolution supplies the computed value.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/storySession.tsx
- size: design
- cause: frame bypasses labkit auto resolution when computing answers
- confidence: sure

## Scroll watchers miss border and padding changes on the watched element
- where: packages/forge/src/watchContent.ts:14 (watchContent)
- scenario: An observed story element has fixed content dimensions and gains padding through a stylesheet change outside its subtree. Its content box stays the same while its border box grows. The mutation observer sees no change and the element itself is watched only for content-box size, so changed never runs.
- evidence: read
- severity: low
- fix:
- size: function
- cause: border-box observation is applied only to descendants
- confidence: sure

## Overlapping stalled-command fixtures leave a deleted directory on PATH
- where: packages/forge/src/testing/stalledCommand.ts:14 (withStalledCommand)
- scenario: A test starts two stalled-command fixtures concurrently and the first one exits first. It restores the original PATH while the second fixture is still running, so the second loses its command override. When the second finishes it restores the first fixture's directory, which has already been deleted. A caller that starts with PATH unset also gets the literal string "undefined" back because assigning undefined to process.env does not delete a key.
- evidence: read
- severity: low
- fix:
- size: design
- cause: an async fixture restores a snapshot of shared process state
- confidence: sure

## Deep links reject union values with a nested discriminator
- where: packages/forge/src/route/url.ts:133 (holds)
- scenario: A native story uses the documented dotted-tag form `f.union('paint.type', variants)`. Switching variants writes an object such as `{ paint: { type: 'radial' }, radius: 20 }` into the URL. On reload, the decoder looks for a literal own key `paint.type`, fails to find the variant and rejects the whole knob. The same flat-key lookup would also bypass variant-specific numeric clamping.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: union URL decoding treats the discriminator path as a literal key
- confidence: sure

## A dotted CSF discriminator can make the entire module fail to load
- where: packages/forge/src/csf/argsToSchema.ts:133 (variantsOf)
- scenario: An argType describes a union of objects each with a literal key `paint.type` pinned to a different string and an ordinary numeric `paint` field. The object shape accepts those keys and fieldsOf otherwise skips dotted keys. Here variantsOf picks the dotted key as its tag and f.union interprets it as a path into the numeric field, throwing a tag clash during story load.
- evidence: read
- severity: low
- fix:
- size: line
- cause: discriminator candidates bypass segment validation
- confidence: sure

## A URL cannot restore a cleared numeric list entry
- where: packages/forge/src/route/url.ts:143 (nestedHolds)
- scenario: A native story declares a list with `f.list([1, 2], f.number(0).clearable())`. Clearing the first field writes `[undefined, 2]`. The JSON encoder explicitly tags the undefined list member, but decoding rejects the entire list because the nested number check requires a number even when the item is clearable.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nested validation ignores clearability
- confidence: sure

## Repeated queued values can erase a later frame-local arg update
- where: packages/forge/src/csf/loadCsfModule.tsx:170 (Scoped)
- scenario: An isolated story calls updateArgs four times in one handler, setting an arg to A, B, A, then to a callback. The three serializable writes travel through the port, and the callback stays local over all three queued values. If the frame receives the three echoed values in order, the first A is mistaken for the final A, so reconciliation prunes B from the callback's covers. The B echo drops the callback and the last A leaves the story with A even though the callback was the last update.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts
- size: design
- cause: acknowledgments identify queued writes by value instead of order
- confidence: likely

## Files read

packages/forge/src/actionParamSchema.ts
packages/forge/src/cli/cli.ts
packages/forge/src/cli/parse.ts
packages/forge/src/cli/policy.ts
packages/forge/src/config.ts
packages/forge/src/configSegment.ts
packages/forge/src/csf/argsContext.ts
packages/forge/src/csf/argsToSchema.ts
packages/forge/src/csf/choiceArgs.ts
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
packages/forge/src/route/knobJson.ts
packages/forge/src/route/url.ts
packages/forge/src/standAt.ts
packages/forge/src/test/index.ts
packages/forge/src/test/play.ts
packages/forge/src/test/runStory.tsx
packages/forge/src/testing/frame.ts
packages/forge/src/testing/loupe.ts
packages/forge/src/testing/shell.ts
packages/forge/src/testing/stalledCommand.ts
packages/forge/src/title.ts
packages/forge/src/watchContent.ts

<!-- done: 15 findings, files read: 37 -->
