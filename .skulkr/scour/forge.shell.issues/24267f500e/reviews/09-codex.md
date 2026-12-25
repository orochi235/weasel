## Opening a report can submit the checkout metadata from before a branch switch
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:56 (TrackedIssues)
- scenario: Switch branches while the panel remains mounted, return to the workshop, then open a report and submit a short title while the refresh is in flight. The old answer still enables submission and supplies the previous branch and commit, even though opening the form is supposed to refresh what it names.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/issues/IssuesPanel.tsx
- size: function
- cause: report eligibility ignores the request generation
- confidence: sure

## A blocked report link omits edits made after the first submit
- where: packages/forge/src/shell/issues/IssuesPanel.tsx:97 (ReportForm)
- scenario: With pop-ups blocked, submit a report, then correct the title or add a reproduction step and click the offered GitHub link. It opens the title and body from the first attempt. The link should reflect the visible draft or disappear when that draft changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blocked URL cached independently of the draft
- confidence: sure

## An inline unclosed HTML comment hides the report's reopen link
- where: packages/forge/src/shell/issues/tracker.ts:77 (closeBlocks)
- scenario: Enter `Steps to reproduce <!-- add details` as the report description. Markdown treats the inline opener as a comment through the generated screenshot comment's terminator, swallowing the story, reopen link and checkout. The generated metadata should remain visible.
- evidence: read
- severity: low
- fix:
- size: function
- cause: only line-leading comment openers are recognized
- confidence: likely

## Keys omits the second keycap of an ordinary multi-key binding
- where: packages/forge/src/shell/keys/keyRows.ts:86 (RowChips.addSpec)
- scenario: A lab entry routes the Delete action using the editing package's `['Delete', 'Backspace']` binding. Both keycaps trigger it, but Keys lists only Delete because the ordinary binding path takes the first shortcut. Both should appear, as distinct keycaps already do for keymap bindings.
- evidence: read
- severity: low
- fix:
- size: function
- cause: first-shortcut projection used for a complete binding list
- confidence: sure

## Keys classifies an ambient held key as a keystroke
- where: packages/forge/src/shell/keys/keyRows.ts:87 (RowChips.addSpec)
- scenario: The lab's snapshot chord is declared with `kind: 'keyHeld'` in `labChords.ts`. Its formatted text says Hold, but the row puts it among keystrokes and gives it the keystroke chip treatment. The same held spec inside a keymap goes in the gesture group.
- evidence: read
- severity: low
- fix:
- size: line
- cause: shortcut conversion accepts held keys as well as presses
- confidence: sure

## A reserved Escape override can appear as a runnable held key
- where: packages/forge/src/shell/keys/keyRows.ts:72 (keymapChips)
- scenario: Rebind a held keymap operation to plain Escape. The keymap reserves Escape for closing and filters it out of its runnable bindings and hint, but the Keys panel reads raw overridden bindings for held keys and tells the user to hold Escape to run the operation.
- evidence: read
- severity: low
- fix: packages/routing/src/keymaps/describeKeymap.ts
- size: function
- cause: gesture fallback bypasses the keymap's runnable-binding filter
- confidence: likely

## A same-ID source change can leave a story pending forever
- where: packages/forge/src/shell/storyFileLoads.ts:21 (FileLoad)
- scenario: An embedded workshop calls setIndex with the same file, setup, loader and ordered IDs, but changes an entry's title under an explicit meta ID or corrects the exportName of a stable entry. Pruning drops the changed entry and its pending face requests it again. The file cache accepts the old record because the sibling IDs match. Since successful outcomes publish only from a fresh record, an old outcome already present for that ID prevents both publication and the missing-export fault, leaving the trial pending.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/storyLoads.ts
- size: function
- cause: shared file cache identifies entries by ID alone
- confidence: sure

## Files read

packages/forge/src/shell/issues/IssuesPanel.tsx
packages/forge/src/shell/issues/TrackedIssues.tsx
packages/forge/src/shell/issues/issues.css
packages/forge/src/shell/issues/issuesSection.tsx
packages/forge/src/shell/issues/tracker.ts
packages/forge/src/shell/keptFrame.ts
packages/forge/src/shell/keys/KeysPanel.tsx
packages/forge/src/shell/keys/keyRows.ts
packages/forge/src/shell/keys/keys.css
packages/forge/src/shell/keys/keysChrome.ts
packages/forge/src/shell/labDensity.ts
packages/forge/src/shell/labHarness.ts
packages/forge/src/shell/mountWorkshop.tsx
packages/forge/src/shell/readyKey.ts
packages/forge/src/shell/revealTrial.ts
packages/forge/src/shell/routedTrial.ts
packages/forge/src/shell/shell.css
packages/forge/src/shell/storyChanges.ts
packages/forge/src/shell/storyFileLoads.ts
packages/forge/src/shell/storyHosts.ts
packages/forge/src/shell/storyInstrument.tsx
packages/forge/src/shell/storyLoadStates.ts

<!-- done: 7 findings, files read: 22 -->
