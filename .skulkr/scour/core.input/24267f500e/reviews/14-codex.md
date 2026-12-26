## An unclaimed chord can become claimed during autorepeat
- where: packages/core/src/input/keyState.ts:93 (createClaims)
- scenario: With ArrowDown owned, hold Ctrl+ArrowDown, release Ctrl, and keep ArrowDown held until it repeats. The original chord is left alone, but the repeat now adds a claim and prevents the remaining repeats and keyup. The original press should determine ownership for its entire lifetime.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: repeat adds a new claim
- confidence: sure

## Keyup in an editable field can report Shift held after its press was skipped
- where: packages/core/src/input/keyState.ts:253 (onKeyUp)
- scenario: With the default window-scoped modifier hook and focus in a textarea, hold Shift, type A, and let go of A first. Both keydowns were skipped, but A's keyup reconciles Shift to true and publishes it until Shift is released. Typing into the field should not start a held modifier in the default poll.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: editable keyup admits new modifier state
- confidence: sure

## A stopped keyup leaves a browser-default claim behind
- where: packages/core/src/input/keyState.ts:267 (onClaimUp)
- scenario: Own Space on window and press it over a child that stops Space keyup propagation. Capture removes Space from the poll, but the separate bubble listener never removes the claim. The old claim can then suppress a later Space chord's keyup if its keydown also stops propagation, despite that chord never being claimed by the poll.
- evidence: read
- severity: low
- fix:
- size: function
- cause: claim lifetime depends on bubbling
- confidence: sure

## The first move after a missed release can discard a new surface's hover
- where: packages/core/src/input/usePublishPointer.ts:102 (onDocMove)
- scenario: Mount sibling publishers A then B in one document and store. Press on B and drag off it. If the browser misses the release and the first buttonless move is over A, the document arbiter runs before B's heldPointers move listener, since mounting A installed the arbiter first. It publishes B's coordinates, then onPointerEnd clears them because the point is outside B. A's own listener skips the already-heard move. The store should report A at that point, even if the mouse stops.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: arbitration runs before all hold trackers reconcile
- confidence: sure

## A closed shadow tree can hide the inner hover publisher
- where: packages/core/src/input/usePublishPointer.ts:96 (hear)
- scenario: Mount a publisher inside a closed shadow tree and one on its host using the same store. An unpressed pointer moves inside the inner publisher. The document capture callback sees a composed path that omits closed-tree internals and publishes the host's point. The inner listener can see the inner path, but the arbiter has marked the event heard and skips it. Hover should use the inner publisher.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: event deduplication precedes access to the full path
- confidence: sure

## Nested publishers disagree about the innermost surface across a shadow boundary
- where: packages/core/src/input/usePublishPointer.ts:71 (speaker)
- scenario: Mount a publisher on a shadow host, then a publisher inside its open root, sharing a store. Press on the inner surface. Both hold trackers see the composed press, but the host's contains() returns false for elements in its shadow tree. The arbiter keeps the outer holder when it was registered first, so the drag is measured in a different camera from the hover immediately preceding it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: DOM ancestry used for composed-tree ownership
- confidence: sure

## The media query double calls listeners removed and re-added mid-dispatch
- where: packages/core/src/testing/matchMedia.ts:30 (fire)
- scenario: Register two change callbacks on one list. In the first, remove the second and add that same callback again. The original registration should be skipped and the new one should wait until the next dispatch. The snapshot contains the callback and the live Set still has it, so the double incorrectly invokes it during this dispatch.
- evidence: read
- severity: low
- fix:
- size: function
- cause: listener identity doubles as registration identity
- confidence: sure

## The package overview promises an optional origin projection for path poses
- where: packages/core/src/index.ts:14 (package documentation)
- scenario: Following the advertised default for a Path pose, instantiate snapBackOrDelete<Path> with radius and onFreeRelease and omit origin. The structural x/y overload does not accept Path and the generic overload requires origin, so the documented default cannot be used for this typed call.
- evidence: read
- severity: low
- fix: packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts
- size: design
- cause: documented runtime default conflicts with public overloads
- confidence: sure

## Distinct media query lists incorrectly share callback registrations
- where: packages/core/src/testing/matchMedia.ts:10 (makeMatchMedia)
- scenario: Two subscribers each obtain a list for the same query and register the same shared callback. The first tears down its own list's registration. The second still has a live registration on a distinct list, but fire now calls neither because both registrations were represented by the same Set entry.
- evidence: read
- severity: low
- fix:
- size: function
- cause: callback registrations keyed only by query
- confidence: sure

## Changing focus mid-press can import an editable press into the poll
- where: packages/core/src/input/keyState.ts:241 (onKeyDown)
- scenario: With a window-scoped poll, hold Space in a textarea, then click the canvas with the mouse while Space remains held. The next Space autorepeat reaches the canvas and adds Space to the down state even though its press was skipped. A controller polling isDown starts acting on the skipped press until Space is released.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: repeat initializes held state without checking skipped press
- confidence: sure

## Files read

packages/core/src/icons.table.ts
packages/core/src/index.ts
packages/core/src/input/keyState.ts
packages/core/src/input/useElementEffect.ts
packages/core/src/input/useKeyModifiers.ts
packages/core/src/input/useKeyState.ts
packages/core/src/input/usePublishPointer.ts
packages/core/src/kitSettings.ts
packages/core/src/kitSettingsSchema.ts
packages/core/src/layout/dropOps.ts
packages/core/src/layout/index.ts
packages/core/src/layout/sceneKey.ts
packages/core/src/layout/types.ts
packages/core/src/test-hook/createTestHook.ts
packages/core/src/test-hook/install.ts
packages/core/src/test-hook/types.ts
packages/core/src/test-hook/useTestHook.ts
packages/core/src/testing/BareCanvas.tsx
packages/core/src/testing/canvas.ts
packages/core/src/testing/canvasPixels.ts
packages/core/src/testing/matchMedia.ts
packages/core/src/tools/builtin/hand/createDragPanContribution.ts
packages/core/src/tools/builtin/hand/index.ts
packages/core/src/tools/builtin/hand/useHandTool.ts
packages/core/src/tools/builtin/index.ts
packages/core/src/tools/builtin/marquee.ts
packages/core/src/tools/builtin/throughChrome.ts
packages/core/src/tools/index.ts
packages/core/src/tools/overlayBinding.ts
packages/core/src/tools/useKeybindings.ts
packages/core/src/version.ts

<!-- done: 10 findings, files read: 31 -->
