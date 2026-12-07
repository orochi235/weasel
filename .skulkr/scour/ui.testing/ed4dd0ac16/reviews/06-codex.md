## An undefined story parameter erases the meta default in the test render
- where: packages/ui/src/testing/composeStory.tsx:43 (combine)
- scenario: Meta defines `parameters.layout = 'centered'` and a story overrides it with an optional value that is undefined. The test render and its decorators see undefined, while Forge's combineParameters skips that entry and keeps 'centered'. The same divergence occurs for nested parameter defaults.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: undefined override is applied
- confidence: sure

## A failed settle bypasses the font probe's cleanup
- where: packages/ui/src/testing/fontCascade.tsx:187 (describeFontCascade)
- scenario: An effect throws while settle flushes updates, after render has returned a mounted view. The rejection bypasses the finally block. A suite using Testing Library's pure entry point or disabled automatic cleanup is left with the view and its manually appended host still mounted.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: cleanup starts after fallible setup
- confidence: likely

## Font cascade checks miss portals mounted inside existing page containers
- where: packages/ui/src/testing/fontCascade.tsx:191 (describeFontCascade)
- scenario: A kit component portals visible text with a wrong font into an overlay root that already existed under document.body when the story mounted. The overlay root is in the before set, so the test scans neither that portal nor its descendants even though React's mounted-type walk sees the portal.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: portal discovery only diffs direct body children
- confidence: sure

## A valid select disappears from the helper when its selected option starts with “About”
- where: packages/ui/src/testing/selectRow.ts:16 (trigger)
- scenario: A select labeled Mode has the currently selected option “About this project”. Its accessible name starts with “About ”, so the negative lookahead removes the actual trigger before labelOf can confirm its exact label, and pick throws instead of opening it.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: help-button exclusion also matches option text
- confidence: sure

## Clicking an option fails if a second listbox is already visible
- where: packages/ui/src/testing/selectRow.ts:27 (pick)
- scenario: A view renders a standing listbox in a sidebar alongside a select row. Opening the row creates another listbox, then screen.getByRole('listbox') throws for multiple matches before the option can be selected. The lookup should follow the opened trigger to its popup.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: unscoped popup lookup
- confidence: sure

## The visibility filter reports fully transparent values as readable
- where: packages/ui/src/testing/shown.ts:5 (shown)
- scenario: A row keeps a second value in an opacity: 0 wrapper to reserve layout space or crossfade. That wrapper has normal dimensions and visible overflow, so shown reports its text as readable and rowTexts can fail on the font size of invisible text.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: ancestor opacity omitted from visibility check
- confidence: sure

## Textarea default text is counted alongside its current value
- where: packages/ui/src/testing/paramsText.ts:45 (rowTexts)
- scenario: Render a textarea with defaultValue “Before”, then change its value to “After”. The text walker records “Before” from the textarea's child text and the control pass records “After” from value. Only “After” is displayed, so any size mismatch is reported twice and includes stale text.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: textarea child text is not skipped
- confidence: sure

## CSS text inside a quoted string can be interpreted as an import
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A stylesheet displays an example with `content: "@import './example.css';"`. The regex matches the import text inside that CSS string and attempts to read example.css, throwing if it is absent or corrupting the property value if it exists.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: import scanner skips comments but ignores string boundaries
- confidence: sure

## A quoted parenthesis breaks an import's supports condition
- where: packages/ui/src/testing/readModuleCss.ts:12 (group)
- scenario: An import uses `supports(selector([data-value=")"]))`. The first closing parenthesis is an attribute value, but group decrements its depth there and returns too early at the next closing parenthesis. Wrap then emits a truncated supports condition and treats the trailing punctuation as a media query.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: grouping counts parentheses inside strings
- confidence: sure

## A valid comment after an import path turns into a bogus media wrapper
- where: packages/ui/src/testing/readModuleCss.ts:30 (wrap)
- scenario: Write `@import './base.css' /* base rules */;`. The regex captures the comment as conditions, yielding `@media /* base rules */ { ... }` instead of inlining the unconditional rules. That output can hide all the imported rules from the test.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: condition parsing treats comments as media syntax
- confidence: sure

## Teardown pokes the first interactive element twice and skips a distinct target
- where: packages/ui/src/testing/teardown.tsx:33 (poke)
- scenario: A story returns four sibling buttons. The first button is both firstElementChild and the first query match, so slicing to four drives the first twice and never drives the fourth. A listener leak reachable through the fourth button's interaction is missed.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: overlapping candidate lists before truncation
- confidence: sure

## Native story interactions silently drop config changes
- where: packages/ui/src/testing/composeStory.tsx:88 (native)
- scenario: The native TrackGeometry story forwards canvas edits to setConfig. In the composed test story the handler returns without updating config, so dragging a handle leaves the component on its defaults and the teardown harness never exercises the updated tree. Forge's testable index host applies the change and rerenders.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: native setConfig is a no-op
- confidence: sure

## A hook-using native render can break when a decorator hides its child
- where: packages/ui/src/testing/composeStory.tsx:89 (native)
- scenario: A native decorator returns null while its toggle is off and calls the story callback while on. If the story render uses useState, turning the toggle on changes Trial's hook count because the callback calls spec.render directly. Forge's StoryHost puts the story render in a separate React component, so toggling mounts it normally.
- evidence: read
- severity: medium
- fix: same as where
- size: function
- cause: story hooks run in the decorator's React fiber
- confidence: sure

