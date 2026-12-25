## Leaving a target clears the outline while the pointer is still inside the finding
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:25 (pointAt)
- scenario: Move from a node selector onto the containing finding's padding. The nested item's mouse-leave clears the highlight, and the padding has no new child to trigger mouse-over if the pointer stays over the parent element through the transition. More generally, hover and focus share one slot: tab onto a target, move the mouse over that same target and then away, and the outline clears even though keyboard focus is still there. The remaining active interaction should continue to highlight its target.
- evidence: read
- severity: medium
- size: function
- cause: hover and focus use an unconditional shared clear
- confidence: sure

## Re-check can leave a removed finding highlighted
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:99 (TrialA11y)
- scenario: Start a re-check after fixing a violation, then hover its old result while the audit runs. If the new report removes that result under the stationary pointer, removing the row does not dispatch mouse-leave. The highlight effect depends on the sender and stored nodes, so it keeps outlining the old target until another interaction clears it.
- evidence: read
- severity: medium
- size: function
- cause: highlighted nodes survive the report that owns them
- confidence: sure

## The panel drops the diagnostic details for failed nodes
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:38 (Finding)
- scenario: Audit a story with a contrast violation. The audit sends a node failure summary, including the measured and required ratios for a contrast failure produced by the recheck, but the panel displays only the selector and a generic rule link. The node-specific explanation needed to understand the failure is absent.
- evidence: read
- severity: medium
- size: line
- cause: node failure summary omitted from rendering
- confidence: sure

## A result cannot highlight a story whose content was unmounted after the audit
- where: packages/forge/src/shell/TrialHost.tsx:109 (TrialHost)
- scenario: Run an audit, scroll the story far enough away for its contents to unmount, then point at a result in the accessibility panel. The host remains connected and receives the request, but the highlighter searches the document immediately and finds no target. Bringing the story back while still pointing does not retry the request.
- evidence: read
- severity: medium
- size: function
- cause: audit pins story content but highlighting does not
- confidence: sure

## Returning to the same story URL after clearing it can leave the story closed
- where: packages/forge/src/shell/Workshop.tsx:87 (RouteOpener)
- scenario: Open a story by URL, close its trial, clear the hash, and enter the same story URL again. The null route leaves the previous story in `handled`. The new visit is skipped even though no trial shows the story. Closing should stick for the current visit, and revisiting the URL should open the story again.
- evidence: read
- severity: medium
- size: line
- cause: the handled route is retained across an empty route
- confidence: sure

## Back can replace the wrong trial when two trials show the same story
- where: packages/forge/src/shell/Workshop.tsx:90 (RouteOpener)
- scenario: With an earlier trial showing B and a later focused trial showing A, click B in the story tree. The later trial swaps from A to B. Press Back to A. Because both trials now show B, the lookup by previous story name selects the earlier B trial and replaces it with A. Back should restore A to the trial that was swapped.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/useRoute.ts, packages/forge/src/shell/tree/openStory.ts, packages/forge/src/shell/frameLink.ts
- size: design
- cause: swap history identifies stories without identifying trials
- confidence: sure

## Activating a result button does not highlight its target
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:41 (Finding)
- scenario: Activate a result using a screen-reader command that dispatches a click without moving DOM focus or a pointer. The button says “Highlight” but has no activation handler, so the activation does nothing. The target should highlight when the button is activated.
- evidence: read
- severity: medium
- size: function
- cause: button behavior is implemented only through ancestor hover and focus
- confidence: sure

## An empty answer can evict a meaningful answer without changing the book version
- where: packages/forge/src/shell/answers.ts:53 (createAnswerBook)
- scenario: An isolated story reports a hidden knob for its first config, followed by 49 further configs. Once the first config is no longer held, a 51st config with an empty answer evicts it. Reading the first config now shows the knob, but the version stays the same because the incoming empty answer compares equal to the unanswered default. The version should change when eviction changes an observable answer.
- evidence: read
- severity: low
- size: function
- cause: version tracks incoming changes but ignores eviction
- confidence: sure

## Files read

packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts

<!-- done: 8 findings, files read: 6 -->
