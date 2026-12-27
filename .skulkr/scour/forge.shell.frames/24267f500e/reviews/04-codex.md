## Canvas snapshots stretch bitmaps styled with object-fit
- where: packages/forge/src/shell/captureLive.ts:142 (keepCanvas)
- scenario: A story shows a 200 × 100 canvas in a 100 × 100 CSS box with `object-fit: contain` → its capture stretches the bitmap over the whole square instead of preserving the aspect ratio and letterboxing the drawing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bitmap painted as a full-size background
- confidence: sure

## Scroll capture moves sticky headers offscreen
- where: packages/forge/src/shell/captureLive.ts:198 (keepScroll)
- scenario: Scroll a nested list with a direct `position: sticky; top: 0` header down several rows → the capture subtracts the scroll offset from the header along with the rows, although the header stays at the top of the live list.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: uniform translation ignores sticky positioning
- confidence: sure

## Captured @import declaration conditions become invalid @supports rules
- where: packages/forge/src/shell/captureLive.ts:76 (importedCss)
- scenario: A same-origin stylesheet imports another with `supports(display: grid)` in a browser that supports grid → the live story applies the imported rules, but the capture emits `@supports display: grid {...}`, whose declaration condition requires parentheses.
- evidence: read
- severity: low
- fix:
- size: function
- cause: import condition syntax copied into an at-rule with different grammar
- confidence: sure

## Document direction rules leak into flattened shadow elements
- where: packages/forge/src/shell/captureBaseline.ts:9 (FLAT_CSS)
- scenario: An LTR story contains a shadow paragraph, and the document has a `p { direction: rtl }` rule for its own paragraphs → the live shadow paragraph inherits LTR, so restatement emits no direction. In the capture the document rule matches it and makes it RTL because CSS `all` excludes `direction` and `unicode-bidi`.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: CSS reset excludes bidi properties
- confidence: sure

## Ordinary appearance rules erase the mixed checkbox glyph in captures
- where: packages/forge/src/shell/captureLive.ts:124 (LIVE_STATE_CSS)
- scenario: A document story sets `input[type=checkbox] { appearance: auto }` and shows an indeterminate checkbox → the live control draws the mixed glyph; the capture retains the appearance rule, which outranks the replacement's zero-specificity `appearance: none`. The serialized checkbox has no native indeterminate state, so its native glyph is wrong.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checkbox replacement can lose the author cascade
- confidence: sure

## Density-selected data images gain the wrong intrinsic size in captures
- where: packages/forge/src/shell/captureLive.ts:169 (keepImage)
- scenario: A story uses a 200 × 200 data image as a `2x` candidate for an image with automatic CSS dimensions → the live image has an intrinsic size of 100 × 100 CSS pixels. The capture promotes the identical bytes to plain `src` and drops the density descriptor, so the image lays out at 200 × 200 and shifts nearby content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selected image density lost during source replacement
- confidence: sure

## A frame and its trial can settle on different state after concurrent writes
- where: packages/forge/src/shell/frameLink.ts:219 (receive)
- scenario: A trial reset sends state B while the story has already sent a local update A, before the frame processes B → the frame applies B without echoing it. The shell accepts A, records A as what the frame holds, and suppresses the next state message because its trial now also holds A. The live frame continues showing B until another state change.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/storySession.tsx, packages/forge/src/protocol/messages.ts
- size: design
- cause: unsolicited frame writes overwrite the sent-state cache without ordering information
- confidence: sure

## Reindexing can leave preloaded frames unable to open new stories
- where: packages/forge/src/shell/followEdits.ts:31 (followEdits)
- scenario: In a framed workshop with a warm pool, add a new story file and open its new sidebar entry → the index push updates the shell, but the pool is only disposed on a story reload. An add can refresh the index and importers without a queued `forge:story` event, so the claimed preloaded document still searches its original index and reports that the new story does not exist.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Workshop.tsx, packages/forge/src/shell/mountWorkshop.tsx
- size: design
- cause: frame pool lifetime ignores index and importer changes without a story reload
- confidence: likely

## An already loaded story's initializer can abort opening or resetting its trial
- where: packages/forge/src/shell/documentInstrument.tsx:40 (documentInstrument)
- scenario: Open a second instance of an already loaded document story with a configuration for which its initializer throws, or reset its trial to such a configuration → Labkit calls the initializer during the trial operation, so the exception escapes before any story boundary can display a fault. The provisional document path and isolated frame path already turn initializer exceptions into trial faults.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx
- size: design
- cause: initializer runs during the store operation outside the story fault boundary
- confidence: sure

## Files read

packages/forge/src/shell/breadcrumb.ts
packages/forge/src/shell/captureBaseline.ts
packages/forge/src/shell/captureLive.ts
packages/forge/src/shell/captureShadow.ts
packages/forge/src/shell/checkShellConfig.ts
packages/forge/src/shell/dependencies.ts
packages/forge/src/shell/documentInstrument.tsx
packages/forge/src/shell/followEdits.ts
packages/forge/src/shell/frameActions.ts
packages/forge/src/shell/frameLink.ts
packages/forge/src/shell/framePool.ts

<!-- done: 9 findings, files read: 11 -->