## A CSF decorator sees the export key instead of the story ID
- where: packages/ui/src/testing/composeStory.tsx:69 (csf)
- scenario: For meta title “Kit/Tag” and export Primary, a decorator selects its fixture by ctx.id. In Forge the ID is kit-tag--primary, while in the composed test it is Primary, so the decorator selects the wrong fixture or fails its lookup.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: export key substituted for canonical story ID
- confidence: sure

## An explicitly included double-underscore story is dropped
- where: packages/ui/src/testing/composeStory.tsx:110 (storiesOf)
- scenario: A CSF module explicitly includes a renderable export named __Debug in includeStories. Forge's loader skips specific reserved export names, so it renders __Debug. The test harness skips the export before checking includeStories, so that story gets no font or teardown check.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: blanket prefix exclusion
- confidence: sure

## A font probe's half-second wait can hang on a rendering story
- where: packages/ui/src/testing/fontCascade.tsx:162 (wait)
- scenario: A story starts a visible animation that queues a React update on every frame. On a loaded browser where rendering takes at least one frame, async act can keep flushing with an update on each turn, as described in docs/traps/testing.md. The first wait never returns, so settle cannot reach its ten-iteration limit and the case times out.
- evidence: read
- severity: medium
- fix: same as where
- size: line
- cause: async act leaves animation frames running while flushing
- confidence: sure

## Text-bearing input buttons escape the font cascade probe
- where: packages/ui/src/testing/fontCascade.tsx:36 (TEXT_CONTROLS)
- scenario: A kit component renders an input type=submit with value “Save” and a font that overrides the consumer's container face. The caption is a value with no DOM text node, and the control selector omits submit inputs, so the font regression passes the probe. Input button and reset captions are missed the same way.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: selector omits inputs with value-based captions
- confidence: sure

## The params probe measures the label wrapper instead of the text inside it
- where: packages/ui/src/testing/paramsText.ts:53 (rowTexts)
- scenario: A row label wrapper and its value use 18px, but a span inside the label containing the caption sets 12px. The walker excludes the whole label subtree and the recorded labelSize is 18px, so both mismatches and notAt pass although the caption is drawn at 12px.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: computed size read from the wrapper instead of the text parent
- confidence: sure

## The every-control fixture never renders a token list
- where: packages/ui/src/testing/paramsText.ts:123 (LEAVES_BY_KIND)
- scenario: Add a text-size regression in TokenField. The fixture's only list leaf uses default list rendering with numeric items. It never sets control to tokens, so Prefs' ListLeaf does not mount TokenField in the params text-size suite even though the fixture is meant to draw every control variant.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: list fixture only exercises the default control
- confidence: sure

## Uppercase CSS import rules remain unresolved
- where: packages/ui/src/testing/readModuleCss.ts:6 (IMPORT)
- scenario: A stylesheet uses the valid case-insensitive at-rule `@IMPORT './base.css';`. The case-sensitive search leaves it untouched, so the returned text misses base.css's rules when the caller reads the assembled module off disk.
- evidence: read
- severity: low
- fix: same as where
- size: line
- cause: case-sensitive CSS keyword matching
- confidence: sure

## A failed hit test leaves a synthetic sweep pressed
- where: packages/ui/src/testing/sweep.ts:27 (sweepAcross)
- scenario: The path starts on-screen and ends on an item below the viewport. The helper first dispatches pointerdown, then elementFromPoint returns null for the second item and fireAt throws. No pointerup or pointercancel is dispatched, so a listener that began tracking on pointerdown keeps tracking if the caller catches the error and continues using the mounted view.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: no cancellation after partial gesture dispatch
- confidence: sure

## Teardown skips unmount and probe flushing when an interaction throws
- where: packages/ui/src/testing/teardown.tsx:76 (cycle)
- scenario: A story mounts a document listener and an interaction throws while poke runs inside act. Cycle rejects before unmounting or flushing, so the suite's shared probe can carry work from the failed case into the next case. The cycle should attempt to unmount and drain the probe even when the interaction fails.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: cleanup runs only on the success path
- confidence: sure

## A kit component's own inline family exempts it from the cascade check
- where: packages/ui/src/testing/fontCascade.tsx:112 (strays)
- scenario: A component adds a hard-coded inline fontFamily of Arial to a span it owns, with no font prop from its consumer. The span itself matches ROOTS solely because of that declaration, so its Arial face is compared with itself and passes. The documented rule requires the component to inherit its consumer's face unless it uses an allowed role or exception.
- evidence: read
- severity: low
- fix: same as where
- size: function
- cause: declaration source inferred from the presence of an inline style
- confidence: sure

## Files read

packages/ui/src/testing/badge.ts
packages/ui/src/testing/composeStory.tsx
packages/ui/src/testing/contextMenu.ts
packages/ui/src/testing/fontCascade.tsx
packages/ui/src/testing/geometry.ts
packages/ui/src/testing/icon.ts
packages/ui/src/testing/labViews.ts
packages/ui/src/testing/paintedContrast.ts
packages/ui/src/testing/paramsText.ts
packages/ui/src/testing/prefs.ts
packages/ui/src/testing/readModuleCss.ts
packages/ui/src/testing/selectRow.ts
packages/ui/src/testing/shown.ts
packages/ui/src/testing/sweep.ts
packages/ui/src/testing/teardown.tsx
packages/ui/src/testing/withIcons.tsx

<!-- done: 23 findings, files read: 16 -->
