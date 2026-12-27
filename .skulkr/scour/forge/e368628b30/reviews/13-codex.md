## Splitting a mixed arg breaks shared references between sibling fields
- where: packages/forge/src/csf/portSafe.ts:84 (project)
- scenario: A CSF arg holds two fields pointing to the same settings object containing a string and a callback. Both fields are projected separately and restored into separate objects when the story reads its config defaults. A render that compares the two references sees false even though the declared arg shares one object.
- evidence: read
- severity: medium
- size: design
- cause: split projections and restored objects are tracked only along the active traversal
- confidence: sure

## A share URL loses updated CSF choice values outside the declared options
- where: packages/forge/src/route/url.ts:223 (parsedKnob)
- scenario: A CSF story offers a select with numeric options 1 and 2 and its Custom button calls useArgs to set the arg to the string "1". The live frame receives the escaped value and renders the string. Its share URL saves the escaped string, but reopening rejects it as an unknown enum option and renders the default.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/choiceArgs.ts, packages/forge/src/route/url.ts
- size: function
- cause: enum URL reader does not recognize the CSF choice escape
- confidence: sure

## Editing a list row to match its neighbor transfers the neighbor's callback
- where: packages/forge/src/csf/portSafe.ts:145 (matchRows)
- scenario: A story has rows [{ label: 'A', onClick: first }, { label: 'B', onClick: second }]. Edit the first label to 'B' in the config control. Matching consumes the second row's projection for the first row, then finds no available original for the second row. The first row calls second and the second loses its callback. Editing a label should preserve each row's callback.
- evidence: read
- severity: medium
- size: design
- cause: projected equality takes precedence over the unchanged row's position
- confidence: sure

## Repeated same-value useArgs writes grow the pending queue
- where: packages/forge/src/csf/shims/preview-api.ts:30 (useArgs)
- scenario: A story button repeatedly calls updateArgs({ selected: true }) while selected already equals true. The inline trial's storyConfig reuses the last config for these writes, so Scoped's config-dependent layout effect does not drain the queue. Each click appends another entry and copies the accumulated array.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts, packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: same-value writes are queued even when config identity cannot change
- confidence: sure

## A changed typed-array view can reuse a stale conditional-control answer
- where: packages/forge/src/protocol/messages.ts:210 (taggedClone)
- scenario: An isolated native story holds a decoded image row as a Uint8Array subarray and its schema shows a control when the row's byteOffset is nonzero. Switch from the first row to the second row of a flat-color image. Both views contain identical bytes, so their config keys match even though their offsets differ. The frame reuses the previous visibility answer.
- evidence: read
- severity: low
- size: function
- cause: config key records view elements but drops byte offset and backing buffer
- confidence: sure

## A hidden browser test page can wait forever before invoking play
- where: packages/forge/src/test/runStory.tsx:23 (settle)
- scenario: Run a generated story test in a browser page while its tab is hidden. The host's afterPaint can announce rendering while hidden, but runStory then waits for an animation frame that the hidden page does not receive. The test waits for visibility or hits its runner timeout without invoking play.
- evidence: read
- severity: medium
- size: function
- cause: settle bypasses the existing visibility-aware paint wait
- confidence: sure

## Story tests run isolated stories in the workshop-style host
- where: packages/forge/src/test/runStory.tsx:50 (TestTrial)
- scenario: Use the README's isolation example for a story asserting placement against the window edge. The workshop mounts that story in a frame document, but runStory always uses StoryTrial, whose host contains fixed-position descendants and redirects overlays into the host. The generated play test can measure different positioning or document scope from the workshop behavior it is meant to verify.
- evidence: read
- severity: medium
- size: design
- cause: test mounting ignores the loaded story's isolation setting
- confidence: sure

## The stalled-command fixture changes an unset PATH into a string
- where: packages/forge/src/testing/stalledCommand.ts:14 (withStalledCommand)
- scenario: Run a fixture-backed Forge test in a minimal environment with no PATH. After the fixture runs, assigning the saved undefined to Node's process.env.PATH installs the string "undefined". A later child process inherits that literal search path instead of the original unset variable.
- evidence: read
- severity: low
- size: line
- cause: process environment assignment stringifies undefined
- confidence: sure

## An isolated story loses the parent schema its control conditions depend on
- where: packages/forge/src/protocol/schema.ts:186 (describeSchema)
- scenario: A native story supplies a parent prefs schema through f.schema's over option and declares a leaf with a data condition referencing a field in that parent. Labkit resolves the inline story using the parent, and the isolated frame can compute its answers. The description sends just nodes, so the workshop rebuilds the isolated schema without over. Labkit then rejects the unresolved condition when building the workshop panel.
- evidence: read
- severity: medium
- size: design
- cause: schema description drops the schema-level condition context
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

<!-- done: 9 findings, files read: 37 -->
