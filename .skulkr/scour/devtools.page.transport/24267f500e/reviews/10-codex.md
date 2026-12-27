## A mismatched greeting on an established in-page connection receives no reply
- where: packages/devtools/src/page/session.ts:142 (openSession receive)
- scenario: Use the documented `hook.connect(page)` with `createInPageTransports()` and greet with the current protocol and session A. Send a second panel's `yo` with another protocol and session B on that pair. The page silently drops it, so B waits for the handshake timeout. The window listener and the higher-level in-page panel transport both explicitly refuse the same greeting with both protocol numbers and keep A connected.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the foreign-session filter also drops handshake greetings
- confidence: sure

## Typed array tags lose their built-in kind under a short string limit
- where: packages/devtools/src/page/serialize.ts:158 (Writer.walk)
- scenario: Serialize a `Uint8Array` and a `Uint8ClampedArray` with `{ chars: 5 }` for a compact inspector. Both report `$type: 'Uint8…'`, so readers cannot distinguish them. Other built-in discriminants such as `Map` and `Date` retain their kind under the same limit.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the string payload limit is applied to a type discriminant
- confidence: sure

## A superseded greeting removes the newest panel's watches and overrides
- where: packages/devtools/src/page/session.ts:116 (openSession greet)
- scenario: Panel A has highlights on two roots over a synchronous in-page pair. When B greets on the same connection, the first root's `setOverride(null)` synchronously opens panel C. C completes its greeting, follows both roots, and its `sup` listener highlights the second root. B then resumes its saved release loop and unfollows the second root and clears C's highlight. B's sequence check happens after this damage, leaving the connected panel C without changes or tracing from that root.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a stale release loop acts on maps reused by the next greeting
- confidence: sure

## A failed root subscription leaks trace watches on handshake
- where: packages/devtools/src/page/session.ts:119 (openSession greet)
- scenario: Connect to a root whose source subscription fails with `Error('not ready')` as exercised in `root.test.ts`. During the greeting, `notices.follow` starts the dispatch, coord and optional history watches before subscribing to the root. The throw prevents it from saving any watch releases, so later closing the session cannot stop those watches. Retrying after the source is ready acquires an additional set of watches and releases only that set.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/notices.ts
- size: function
- cause: partial root acquisition has no rollback
- confidence: sure

## A throwing source unsubscribe leaves the scene subscribed
- where: packages/devtools/src/page/root.ts:108 (createDevtoolsRoot attach)
- scenario: A root uses a source subscription whose cleanup throws. When the panel disconnects, the root's release clears `detach`, runs the source cleanup, and exits before `followScene()` can unsubscribe from the current scene. The scene can outlive the canvas and continue holding and calling the root's listener. The session's outer teardown catches the exception but cannot run the skipped scene cleanup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: teardown steps run in a loop that aborts on the first exception
- confidence: sure

## Offhand key labels omit additional keys bound by physical code
- where: packages/devtools/src/page/registry.ts:124 (heldKeysOf)
- scenario: Rebind a tool's offhand gesture to a `keyHeld` spec with `key: 'F13'` and `code: 'ShiftLeft'`, allowing Shift in its modifiers. Routing accepts the additional physical Shift key and the shortcut projection identifies it, but `get-registry` reports only F13 in the tool's `hotkey` field. The documented field lists every key that can hold the tool engaged.
- evidence: read
- severity: low
- fix: packages/routing/src/index.ts
- size: function
- cause: labels are projected from spec.key alone
- confidence: sure

## Files read

packages/devtools/src/page/protocol.ts
packages/devtools/src/page/registry.ts
packages/devtools/src/page/root.ts
packages/devtools/src/page/serialize.ts
packages/devtools/src/page/session.ts
packages/devtools/src/page/teardown.ts
packages/devtools/src/page/transport.ts

<!-- done: 6 findings, files read: 7 -->
