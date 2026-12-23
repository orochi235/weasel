## Registry omits held-tool bindings declared by tools
- where: packages/devtools/src/page/registry.ts:112 (describeRegistry)
- scenario: A tool declares a key-held X binding to tool.offhand with params.toolId set to select, as in packages/routing/src/tools/describeShortcuts.test.ts. The shortcut inspector reports X for Select, but the registry calculates hotkey only from the offhand action's own bindings and omits X.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/describeShortcuts.ts
- size: function
- cause: held-key reflection ignores tool bindings and their target params
- confidence: sure

## Registry assigns held keys by binding ID instead of the tool the binding engages
- where: packages/devtools/src/page/registry.ts:113 (describeRegistry)
- scenario: Register the exported createToolOffhandAction with a keyHeld binding whose opts.params.toolId is hand and whose optional opts.id is omitted or named for the shortcut. Holding the key engages Hand via params.toolId, but the registry omits the hotkey or gives it to a different tool.
- evidence: read
- severity: medium
- fix: packages/routing/src/tools/describeShortcuts.ts
- size: function
- cause: binding identity mistaken for invocation target
- confidence: sure

## Registry drops all but the last held binding for a tool
- where: packages/devtools/src/page/registry.ts:114 (describeRegistry)
- scenario: Give Hand both Space and Alt through separate keyHeld bindings, as heldKeySpec requires when mixing modifier and ordinary keys. The dispatcher accepts both, but the registry shows only the last binding. The registry already displays multiple keys when they happen to share one spec.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/registry.ts
- size: function
- cause: one map assignment per binding overwrites earlier keys
- confidence: sure

## Serializer loses the entries of URLSearchParams
- where: packages/devtools/src/page/serialize.ts:209 (serialize)
- scenario: Inspect node data or a probe containing new URLSearchParams('tag=one&tag=two'). In browsers its entries are internal and it has no enumerable own string keys. The panel sees only the class name, identical to an empty query, instead of the parameters and their repeated values.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/serialize.ts
- size: function
- cause: own-key traversal cannot see built-in query entries
- confidence: sure

## Serializer leaves symbol descriptions outside the string limit
- where: packages/devtools/src/page/serialize.ts:167 (serialize)
- scenario: Inspect a symbol named from a long imported label, or call serialize with chars set to 10 on Symbol('a longer label'). The entire description travels to the panel, even though the same label as a string or a getter error is clipped.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/serialize.ts
- size: line
- cause: symbol tag skips clipping
- confidence: sure

## Serializer expands repeated references up to the full branching depth
- where: packages/devtools/src/page/serialize.ts:173 (serialize)
- scenario: Inspect a probe that shows a 20 by 20 grid of repeated references to a shared nested tile template, whose layers each contain reused children and style objects. Each occurrence is walked and copied independently. Across five levels of 20 repeated references the serializer can produce millions of objects from a small source graph, blocking the page and then making the bridge clone the expanded result. Per-container limits need a total output budget to bound this work.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/serialize.ts
- size: function
- cause: per-container caps with no total traversal budget
- confidence: sure

## Untagged requests are accepted by a tagged session
- where: packages/devtools/src/page/session.ts:148 (openSession)
- scenario: A tagged panel connects on a shared window channel while a legacy untagged panel still has an outstanding selection request. The page treats the untagged request as belonging to the new panel, changes the canvas, and tags the reply with the new panel's session. The tagged connection should accept requests bearing its own tag, as it already requires for bye.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts
- size: line
- cause: absent request tag bypasses equality check
- confidence: sure

## A synchronous re-handshake can relabel an in-flight reply
- where: packages/devtools/src/page/session.ts:157 (openSession)
- scenario: On the synchronous in-page transport, a get-state probe remounts the inspector and the replacement sends yo during the probe. The old get-state returns after the new greeting and send reads the replacement tag. A listener on the replacement panel sees a result for a request it never issued. The previous greeting's reply should be discarded once a new greeting replaces it.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/session.ts
- size: function
- cause: replies use mutable session identity after calling application code
- confidence: likely

## A subscription that reports its initial state can attach the root twice
- where: packages/devtools/src/page/root.ts:126 (createDevtoolsRoot)
- scenario: A custom root source synchronously reports the initial view to a listener during source.subscribe. The first root subscriber responds by adding a second subscriber once. Because attach has yet to assign detach, the nested subscribe attaches all the source listeners again. The outer attach overwrites the nested teardown, leaving subscriptions behind after both consumers leave.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/root.ts
- size: function
- cause: attachment state is published after invoking subscription callbacks
- confidence: sure

## Window transport promises typed messages after checking only the envelope
- where: packages/devtools/src/page/transport.ts:70 (windowTransport)
- scenario: A same-window bridge carrying an older protocol posts an envelope with a request shape that has since changed. A consumer of createWindowPageTransport can read request fields directly in its typed onMessage callback, but the callback receives the older shape before any message validation. The in-tree session knows to validate separately. The transport API should expose the payload as unvalidated or validate it before providing typed fields.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/hook.ts, packages/devtools/src/page/session.ts, packages/devtools/src/client.ts
- size: design
- cause: envelope validation is typed as payload validation
- confidence: sure

## Files read
packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/transport.ts
<!-- done: 10 findings, files read: 6 -->
