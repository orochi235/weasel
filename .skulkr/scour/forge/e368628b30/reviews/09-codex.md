## Editing a projected arg breaks shared object references
- where: packages/forge/src/csf/portSafe.ts:113 (restore)
- scenario: A story passes `{left: shared, right: shared}` as an arg, where `shared` contains a number and a callback. Even restoring the unchanged projection allocates two distinct objects, so a component that uses reference equality to identify the shared model sees two models.
- evidence: read
- severity: low
- fix:
- size: design
- cause: split projection tracks ancestors only
- confidence: sure

## Appending a row can remove callbacks from existing rows
- where: packages/forge/src/csf/portSafe.ts:156 (matchRows)
- scenario: A list arg starts with two rows both labeled `Edit`, each with a different callback. Append a third row at the end in the panel. Both unchanged rows have ambiguous projected matches and neither is paired, so the first two buttons lose their callbacks even though the edit left both rows in place.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: list restoration loses row identity on structural edits
- confidence: sure

## A native union with a nested tag cannot restore its own knob link
- where: packages/forge/src/route/url.ts:133 (holds)
- scenario: A native story uses `f.union('paint.type', ...)` and selects a non-default variant whose value contains `{paint: {type: 'radial'}}`. Forge writes that object to the URL, then rejects it on reload because it looks for a literal own property called `paint.type`. The user reopens the default variant. The clamp path makes the same literal lookup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: union codec reads a tag path as a literal key
- confidence: sure

## A flat dotted discriminator sends CSF controls to the wrong field
- where: packages/forge/src/csf/argsToSchema.ts:130 (variantsOf)
- scenario: A component accepts a discriminated union whose variants pin the property `'paint.type'` to `'linear'` or `'radial'`. Forge selects that flat property as the discriminator and gives it to `f.union`, which treats it as a nested path. The current flat value fails to select its variant in labkit, and switching variants writes `paint.type` inside an object instead of updating the literal property the component reads.
- evidence: read
- severity: low
- fix:
- size: function
- cause: flat CSF keys reused as union tag paths
- confidence: sure

## A story-side enum write produces a link that drops the written value
- where: packages/forge/src/route/url.ts:224 (parsedKnob)
- scenario: A string arg offers `['small', 'large']` in its select but its story uses `updateArgs({size: 'auto'})` as an additional state. The shim accepts the value and the story renders it. The generated `?size=auto` link is rejected by `parsedKnob` because it is outside the enum choices, so opening the link restores the default. Escaped choice values written to distinguish a literal string from a numeric option are rejected for the same reason.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/choiceArgs.ts
- size: design
- cause: URL decoder accepts only control choices while story writes accept more
- confidence: sure

## Config keys equate views that expose different buffer layouts
- where: packages/forge/src/protocol/messages.ts:212 (taggedClone)
- scenario: A binary-data story switches from a DataView of an entire two-byte buffer to a two-byte view at offset two in a four-byte packet. If both selected byte ranges contain the same bytes, Forge keys the two configs identically even though a predicate can distinguish them by `byteOffset` or `buffer.byteLength`. An isolated frame can reuse the old visibility answer after the view changes.
- evidence: read
- severity: low
- fix: packages/forge/src/route/url.ts
- size: function
- cause: buffer views keyed only by selected bytes
- confidence: sure

## Stalled-command teardown leaves PATH set if it started unset
- where: packages/forge/src/testing/stalledCommand.ts:14 (withStalledCommand)
- scenario: Run a Forge command-runner test with PATH absent from the inherited environment. After the helper completes, assigning the saved undefined value to Node's process.env sets PATH to the string `undefined`, so subsequent child processes get a bogus search path rather than the original absent variable.
- evidence: read
- severity: low
- fix:
- size: line
- cause: environment variable absence restored by assignment
- confidence: sure

## Clearing a numeric list item produces a link that drops the entire list
- where: packages/forge/src/route/url.ts:145 (nestedHolds)
- scenario: A native story declares `f.list([12, 24], f.number(12).clearable())`. Clearing the first item gives `[undefined, 24]` and Forge's tagged JSON encoder preserves the unset entry. On reopen the decoder refuses the entire list because `nestedHolds` requires that item to be a number, so both items revert to defaults.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: nested type check ignores a leaf's clearable flag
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
