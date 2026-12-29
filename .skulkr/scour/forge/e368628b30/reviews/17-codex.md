## The build output override loses to an explicit bundler output directory
- where: packages/forge/src/cli/cli.ts:27 (run)
- scenario: Run `weaselforge build --out site` against a Vite config with `build.rolldownOptions.output.dir: 'dist'`. Forge validates and overrides `build.outDir`, but Vite applies the explicit output object after its default directory, so the artifacts still go to `dist`. The caller's override should control the emitted directory or the command should report the conflict.
- evidence: read
- severity: medium
- fix: packages/forge/src/cli/cli.ts
- size: function
- cause: conflicting output directory settings
- confidence: sure

## Buffer capacity changes reuse the same config answer key
- where: packages/forge/src/protocol/messages.ts:210 (taggedClone)
- scenario: Give a CSF arg a resizable ArrayBuffer, then replace it with another buffer with the same bytes and byteLength but a larger maxByteLength. Both values go through the port, and a predicate reading maxByteLength can answer differently, but configKey only tags the bytes. The frame can skip recomputing its answers and the shell can retrieve the previous answers.
- evidence: read
- severity: low
- fix: packages/forge/src/protocol/messages.ts
- size: line
- cause: buffer metadata omitted
- confidence: sure

## Object knobs reject scalar values their prefs leaf accepts
- where: packages/forge/src/route/knobCodec.ts:88 (holds)
- scenario: Use an object leaf backed by a prefs object with fromScalar, such as a stored string that lifts to an object holding that string as its paint. The prefs repair path preserves a valid scalar, and encodeLeafValue writes the scalar as JSON. When the link opens, holds rejects it because it is a string, so the knob falls back to its default.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/knobCodec.ts, packages/forge/src/protocol/schema.ts
- size: design
- cause: object-only URL validation
- confidence: likely

## Schema-less links lose string values for JSON knobs
- where: packages/forge/src/route/url.ts:178 (storyHref)
- scenario: Link to a story with a JSON knob using `storyHref('s', { payload: 'hello' })`. The helper emits `payload=hello`, which decodeKnob rejects as invalid JSON. A string such as `'true'` instead reopens as the boolean true. The schema-aware link writer already serializes these values as JSON strings.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/url.ts
- size: design
- cause: encoding without leaf type
- confidence: sure

## The rebuilt schema ignores frame visibility answers for encoded controls
- where: packages/forge/src/protocol/schema.ts:164 (describeShape)
- scenario: Put an encoded boolean in an isolated story and give another knob a declarative `.showIf({ path: 'italic', is: true })`. When the boolean stores `'italic'`, answerSchema reads it as true through the encoding. The description drops the encoding functions and marks the dependent knob as nonconditional, so the rebuilt panel compares the stored string to true and hides the knob despite the frame's answer.
- evidence: read
- severity: medium
- fix: packages/forge/src/protocol/schema.ts
- size: function
- cause: declarative predicate left to a reader without its decoder
- confidence: sure

## A playable story receives different globals in render and play
- where: packages/forge/src/test/runStory.tsx:185 (runStory)
- scenario: Run a CSF story declaring `globals: { mode: 'dark' }` with the test option `globals: { mode: 'light' }`. StoryTrial renders and styles it in dark mode because the story declaration wins. The play callback gets light mode from the raw test options, so a play assertion selected using globals can test the wrong branch.
- evidence: read
- severity: medium
- fix: packages/forge/src/test/runStory.tsx
- size: line
- cause: play uses unmerged globals
- confidence: sure

## Removing a shadow host can leave detached descendants observed
- where: packages/forge/src/watchContent.ts:37 (watchTree)
- scenario: Remove an observed custom-element host whose disconnected callback clears its shadow tree. The outer mutation observer walks the removed host's now-empty shadow root, then disconnects its inner observer and drops the pending child-removal records. Resize observations for those descendants survive, and mutation observers for any nested shadow roots remain in the map. Repeating this removal in a long-lived scroller accumulates observations until the whole watch stops.
- evidence: read
- severity: medium
- fix: packages/forge/src/watchContent.ts
- size: function
- cause: teardown walks the current subtree and discards queued removals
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

<!-- done: 7 findings, files read: 29 -->
