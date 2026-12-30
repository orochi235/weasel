## Back after reload leaves the swapped trial on the wrong story when another trial shows the destination
- where: packages/forge/src/shell/Workshop.tsx:139 (RouteOpener)
- scenario: Open two trials showing A, swap the focused one to B through the story tree, then reload with both trials restored from storage. Press Back. The in-memory swap record is gone, so the stamped history should return the B trial to A. The other trial already shows A, which makes the early return skip the stamped-trial fallback and leaves the B trial untouched.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Workshop.tsx
- size: function
- cause: destination deduplication runs before the stamped-trial fallback
- confidence: sure

## Replaying a story swap seeds the trial before applying its linked config
- where: packages/forge/src/shell/Workshop.tsx:121 (RouteOpener)
- scenario: Swap from A to a document-rendered story B, change an exposed knob on B so its value is written into the URL, then go Back and Forward after B's instrument has loaded. If B uses that knob in its trial state initializer, replay creates B without the linked config. The loaded document instrument initializes state synchronously during the swap. RouteKnobs can subsequently restore the knob, but B's state has already been seeded from the default. The route-opening path below passes linked config into the swap so the initializer sees it.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/Workshop.tsx
- size: function
- cause: replay omits the destination entry's opening config
- confidence: sure

## A document story's render error is audited as though it were the story
- where: packages/forge/src/shell/TrialHost.tsx:136 (TrialHost audit)
- scenario: Open a story that throws during render, then inspect Accessibility. The story boundary shows an error inside the connected host. Once revealed, the host passes that error UI to axe and the panel can show an ordinary report with zero violations. The story never rendered and the panel should report the failure, as frameLink does for the isolated version of the same story.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/StoryTrial.tsx, packages/forge/src/shell/TrialHost.tsx
- size: design
- cause: the document audit has no story render status
- confidence: sure

## Finding highlights lose their target when the live story replaces a matching element
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:187 (TrialA11y)
- scenario: Focus a finding for an unlabeled image with a stable id in a story that replaces the image element during playback. The focused finding and its selector stay the same. The highlight effect does not send another request, and the highlighter's mutation observer places its existing box using the detached image, whose rect is empty. The replacement image still matches the focused finding and should be outlined without leaving and returning to the finding.
- evidence: read
- severity: medium
- fix: packages/forge/src/frame/a11yHighlight.ts
- size: function
- cause: active selectors are resolved once to element instances
- confidence: sure

## Re-check drops keyboard focus during the audit
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:201 (TrialA11y)
- scenario: Tab to Re-check and press Space in Chromium. Starting the audit sets the focused native button to disabled, so the browser blurs it. When the result arrives the button is enabled again but focus does not return, interrupting keyboard navigation into the results.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: function
- cause: transient native disabled state removes the active control from keyboard focus
- confidence: sure

## Successful audits update the tally silently for screen-reader users
- where: packages/forge/src/shell/a11y/A11yPanel.tsx:214 (TrialA11y)
- scenario: A screen-reader user re-checks a story after fixing a violation. The previous result remains visible during the run, then the tally changes when it succeeds. The tally has no live status semantics and focus stays outside it, so the result and completion are not announced. The failure path already announces its outcome with an alert.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/a11y/A11yPanel.tsx
- size: function
- cause: audit progress and success are exposed as ordinary text
- confidence: sure

## A same-key hold renewal can evict the trial's live answers above the cache limit
- where: packages/forge/src/shell/answers.ts:60 (createAnswerBook)
- scenario: Open 51 trials of one isolated story using the story tree's new-trial action and let each frame answer a conditional knob. Pin a global to its already-effective value in one trial. FrameView releases and reacquires its hold because the trial config object changed, but both holds name the same story config. When the release prunes, the other 50 answers are held, so the answer being renewed is the only eviction candidate even after moving it to the end. The frame sees the same story inputs and need not send the answer again, leaving the shell to show the knob as though the predicate had never answered.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/FrameView.tsx
- size: function
- cause: config identity churn releases a semantically unchanged hold
- confidence: sure

## Closely stacked selector buttons give touch users little room to pick a finding
- where: packages/forge/src/shell/a11y/A11yPanel.css:64 (.fg-a11y__target)
- scenario: An audit reports several consecutive targets without a reason or failure summary. Each button has only the height of one extra-small text line because padding and border are both zero, and adjacent rows are separated by only the extra-small gap. Touch users who tap just below a selector can hit empty space or the neighboring target, producing no highlight or highlighting the wrong element.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/a11y/A11yPanel.css
- size: line
- cause: text-sized hit boxes in a tightly spaced interactive list
- confidence: sure

## Files read

packages/forge/src/shell/TrialHost.tsx
packages/forge/src/shell/Workshop.tsx
packages/forge/src/shell/a11y/A11yPanel.css
packages/forge/src/shell/a11y/A11yPanel.tsx
packages/forge/src/shell/a11y/reasons.ts
packages/forge/src/shell/answers.ts

<!-- done: 8 findings, files read: 6 -->
