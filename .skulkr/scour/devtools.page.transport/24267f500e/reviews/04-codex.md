## String limits omit serialized symbol descriptions
- where: packages/devtools/src/page/serialize.ts:167 (serialize)
- scenario: An app uses Symbol(label) as node data or a Map key, with label taken from a long imported string. The panel receives the entire symbol description despite the serializer's string limit, while the same label as a string is clipped.
- evidence: read
- severity: low
- size: line
- cause: symbol tag bypasses string clipping
- confidence: sure

## Boxed primitive values lose their contents
- where: packages/devtools/src/page/serialize.ts:208 (serialize)
- scenario: Inspect node data containing two Number objects wrapping different measurements, such as new Number(1) and new Number(2). Both arrive as the same class-only object because the wrapped number has no enumerable key. The inspector should distinguish their values.
- evidence: read
- severity: low
- size: function
- cause: boxed primitive slots are omitted
- confidence: sure

## Untagged requests are applied to a tagged session
- where: packages/devtools/src/page/session.ts:148 (openSession receive)
- scenario: An untagged client sends a selection request while a tagged client owns the window connection, for example after the tagged client replaces it with a yo. The active session applies the selection and tags the reply for the replacement client. At a shared channel boundary the request should stay with its originating session, as an untagged bye already does.
- evidence: read
- severity: medium
- size: line
- cause: missing session tags bypass the request filter
- confidence: sure

## A throwing override reset leaves other canvases overridden after disconnect
- where: packages/devtools/src/page/session.ts:92 (openSession release)
- scenario: A host registers two roots through createDevtoolsRoot. Both have panel overrides and the first root's setOverride rejects its reset because the host has already disposed that canvas's backing view. Closing aborts before dropping the second override, and a subsequent close returns immediately because the session is already closed. The second canvas should still have its override cleared.
- evidence: read
- severity: low
- size: function
- cause: teardown stops at the first failed override reset
- confidence: sure

## Window transports deliver unchecked payloads as typed protocol messages
- where: packages/devtools/src/page/transport.ts:70 (windowTransport onMessage)
- scenario: A consumer uses createWindowPanelTransport directly and reads roots from a sup reply in its typed onMessage callback. A page bridge posting a sup envelope with the roots field missing passes the object-only envelope check and reaches that callback as PageMessage, so reading roots throws. The transport should validate the incoming payload or expose it as unchecked data instead of granting a typed callback contract.
- evidence: read
- severity: low
- size: design
- cause: an envelope-only check is treated as payload validation
- confidence: sure

## Files read

packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/transport.ts

<!-- done: 5 findings, files read: 6 -->
