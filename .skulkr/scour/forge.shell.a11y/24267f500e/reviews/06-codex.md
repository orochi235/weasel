## Back to a story after visiting the unqualified workshop URL skips opening it
- where: packages/forge/src/shell/Workshop.tsx:87 (RouteOpener)
- scenario: Open a story by URL, clear the story hash, then close its trial while the URL names no story. Navigate Back to the original story hash. The last handled id survives the null route, so the restored route never opens the story.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handled route survives a null route transition
- confidence: sure

## Highlight requests do not mount an offscreen story
- where: packages/forge/src/shell/TrialHost.tsx:109 (TrialHost)
- scenario: Audit an offscreen trial and then focus a reported selector while the trial remains outside the viewport margin. The audit releases its show hold before the user can inspect the result. The host unmounts the story, and the highlight request searches for its selector without taking a show hold, so it cannot outline that element. Scrolling back into range while the selector stays focused does not retry the request.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: highlight lifetime does not hold story content mounted
- confidence: sure

## Pointer and keyboard focus clear each other's highlights
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:20 (pointAt)
- scenario: Tab to a selector button, move the pointer over its row, then move the pointer outside the finding without moving keyboard focus. Mouse leave clears the outline although the button is still focused. Moving the pointer from a selector row into its own finding's padding can also clear the outline because the row leaves but the finding receives no new mouseover on the way back into its own box.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: nested pointer and focus handlers share one unconditional clear
- confidence: sure

## Highlight buttons have no activation action
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:42 (Finding)
- scenario: A screen reader user invokes the named Highlight button through an accessibility action that dispatches click without moving DOM focus. The button does nothing because only mouseover and focus select a target. Activating the button should highlight its selector.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: native button has no click handler
- confidence: sure

## A story swap sends the previous report's selectors to the new story
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:100 (TrialA11y)
- scenario: Focus a selector in the report and use browser Back to swap the story in place in that same trial. The old findings disappear and the focused DOM node is removed without a React blur handler clearing pointed state. When the new send function connects, the effect sends the old selectors again. A shared selector can outline an unrelated element in the replacement story.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointed selectors persist across connection and report replacement
- confidence: sure

## The non-BMP explanation misclassifies supplementary-plane letters as symbols
- where: packages/forge/src/shell/a11y/reasons.ts:19 (plainReason)
- scenario: An axe contrast review comes back with nonBmp for text made of supplementary-plane letters, such as CJK extension characters in a person's name. The panel tells the reviewer that the node holds only symbols or icons and contains no text. The message should describe the limit of axe's check while leaving the character classification open.
- evidence: read
- severity: low
- fix:
- size: line
- cause: Unicode plane is treated as a character category
- confidence: sure

## Recording an empty answer can evict a nonempty answer without changing the version
- where: packages/forge/src/shell/answers.ts:57 (createAnswerBook)
- scenario: With 50 cached knob configurations, the oldest unheld configuration hides a field. Record a first answer for a new configuration where every field is visible and valid. The oldest answer is evicted and a subsequent lookup of it says the field is visible, but the new answer compares equal to UNANSWERED so version() stays unchanged across the observable change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: version tracks writes but ignores eviction
- confidence: sure

## Files read
packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts

<!-- done: 7 findings, files read: 6 -->
