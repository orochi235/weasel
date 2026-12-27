## A throwing root unsubscribe leaves the scene subscription attached
- where: packages/devtools/src/page/root.ts:108 (createDevtoolsRoot attach release)
- scenario: A custom root's area subscription returns a disposer that throws. Closing its last panel calls that disposer and exits before followScene, leaving the root subscribed to the scene. Later scene edits still increment the detached root's scene version.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: cleanup loop aborts on the first throw
- confidence: sure

## The registry omits physical keys that hold a tool
- where: packages/devtools/src/page/registry.ts:124 (heldKeysOf)
- scenario: Bind the offhand action with a keyHeld spec using key F13 and code ShiftLeft, the combination exercised in gestures/src/ui/match.test.ts. Left Shift engages the tool, but the registry lists only F13. The routing shortcut reader includes Shift for this same spec.
- evidence: read
- severity: low
- fix: none
- size: line
- cause: reads key spellings without code alternatives
- confidence: sure

## A truncated key can take the name of an intact property
- where: packages/devtools/src/page/serialize.ts:185 (Writer.keyIn)
- scenario: Serialize { 'abc😀def': 1, 'abc…': 2 } with chars set to 4 and the properties in that order. Clipping backs up to avoid splitting the emoji and takes abc… as the long property's name. The actual abc… property appears as abc… (2) despite fitting the limit. An inspector looking up the visible intact name sees the wrong value.
- evidence: read
- severity: low
- fix: none
- size: function
- cause: truncated names can claim names of untouched keys
- confidence: sure

## A root removed by one panel's callback is announced to the next panel
- where: packages/devtools/src/page/session.ts:93 (openSession onRoots)
- scenario: Connect two in-page panels and mount another canvas. The first panel responds to root-added by synchronously unmounting that canvas. The second session hears the nested removal and then resumes the original added event. It subscribes to the removed root and sends root-added for an id that already returns no root. Its subscriptions remain until the panel closes.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: root event handler follows an obsolete addition
- confidence: sure

## A root registered during a handshake can appear in sup without being followed
- where: packages/devtools/src/page/session.ts:119 (openSession greet)
- scenario: A registered custom root synchronously mounts a second root from its source subscribe callback when the first panel connects. The first greeting is still iterating its original root snapshot and ignores the new root's added event because greeted is false. The second root appears in sup, but edits on it send no changes and its trace is never watched.
- evidence: read
- severity: medium
- fix: none
- size: function
- cause: root event suppression during initial subscription
- confidence: sure

## A nested greeting loses its root subscriptions to the greeting it replaced
- where: packages/devtools/src/page/session.ts:116 (openSession greet)
- scenario: A tagged in-page panel holds an override on the first of two followed roots. When a different tag greets, clearing that override synchronously runs a custom root's setOverride callback, which sends a third tag's yo on the same transport. The third greeting follows both roots and sends sup. The interrupted greeting then resumes its captured teardown list and unfollows the second root again, so the third panel gets no changes for that root.
- evidence: read
- severity: medium
- fix: none
- size: design
- cause: teardown targets root ids shared across greeting generations
- confidence: sure

## Files read

packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/teardown.ts
packages/devtools/src/page/transport.ts

<!-- done: 6 findings, files read: 7 -->
