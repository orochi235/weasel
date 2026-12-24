## Offhand shortcut rows lose a tool binding that actually engages the tool
- where: packages/devtools/src/page/registry.ts:111 (describeRegistry)
- scenario: The tool-owned X binding to `tool.offhand` with `opts.params.toolId: 'select'` exercised in routing's describeShortcuts test engages Select and appears in the shortcut sheet. The registry's Select row gets no hotkey from it because it inspects only the action's own bindings and identifies targets from binding IDs rather than the params used by the invoker.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete binding inventory and target lookup by metadata
- confidence: sure

## A tagged session accepts untagged requests on a shared channel
- where: packages/devtools/src/page/session.ts:148 (openSession.receive)
- scenario: A tagged panel and a legacy untagged panel share a transport channel. An untagged highlight or set-overlays request reaches the tagged page session too and writes the override under its owner. The result is tagged for the tagged panel, although that panel never issued the request. A tagged connection should use the same exact session matching for requests as for bye.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: missing session treated as a wildcard
- confidence: sure

## In-page and window transports disagree on duplicate subscriptions
- where: packages/devtools/src/page/transport.ts:44 (pair)
- scenario: Two owners install the same stable onMessage callback on one endpoint. One message calls it once in the in-page transport through createEmitter, and twice in the window transport through two distinct DOM wrappers. Switching the transport changes observable delivery for the same subscription sequence.
- evidence: read
- severity: low
- fix:
- size: function
- cause: different listener identity rules
- confidence: sure

## An optional overlay value can produce a request the page rejects
- where: packages/devtools/src/page/protocol.ts:24 (DevtoolsOverlays)
- scenario: Under the repository's TypeScript settings, a panel can send `{ [feature]: preference }` where preference reads an optional saved boolean and is currently undefined. The object typechecks as DevtoolsOverlays and both transports preserve the own undefined property. messageShape.isOverlays rejects the entire request, even if other features carry valid toggles. The wire type and the validation should agree on whether an undefined property is legal.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/messageShape.ts, packages/devtools/src/page/handlers.ts
- size: function
- cause: optional property contract differs from wire validation
- confidence: sure

## The character limit is bypassed by symbol labels
- where: packages/devtools/src/page/serialize.ts:167 (serialize)
- scenario: App data uses a symbol with a long debug description, such as one derived from a document label or imported text. A short chars limit clips the same text as a string but sends the complete description as a symbol tag's value. The symbol's displayed text and the message payload escape the stated string cap.
- evidence: read
- severity: low
- fix:
- size: line
- cause: synthesized symbol string skips clipping
- confidence: sure

## A synchronous initial source notice can leave root subscriptions attached
- where: packages/devtools/src/page/root.ts:101 (createDevtoolsRoot.attach)
- scenario: A custom canvas source implements subscribe with the common subscribe-and-replay pattern and emits its current selection immediately. The first root subscriber responds by installing a second subscriber once. The nested root.subscribe starts another attach because the outer attach has not assigned detach. The outer attach overwrites the nested teardown. After both subscribers leave, the nested canvas and ring subscriptions remain live.
- evidence: read
- severity: low
- fix:
- size: function
- cause: attachment marker published after external callbacks
- confidence: sure

## One failed override removal leaves the remaining overrides active after close
- where: packages/devtools/src/page/session.ts:90 (openSession.release)
- scenario: The panel has highlights on two custom roots. During shutdown the first root's setOverride(null) throws because its debug renderer has already been disposed. The exception exits release before it even attempts the second root. close still disconnects the transport and sets closed, so subsequent close calls skip cleanup and the second live canvas keeps the dead panel's highlight.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cleanup loop aborts on a single source error
- confidence: sure

## Files read

packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/transport.ts

<!-- done: 7 findings, files read: 6 -->
