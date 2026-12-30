## Workshop leaves its title on the page after it unmounts
- where: packages/forge/src/shell/Workshop.tsx:157 (useDocumentTitle)
- scenario: A host page titled "Components" mounts Workshop on its preview route, then navigates back to a view that relies on the host page title. The browser tab and document title still identify the workshop because unmount never restores the previous title.
- evidence: read
- severity: low
- fix:
- size: function
- cause: document title effect has no cleanup
- confidence: sure

## Back after a reload can leave the swapped trial on the wrong story
- where: packages/forge/src/shell/Workshop.tsx:139 (RouteOpener)
- scenario: Open story A in two trials, swap the second to B, reload with both trials restored, then go Back. The history entries record the in-place swap, but the in-memory replay is gone. The first trial already shows A, so the effect returns before checking the history stamp and swapping the second trial back to A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: existing-story check precedes history fallback
- confidence: sure

## Document stories can receive a successful accessibility report for a render fault
- where: packages/forge/src/shell/TrialHost.tsx:138 (TrialHost)
- scenario: A story throws during initialization or render and StoryBody displays its error fallback. With Accessibility open, the document host still hands that fallback to axe and reports its counts as the story's audit. The isolated frame path reports the render fault as an audit failure.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx
- size: design
- cause: story readiness ignores render faults
- confidence: sure

## Successful audit results are silent to screen readers
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:215 (TrialA11y)
- scenario: Activate Re-check from a screen reader while an earlier report is displayed. Completion replaces the tally and findings outside the focused control without a live status, so the user gets no announcement of the updated counts. The error path already announces its result with an alert.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: audit status has no live region
- confidence: sure

## History replay seeds a document story from defaults before restoring its linked knobs
- where: packages/forge/src/shell/Workshop.tsx:121 (RouteOpener)
- scenario: Open a document story whose initializer copies a numeric knob into its state, set that knob to a nondefault value, swap to another story, then go Back. Replay calls swapFollowing without the config from the destination URL, so addTrial runs the initializer on defaults. RouteKnobs can then restore the displayed knob while the story state remains initialized from the wrong value. The ordinary route-opening path already passes linkedConfig before initialization.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replay omits linked config
- confidence: sure

## Re-check drops keyboard focus during an audit
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:201 (TrialA11y)
- scenario: Tab to Re-check and activate it with Enter while axe is still loading or scanning. The focused native button becomes disabled, so browsers such as Chromium move focus away. Completion enables the button without returning focus to it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the focused button becomes natively disabled while busy
- confidence: sure

## Long tokens in finding explanations overflow narrow sidebars
- where: packages/forge/src/shell/a11y/A11yPanel.css:104 (.fg-a11y__reason)
- scenario: An axe violation quotes an invalid ARIA value containing a long, unbroken identifier. In a narrow Accessibility sidebar, the selector can wrap but the explanation overrides the inherited breaking behavior with normal word breaking. A token wider than the sidebar overflows and requires horizontal scrolling or is clipped by the containing sidebar.
- evidence: read
- severity: low
- fix:
- size: line
- cause: explanation text has no emergency wrap
- confidence: sure

## Auditing a scrolled-away document story leaves contrast undecided
- where: packages/forge/src/shell/TrialHost.tsx:133 (TrialHost)
- scenario: Scroll a tall workshop so a trial is fully outside the page viewport, then focus that trial through the lab chrome and run its audit. show mounts and paints its DOM without moving it into view. Axe can report outsideViewport for ordinary text whose contrast it could determine when visible, and the contrast recheck does not handle that reason.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/a11yContrast.ts
- size: design
- cause: audit hold preserves mounting but has no viewport-independent contrast path
- confidence: likely

## Files read

packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts

<!-- done: 8 findings, files read: 6 -->
