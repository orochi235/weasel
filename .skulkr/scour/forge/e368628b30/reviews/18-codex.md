## Story tests pass toolbar globals to play even when the story overrides them
- where: packages/forge/src/test/runStory.tsx:185 (runStory)
- scenario: Run a CSF story declaring dark mode with `runStory(..., { globals: { mode: 'light' } })`. StoryTrial and the frame setup render the dark story, but its play receives light in the CSF context. A play that checks its globals against the rendered mode fails. The play and render should receive the same effective globals.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: play uses unresolved toolbar globals
- confidence: sure

## A story test runs an initializer returning null twice
- where: packages/forge/src/test/runStory.tsx:52 (TestTrial)
- scenario: A story supplies an initializer that returns null for its default config. TestTrial calls it while seeding React state. StoryTrial sees the resulting null as uninitialized and calls it again through useOpeningState. The workshop path starting with uninitialized state calls it once on mount. The extra call also changes the test outcome if initialization consumes a one-shot fixture or builds observable state.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: eagerly initialized null reused as the uninitialized sentinel
- confidence: sure

## Removing a shadow host can leave its former descendants observed
- where: packages/forge/src/watchContent.ts:52 (watchContent)
- scenario: Remove an observed shadow host, move an observed image from its shadow root to an unrelated element elsewhere in the document in the same task, and let mutation callbacks run. The outer tree's removal callback traverses the host's current descendants, which no longer include the image, then disconnects the shadow observer and drops its queued removal record. The image remains in the resize observer and resizing it still calls changed. Its observation should end with its departure.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: disconnect discards pending shadow-tree removals
- confidence: sure

## Copied links lose scalar values that object prefs accept
- where: packages/forge/src/route/knobCodec.ts:90 (holds)
- scenario: Use a prefs-backed stroke object with a fromScalar lift from a paint string, as in prefs-kernel's object tests, and keep a compact string such as `'red'` in the config. The URL writer emits a JSON string. The decoder requires a plain object and drops the knob, even though the pref reader supports the compact stored form. Nested object fields have the same issue.
- evidence: read
- severity: medium
- fix: packages/forge/src/protocol/schema.ts
- size: design
- cause: URL schema omits the scalar-lifting contract
- confidence: sure

## The schema-free link helper changes or drops string values for JSON knobs
- where: packages/forge/src/route/url.ts:178 (storyHref)
- scenario: A host uses the documented link helper to open an f.json knob at the string `'true'` or `'hello'`. The helper emits each string verbatim. The destination's JSON codec reads boolean true in the first case and ignores the knob in the second. A host needs a way to declare that the string is a JSON value when building the link.
- evidence: read
- severity: low
- fix: packages/forge/README.md
- size: design
- cause: string and JSON codecs require different representations for the same input
- confidence: sure

## A timed-out final story test leaves its mounted trial active
- where: packages/forge/src/test/runStory.tsx:182 (runStory)
- scenario: The generated Vitest test times out while its play is waiting forever on a condition. Vitest rejects its own wait, but runStory's phase and its internal abort controller are still pending. If this is the last Forge story test in the document, no next run calls leftover. The mounted story and any observers or portals it owns remain active for subsequent regular tests, and play's abort signal never fires.
- evidence: read
- severity: medium
- fix: packages/forge/src/vite/forgeTest.ts
- size: design
- cause: runner timeout has no connection to story cancellation
- confidence: sure

## A CSS transform transition can change overflow without notifying the watcher
- where: packages/forge/src/watchContent.ts:31 (watchContent)
- scenario: In a fixed-width preview that fits its child, toggle a class that transitions the child to translateX(200px). The class mutation is reported at the start, while the child still fits. The rest of the transition changes scrollWidth without further DOM mutations or changes to any observed box size. The overflow flag can stay false even after the preview becomes horizontally scrollable.
- evidence: read
- severity: low
- fix: none
- size: design
- cause: observes DOM and box sizes without tracking positioned overflow
- confidence: sure

## A config key ignores whether an ArrayBuffer can grow
- where: packages/forge/src/protocol/messages.ts:212 (taggedClone)
- scenario: A story with a JSON-kind config carrying a port-safe buffer replaces a fixed-size 16-byte buffer with a resizable 16-byte buffer with the same bytes. Structured clone preserves resizable and maxByteLength, so a story predicate checking whether its buffer can grow can give a different answer. configKey records just the bytes, so the frame can skip recomputing answers for the replacement. A resizable buffer with a different maximum has the same collision.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: buffer key omits allocation metadata
- confidence: likely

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
