## Registry rows can describe a shadowed contribution under a live entry’s ID
- where: packages/devtools/src/page/registry.ts:120 (describeRegistry)
- scenario: A canvas supplies a tool and an ambient entry with the same ID, or a preset and an ambient entry with the same ID. The canvas dispatcher builds its ID map in tool, preset, ambient order with later entries replacing earlier ones. The registry retains the first entry in tool, ambient, preset order, so its label, eligibility and bindings can describe a different entry from the one the dispatcher resolves.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/SceneCanvas/useSceneGestureDispatcher.ts, packages/devtools/src/page/attach.ts
- size: function
- cause: first-wins inspector deduplication disagrees with dispatcher's last-wins lookup
- confidence: sure

## Offhand key reflection loses additional bindings and reads the target from the binding ID
- where: packages/devtools/src/page/registry.ts:115 (describeRegistry)
- scenario: A keymap adds a second held-key binding for the registered tool.offhand action with params.toolId set to hand. The action can engage Hand with that key even if the binding has a custom ID, and the shortcut sheet resolves its target from params. The registry ignores IDs outside its generated naming pattern or attributes them to the wrong entry, and if several IDs resolve to Hand it retains only the last binding.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: binding identity used as invocation target and one map value per tool
- confidence: sure

## The registry displays one action-wide availability value for independently gated variants
- where: packages/devtools/src/page/registry.ts:78 (stateOf)
- scenario: At maximum zoom, LabZoom’s Zoom In variant is disabled while Zoom Out can still run. The registry calls enabled without params, which LabZoom treats as available, then lists each variant with no per-variant state. The registry cannot tell which of the listed commands the action registry actually admits.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/protocol.ts, packages/devtools/src/views/RegistryEntryDetail.tsx
- size: design
- cause: availability evaluated without the variant's arguments
- confidence: sure

## A reentrant first subscription can leak the root’s source subscriptions
- where: packages/devtools/src/page/root.ts:126 (createDevtoolsRoot.subscribe)
- scenario: A custom DevtoolsRootSource.subscribe immediately publishes its current state to the supplied listener. When the first root listener responds by adding another root listener, detach is still null, so the second subscribe attaches another set of trace, coord, history and source listeners. The outer attach overwrites the inner cleanup and the extra listeners survive after both subscribers leave.
- evidence: read
- severity: low
- fix:
- size: function
- cause: attached state is published after calling source subscription code
- confidence: sure

## A scene published together with a late inspection can remain unwatched
- where: packages/devtools/src/page/root.ts:74 (createDevtoolsRoot.notify)
- scenario: A panel starts following an attached canvas before the scene or inspection dep is available. When the scene and then the inspection become available, the replacement callback in subscribeCanvas reports tool and registry only. Unless the inspection emits a separate scene event afterward, the root remains subscribed to no scene and subsequent scene edits produce no scene version or notice.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/canvasSubscribe.ts
- size: line
- cause: inspection replacement does not trigger scene following
- confidence: sure

## Serialized Map and Set reads consume an entry past the configured cap
- where: packages/devtools/src/page/serialize.ts:194 (serialize)
- scenario: At items: 2, inspecting a large map or set calls next three times, constructing one extra map entry pair and immediately discarding it. Even an items: 0 display reads the first entry. The serializer’s own test describes reading only the retained entries but allows six pulls for two collections capped at two.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/serialize.test.ts
- size: line
- cause: iterator advanced before the item-count check
- confidence: sure

## Tagged text bypasses the serializer’s character limit
- where: packages/devtools/src/page/serialize.ts:166 (serialize)
- scenario: A node stores a symbol created from an imported label, or an exact integer parsed from a large decimal string. Even with chars: 20, the serializer puts the full description or decimal expansion in the tag value and sends it to the panel. The limit applies when the same label or decimal arrives as a string.
- evidence: read
- severity: low
- fix:
- size: function
- cause: generated textual tag fields bypass clipping
- confidence: sure

## Symbol-keyed metadata silently disappears from node inspection
- where: packages/devtools/src/page/serialize.ts:210 (serialize)
- scenario: A consumer puts enumerable metadata under a symbol key on its node data object to avoid a collision with ordinary string properties. get-node drops the metadata entirely and its omission does not contribute to the truncation count, although the serializer describes displaying the object’s own keys.
- evidence: read
- severity: low
- fix: packages/devtools/src/views/ValueView.tsx
- size: design
- cause: object enumeration covers only enumerable string keys
- confidence: sure

## An untagged request is answered inside a tagged session
- where: packages/devtools/src/page/session.ts:148 (openSession.receive)
- scenario: An untagged panel is replaced on the shared window channel by a tagged panel. An already queued untagged request delivered after the new greeting passes the session guard. A select or overlay change runs in the new session, and its reply uses the new tag with the old request ID, which can coincide with a request ID the replacement panel issued.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: absent session bypasses ownership check
- confidence: sure

## An iframe window passed to the panel transport cannot complete its handshake
- where: packages/devtools/src/page/transport.ts:84 (createWindowPanelTransport)
- scenario: A host mounts a panel in its own document and calls createWindowPanelTransport(iframe.contentWindow) to inspect a same-origin embedded demo. The yo is delivered to the iframe with the host window as its source, so the iframe side rejects it as foreign and the client times out. The exposed Window argument accepts this use without reporting that sending must execute in the target realm.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/hook.ts, packages/devtools/src/page/transport.ts
- size: design
- cause: target window argument and self-post-only delivery contract disagree
- confidence: sure

## Window envelope types allow a message for one side to enter the other side’s typed listener
- where: packages/devtools/src/page/transport.ts:25 (DevtoolsEnvelope)
- scenario: A custom bridge assembling a DevtoolsEnvelope can pair side: 'page' with a 'yo' PanelMessage and still typecheck. isDevtoolsEnvelope accepts it, and createWindowPanelTransport passes the 'yo' to a callback declared to receive only PageMessage. The built-in client checks again, but a transport consumer using its declared type can route the message to a handler that does not exist.
- evidence: read
- severity: low
- fix: apps/devtools-extension/src/envelope.ts
- size: design
- cause: sender side and message union are independent
- confidence: sure

## Files read

packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/transport.ts

<!-- done: 11 findings, files read: 6 -->
