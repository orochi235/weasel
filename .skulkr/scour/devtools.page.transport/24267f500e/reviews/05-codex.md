## Registry omits held tool keys declared in tool bindings
- where: packages/devtools/src/page/registry.ts:112 (describeRegistry)
- scenario: A tool binds held X to the offhand action with `params: { toolId: 'select' }`, as in `packages/routing/src/tools/describeShortcuts.test.ts`. The shortcut sheet lists X for Select, but the registry reports no held key because it scans only bindings owned by the offhand action and infers the tool ID from an optional binding ID.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete offhand binding lookup
- confidence: sure

## Tagged sessions still execute requests from a replaced untagged panel
- where: packages/devtools/src/page/session.ts:148 (openSession.receive)
- scenario: An untagged window panel is replaced by a tagged panel. Before it receives the asynchronous replacement notice, the old panel posts its next selection request for a live root. The replacement session accepts the untagged request, changes the canvas selection, and replies under the new panel's tag. Requests should be scoped to the handshake that opened their session, as bye already is.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: asymmetric session matching
- confidence: sure

## A session loses the reply tag when rejecting a request before hello
- where: packages/devtools/src/page/session.ts:147 (openSession.receive)
- scenario: A caller using the typed transport sends a tagged get-state request before yo. The page emits the intended send-yo error without the request's session tag, so a receiver filtering for its tag cannot associate the refusal with its request. The protocol mismatch path already addresses refusals using the incoming tag.
- evidence: read
- severity: low
- fix:
- size: line
- cause: request refusal uses unset connection tag
- confidence: sure

## String limits are bypassed by symbol values and property names
- where: packages/devtools/src/page/serialize.ts:167 (serialize)
- scenario: A node carries a dictionary keyed by pasted text or a symbol named from that text. Even with a small chars limit, the serialized object key or Symbol(...) value contains the full text. A large value can therefore overwhelm the inspector and cross the wire in full despite the documented string cap.
- evidence: read
- severity: low
- fix:
- size: design
- cause: clipping only runs for primitive string values
- confidence: sure

## URL search parameters serialize without their contents
- where: packages/devtools/src/page/serialize.ts:139 (builtinFields)
- scenario: A node stores a browser URLSearchParams value for a link or filter. Changing it from page=1 to page=2 leaves the inspector showing the same class-only object because its entries are internal and Object.keys returns none. The serialized view should expose the parameter pairs so the two states can be distinguished.
- evidence: read
- severity: low
- fix:
- size: function
- cause: internal collection data is never read
- confidence: sure

## Files read

packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/transport.ts

<!-- done: 5 findings, files read: 6 -->
