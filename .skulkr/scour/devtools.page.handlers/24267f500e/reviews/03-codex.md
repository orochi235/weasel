## A late inspection leaves the panel subscribed to the placeholder coordinate ring
- where: packages/devtools/src/page/attach.ts:108 (canvasRoot)
- scenario: A panel follows a canvas before its inspection dep publishes. Its watch and subscription attach to NO_COORDS. Publishing the inspection syncs history and dispatch but leaves coordinates on the placeholder, so the real coordinate ring cannot drive trace notices and in production does not record until another explicit trace read moves the watch.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: inspection replacement never syncs coordinates
- confidence: sure

## An inspection replacement can leave the panel displaying the previous scene
- where: packages/devtools/src/page/canvasSubscribe.ts:68 (subscribeCanvas)
- scenario: An already followed root's inspection is replaced while its scene and selection change. The replacement callback announces only tool and registry. If the replacement inspection has already published its initial state, the root retains its old scene content subscription and the panel sees no scene or selection invalidation.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: incomplete inspection replacement notifications
- confidence: sure

## Steering before inspection publishes is acknowledged and then lost
- where: packages/devtools/src/page/attach.ts:84 (canvasRoot)
- scenario: A connected panel sets Bounds while the registered canvas still has no inspection. The session records the override and returns success, but the optional call applies nothing. When the inspection appears the override is never replayed, so Bounds stays off until another steering request.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: merged override is not retained at the inspection boundary
- confidence: sure

## Re-registering the same root sends duplicate additions and lets the first teardown remove it
- where: packages/devtools/src/page/hook.ts:58 (register)
- scenario: A caller registers the same root twice through the public hook API. The panel receives two root-added messages and disposing the first registration removes the currently registered root. The stale disposer should leave the current registration in place.
- evidence: read
- severity: low
- fix:
- size: function
- cause: registration lifetime keyed by root identity
- confidence: sure

## An incompatible greeting can get two protocol mismatch replies
- where: packages/devtools/src/page/hook.ts:89 (serveWindow)
- scenario: An untagged window panel is already greeted and an older untagged panel sends yo. The top-level listener opens a temporary session that refuses the greeting, and the existing session also hears and refuses it because its tag is undefined. The sender should receive one refusal while the working session continues.
- evidence: read
- severity: low
- fix: packages/devtools/src/page/session.ts
- size: function
- cause: two listeners handle the same incompatible greeting
- confidence: sure

## Moving a detached-input canvas out of its labeled wrapper leaves its previous label in the panel
- where: packages/devtools/src/page/canvasSubscribe.ts:78 (touchesLabel)
- scenario: A canvas uses an external input element with no own label or id and the host removes that element from a labeled wrapper while leaving the canvas mounted. The removal changes the fallback name to the root id. The observer checks only added nodes for child-list mutations, so the panel continues showing the wrapper's label until another notification.
- evidence: read
- severity: low
- fix:
- size: line
- cause: label watcher ignores removed nodes
- confidence: sure

## A root acquiring its first scene does not announce that history is available
- where: packages/devtools/src/page/attach.ts:63 (canvasRoot)
- scenario: A panel follows a root before its scene is published, then the first scene arrives with existing history. The code attaches a history observer but retains the same empty ring and emits no history notice. A notice-driven subscriber has no signal to reread the newly available history and position until the next history step.
- evidence: read
- severity: low
- fix:
- size: function
- cause: history invalidation only handles transitions away from a scene
- confidence: sure

## Reorder steps omit their target node IDs
- where: packages/devtools/src/page/history.ts:13 (opOf)
- scenario: Move selected nodes forward with the core reorder action. The op from packages/core/src/core/ops/reorder/index.ts stores the affected nodes in args.ids. The history projection uses touchedIdsOf, which only reads id, node.id and nodes[].id, so the step reports an empty targets list.
- evidence: read
- severity: low
- fix: packages/history/src/serialized.ts
- size: function
- cause: target extraction lacks the reorder argument shape
- confidence: sure

## A batched change can be delivered after a root has been removed
- where: packages/devtools/src/page/notices.ts:40 (flush)
- scenario: Over the synchronous in-page transport, a consumer responds to a root's label update by unmounting it. The root-added callback sends root-removed and tears down the subscription before control returns to flush. If the same batch contains an area change for that root, flush still sends changed using the removed root after its removal notice.
- evidence: read
- severity: low
- fix:
- size: line
- cause: membership is checked only before synchronous delivery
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

<!-- done: 9 findings, files read: 9 -->
