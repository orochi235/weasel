## A story's play receives different globals from its render
- where: packages/forge/src/test/runStory.tsx:185 (runStory)
- scenario: Run the CSF Dark story from runStory.test.ts with toolbar globals { mode: 'light', density: 'compact' }. The story declares dark and renders with dark, but runStory passes the original light value to play. Play should receive the effective globals that produced its canvas.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: play uses the toolbar globals directly
- confidence: sure

## A host link loses an encoded boolean's stored string
- where: packages/forge/src/route/url.ts:178 (storyHref)
- scenario: Use the encoded Slant preference from protocol/schema.test.ts, which stores 'italic' for true. A host using the documented storyHref helper with { slant: 'italic' } emits slant=italic. Its target's encoded boolean knob expects a JSON string and drops the param, so the link opens in the default slant. The schema-aware writer emits the quoted string that the decoder accepts.
- evidence: read
- severity: low
- fix: packages/forge/src/route/knobCodec.ts
- size: design
- cause: schema-free links cannot express the enum's encoding
- confidence: sure

## A frame action receives an escaped path that config helpers cannot use
- where: packages/forge/src/protocol/schema.ts:201 (rebuildShape)
- scenario: Put an action under the valid group key tools\draft used in protocol/schema.test.ts. The rebuilt control sends the escaped lookup path, so the action executes, but its callback receives that escaped string as ctx.path. Controls in the document pass the ordinary dotted path. An action that uses its own ctx.path to derive a sibling field writes to a different branch in the frame.
- evidence: read
- severity: low
- fix: packages/forge/src/frame/storySession.tsx
- size: design
- cause: escaped transport path leaks into the action context
- confidence: sure

## A story test can run a null-returning initializer twice
- where: packages/forge/src/test/runStory.tsx:52 (TestTrial)
- scenario: A native story's initializer does setup work and returns null as its opening state. TestTrial calls it while creating its state. StoryTrial then sees null and calls the initializer again via useOpeningState. The workshop's opening path calls it once. The story test can consume two generated IDs or perform the same setup twice before play.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useOpeningState.ts
- size: design
- cause: the eager test seed reuses the missing-state sentinel
- confidence: sure

## An offscreen story test can lose the canvas it needs for play
- where: packages/forge/src/test/runStory.tsx:179 (runStory)
- scenario: Call runStory in a browser test with a tall fixture already in the document body. The appended host lands beyond TrialHost's intersection margin. If the browser reports that before the first-paint callback, the trial removes the story and the runner waits indefinitely for onRendered. If it reports after that callback, the trial can remove the story while play is running. Neither case gives play a stable canvas.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/TrialHost.tsx
- size: design
- cause: the runner uses a virtualized host without acquiring a visibility hold
- confidence: likely

## A shadow subtree removed in the same task as its host can stay observed
- where: packages/forge/src/watchContent.ts:36 (watchContent)
- scenario: While watching a story, remove an open-shadow host from the scroller, then move an observed child out of that shadow root into a different view before mutation delivery. The outer observer runs first, sees the host's current children without that child, and disconnects the shadow observer holding the child's removal record. The child stays in the resize observer and can still trigger updates from the different view. The same sequence can leave a nested shadow observer in the trees map.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: releasing a tree discards pending removals and walks only its current descendants
- confidence: sure

## Two buffer views with different backing data compare as the same frame default
- where: packages/forge/src/protocol/messages.ts:215 (taggedClone)
- scenario: A custom leaf defaults to a subarray of a binary data packet. After a hot reload the packet's header changes but the subarray elements are the same. readyKey calls taggedClone in its default mode, which serializes only the viewed elements. The workshop drops the new ready description as unchanged, leaving the old packet observable through the default's buffer. The port carries the whole buffer and configKey already distinguishes the two values.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/readyKey.ts
- size: function
- cause: ready keys omit the backing buffer and view placement
- confidence: sure

## The public number knob type omits the bounds that decoding uses
- where: packages/forge/src/route/knobCodec.ts:12 (KnobLeaf)
- scenario: A TypeScript host calls the exported decodeKnob('20', { kind: 'number', default: 5, annotations: { min: 1, max: 10 } }) to use the documented range clamping. The object literal fails the annotations type check, even though those properties are supported by the runtime clamp. A host using this public API cannot declare the same range fields as a schema leaf through a typed literal.
- evidence: read
- severity: low
- fix:
- size: design
- cause: the public annotation type omits the number codec's inputs
- confidence: sure

## Files read

packages/forge/src/actionParamSchema.ts
packages/forge/src/cli/cli.ts
packages/forge/src/cli/parse.ts
packages/forge/src/cli/policy.ts
packages/forge/src/config.ts
packages/forge/src/configSegment.ts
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
packages/forge/src/route/knobCodec.ts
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

<!-- done: 8 findings, files read: 29 -->
