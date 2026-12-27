## Moving a kept element under a new wrapper leaves its new siblings interactive
- where: packages/react/src/inertOutside.ts:39 (inertOutside)
- scenario: While a modal is kept, a host replaces its portal wrapper with a new wrapper containing the same modal and a focusable sibling. The body observer keeps the new wrapper live because it contains the modal, but the new sibling stays interactive even though it is outside the modal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: observed ancestor set is fixed at installation
- confidence: sure

## A setting key with a dot can overwrite the leaf addressed by that path
- where: packages/react/src/kitSettings.ts:40 (flatten)
- scenario: For the documented schema with both 'a.b' and nested a.b, create a store with { a: { b: 2 }, 'a.b': 1 }. Reading 'a.b' returns 1 even though that path identifies the nested leaf. Reversing the object entry order returns 2.
- evidence: read
- severity: low
- fix:
- size: line
- cause: runtime flattening accepts keys excluded from paths
- confidence: sure

## A paint requested during an update can run before other updates due in the same frame
- where: packages/react/src/scheduledFrame.ts:75 (runUpdate)
- scenario: On one clock, queue paint P followed by updates A and B. P starts draining the updates. A queues a second paint Q and returns. A's finally runs Q immediately, and Q sees drainedAt already set for this timestamp, so it paints before B writes. P then paints after B and can show a different state in the same frame.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: update-local paint draining reenters an unfinished update drain
- confidence: sure

## A transform on an ordinary inline span is mistaken for a fixed containing block
- where: packages/react/src/containingBlock.ts:15 (holdsFixed)
- scenario: Put a fixed overlay inside a static, non-replaced inline span with transform: translateX(10px). The computed style has a transform, but the span is not transformable and the overlay is fixed to the viewport. isContainingBlock returns true for the span.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: computed transform is tested without checking whether it applies to the box
- confidence: sure

## A closed shadow root is omitted from the layout roots of its slotted children
- where: packages/react/src/elementRoots.ts:18 (laidOutIn)
- scenario: A custom element with a closed shadow root exposes a slot within an internal scrolling div. For a light-DOM child placed in that slot, assignedSlot is null, so layoutRootsOf follows the light-DOM host and misses the closed root. useNearViewport therefore misses internal scroll events that move the child.
- evidence: read
- severity: low
- fix: packages/react/src/useNearViewport.ts
- size: design
- cause: closed-slot ancestry is hidden from assignedSlot
- confidence: sure

## A preexisting canvas in a supplied container is pressed instead of the canvas mounted in a portal
- where: packages/react/src/testing/giveKeys.ts:32 (renderWithKeys)
- scenario: Render into a detached custom container that already has a canvas outside the mounted React root's content, or hydrate markup containing a canvas while the component mounts a different canvas via a portal. The container candidate bypasses the before check, so an existing canvas can receive the middle press instead of the new portal canvas.
- evidence: read
- severity: low
- fix:
- size: function
- cause: existing-canvas exclusion applies only to the portal search
- confidence: sure

## The baseline probe selects text from display-none descendants
- where: packages/react/src/testing/baselineOf.ts:8 (baselineOf)
- scenario: Measure a paragraph containing a hidden span with fallback text before the visible label. The walker selects the hidden span's text first and its probe has an empty rectangle, so the helper returns zero instead of the visible label's baseline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: text traversal ignores rendered visibility
- confidence: sure

## DOM residue snapshots miss content left in an open shadow root
- where: packages/react/src/testing/domResidue.ts:25 (walk)
- scenario: Mount a component into an existing custom element's open shadow root. Leave an overlay or stylesheet in that root after unmount. The host and light DOM match the baseline, so the residue check passes despite the leaked markup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: traversal stops at light-DOM children
- confidence: sure

## Canceling a stubbed frame can also cancel an unrelated native frame
- where: packages/react/src/testing/frameClock.ts:97 (wrapGlobals)
- scenario: Install a request-only stub returning the same numeric handle as a still-pending native frame, then begin actSettled so it wraps the stub. Cancel the stub frame. The wrapper forwards the handle to the standing native canceller, which also cancels the native frame. The stub and native clock have separate handle pools.
- evidence: read
- severity: low
- fix:
- size: function
- cause: request-only stub cancellation crosses clock handle pools
- confidence: sure

## Closing a watched frame leaves its timers and frames live in the probe
- where: packages/react/src/testing/leakProbe.ts:270 (watchTimer)
- scenario: Watch a same-origin iframe, schedule a timeout and a frame there, then remove the iframe before either callback runs. The browser discards the old window's work. The probe still reports both records, and flush can execute the discarded callbacks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: timer and frame records are unconditionally held across window disposal
- confidence: sure

