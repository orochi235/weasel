## An inline trial can highlight an element in another trial
- where: packages/forge/src/shell/TrialHost.tsx:107 (TrialHost)
- scenario: Open two inline copies of a story whose audited button has the same target selector in both. Highlight the finding in the second trial. The highlighter searches the shared document and outlines the first match, which can belong to the first trial. Target lookup should start inside the audited host.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/a11yHighlight.ts
- size: function
- cause: document-wide selector lookup for an element-scoped audit
- confidence: sure

## The answer cache stays oversized after holds are released
- where: packages/forge/src/shell/answers.ts:61 (createAnswerBook)
- scenario: Keep more than 50 answered trial configurations open at once, then close those trials and leave the workshop idle. Releasing the holds keeps all answers in memory until another frame records an answer. The book promises to retain the last 50 answers plus held answers.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cache pruning runs only on record
- confidence: sure

## Highlight buttons have no activation behavior
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:42 (Finding)
- scenario: Activate a Highlight button through a screen reader that dispatches a click without moving DOM focus. The click does nothing. Activating the button should highlight the target named by its accessible label.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: highlight bound only to pointer and focus events
- confidence: sure

## Leaving a hovered node clears the highlight of a still-focused node
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:20 (pointAt)
- scenario: Tab to a target button, hover over another target, then move the pointer outside the findings list. The highlight clears even though the first button retains focus. The focused target should resume its highlight when the pointer leaves.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: pointer and focus share an unqualified clear operation
- confidence: sure

## A story route is skipped when revisited through an empty hash
- where: packages/forge/src/shell/Workshop.tsx:87 (RouteOpener)
- scenario: Open story A through its hash, clear the hash, close A's trial, then go Back to A's URL. The empty route left the handled marker set to A. Returning to A skips opening it even though the URL now names A and no trial shows it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: handled marker survives an empty route
- confidence: sure

## A replacement story receives the previous story's highlight
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:101 (TrialA11y)
- scenario: Hover a finding while a hot reload reconnects the focused trial. The old results disappear, but removing their hovered rows need not fire a mouse-leave event. The effect sends the retained selectors to the new connection and can leave an unrelated element outlined after the new audit finishes. Highlights should belong to the results and connection that produced them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointed nodes survive the connection or result that owns them
- confidence: sure

## An initial inline audit can start with the host still transparent
- where: packages/forge/src/shell/TrialHost.tsx:115 (TrialHost)
- scenario: Open the accessibility panel on an inline story before its first reveal. The audit's show waiter and the reveal effect use separate after-paint callbacks. The audit can start before the reveal commits, with inert removed but the host still at zero opacity under data-pending. Visibility-sensitive checks can miss content that a re-check after reveal sees.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: content paint and host reveal are separate readiness conditions
- confidence: likely

## Violation rows discard the measured contrast and required ratio
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:39 (Finding)
- scenario: Audit a story whose contrast recheck computes a failing ratio. The report carries the measured and required ratios in failureSummary. The panel renders only the selector and the generic rule link because violation nodes have no reason. The per-node measurements available in the report should be shown with the affected node.
- evidence: read
- severity: low
- fix:
- size: function
- cause: node rendering only reads the incomplete-result reason
- confidence: sure

## Files read

packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts

<!-- done: 8 findings, files read: 6 -->
