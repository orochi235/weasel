## Detaching and clearing a shadow host leaves its former descendants observed
- where: packages/forge/src/watchContent.ts:36 (watchContent)
- scenario: Remove an observed custom element and synchronously clear its open shadow root during disconnection. The outer mutation callback walks the host's now-empty root and disconnects that root's observer, discarding its pending child removals. Former children stay registered with ResizeObserver, and nested shadow observers can stay live for the rest of the watch.
- evidence: read
- severity: medium
- size: function
- cause: teardown walks current descendants and discards pending removals
- confidence: sure

## A story test runs a nullable state initializer twice
- where: packages/forge/src/test/runStory.tsx:52 (TestTrial)
- scenario: Test a story whose initializer returns null for the ordinary empty state. TestTrial calls the initializer, then StoryTrial sees null as the uninitialized sentinel and calls it again. A test that checks initialization calls observes two for a single mount.
- evidence: read
- severity: low
- size: function
- cause: pre-seeding uses the same null value as the uninitialized sentinel
- confidence: sure

## An empty enum choice round-trips as a cleared value
- where: packages/forge/src/route/knobCodec.ts:200 (parsedKnob)
- scenario: Give a clearable enum a choice with value '' to represent an empty string, then select that choice and copy the story URL. The encoder writes an empty param because the choice is listed, but the decoder treats it as undefined before checking the options. Reopening the URL clears the control.
- evidence: read
- severity: medium
- size: function
- cause: listed empty choice and clear marker share a representation
- confidence: sure

## A stalled-command fixture exits immediately when PATH starts unset
- where: packages/forge/src/testing/stalledCommand.ts:11 (withStalledCommand)
- scenario: Start the existing stalled git or gh test in a Node process with PATH unset. The helper sets PATH to the fixture directory alone, so its shell script finds the fake command but cannot find sleep. The child exits immediately instead of exercising the runner's timeout.
- evidence: read
- severity: low
- size: line
- cause: fixture uses PATH to find its own sleep command
- confidence: sure

## A refreshed frame schema can keep an old typed-array default
- where: packages/forge/src/protocol/messages.ts:215 (taggedClone)
- scenario: Refresh a frame story whose typed-array default is a subview of a packet, changing a header byte outside the view. The whole buffer crosses the port and is readable through the default's buffer property, but readyKey calls taggedClone without preserveReferences and sees only the view's members. The registry treats the new description as the old one and leaves the stale default in place.
- evidence: read
- severity: low
- fix: packages/forge/src/protocol/messages.ts, packages/forge/src/shell/readyKey.ts
- size: function
- cause: schema key projects a view onto visible members
- confidence: sure

## A refreshed frame schema ignores an explicitly added undefined field in a default
- where: packages/forge/src/protocol/messages.ts:238 (taggedClone)
- scenario: In an isolated story, change a plain-object knob default from {} to { label: undefined } and reload the frame. The schema description and port keep the own label field, but the ready key omits it. The existing instrument retains the old default, even though the URL codec and config key distinguish these two values.
- evidence: read
- severity: low
- fix: packages/forge/src/protocol/messages.ts, packages/forge/src/shell/readyKey.ts
- size: function
- cause: ready key leaves undefined object fields to JSON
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

<!-- done: 6 findings, files read: 29 -->
