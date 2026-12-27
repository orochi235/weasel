## Deleting an unrelated list row can strip callbacks from surviving rows
- where: packages/forge/src/csf/portSafe.ts:145 (matchRows)
- scenario: A CSF object-array control starts with two rows that both project to `{ label: 'Open' }` but carry distinct onClick functions, followed by a row labeled Close. Delete Close in the list panel. Both surviving rows have two projection matches, so the changed-length path marks them ambiguous and restores neither callback, even though the surviving rows stayed in order.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: row matching discards ambiguous runs even when the entire run survives
- confidence: sure

## Rebuilding a partially transportable arg breaks shared references
- where: packages/forge/src/csf/portSafe.ts:118 (restore)
- scenario: A story passes the same menu item object under both activeItem and items[0], with an onClick callback on the item. Under the default projected config the render receives two independently rebuilt menu items and loses the identity used to test which item is active. The restore map forgets each item on return and serves only ancestor references.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: projection and restoration track recursion without preserving aliases across branches
- confidence: sure

## Resetting an object from the panel can leave its original callback missing
- where: packages/forge/src/csf/loadCsfModule.tsx:183 (Scoped)
- scenario: Start a CSF story with a controlled item arg `{ label: 'Open', onClick }`. Call useArgs to replace it with the cloneable `{ label: 'Close' }`, then reset the item in the panel or undo the config write. The config goes back to the projected default `{ label: 'Open' }`, but the retained replacement base prevents the original onClick from being restored. The same default config renders differently before and after the operation.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts, packages/forge/src/csf/argsContext.ts
- size: design
- cause: replacement base has no lifetime tied to the write it describes
- confidence: sure

## A batched update back to the current value leaves stale overlay coverage
- where: packages/forge/src/csf/loadCsfModule.tsx:166 (Scoped)
- scenario: In one event, call useArgs updates on count to send 2, send the starting value 1 again, then clear count locally with undefined. In the workshop StoryTrial preserves the original config object when the net committed scalar values match. Scoped's pruning effect therefore misses the acknowledgment at 1. The next panel edit to 2 matches a stale pending cover and leaves count cleared even after that edit.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/shims/preview-api.ts
- size: design
- cause: pending writes are retired only when the config dependency changes
- confidence: sure

## CSF builds a control for a reserved arg that the render never receives from the panel
- where: packages/forge/src/csf/argsToSchema.ts:358 (argsToSchema)
- scenario: A CSF component declares a string prop named `$playhead` with a default and text control. Forge draws its control, but StoryTrial strips this top-level key from the config before each render, so panel edits never reach the prop. The shim already treats the name as local-only and native story loading refuses reserved config keys.
- evidence: read
- severity: low
- fix:
- size: line
- cause: schema generation checks path syntax without checking reserved names
- confidence: sure

## Different typed-array views can share a config answer key
- where: packages/forge/src/protocol/messages.ts:212 (taggedClone)
- scenario: A native story takes a Uint8Array view into a byte buffer and shows a control only when the view starts at a nonzero byteOffset. A view of [0, 7] starting at offset 1 and a standalone Uint8Array.of(7) both key as the same Uint8Array with one value, although the predicate answers differently. Both values cross a MessagePort with their different offsets intact, so answer matching can accept a stale result.
- evidence: read
- severity: low
- fix:
- size: design
- cause: view tagging omits the offset and backing buffer
- confidence: sure

## A list URL can supply too few entries for a declared tuple
- where: packages/forge/src/route/url.ts:123 (holds)
- scenario: A CSF component takes a two-number tuple whose generated list control fixes both minimum and maximum counts to two. Open the story with `?point=%5B5%5D`. The reader checks the one member's type and accepts the list, so the component receives an undefined second coordinate. The panel's list editor enforces the count.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: list decoding checks element types without checking count bounds
- confidence: sure

## A story link drops an escaped string that useArgs can store in a choice
- where: packages/forge/src/route/url.ts:223 (parsedKnob)
- scenario: For a choice with numeric option 1, useArgs accepts the separate string value '1' and stores '~1'. The URL writer emits that string, but on reopening the generated URL, enum decoding accepts only the listed label '1' and drops '~1'. The reopened story receives its default instead of the previously rendered string.
- evidence: read
- severity: medium
- fix: packages/forge/src/csf/choiceArgs.ts
- size: function
- cause: enum URL decoding ignores the CSF choice escape representation
- confidence: sure

## Encoded boolean knobs generate URLs that reject their stored values
- where: packages/forge/src/route/url.ts:90 (codecOf)
- scenario: Build a config with configFromPrefs and a boolean encoding like the documented italic toggle, which writes the string 'italic' into the config. Toggling it on produces a URL param of 'italic', but reopening the URL runs the boolean parser and discards it, leaving the toggle off. The URL should preserve the value the control actually stores.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: top-level codec selection uses the display kind for encoded values
- confidence: sure

## Story tests can stall when their browser document is hidden
- where: packages/forge/src/test/runStory.tsx:23 (settle)
- scenario: Run a story test in a background browser tab. TrialHost's afterPaint explicitly finishes while hidden, so the runner can receive the rendered signal, but settle then waits for a requestAnimationFrame that the browser suspends while the tab is hidden. A play that hides the document before it returns can also leave the second settle pending.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: test settlement waits for an animation frame without a visibility fallback
- confidence: sure

## The content watcher misses font-driven overflow in fixed-size content
- where: packages/forge/src/watchContent.ts:17 (watchContent)
- scenario: A fixed-width, single-line story scroller has text in an inline span. A web font loads and the text becomes wider than the scroller. The scroller's box and the span's observed size stay unchanged, and font loading performs no DOM mutation. A caller such as useOverflowing can keep its old answer until some unrelated change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overflow can change without a DOM mutation or an observed box resize
- confidence: sure

## CSF play steps discard their reporting labels
- where: packages/forge/src/csf/loadCsfModule.tsx:318 (loadCsfModule)
- scenario: A play calls step('Open menu', ...) and then step('Choose a row', ...), which throws. CsfStep promises to group steps for reporting, but the loader discards both labels, so runStory can only report a generic play fault with no failed step name.
- evidence: read
- severity: low
- fix: packages/forge/src/test/runStory.tsx
- size: function
- cause: the CSF step adapter executes the callback without recording the step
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
<!-- done: 12 findings, files read: 37 -->
