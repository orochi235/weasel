## Highlighting an audited offscreen story can find no target
- where: packages/forge/src/shell/TrialHost.tsx:108 (TrialHost)
- scenario: Scroll a focused inline trial beyond the viewport margin while keeping its accessibility panel open, then re-check and focus a finding. The audit temporarily mounts the story, but its release drops that hold. The subsequent highlight just queries the document, so the finding cannot highlight its unmounted element.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: highlight requests do not hold story content live
- confidence: sure

## An in-progress audit can undo the pending host's focus protection
- where: packages/forge/src/shell/TrialHost.tsx:115 (TrialHost)
- scenario: Open the accessibility panel as a new inline story opens. The audit's paint wait can finish before the separate first-render paint wait, then remove inert while data-pending still hides the story. An axe import or queued audit can leave the hidden controls in the tab order until the render or audit finishes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: audit overrides inert independently of pending visibility
- confidence: likely

## Violation rows discard the explanation of what failed
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:38 (Finding)
- scenario: A contrast violation comes back with a failureSummary naming the measured ratio, colors and required ratio. The panel shows the generic rule link and selector only, losing the measurements needed to correct the specific element.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: node failureSummary is never rendered
- confidence: sure

## Pointer exit clears a highlight that still has keyboard focus
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:25 (pointAt)
- scenario: Click an audited selector so its button receives focus, then move the pointer out of the finding without changing focus. Mouse-leave clears the outline even though focus is still inside the finding and should keep the node highlighted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer and keyboard share one unconditionally cleared highlight
- confidence: sure

## Highlight buttons have no activation behavior
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:42 (Finding)
- scenario: A screen reader user activates a Highlight button from virtual navigation without moving DOM focus, or a keyboard user presses Enter after pointer movement cleared the outline while the button stayed focused. Activation does nothing because the button relies on mouse and focus entry events.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing click handler
- confidence: sure

## Old selectors are sent to the replacement story in the same trial
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:99 (TrialA11y)
- scenario: Focus a finding and swap the story in place with a shortcut. The trial id and component stay the same, while its findings disappear and the connection changes. Removing the focused row need not dispatch blur, so the effect re-sends the old targets to the new story, which can outline an unrelated matching selector.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointed state is keyed only by trial id
- confidence: sure

## Returning from a URL without a story skips reopening that story
- where: packages/forge/src/shell/Workshop.tsx:87 (RouteOpener)
- scenario: Open a story from its hash, close its trial, clear the hash, then use Back to return to that story's URL. The null route never resets handled.current, so the returned route is treated as already handled and the story stays closed. The close should stick while the URL stays on that route, and returning to the route should open it again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: handled route survives a transition through null
- confidence: sure

## Files read

packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts

<!-- done: 7 findings, files read: 6 -->
