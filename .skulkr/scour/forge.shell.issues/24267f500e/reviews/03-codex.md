## The Issues panel carries a previous component's listing and report destination across updates
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:34 (TrackedIssues)
- scenario: A dev re-index changes the component name for the same story ID after issues have loaded → FocusedIssues preserves the panel under the same React key, so the old component's issue links remain under the new component until the new request completes. If that request rejects, the old repository and checkout metadata still drive Report. A new request should start with its own loading state and no stale report destination.
- evidence: read
- severity: low
- size: function
- cause: fetched state is retained across request identities
- confidence: sure

## The Keys panel displays explicit Ctrl and Meta bindings as “Key”
- where: packages/forge/src/shell/keys/keyRows.ts:16 (describeBinding)
- scenario: Rebind an action to Ctrl+K using a spec with `mods.ctrl: true` → keySpecShortcut declines the spec, so the panel displays “Key” as a gesture chip and omits both Ctrl and K. A held Ctrl+K binding similarly displays “KeyHeld”.
- evidence: read
- severity: medium
- size: function
- cause: chip formatting failure is treated as a non-keyboard gesture
- confidence: sure

## The Keys panel omits modifiers required by pointer gestures
- where: packages/forge/src/shell/keys/keyRows.ts:18 (describeBinding)
- scenario: Register a Shift+drag binding or both plain drag and Shift+drag for an action → the panel shows “Drag” without Shift and collapses both bindings into one chip when both exist.
- evidence: read
- severity: medium
- size: function
- cause: pointer descriptions ignore required modifiers
- confidence: sure

## Key chips can push action labels out of the Keys panel
- where: packages/forge/src/shell/keys/keys.css:39 (.fg-keys__chips)
- scenario: Give an action several keyboard shortcuts and narrow the lab aside → the non-shrinking chip group takes its intrinsic width even though it has flex-wrap, overflowing the row and squeezing the label. The chips should wrap within the space available.
- evidence: read
- severity: low
- size: line
- cause: the wrapping chip group cannot shrink
- confidence: sure

## Removing the Loupe leader makes its nested shortcuts look like plain keys
- where: packages/forge/src/shell/keys/keyRows.ts:56 (keyRows)
- scenario: Unbind `keymap.loupe.leader` while leaving `loupe.add` at L → keymapShortcuts returns L without a leader when no leader chip survives, and the Keys panel displays bare L. Pressing L with the map closed does not add a lens. The listing should identify the keymap context or omit the unreachable keyboard path.
- evidence: read
- severity: medium
- size: function
- cause: a missing leader chip erases the keymap context
- confidence: sure

## Centered stories can overflow behind the scroller's starting edge
- where: packages/forge/src/shell/shell.css:56 (.fg-story[data-fg-layout='centered'] > .fg-story__scroll)
- scenario: Open a centered story with a fixed-width control or a tall specimen and shrink the trial below the specimen's size → flex centering puts part of the content before the horizontal or vertical scroll origin, so the leading controls are clipped and cannot be reached by scrolling. The content should stay centered when it fits and remain reachable when it overflows.
- evidence: read
- severity: medium
- size: line
- cause: unsafe flex centering inside an overflow scroller
- confidence: sure

## An iframe schema change can retain the previous default value
- where: packages/forge/src/shell/readyKey.ts:7 (readyKey)
- scenario: An isolated story describes a custom field default of `new Map([['width', 10]])` and a subsequent frame reports `new Map([['width', 20]])` for the same field → both Maps survive the port but stableStringify serializes each as an empty object. The registry keeps the old instrument and the new frame can initialize with the old default.
- evidence: read
- severity: low
- size: function
- cause: the schema key drops structured-clone collection contents
- confidence: sure

## A replacement story host can still use the detached host's show callback
- where: packages/forge/src/shell/storyHosts.ts:40 (createStoryHosts.attach)
- scenario: Attach host A to a trial with a show callback, then attach replacement B without one before A's cleanup → ref returns B but show still calls A. A show call should use the same attachment as ref and resolve immediately when that attachment has no callback.
- evidence: read
- severity: low
- size: function
- cause: host and show callback are stored and replaced separately
- confidence: sure

## Reattaching the same story element lets an old detach remove the new attachment
- where: packages/forge/src/shell/storyHosts.ts:42 (createStoryHosts.attach)
- scenario: Attach a trial's element, then attach that same element with a replacement show callback before running the first detach → the first detach deletes the second registration and its callback. A detach should remove only the attachment that created it.
- evidence: read
- severity: low
- size: function
- cause: detach identifies attachments by element rather than registration
- confidence: sure

## An isolated story can keep the old knob order after its schema is reordered
- where: packages/forge/src/shell/readyKey.ts:7 (readyKey)
- scenario: Change an isolated story's schema declaration from `{ width, height }` to `{ height, width }` and let the frame report its new schema → the sorted serialization produces the same key, so the registry retains the old instrument and the controls remain in their original order. Schema reconstruction and the panel preserve declaration order.
- evidence: read
- severity: low
- size: function
- cause: order-sensitive schema nodes are serialized as unordered objects
- confidence: sure

## A hidden and restored workshop can lose its loaded story iframe
- where: packages/forge/src/shell/keptFrame.ts:92 (useKeptFrame)
- scenario: Hide a workshop containing a ready isolated story with React Activity and reveal it in a later commit → effect cleanup shelves the frame and marks it handed on. With no taker, the microtask closes and removes the frame, but the surviving view keeps its old iframe ref. On reveal, mountFrame treats that detached iframe as already adopted and does not insert a frame into the slot.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/FrameView.tsx
- size: design
- cause: the hand-off flag and old iframe ref outlive an effect disconnect
- confidence: likely

## Unmounting a workshop leaves its kept-frame shelf in the document
- where: packages/forge/src/shell/keptFrame.ts:70 (shelve)
- scenario: Load an isolated story in a browser with moveBefore and unmount the workshop → the microtask drops the iframe, but the empty fixed-position shelf stays attached to body and referenced by the module for the rest of the page.
- evidence: read
- severity: low
- size: function
- cause: frame removal has no empty-shelf cleanup
- confidence: sure

## The Keys panel loses a keymap action rebound to an explicit Ctrl chord
- where: packages/forge/src/shell/keys/keyRows.ts:56 (keyRows)
- scenario: Rebind `loupe.add` to a key spec with `mods.ctrl: true` → after the Loupe leader, Ctrl+the key can trigger Add lens and the open-keymap hint can describe it, but keymapShortcuts omits the binding and the Keys panel drops the Add lens row.
- evidence: read
- severity: medium
- size: function
- cause: keymap rows are restricted to shortcuts representable by the chip formatter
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
<!-- done: 13 findings, files read: 19 -->
