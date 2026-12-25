## Returning to a story through an empty route skips opening it
- where: packages/forge/src/shell/Workshop.tsx:87 (RouteOpener)
- scenario: Open story A from its URL, navigate back to a history entry with no story route, and close the trial showing A. Navigate forward to A. The empty route never cleared the handled marker, so the forward navigation leaves A closed despite entering its route again.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handled marker persists through an empty route
- confidence: sure

## In-document highlights can outline a different copy of the story
- where: packages/forge/src/shell/TrialHost.tsx:106 (TrialHost)
- scenario: Open two trials of a story whose component uses a fixed ID, and audit the second trial. A finding targeting that ID is looked up from the shared document by the highlighter, so the first trial's element can be outlined instead of the audited element.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/a11yHighlight.ts
- size: function
- cause: highlight lookup uses the document instead of the story host
- confidence: sure

## Leaving a node row for its finding can clear the finding's highlight
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:20 (pointAt)
- scenario: Move the pointer from a selector row onto the surrounding finding's padding. The row's mouse-leave clears the highlight even though the pointer is still over the finding. Its mouse-over can also run before the synthetic mouse-leave on the row. The finding should resume highlighting all its nodes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested leave handlers clear rather than restore the enclosing target
- confidence: sure

## Moving the mouse away clears a highlight still selected by keyboard focus
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:25 (pointAt)
- scenario: Tab to a selector button and leave keyboard focus there. Move the pointer over the row and then outside the findings. Mouse-leave clears the outline, even though the button still has focus and the documented handler behavior calls for keeping its node highlighted.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pointer and focus share one unconditional clear
- confidence: sure

## Swapping stories can send the old finding's selectors to the new story
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:99 (TrialA11y)
- scenario: Highlight a finding with the pointer, then swap the story in the same trial through history while the pointer is stationary. The findings can disappear without a mouse-leave on the removed row. The trial ID keeps the panel mounted, and the effect sends the retained selectors through the replacement connection, outlining unrelated elements if the new story matches them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointed nodes survive the connection that produced them
- confidence: sure

## Violation details collected by axe are missing from the panel
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:37 (Finding)
- scenario: Run the audit on text that fails Forge's contrast recheck. The resulting node carries a failure summary with the measured contrast, foreground and background, and required ratio. The panel shows only the rule help and selector because violations have no review reason, so the user cannot read the measured failure.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: finding rows render review reasons but omit failure summaries
- confidence: sure

## Evicting an answer can change schema results without changing the book version
- where: packages/forge/src/shell/answers.ts:53 (createAnswerBook)
- scenario: A trial visits 50 configurations, then visits another configuration whose frame returns empty answers. Recording that first empty answer can evict an older unheld answer that hid a field. Looking up the older configuration now reports the field visible, but version() is unchanged because the new answer equals the unanswered default. A reader tracking the documented version cannot detect that change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the version check accounts only for the inserted answer
- confidence: sure

## Activating a Highlight button does not request a highlight
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:42 (Finding)
- scenario: Invoke a selector's “Highlight” button through an assistive technology action that dispatches a click without moving DOM focus or the pointer. The button has no activation handler, so no outline appears despite the action in its accessible name.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the button only participates in ancestor hover and focus handlers
- confidence: sure

## Files read

packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts

<!-- done: 8 findings, files read: 6 -->
