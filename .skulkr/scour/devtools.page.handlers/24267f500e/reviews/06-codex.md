## Overlay overrides are lost when the canvas inspection is replaced
- where: packages/devtools/src/page/attach.ts:84 (canvasRoot)
- scenario: A panel enables bounds on a canvas, then the canvas publishes a replacement inspection. The replacement callback synchronizes history and trace only. The stored override never reaches the new inspection until another steering request changes it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: override writes are tied to the current inspection with no replay
- confidence: likely

## Replacing an inspection can leave scene and selection subscribers stale
- where: packages/devtools/src/page/canvasSubscribe.ts:69 (subscribeCanvas)
- scenario: An inspection is unpublished and a replacement with a different scene and selection is published. The replacement emits tool and registry invalidations only. The devtools root moves its direct scene subscription only on a scene invalidation, so it can keep observing the old scene and miss edits on the replacement until a later scene event.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inspection replacement invalidates an incomplete set of areas
- confidence: sure

## Canvas label changes inside a shadow root never reach the panel
- where: packages/devtools/src/page/canvasSubscribe.ts:89 (watchLabelAttributes)
- scenario: Mount a canvas in a web component's shadow root and change the canvas element's aria-label. The root getter reads the new label, but its mutation observer watches the document element, whose subtree excludes the shadow tree. An open panel can keep the old label indefinitely.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the observer is attached outside the canvas's DOM tree
- confidence: sure

## A replacement coordinate ring stays unwatched until the next trace read
- where: packages/devtools/src/page/attach.ts:108 (canvasRoot)
- scenario: A panel is following a canvas when a new inspection publishes its own coordinate ring. In a production build, conversions through the new inspection before the panel's next coordinate read are lost. Active watches and the push subscription remain on the old ring because replacement synchronizes dispatch trace and history only.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inspection replacement does not synchronize the coordinate follower
- confidence: sure

## A canvas misses a label update when removed from its labeled ancestor
- where: packages/devtools/src/page/canvasSubscribe.ts:80 (touchesLabel)
- scenario: An app temporarily detaches a mounted canvas element from its labeled wrapper while keeping the canvas contribution alive. Its live label now falls back to its root ID, but the removal record has no added nodes, and the panel keeps showing the wrapper's label.
- evidence: read
- severity: low
- fix:
- size: line
- cause: label invalidation considers insertions only
- confidence: sure

## The scene inspector reports descendants as visible and unlocked under hidden or locked ancestors
- where: packages/devtools/src/page/handlers.ts:18 (summaryOf)
- scenario: Expand a group in Elements, then hide or lock the group. Its child row and child detail still report the child as visible or unlocked if its own flags are absent. The scene's effective isHidden and isLocked queries both incorporate ancestors and layers, and the inspector presents the fields as the node's status.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the inspector reads local flags for effective state
- confidence: sure

## Reorder records omit the node IDs targeted by the operation
- where: packages/devtools/src/page/history.ts:13 (opOf)
- scenario: Bring two selected siblings to the front and expand that step in History. The reorder op serializes the selected node IDs in args.ids, but touchedIdsOf skips that shape, so the op's targets list is empty even though the protocol promises the IDs its args address.
- evidence: read
- severity: medium
- fix: packages/history/src/serialized.ts
- size: function
- cause: target extraction omits array-valued ids
- confidence: sure

## Replaying the extension greeting clears the same panel's overlays
- where: packages/devtools/src/page/hook.ts:93 (serveWindow)
- scenario: Enable bounds and then let the extension reconnect its frame port while the inspected page stays mounted. The relay sends the cached yo for the same session. The hook recognizes the session but still closes it, removing its overlay and highlight overrides before greeting the same panel again.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/session.ts
- size: function
- cause: duplicate greetings run destructive session replacement
- confidence: sure

## Registering the same root twice lets the first teardown remove the second registration
- where: packages/devtools/src/page/hook.ts:63 (register)
- scenario: Register a root, register the same object again under the documented replacement API, then invoke the first registration's teardown. It deletes the second registration and tells panels the root was removed. The stale teardown should only affect the registration it created.
- evidence: read
- severity: low
- fix:
- size: function
- cause: registration ownership is compared by root identity
- confidence: sure

## A synchronous root update can be delivered after that root's removal
- where: packages/devtools/src/page/notices.ts:41 (createNotices)
- scenario: A canvas changes its label and scene before the next flush. An in-page client's state subscriber reacts to the refreshed root-added notice by unregistering the canvas. The session sends root-removed synchronously, then the original flush resumes and emits changed for the removed root.
- evidence: read
- severity: low
- fix:
- size: function
- cause: follow state is checked only before synchronous delivery
- confidence: sure

## Root replacement announces removal while requests can still reach the old root
- where: packages/devtools/src/page/hook.ts:60 (register)
- scenario: Register a replacement with the same ID while an in-page panel is connected. A synchronous root-removed listener immediately asks for that root's state. The hook still exposes the old root until emit returns, so the request succeeds against the root the panel was just told was gone.
- evidence: read
- severity: low
- fix:
- size: line
- cause: removal event precedes the registry update
- confidence: sure

## Files read

packages/devtools/src/page/attach.ts
packages/devtools/src/page/canvasSubscribe.ts
packages/devtools/src/page/followRing.ts
packages/devtools/src/page/handlers.ts
packages/devtools/src/page/history.ts
packages/devtools/src/page/hook.ts
packages/devtools/src/page/messageShape.ts
packages/devtools/src/page/notices.ts
packages/devtools/src/page/overrides.ts

<!-- done: 11 findings, files read: 9 -->
