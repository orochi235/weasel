## The Issues panel keeps results and report metadata from the previous request
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:33 (TrackedIssues)
- scenario: Re-index a story so its component changes while its ID stays the same. The keyed panel keeps showing the previous component's issues while fetching the new list. If the new request fails, the error replaces the list but Report still uses the previous response's checkout and repository. The panel should use results and report metadata from the current request.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: request state survives dependency changes
- confidence: sure

## Closing the last framed story leaves its handoff shelf in the document
- where: packages/forge/src/shell/keptFrame.ts:68 (shelve)
- scenario: On a browser with state-preserving iframe moves, mount a workshop, wait for a framed story to load, then unmount the workshop. The microtask drops the unclaimed iframe, but the handoff shelf appended to document.body remains connected and held by the module after teardown.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shelf lifecycle has no teardown
- confidence: sure

## An explicit Ctrl or Meta key binding is shown without its key
- where: packages/forge/src/shell/keys/keyRows.ts:14 (describeBinding)
- scenario: Rebind a lab command to Ctrl+K using `mods: { ctrl: true }`. The dispatcher can use the binding but the Keys panel shows the gesture chip “Key,” omitting both Ctrl and K. `keySpecShortcut` intentionally cannot represent required Ctrl or Meta, and the fallback only capitalizes the kind.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keyboard display fallback drops the key and modifiers
- confidence: sure

## Removing a keymap leader makes its commands look like plain shortcuts
- where: packages/forge/src/shell/keys/keyRows.ts:58 (keyRows)
- scenario: Remove `keymap.loupe.leader` with a null binding override. The Add lens row changes from “Loupe ▸ L” to “L,” but pressing L with the keymap closed still cannot add a lens. The command needs its keymap context in the display even with no keyboard leader.
- evidence: read
- severity: medium
- fix: packages/routing/src/keymaps/describeKeymap.ts
- size: function
- cause: keymap shortcut formatting loses context without a leader chip
- confidence: sure

## Keys omits keymap bindings reassigned to pointer gestures
- where: packages/forge/src/shell/keys/keyRows.ts:58 (keyRows)
- scenario: Override the Loupe Add lens binding with a click. The effective click binding is available inside the open keymap, but the Keys panel drops the Add lens row because `keymapShortcuts` only returns key specs and there is no direct binding on that action. The panel should list the click in its keymap context.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: keymap binding enumeration only includes formattable keystrokes
- confidence: sure

## Modified pointer bindings look unmodified in the Keys panel
- where: packages/forge/src/shell/keys/keyRows.ts:16 (describeBinding)
- scenario: Declare a Shift+drag action or override a lab binding to use Shift+drag. The Keys panel shows “Drag,” which tells the user neither that Shift is required nor how this binding differs from a plain drag. Two such bindings on one action can also collapse to one chip.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer gesture labels discard modifier requirements
- confidence: sure

## Shortcut chips overflow the Keys panel when their combined width exceeds the row
- where: packages/forge/src/shell/keys/keys.css:37 (.fg-keys__chips)
- scenario: Give one action several shortcut chips or narrow the aside. The chip container is a non-shrinking flex item sized from its contents, so the inner flex-wrap does not wrap chips at the row's available width. The label can collapse and chips extend beyond the panel.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wrapping flex container has no shrink or width constraint
- confidence: sure

## A remounted view can permanently skip cleanup after adopting an iframe
- where: packages/forge/src/shell/keptFrame.ts:89 (useKeptFrame)
- scenario: Run a framed workshop beneath a React StrictMode root on a browser that supports moving iframes. The frame announces a viewport and moves into a newly mounted stage. During StrictMode's effect replay the replacement view shelves the already adopted frame, then adopts it back without clearing `handedOn`. When the trial later scrolls out of view, its passive cleanup sees the stale flag and leaves the frame and port running.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: handoff flag survives effect reactivation
- confidence: likely

## A centered story can lose the top of content taller than its trial
- where: packages/forge/src/shell/shell.css:58 (.fg-story[data-fg-layout='centered'] > .fg-story__scroll)
- scenario: A centered story renders a 600px-tall component in a 300px-tall trial. The fixed-height flex scroller centers the component across its block axis, putting the top 150px before the scroll origin. Scrolling can reach the bottom while the first controls remain clipped. Oversized content should remain reachable from the scroll origin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unsafe centering in a constrained scroll container
- confidence: sure

## A pending in-document story can receive invisible keyboard focus
- where: packages/forge/src/shell/shell.css:43 (.fg-story[data-pending])
- scenario: Open an in-document story with a button while its fonts are still loading. The mounted story has zero opacity and rejects hit testing, but Tab can still focus its button and the keyboard can activate it before the trial is revealed.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/TrialHost.tsx
- size: line
- cause: pending state hides paint and pointer input only
- confidence: sure

## Reordering a framed story's controls leaves the old control order in place
- where: packages/forge/src/shell/readyKey.ts:7 (readyKey)
- scenario: A frame first describes controls A then B, then after a reload describes B then A with the same defaults and annotations. The key sorts object members, so the registry ignores the new ready message and keeps the old instrument. Labkit renders controls in schema declaration order, so the visible order should update.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ready equality erases schema declaration order
- confidence: sure

## Distinct structured-clone defaults can reuse a stale framed instrument
- where: packages/forge/src/shell/readyKey.ts:7 (readyKey)
- scenario: Reload a framed story whose schema default changed from `new Map([['mode', 'a']])` to `new Map([['mode', 'b']])`. The schema protocol carries both Maps, but stableStringify serializes both to an empty object. The registry keeps the previous default and the next init can send that obsolete value to the updated frame.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ready key serialization drops Map entries
- confidence: sure

## A replacement story host can still invoke the previous host's show callback
- where: packages/forge/src/shell/storyHosts.ts:40 (createStoryHosts)
- scenario: Attach host A for a trial with a show callback, then attach host B for the same ID without the optional callback, before A detaches. The ref immediately points at B but `show(id)` calls A. It should use the current attachment and resolve with a no-op release if that attachment has no callback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: show entry survives a replacement that provides no callback
- confidence: sure

## An old detach can unregister a newer attachment of the same DOM node
- where: packages/forge/src/shell/storyHosts.ts:41 (createStoryHosts)
- scenario: Attach a rendered host for a trial and attach that same host again with an updated show callback. If the first attachment's detach is called after the second attach, it deletes both the current host and the current callback even though the documented detach contract preserves later attachments.
- evidence: read
- severity: low
- fix:
- size: function
- cause: detach compares DOM identity instead of attachment identity
- confidence: sure

## GitHub can drop trailing punctuation from an issue's reopen URL
- where: packages/forge/src/shell/issues/tracker.ts:59 (reportBody)
- scenario: In a workshop without globals, change the last non-default text knob to “Loading...” and report the issue. The fragment ends in `?label=Loading...`. GitHub's bare-URL autolink excludes trailing periods, so clicking the generated report link can open the trial with “Loading” instead. The Markdown link should delimit and preserve the full URL.
- evidence: read
- severity: low
- fix:
- size: line
- cause: reopen URL relies on Markdown autolink boundaries
- confidence: likely

## Reports can cite a commit that predates the reproduction
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:57 (TrackedIssues)
- scenario: Leave the Issues panel open for a story, commit a change to it, and report a bug in the new version without switching stories. The endpoint supplied the branch and commit at list time, and only a base or component change starts a new request. The resulting report cites the old commit even though its knob link comes from the current trial.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: checkout metadata is captured at list time and reused on submit
- confidence: sure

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
