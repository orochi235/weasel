## Reloading an issue source leaves the previous repository available for reporting
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:33 (TrackedIssues)
- scenario: A mounted workshop updates the focused story’s component metadata under the same story ID, or changes its issues base → the old issue list and Report destination remain available while the replacement request runs. If that request fails, the list shows a failure but Report still uses the old repository and checkout. Both should reflect the current source.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: answer and listing state are retained across request identity changes
- confidence: sure

## An unbound keymap leader makes its inner keys look like global shortcuts
- where: packages/forge/src/shell/keys/keyRows.ts:58 (keyRows)
- scenario: Remove the only binding for the Loupe leader with an override of `{ 'keymap.loupe.leader': null }` → the panel still shows Add lens as bare L. The shortcut helper emits the bare key when it cannot find a key leader, even though the binding belongs to the Loupe keymap and plain L cannot open it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback chip loses keymap context
- confidence: sure

## Modified pointer bindings display as unmodified gestures
- where: packages/forge/src/shell/keys/keyRows.ts:18 (describeBinding)
- scenario: Register an action bound to Shift+click or Alt+wheel → its chip reads Click or Wheel, which tells the reader to use a gesture that does not match the binding. Distinct bindings with the same gesture word also collapse into one chip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer gesture formatting ignores modifiers
- confidence: sure

## The Keys panel can push action labels outside a narrow aside
- where: packages/forge/src/shell/keys/keys.css:38 (.fg-keys__chips)
- scenario: Give an action several chords or a long keymap path and narrow the workshop aside → the chip group takes its max-content width because it cannot shrink. Its wrap rule has no constrained width to wrap within, so the label and chips overflow the row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: non-shrinking flex child contains the wrapping chips
- confidence: sure

## Explicit Ctrl and Meta keyboard bindings lose their chord in the Keys panel
- where: packages/forge/src/shell/keys/keyRows.ts:16 (describeBinding)
- scenario: Bind a lab action to Ctrl+K using `mods: { ctrl: true }` → the shortcut converter intentionally returns no chip for explicit Ctrl or Meta. The fallback renders “Key” in the other-gestures group, hiding both the modifier and K. The panel should still describe the chord.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the keyboard chip converter’s unsupported cases fall through to gesture names
- confidence: sure

## Shortcuts declared on ordinary ambient contributions are missing from Keys
- where: packages/forge/src/shell/keys/keyRows.ts:66 (keyRows)
- scenario: Install a lab ambient contribution with a registered action and a separate `bindings` entry mapping K to it, with no action default binding and no keymap eligibility → the lab dispatcher can invoke the action, but Keys omits it. The only contribution bindings passed to the row builder belong to keymaps.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/keys/KeysPanel.tsx
- size: function
- cause: contribution bindings are collected only for keymaps
- confidence: sure

## Reports omit the focused trial’s paused playhead
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:56 (TrackedIssues)
- scenario: Scrub a timeline story to two seconds, pause it, and report an issue visible at that moment → the generated hash includes knobs and global pins but omits `t=2`. Opening it in a fresh workshop shows the start rather than the moment being reported. The report should encode the focused trial’s time even when a different trial owns the current URL.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/issues/tracker.ts
- size: function
- cause: report link construction never reads the focused trial’s clock
- confidence: sure

## Report text with an unfinished code fence swallows the reopen link
- where: packages/forge/src/shell/issues/tracker.ts:57 (reportBody)
- scenario: Paste a reproduction snippet that starts with three backticks and has no closing fence → GitHub parses the appended separator, reopen URL and checkout fields as literal code, leaving no clickable reopen link. The generated metadata should render independently of an unfinished fence in the report text.
- evidence: read
- severity: low
- fix:
- size: function
- cause: generated Markdown is concatenated inside the reporter’s open block
- confidence: sure