## Flushing pending frames gives callbacks on the same clock different frame timestamps
- where: packages/react/src/testing/leakProbe.ts:303 (watchFrames)
- scenario: Queue two frame callbacks in one window and flush them together. Each callback independently samples performance.now(), so the second can get a different timestamp from the first. Time-based frame batching such as scheduledFrame's update and paint draining then sees multiple frames where one native frame supplies a single timestamp.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: synthetic timestamps are sampled per callback
- confidence: sure

## Timer callbacks lose their window receiver under the probe
- where: packages/react/src/testing/leakProbe.ts:274 (watchTimer)
- scenario: In a watched iframe, schedule a regular timer function declared with this: Window that reads this.document. Native timers call it with the frame window as its receiver. The probe calls it as a plain function, so strict-mode code reads document on undefined during either normal firing or flush.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wrapper drops the native callback receiver
- confidence: sure

## The media-query stub can report an aborted subscription as live
- where: packages/react/src/testing/mediaList.ts:51 (mediaList)
- scenario: An AbortSignal has an earlier abort listener that calls stopImmediatePropagation. Register a media change listener using that signal, then abort it. EventTarget still removes the wrapped change listener through the signal's abort steps, but the stub's abort listener never runs. The subscription count stays high and re-registering the callback with a fresh signal is silently ignored.
- evidence: read
- severity: low
- fix:
- size: design
- cause: subscription bookkeeping relies on propagation of the public abort event
- confidence: sure

## The listener probe counts signal-bound listeners after the platform removes them
- where: packages/react/src/testing/leakProbe.ts:217 (watchListeners)
- scenario: Register a window listener with a signal whose earlier abort listener stops immediate propagation. Aborting still removes the native window listener, but the probe never receives its abort event and reports the listener as live.
- evidence: read
- severity: low
- fix:
- size: design
- cause: removal bookkeeping relies on propagation of the public abort event
- confidence: sure

## A modal inside a shadow root leaves the surrounding page interactive
- where: packages/react/src/inertOutside.ts:41 (inertOutside)
- scenario: Keep a modal inside an open shadow root and omit root so it defaults to the document body. The ancestor walk ends at the shadow boundary and never reaches its host or the body. Buttons outside the host remain focusable, and when the modal is a direct child of the shadow root its shadow siblings remain focusable too.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: ancestor walk and branch checks use only the light DOM
- confidence: sure

## An already-mounted overlay stays inert when it gains its overlay marker
- where: packages/react/src/inertOutside.ts:54 (inertOutside)
- scenario: A sibling after the modal is first rendered as an ordinary portal host, then the same DOM element gains data-weasel-overlay when its popover opens. It was claimed inert on insertion and remains inert after the marker changes. Inserting the same node with the marker already present keeps it interactive.
- evidence: read
- severity: low
- fix:
- size: function
- cause: observation covers child lists but omits overlay marker changes
- confidence: sure

## Installing the leak probe disables working resize and intersection observers
- where: packages/react/src/testing/leakProbe.ts:376 (watchObservers)
- scenario: Watch a real browser iframe and mount a component that relies on the first ResizeObserver or IntersectionObserver callback to finish layout. With the probe it never receives the callback, so the component does not finish its ordinary mount behavior and the test cannot exercise registrations made after that callback.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inert observer constructors replace existing implementations as well as missing ones
- confidence: sure

## Files read
packages/react/src/adoptCss.ts
packages/react/src/assignRef.ts
packages/react/src/claimAttribute.ts
packages/react/src/colorScheme.ts
packages/react/src/containingBlock.ts
packages/react/src/copyText.ts
packages/react/src/cssPx.ts
packages/react/src/elementRoots.ts
packages/react/src/index.ts
packages/react/src/inertOutside.ts
packages/react/src/kitSettings.ts
packages/react/src/media.ts
packages/react/src/pageStorage.ts
packages/react/src/pbt.fixture.ts
packages/react/src/reducedMotion.ts
packages/react/src/scheduledFrame.ts
packages/react/src/slowRecheck.ts
packages/react/src/test-seams.ts
packages/react/src/testing/abandonRender.tsx
packages/react/src/testing/baselineOf.ts
packages/react/src/testing/domResidue.ts
packages/react/src/testing/frameClock.ts
packages/react/src/testing/giveKeys.ts
packages/react/src/testing/hideable.tsx
packages/react/src/testing/leakProbe.ts
packages/react/src/testing/mediaList.ts

<!-- done: 17 findings, files read: 26 -->
