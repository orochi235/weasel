## A throwing source unsubscribe leaves the old scene permanently subscribed
- where: packages/devtools/src/page/root.ts:106 (createDevtoolsRoot attach)
- scenario: A canvas source starts with a live scene and supplies an unsubscribe that throws while releasing its own subscription. Closing the panel clears detach and reaches that unsubscribe, but never reaches followScene. The old scene retains the root and continues bumping its version even with no listeners. The scene subscription should be released independently.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: independent teardown steps run without error isolation
- confidence: sure

## Overlapping greetings can detach roots from the newer connection
- where: packages/devtools/src/page/session.ts:87 (openSession release)
- scenario: The current panel holds overrides on two canvases. A replacement yo starts releasing both. The first canvas's setOverride callback opens a newer connection synchronously through the in-page transport. The nested greeting follows both roots and sends sup. The outer release then continues with the second root from its original list and unfollows that root from the newer connection. Its canvas remains listed but its changes and trace no longer reach the panel.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: session generations share teardown state keyed only by root id
- confidence: sure

## A failed root subscription leaves tracing enabled after the handshake fails
- where: packages/devtools/src/page/session.ts:119 (openSession greet)
- scenario: An in-page panel opens on a root whose source.subscribe throws while the source is unready, as exercised in root.test.ts. Following the root acquires the dispatch, coordinate and history watch handles before subscribing, then throws before recording those handles. Closing the failed connection cannot release them, so production tracing stays enabled after the panel leaves.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/notices.ts
- size: function
- cause: watch acquisition has no rollback before the root is tracked
- confidence: sure

## Offhand hotkeys omit physical keys that also engage the tool
- where: packages/devtools/src/page/registry.ts:124 (heldKeysOf)
- scenario: A binding override for tool.offhand supplies a held spec with key F13 and code ShiftLeft, the supported key-or-code combination exercised in gestures/src/ui/match.test.ts. Holding left Shift engages the tool and the routing shortcut description includes it, but the devtools hotkey field lists only F13.
- evidence: read
- severity: low
- fix:
- size: function
- cause: reads only key spellings instead of resolving all keycaps
- confidence: sure

## A variant can read as disabled even when triggering it succeeds
- where: packages/devtools/src/page/registry.ts:88 (stateReader)
- scenario: Register an action variant carrying viewId detail whose enabled predicate requires that view, as in the routing trigger tests. Triggering the variant passes detail to the gate and succeeds, but get-registry calls the same predicate with an undefined view and lists the variant as disabled. World coordinates carried by a variant have the same discrepancy.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: uses the raw predicate wrapper instead of the shared run gate
- confidence: sure

## Map entry arrays can multiply serialized output past the value budget
- where: packages/devtools/src/page/serialize.ts:198 (Writer.list)
- scenario: Inspect nested node data that references the same 100-entry Map thousands of times at depth 5 with the default depth of 6. Each visit consumes one value but writes 100 depth tags without counting any of them. A few thousand map visits can emit hundreds of thousands of tags before the default 10,000-value budget cuts a collection.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: paired entries bypass value accounting
- confidence: sure

## An unprintable message type prevents the malformed-request reply
- where: packages/devtools/src/page/session.ts:137 (openSession receive)
- scenario: An in-page connection receives an object with its current session, requestId 7 and type { toString: null, valueOf: null }. The message is rejected by the shape check, then String(type) throws while building the refusal. The caller gets no error reply for request 7. The object is ordinary structured-clone data and receive accepts unknown inputs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: refusal path uses unguarded string conversion
- confidence: sure

## Closing during the first greeting still sends a handshake and leaves a watch behind
- where: packages/devtools/src/page/session.ts:119 (openSession greet)
- scenario: An in-page panel greets a canvas whose source.subscribe publishes immediately, a supported pattern exercised in root.test.ts. During that callback the app closes the connection, for example by sending bye on the same transport. Close runs before notices.follow stores the root's release handles. The outer greeting resumes, stores the handles after teardown and sends sup on the closed connection. The panel receives a successful handshake even though it cannot make requests, and tracing continues.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/notices.ts
- size: design
- cause: root acquisition and handshake completion do not check for a close during subscription
- confidence: sure

## Files read

packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/teardown.ts
packages/devtools/src/page/transport.ts

<!-- done: 8 findings, files read: 7 -->
