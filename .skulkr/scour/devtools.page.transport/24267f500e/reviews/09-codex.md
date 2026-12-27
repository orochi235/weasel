## A failed root subscription leaves recording enabled after a failed handshake
- where: packages/devtools/src/page/session.ts:119 (greet)
- scenario: A canvas supplies a source whose subscribe hook throws while a panel opens. Following the root has already acquired its trace, coordinate and optional history watches. The root never enters the following map, so closing the failed connection cannot release those watches, and the canvas keeps recording without a panel.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/notices.ts
- size: function
- cause: follow records its cleanup only after all acquisitions succeed
- confidence: sure

## Closing during a root subscription can leave a closed session following the canvas
- where: packages/devtools/src/page/session.ts:119 (greet)
- scenario: A direct transport sends a matching bye from a canvas source's synchronous subscribe callback during the first hello. Close sees no following entry for the root yet. When subscribe returns, follow installs the entry anyway, and greet sends sup after close. The root subscriptions and recording watches stay installed.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/notices.ts
- size: design
- cause: greeting and follow publish resources after reentrant close
- confidence: sure

## One throwing source unsubscribe leaves the root subscribed to its scene
- where: packages/devtools/src/page/root.ts:108 (attach)
- scenario: A canvas's optional source unsubscribe throws when the last panel disconnects. Release has cleared detach, but exits before followScene removes the scene subscription. Editing the surviving scene still bumps the detached root, and the scene retains the listener and root.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: root cleanup stops at the first failed disposer
- confidence: sure

## Serialization keeps expanding platform collection entries after the value budget
- where: packages/devtools/src/page/serialize.ts:159 (Writer.walk)
- scenario: Serialize a URLSearchParams with multiple query fields using `{ values: 1 }`. The wrapper consumes the first value, but its synthetic entries array still expands into every key and value. An ordinary nested array in the same position would become a cut tag.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: synthetic entries arrays bypass the global cut check
- confidence: sure

## A superseded greeting can stop the current panel's change notices
- where: packages/devtools/src/page/session.ts:88 (release)
- scenario: A panel has two followed canvases and a highlight on the first. A second hello starts clearing them. As in the session test where setOverride synchronously greets another panel, clearing the first canvas greets a third panel. That greeting follows both canvases and sends sup. The second greeting's still-running cleanup then unfollows the second canvas, which the third panel has already been told it can inspect. Its changes and trace recording stop for that canvas.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/notices.ts
- size: design
- cause: old cleanup identifies subscriptions by root ID instead of ownership
- confidence: sure

## Registry variants omit the point and view used by the action gate
- where: packages/devtools/src/page/registry.ts:89 (stateReader)
- scenario: Register an action with a variant whose params contain viewId detail and an enabled predicate that permits only detail, like the action exercised by routing's trigger tests. The trigger path derives the view from the params and permits the run. The registry passes an undefined view and reports the same variant disabled. World-point predicates likewise lose the supplied point.
- evidence: read
- severity: medium
- fix: 
- size: line
- cause: registry bypasses the shared enabledFor run gate
- confidence: sure

## The registry omits physical keys from a tool's held shortcut
- where: packages/devtools/src/page/registry.ts:124 (heldKeysOf)
- scenario: An offhand binding for a tool declares key F13 and code ShiftLeft, a distinct physical key as documented by KeyHeldSpec and the routing keycap helper. Holding left Shift engages the tool, but the tool row lists only F13.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: held shortcut formatting reads only spec.key
- confidence: sure

## A request from the previous untagged panel is attributed to its tagged replacement
- where: packages/devtools/src/page/session.ts:155 (openSession)
- scenario: An untagged window panel is replaced by a tagged panel. An ordinary get-state request the old panel already posted can arrive after the new hello. The page processes it and stamps its reply with the new panel's tag, so it can answer the new panel's own pending request with the same numeric ID. Requests that name an outdated tag are already ignored.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: missing request tags inherit the current connection's identity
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
