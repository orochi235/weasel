## A CSF choice's escaped string value disappears when its link is reopened
- where: packages/forge/src/route/url.ts:225 (parsedKnob)
- scenario: Use the existing preview-api test's numeric choice options [1, "star"] with a story update to the string "1". The shim encodes it as "~1" to distinguish it from the numeric option. knobsToParams writes "~1", but the enum decoder rejects it because it is outside the listed options. The reopened story falls back to its default.
- evidence: read
- severity: medium
- fix: packages/forge/src/route/url.ts
- size: function
- cause: enum URL decoding ignores the CSF choice escape
- confidence: sure

## A list edit can discard a row's frame-only callback after another row moves
- where: packages/forge/src/csf/portSafe.ts:145 (matchRows)
- scenario: A story's list has rows A and B, each with its own onClick. Apply a single config override with B first and A second with an edited label. B is matched to original index 1. The edited A at index 1 can only fall back to original index 1, already used by B, so A reaches the story without its onClick even though A is the sole unmatched original row.
- evidence: read
- severity: medium
- size: function
- cause: edited rows only fall back to the same index
- confidence: sure

## A discriminant with a literal dot can make a CSF story fail to load
- where: packages/forge/src/csf/argsToSchema.ts:189 (shaped)
- scenario: A component's arg shape is a union with variants containing a literal "paint.type" field set to "linear" or "radial", and both variants also have a string paint field. Forge selects "paint.type" as the discriminant, then f.union parses it as a nested path through paint and throws because paint is a string. Literal dotted fields elsewhere are skipped by fieldsOf.
- evidence: read
- severity: medium
- size: line
- cause: union tag selection admits keys that require path interpretation
- confidence: sure

## Repeated writes of the current arg grow an unbounded pending queue
- where: packages/forge/src/csf/shims/preview-api.ts:31 (useArgs)
- scenario: A story's control repeatedly emits the currently selected value, such as a slider reporting the same rounded value during a drag. Every call appends an acknowledgment to pending. Labkit's useConfigWrites exits through changesNothing for an unchanged value, so no new config arrives. The pruning effect depends on config identity and never drains these entries while the value stays the same.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/loadCsfModule.tsx
- size: function
- cause: no-op writes are queued as though each must receive a config update
- confidence: sure

## A list with an unset number cannot round-trip through a story link
- where: packages/forge/src/route/url.ts:143 (nestedHolds)
- scenario: Declare f.list([1, 2], f.number()) and clear one item's optional number. The encoder writes the list with an undefined marker, and decodeJson recovers the unset item. The list check rejects it because undefined is not a number, so reopening the link discards the entire edited list.
- evidence: read
- severity: medium
- size: line
- cause: nested value validation ignores clearable leaves
- confidence: sure

## A play interrupted by a new run can still act on the new story
- where: packages/forge/src/test/runStory.tsx:108 (phase)
- scenario: A story's play awaits a delayed step and then uses the public screen helper. Start another run while that step is pending, as when a timed-out test is followed by another. The first run rejects and unmounts, but its play promise keeps executing. Once the delayed step finishes, it can find and click elements in the second story's document.
- evidence: read
- severity: medium
- fix: packages/forge/src/story/types.ts, packages/forge/src/csf/types.ts, packages/forge/src/csf/loadCsfModule.tsx
- size: design
- cause: interrupting the race leaves the active play running without a cancellation mechanism
- confidence: sure

## Scroll followers miss content growth inside a shadow root
- where: packages/forge/src/watchContent.ts:5 (elementsIn)
- scenario: A story uses an open-shadow-root component like the components in Forge's capture fixtures. A fixed-height host contains overflowing content that grows after an image loads. The document's scroll extent grows, but the host's border box and light DOM remain the same. The watcher never registers the image, so the frame or copy can remain clamped short of the requested scroll position.
- evidence: read
- severity: medium
- size: function
- cause: resize and mutation observation stop at shadow boundaries
- confidence: sure

## A CSF arg can create a workshop control that cannot change the story
- where: packages/forge/src/csf/argsToSchema.ts:358 (argsToSchema)
- scenario: A CSF story declares a string arg named `$globals`, which is supported as a frame-local arg by the preview shim. Forge also builds a string config row for it. In a workshop with no toolbar globals, editing that row writes a Forge-owned path that storyConfig strips before rendering, so the panel and story show different values.
- evidence: read
- severity: low
- size: line
- cause: schema construction admits paths reserved by the preview shim and trial
- confidence: sure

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

<!-- done: 8 findings, files read: 37 -->
