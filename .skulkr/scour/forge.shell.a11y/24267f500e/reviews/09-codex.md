## Back can leave the swapped trial on the wrong story after a reload
- where: packages/forge/src/shell/Workshop.tsx:139 (RouteOpener)
- scenario: Open A in two trials, swap the URL's A trial to B in place, then reload so the in-memory swap records are gone. Use Back to the A entry. The other trial still shows A, so the early return bypasses the stamped B trial and leaves it showing B. Back should restore A in the trial that switched to B.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Workshop.tsx
- size: function
- cause: story-wide duplicate check precedes history target resolution
- confidence: sure

## A faulted in-document story can get a successful accessibility report
- where: packages/forge/src/shell/TrialHost.tsx:136 (TrialHost audit)
- scenario: Open an in-document story whose initializer or render throws, then open Accessibility or press Re-check. The host is connected and reveals the fault fallback, so axe audits the fallback and the panel presents it as the story's report. The isolated frame path reports the story fault as an audit failure in this state.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx, packages/forge/src/shell/TrialHost.tsx
- size: design
- cause: host paint is treated as evidence that the story rendered successfully
- confidence: sure

## Changing the CSS override scope can leave the trial without a CSS variable report
- where: packages/forge/src/shell/TrialHost.tsx:147 (TrialHost)
- scenario: After a mounted story has reported its variables and settled, change just setup.cssVarsScope from :root to .story with identical story content and no custom globals sheet. Reconnecting resets the registry report, but the replacement watcher never scans initially and ignores the override sheet mutations. The CSS Vars panel loses its report until an unrelated mutation or resize. The new connection should publish the variables under the new scope.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/TrialHost.tsx
- size: line
- cause: the replacement watcher depends on a subsequent mutation for its first scan
- confidence: sure

## A second accessibility panel can erase the focused panel's highlight
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:191 (TrialA11y)
- scenario: A custom contribution renders the exported A11yPanel for the same trial as the built-in Accessibility section. Focus a finding in the built-in panel, then hover a different finding in the custom panel and leave it. The custom panel's cleanup clears the trial's only highlight, while focus on the built-in finding still stands. The focused finding should regain its outline.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx, packages/forge/src/shell/trialFrames.ts
- size: design
- cause: independent highlight sources write and clear the same trial-wide target list
- confidence: sure

## A successful re-check has no screen-reader status announcement
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:214 (TrialA11y)
- scenario: Activate Re-check with a screen reader after changing a story so it has fewer violations. The asynchronous completion updates a plain tally paragraph outside the focused control, so the updated result is not announced. A status region should announce completion and the new tally without requiring the user to navigate back through the panel.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: function
- cause: asynchronous success is only exposed as static text
- confidence: sure

## Unmounting Workshop leaves its title on the surrounding document
- where: packages/forge/src/shell/Workshop.tsx:157 (useDocumentTitle)
- scenario: Mount Workshop under a host app's route with its own document title, then navigate to another view that inherits the host app's title. The browser tab keeps showing the workshop's title after it unmounts. The effect should release its document title so the host title is restored.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/Workshop.tsx
- size: function
- cause: document title assignment has no cleanup
- confidence: sure

## A refreshed finding can keep its outline bound to a detached element
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:187 (TrialA11y)
- scenario: Hover or focus a finding for #hero, then change a story knob that remounts the image with the same ID and the same missing alt text. The highlighter holds the old element. Even when an audit produces a fresh report during the highlight with the same finding and selector, the effect sees the same targetsKey and never asks the highlighter to resolve the replacement element. The outline should follow the current matching node.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx, packages/forge/src/frame/a11yHighlight.ts
- size: function
- cause: selector equality is treated as element identity
- confidence: sure

## Files read

packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts

<!-- done: 7 findings, files read: 6 -->
