## Story play receives different globals from the rendered story
- where: packages/forge/src/test/runStory.tsx:185 (runStory)
- scenario: Extend the CSF Dark story in runStory.test.ts with a play assertion on `globals.mode`. The story declares dark and the caller supplies light. TrialHost applies dark, but play receives light. Play and render should observe the same effective globals.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/globals.ts
- size: line
- cause: play uses toolbar inputs instead of effective story globals
- confidence: sure

## Schema-free story links lose string values stored by encoded controls
- where: packages/forge/src/route/url.ts:178 (storyHref)
- scenario: Build a link with `storyHref(id, { italic: 'italic' })` for a boolean control encoded to store `'italic'` or `'normal'`, as in the Labkit encoded-control examples. The helper emits bare `italic`, which the JSON codec rejects. The schema-aware URL writer quotes the same string and the decoder accepts that. A caller needs a way to produce the accepted representation without changing the stored value.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/knobCodec.ts, packages/forge/README.md
- size: design
- cause: schema-free string encoding cannot select the leaf's JSON codec
- confidence: sure

## The story test runner skips the schema's initial auto settings
- where: packages/forge/src/test/runStory.tsx:50 (TestTrial)
- scenario: Put the AutoControlsDemo gap declaration in a native story, with a stored default of 12, an auto resolver that returns 11 at width 640, and `.initial(AUTO)`. The workshop starts with gap 11. The test runner uses literal defaults for the initializer, render, timeline and play, and continues to ignore the auto resolver when the width changes.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: test trial never creates or resolves auto paths
- confidence: sure

## A test story whose initializer returns null is initialized twice
- where: packages/forge/src/test/runStory.tsx:52 (TestTrial)
- scenario: Give a stateless native story an `initialState` that records an initialization and returns null. TestTrial calls it during state creation, then StoryTrial's useOpeningState sees null as an unseeded trial and calls it again after mount. The workshop mounting path performs the initialization once.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/useOpeningState.ts
- size: function
- cause: a seeded null is indistinguishable from pending initialization
- confidence: sure

## Frame auto resolvers can mistake inherited names for configured values
- where: packages/forge/src/protocol/schema.ts:280 (answerSchema)
- scenario: An isolated story uses `.auto(c => 'constructor' in c ? 1 : 0)` with no such field. Labkit documents prototype-free resolver inputs and returns 0 on its normal resolution path. The frame calls the resolver on the structured-cloned ordinary config object and reports 1.
- evidence: read
- severity: medium
- fix: packages/labkit/src/config/autoConfig.ts
- size: function
- cause: protocol calls the resolver without Labkit's config view
- confidence: sure

## Isolated story visibility disagrees across an encoded control
- where: packages/forge/src/protocol/schema.ts:165 (describeShape)
- scenario: An isolated story has an encoded Italic boolean whose stored value `'italic'` decodes to true, and shows another knob only when Italic equals true. The frame evaluates that condition with the encoding and reports it visible. The shell rebuilds the data condition after stripping the encoding and checks the raw string against true. It also ignores the frame's answer because only a function-valued showIf sets conditional.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: rebuilt declarative conditions depend on frame-only decoders
- confidence: sure

## Removed shadow descendants can remain under resize observation
- where: packages/forge/src/watchContent.ts:36 (watchContent)
- scenario: In one task, remove an open shadow host from the watched scroller, then move a child from the detached shadow root into another part of the document. The outer observer processes the host removal first and disconnects the shadow observer, discarding its pending child removal. The released host's now-empty shadow root no longer enumerates the child. The child remains observed, so resizing it can keep calling the old scroller's callback until teardown.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: release walks the current subtree and discards queued shadow removals
- confidence: sure

## A Vite output directory can supersede the Forge CLI override
- where: packages/forge/src/cli/cli.ts:27 (run)
- scenario: Build with a Vite config that gives `build.rolldownOptions.output.dir` a value and invoke `weaselforge build --out site`. Forge checks and changes only `build.outDir`. Vite's explicit output directory can still direct the write and output preparation to the configured directory instead of the checked CLI destination.
- evidence: read
- severity: medium
- fix: packages/forge/src/cli/policy.ts
- size: function
- cause: override and policy ignore per-output destinations
- confidence: likely

## Ready messages can hide a change to a typed-array default's buffer
- where: packages/forge/src/protocol/messages.ts:214 (taggedClone)
- scenario: An isolated story reloads with a default `new Uint8Array([8, 1, 2]).subarray(1)` where it previously reported `new Uint8Array([1, 2])`. The ready-message key uses the default tagging mode, which records only the visible bytes of either view. The story registry treats the ready messages as identical and retains the old default. The story can observe the difference through byteOffset and buffer.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/readyKey.ts
- size: function
- cause: ready-message tagging drops view offsets and backing buffers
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

<!-- done: 9 findings, files read: 29 -->