## Oversize centered stories lose the beginning of their content
- where: packages/forge/src/shell/shell.css:56 (.fg-story[data-fg-layout='centered'] > .fg-story__scroll)
- scenario: Shrink a centered story’s trial below the width of a nonshrinking preview or below the height of a tall form → flex centering puts the start edge before the scroller’s origin. Scrolling can reach the end but cannot reveal the clipped start. The story should align to a scrollable start edge when it overflows.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unsafe flex centering inside a viewport-sized scroller
- confidence: sure

## A pending story can receive keyboard focus while invisible
- where: packages/forge/src/shell/shell.css:43 (.fg-story[data-pending])
- scenario: Tab into a newly mounted story with buttons while its fonts are still loading → opacity and pointer-event suppression leave those buttons in the tab order. Focus can disappear into the blank trial and Enter can activate its unseen controls. Pending controls should be unavailable until shown.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pending styling suppresses paint and pointer input only
- confidence: sure

## Reordering an isolated story’s knobs leaves the old order in the workshop
- where: packages/forge/src/shell/readyKey.ts:7 (readyKey)
- scenario: Reorder two fields in an isolated story’s schema during a dev edit while keeping their keys and definitions → the replacement frame reports the new declaration order, but sorted-key serialization yields the previous ready key. The registry keeps the old instrument and its old control order even though reconstruction iterates the fields in declaration order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the ready key erases observable schema property order
- confidence: sure

## Reattaching the same host lets old cleanup erase the current attachment
- where: packages/forge/src/shell/storyHosts.ts:42 (createStoryHosts)
- scenario: Attach an element for a trial, attach the same element again with a replacement show callback, then call the first detach → the host ref goes null and the new callback is removed. The returned detach is documented to leave a later attach standing.
- evidence: read
- severity: low
- fix:
- size: function
- cause: attachment identity is checked by element instead of by attachment instance
- confidence: sure

## Replacing a host without a show callback still renders the old host for capture
- where: packages/forge/src/shell/storyHosts.ts:40 (createStoryHosts)
- scenario: Attach host A with a show function, then attach host B for the same trial without a show function before A detaches → the ref reads B but a capture’s show request still calls A. The attached host and the callback should change together.
- evidence: read
- severity: low
- fix:
- size: function
- cause: attach leaves the prior show callback in a separate map
- confidence: sure

## The frame handoff shelf stays in the document after workshop teardown
- where: packages/forge/src/shell/keptFrame.ts:20 (shelfElement)
- scenario: Mount a workshop with a linked isolated story in a browser that supports moving frames, then unmount it → the microtask drops the frame but the empty hidden shelf remains appended to the document indefinitely. The shelf should go away once it holds no frames.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the module-level shelf is appended without an empty-shelf teardown
- confidence: sure

## Reconnecting a test frame can reuse a previous handoff
- where: packages/forge/src/shell/labHarness.ts:46 (connectFrame)
- scenario: Call connectFrame twice for one iframe, with the second synthetic hello arriving after the workshop listener has been removed and before a new one is installed → Vitest returns the existing spy and the helper selects the previous handoff from its history. It opens the old port instead of throwing “FrameView handed off no port” for the missing response.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the helper searches all mock calls instead of calls caused by the current hello
- confidence: sure

## A view that re-adopts its own frame can skip cleanup thereafter
- where: packages/forge/src/shell/keptFrame.ts:89 (useKeptFrame)
- scenario: In a development Strict Mode workshop, a newly staged view adopts a loaded iframe during its layout effect. The effect rehearsal shelves it in cleanup and adopts it again in setup on the same hook instance. Its handed-on flag stays true, so scrolling it out of view later skips closing its link and removing the iframe even though the same view still owns it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: layout-effect setup does not clear the ownership flag from the preceding cleanup
- confidence: likely

## Files read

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
packages/forge/src/shell/storyHosts.ts
packages/forge/src/shell/storyInstrument.tsx

<!-- done: 16 findings, files read: 19 -->
