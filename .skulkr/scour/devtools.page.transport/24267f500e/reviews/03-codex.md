## Registry reports the old offhand key after a binding override
- where: packages/devtools/src/page/registry.ts:62 (toolOf)
- scenario: Rebind a tool's offhand trigger through its tool.offhand binding, or unbind it. Routing uses the override, but get-registry still reports the authored key as the key that engages the tool.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/actions/toolOffhand.ts
- size: function
- cause: offhand display ignores resolved overrides
- confidence: sure

## Requests on a shared transport have no sending session
- where: packages/devtools/src/page/protocol.ts:27 (DevtoolsRequest)
- scenario: Two panels use the same transport. The first has issued get-state with request ID 1 when the second greets and issues its own request ID 1. If the first request reaches the page after the second greeting, the page answers it under the second panel's tag, so the second panel can resolve its own request with the first panel's result. Even without an ID collision, queued requests from the replaced panel still execute under its replacement.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts, packages/devtools/src/client.ts, packages/devtools/src/page/messageShape.ts
- size: design
- cause: requests carry a request ID without a session ID
- confidence: sure

## Coordinate-only changes leave the Dispatch panel stale
- where: packages/devtools/src/page/root.ts:103 (createDevtoolsRoot)
- scenario: With coordinate tracing visible, a pointer conversion records coordinates without producing a dispatch record, such as a move with no matching hover action. The coordinate ring advances, but the root only subscribes to dispatch trace changes, so DispatchView waits for another trace notice before showing the conversion.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/attach.ts (keep the followed coordinate ring subscribed when its source changes)
- size: function
- cause: coordinate ring changes do not increment the trace version
- confidence: likely

## Different browser URL values serialize to identical inspector data
- where: packages/devtools/src/page/serialize.ts:131 (builtinFields)
- scenario: An app stores URL objects in node data for two different image resources. In a browser, URL stores its address internally and exposes href through its prototype, so both serialize as only a URL class marker. The inspector cannot show which resource either node references.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/serialize.ts
- size: function
- cause: the built-in field list omits the URL payload
- confidence: sure

## Synchronous close notification allows the session to close twice
- where: packages/devtools/src/page/session.ts:95 (close)
- scenario: A panel using createInPageTransports responds to a terminal error by sending its normal bye in its message callback. Close with a reason sends the error while the session still accepts messages. The bye closes it and calls onClose, then the outer close resumes and calls onClose again. A transport that throws while sending that terminal error also prevents teardown altogether.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts
- size: function
- cause: terminal notification precedes the closed flag and cleanup is unprotected
- confidence: sure

## Window transport delivers envelopes with no valid sender side
- where: packages/devtools/src/page/transport.ts:68 (windowTransport)
- scenario: A same-window post carries the exported devtools source marker but omits side or uses an unrecognized side. The envelope predicate accepts the marker alone, then both ends treat the missing or unrecognized side as the opposite one. A public onMessage subscriber receives the payload as a typed protocol message even if it is undefined.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/transport.ts
- size: function
- cause: opposite-side filtering uses inequality against an unvalidated side
- confidence: sure

## Files read

packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/transport.ts

<!-- done: 6 findings, files read: 6 -->
