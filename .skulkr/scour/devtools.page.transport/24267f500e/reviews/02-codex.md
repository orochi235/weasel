## Requests queued by a replaced panel run under its successor's session
- where: packages/devtools/src/page/protocol.ts:27 (DevtoolsRequest)
- scenario: Two window panels share the transport. B queues its handshake and A queues a selection request before A receives the replacement notice. The page accepts B's handshake first, then executes A's request under B's session and tags the result as B's. Both clients start their request IDs at the same counter, so that reply can also resolve B's unrelated pending request. Requests need to carry the connection identity just as the handshake and close do.
- evidence: read
- severity: medium
- fix: packages/devtools/src/client.ts, packages/devtools/src/page/messageShape.ts, packages/devtools/src/page/session.ts
- size: design
- cause: requests omit the session identifier
- confidence: sure

## The registry reports the original offhand key after a rebind
- where: packages/devtools/src/page/registry.ts:62 (toolOf)
- scenario: Rebind the hand tool's Space hold to Shift, as exercised in packages/routing/src/contributions/assemble.test.ts. Routing uses the override, but get-registry still reports Space as the key that engages the tool. Removing the binding also leaves Space displayed.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: hotkey reads authored eligibility directly
- confidence: sure

## Map entries lose their values when the item cap is one
- where: packages/devtools/src/page/serialize.ts:194 (serialize)
- scenario: Serialize new Map([['width', 640]]) with { items: 1 }. The one entry fits the map's cap, but its generated two-element tuple is treated as another collection and becomes ['width', { $type: 'more', count: 1 }]. The cap should retain one complete key-value pair.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: the generated map tuple is subject to the collection cap
- confidence: sure

## A failed closing notification leaves the session attached
- where: packages/devtools/src/page/session.ts:97 (openSession.close)
- scenario: A panel connects over a caller-provided transport and enables an overlay. The transport disconnects, then the host calls the documented close function with a reason. If transport.send throws on the disconnected channel, close exits before removing listeners, stopping trace watches or dropping the overlay. Those resources should be released even when the closing error cannot be delivered.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: notification precedes teardown without a finally
- confidence: sure

## A tagged goodbye can close an untagged replacement session
- where: packages/devtools/src/page/session.ts:136 (openSession.receive)
- scenario: A tagged client on the window transport is replaced by a compatible panel that sends the supported untagged handshake. When the old client closes, its goodbye still names its former session. The new session has an undefined tag, bypasses the mismatch check and closes, dropping its overrides and trace watches.
- evidence: read
- severity: medium
- fix: packages/devtools/src/inPageTransport.ts
- size: line
- cause: tagged goodbye only checks identity when the current session is also tagged
- confidence: sure

## Files read

packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/transport.ts

<!-- done: 5 findings, files read: 6 -->
