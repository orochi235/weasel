## The Issues panel can list the previous component and report to the previous repository
- where: packages/forge/src/shell/issues/TrackedIssues.tsx:33 (TrackedIssues)
- scenario: Re-index a focused story under the same ID with a new component name, or change the workshop's issue-server base. The panel keeps the old listing and report destination while it fetches. If the replacement request fails, the error replaces the listing but the old Report destination stays enabled indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: request state is retained across changes to the request inputs
- confidence: sure

## An unmatched iframe handoff leaves its shelf in the document after teardown
- where: packages/forge/src/shell/keptFrame.ts:68 (shelve)
- scenario: On a browser supporting connected iframe moves, close a loaded iframe trial without replacing it. The handoff creates an offscreen shelf. Its microtask removes the frame and closes the link, but the empty shelf stays mounted even after the workshop unmounts.
- evidence: read
- severity: low
- fix:
- size: function
- cause: shelf lifetime is independent of its entries
- confidence: sure

## The Keys panel hides the actual key for Ctrl and Meta bindings
- where: packages/forge/src/shell/keys/keyRows.ts:16 (describeBinding)
- scenario: Register a Ctrl+J action, or rebind the Keys toggle to Ctrl+J through the action registry. The dispatcher accepts the chord, but the panel displays only “Key”. A required Ctrl or Meta makes keySpecShortcut return undefined, and the generic fallback loses both the modifier and the letter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unsupported shortcut formatting is treated as a non-keyboard gesture
- confidence: sure

## The Keys panel omits required modifiers from pointer gestures
- where: packages/forge/src/shell/keys/keyRows.ts:18 (describeBinding)
- scenario: An action bound to Shift+drag appears as “Drag”. Trying the displayed gesture without Shift cannot trigger the action. If an action has both plain and Shift drag bindings, their chips collapse into one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pointer chips ignore modifier constraints
- confidence: sure

## Shortcut chips extend past the Keys panel when an action has several bindings
- where: packages/forge/src/shell/keys/keys.css:37 (.fg-keys__chips)
- scenario: Open the Keys pane in a narrow sidebar with an action that has several long chords, such as custom keymap paths alongside direct shortcuts. The chip cluster keeps its intrinsic width because it is a non-shrinking flex item with no width constraint. Its wrap setting cannot make the cluster fit the row.
- evidence: read
- severity: low
- fix:
- size: line
- cause: chip container cannot shrink to the available row width
- confidence: sure

## Reloading an isolated story through MountedWorkshop leaves its iframe on the old module
- where: packages/forge/src/shell/mountWorkshop.tsx:66 (mountWorkshop)
- scenario: Mount a workshop with an isolated story, replace its importer, then call reloadStory for the file. The iframe still renders the old module. The emitted reload only clears the shell's document-story load state. The rebuilt frame instrument uses the same iframe source and FrameView's mount effect does not restart. The generated Vite frame entry reloads on its own HMR event, but a caller of the documented MountedWorkshop API has no such event.
- evidence: read
- severity: medium
- fix: packages/forge/src/shell/instrumentCache.ts, packages/forge/src/shell/storyInstrument.tsx, packages/forge/src/shell/FrameView.tsx
- size: design
- cause: story reload invalidation does not reach the frame lifecycle
- confidence: sure

## A framed story's control order stays stale after its schema is reordered
- where: packages/forge/src/shell/readyKey.ts:8 (readyKey)
- scenario: In an open isolated story, move the Color knob before the Size knob without changing their definitions. The refreshed frame sends its reordered schema, but readyKey sorts object keys and produces the old key. The workshop keeps the old instrument even though labkit resolves controls and section order in declaration order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: order-insensitive key for ordered schema shapes
- confidence: sure

## A framed story's changed Map or Set default can be mistaken for its old default
- where: packages/forge/src/shell/readyKey.ts:8 (readyKey)
- scenario: Change an isolated story's f.value default from a Map with one entry to a Map with a different value. The schema descriptor preserves both Maps over the port, but stableStringify writes each as an empty object. The registry keeps the old schema and can initialize the refreshed frame with the old default.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ready fingerprint discards structured-clone collection contents
- confidence: sure

## A replacement story host can leave captures calling the previous host
- where: packages/forge/src/shell/storyHosts.ts:40 (createStoryHosts)
- scenario: Attach host A with a show callback, then attach replacement host B for the same trial without one, before detaching A. The host ref now returns B, but show still invokes A's callback. An export can wait on or render the wrong host.
- evidence: read
- severity: low
- fix:
- size: line
- cause: attaching without a callback leaves the previous callback installed
- confidence: sure

## A second attachment of the same story element can be erased by its old detach
- where: packages/forge/src/shell/storyHosts.ts:42 (createStoryHosts)
- scenario: Reattach the same element for a trial with a replacement show callback, then run the first attachment's detach. Its equality checks match the same DOM element and delete the new host and callback. The returned ref now reads null even though the second attachment is still active.
- evidence: read
- severity: low
- fix:
- size: function
- cause: host equality is used as registration identity
- confidence: sure

## Oversized centered stories lose access to their top edge
- where: packages/forge/src/shell/shell.css:56 (.fg-story[data-fg-layout='centered'] > .fg-story__scroll)
- scenario: Open a centered story with a 600px-tall specimen in a 300px-tall trial. The fixed-height flex scroller centers its child vertically, placing the upper 150px on the inaccessible side of the scroll origin. Scrolling cannot reach controls there. Centering should yield to start alignment on overflow.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: unsafe centering inside a fixed-height scroller
- confidence: sure

## Pending document stories can receive invisible keyboard focus
- where: packages/forge/src/shell/shell.css:43 (.fg-story[data-pending])
- scenario: Tab through the workshop while a newly mounted document story with a button awaits fonts. The story has already mounted its focusable children. Opacity and pointer-events hide them from view and pointer input but leave them in sequential keyboard navigation, so Tab can land on an invisible button.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: pending visibility does not suppress keyboard focus
- confidence: sure

## Directional wheel bindings show the same instruction for opposite inputs
- where: packages/forge/src/shell/keys/keyRows.ts:19 (describeBinding)
- scenario: Register Zoom In on wheel-up and Zoom Out on wheel-down. Both actions appear with a “Wheel” chip, even though only one direction triggers each. A gesture chip that names the direction would distinguish the two.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wheel chips discard the direction filter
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
