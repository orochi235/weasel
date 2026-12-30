## Audit completion is silent to screen-reader users
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:214 (TrialA11y)
- scenario: Open Accessibility or activate Re-check with a screen reader. A successful result replaces the pending text or updates the tally without a live announcement or focus change to the result. The error path announces itself, but a user waiting for a successful check has to navigate back through the panel to learn that it finished and what it found.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: function
- cause: success and progress rendered outside a persistent live status region
- confidence: sure

## Re-check can drop keyboard focus during every audit
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:201 (TrialA11y)
- scenario: Tab to Re-check and press Enter. The focused button becomes disabled for the duration of the asynchronous run, which can move focus back to the document in Chromium. Re-enabling the button leaves focus lost, so the next Tab can start from earlier workshop controls instead of continuing through the audit results.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: function
- cause: native disabling of the focused action without preserving focus
- confidence: likely

## Safari loses list semantics for the findings and their target rows
- where: packages/forge/src/shell/a11y/A11yPanel.css:48 (.fg-a11y__findings and .fg-a11y__nodes)
- scenario: Read an audit with several findings and several targets in Safari with VoiceOver. Both levels are styled with list-style: none and neither list has an explicit list role or sits inside a nav. Safari suppresses the implicit list semantics, so the reader loses list counts and boundaries.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: line
- cause: list marker reset removes implicit list semantics in Safari
- confidence: sure

## An in-document story that throws can receive a clean audit of its error fallback
- where: packages/forge/src/shell/TrialHost.tsx:136 (TrialHost)
- scenario: Open Accessibility for a story whose render or initializer throws. StoryBody renders the error fallback through StoryBoundary. TrialHost treats that commit as ready and audits its fallback markup, so the panel can report zero violations for a story that never rendered. The isolated-frame path reports the story fault instead.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx
- size: design
- cause: the host's audit readiness tracks paint without story render status
- confidence: sure

## Unmounting the workshop leaves its title on the containing page
- where: packages/forge/src/shell/Workshop.tsx:159 (useDocumentTitle)
- scenario: Use mountWorkshop with a supplied container and title, then call its returned unmount method to return to the containing page. The DOM is removed but the browser tab still shows the workshop title, because the effect writes document.title without restoring the prior title on teardown.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/Workshop.tsx
- size: function
- cause: document title assignment has no lifecycle cleanup
- confidence: sure

## Recording an immediately evicted answer changes the book's version
- where: packages/forge/src/shell/answers.ts:76 (createAnswerBook)
- scenario: Keep 50 answered configs held by isolated trials, then receive a delayed nonempty answer for a trial config that has already been released after a knob edit. The new entry is the sole unheld answer and prune immediately removes it. Every lookup answers exactly as it did before record, but version changes, even though its contract tracks changes to what the book answers.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/answers.ts
- size: function
- cause: insertion and eviction count intermediate states that never become observable answers
- confidence: sure

## Re-check does not refresh an outline when the target selector stays the same
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:192 (TrialA11y)
- scenario: Keep the pointer on a finding while a story changes view and replaces its failing element with a new element at the same selector, such as an image with the same ID and still missing alt text. Run Re-check from the keyboard. The new audit names the same selector, so the highlight effect does not run. The highlighter keeps reading the detached original element's rectangle, leaving the replacement without an outline until the user moves away and points at it again.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: line
- cause: highlight effect keys on selectors without considering the report that produced them
- confidence: sure

## Moving inside one hovered row can override a newer keyboard highlight
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:62 (pointAt)
- scenario: Hover the reason text in one node row, then Tab to a different node's highlight button. The newly focused node takes precedence. Move the mouse from the reason text to the selector in the same hovered row. The bubbled mouseover marks the original row as newly entered and takes the highlight away from the focused node, even though the pointer never left or re-entered the row.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: function
- cause: descendant mouseover refreshes precedence even when the hover item is unchanged
- confidence: sure

## The contrast explanation omits inline SVG from the possible backgrounds
- where: packages/forge/src/shell/a11y/reasons.ts:10 (plainReason)
- scenario: A contrast recheck encounters an inline SVG layer underneath text. judgeContrast returns imgNode for SVGElement as well as for images and canvases. The panel tells a reviewer to look for an image or a canvas, obscuring the actual case when their story uses inline SVG markup behind the text.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/a11y/reasons.ts
- size: line
- cause: display text names only two of the three element types that produce imgNode
- confidence: sure

## Files read
packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts
<!-- done: 9 findings, files read: 6 -->
