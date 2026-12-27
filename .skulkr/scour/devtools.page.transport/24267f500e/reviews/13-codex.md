## Registry hotkeys omit keys named only by physical code
- where: packages/devtools/src/page/registry.ts:124 (heldKeysOf)
- scenario: Bind tool.offhand to a keyHeld spec with key F13 and code ShiftLeft, a spec exercised by packages/gestures/src/ui/match.test.ts. Holding left Shift engages the tool, and the shortcut sheet lists Shift, but get-registry reports only F13.
- evidence: read
- severity: low
- fix:
- size: line
- cause: hotkey labels read only spec.key
- confidence: sure

## One throwing source unsubscribe leaves the root's scene listener attached
- where: packages/devtools/src/page/root.ts:108 (createDevtoolsRoot release)
- scenario: A root source's subscribe callback returns an unsubscribe that throws during disposal, as the session teardown tests already exercise for other root resources. When the last panel closes, the throw exits the root's cleanup before followScene removes the scene listener. Subsequent edits on that scene still bump the closed root's version and the scene retains its subscriber.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sequential unsubscribe stops at the first throw
- confidence: sure

## A superseded greeting can drop the winning panel's live state
- where: packages/devtools/src/page/session.ts:88 (openSession release)
- scenario: Extend the synchronous replacement sequence in session.test.ts to two roots. Panel A overrides both. As greeting B clears the first override, its setOverride callback greets C. C receives sup and immediately highlights the second root in its in-page listener. B then resumes its old cleanup and unfollows the second root and clears C's new highlight. C remains connected but loses its highlight and change notices for that root.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cleanup snapshots root ids but releases whatever resources they hold later
- confidence: sure

## Re-registering a root during override cleanup sends removal after addition
- where: packages/devtools/src/page/session.ts:97 (openSession onRoots)
- scenario: An inspected root is unregistered while it holds a highlight. Its setOverride(null) callback re-registers the same root through hook.register. The nested event sends root-added, then the outer event sends root-removed. The panel removes a root that hook.roots still lists, so the user cannot inspect it from the existing session.
- evidence: read
- severity: low
- fix:
- size: function
- cause: removal announcement survives a reentrant registration
- confidence: sure

## A failed root subscription leaves trace watches active after the panel closes
- where: packages/devtools/src/page/session.ts:119 (openSession greet)
- scenario: A source's subscribe throws while a panel starts following it, the failure already modeled in root.test.ts. The greeting aborts after notices.follow starts trace, coords and history watches, before it records their releases. The panel gets no sup, and even closing the connection leaves the watches active in production. Trying again adds more watches.
- evidence: read
- severity: medium
- fix: packages/devtools/src/page/notices.ts
- size: function
- cause: follow records teardown only after every acquisition succeeds
- confidence: sure

## Registry variant status drops the variant's point and view
- where: packages/devtools/src/page/registry.ts:89 (stateReader)
- scenario: Register an action whose enabled predicate refuses a point outside the editable region, as documented for Action.enabled, and a variant with params.world outside that region. The menu and ActionsRegistry.trigger ask enabledFor at that point and refuse it. The registry passes undefined as the point and reports the variant enabled. Predicates that check params.viewId through the view argument see the same discrepancy.
- evidence: read
- severity: low
- fix: packages/routing/src/index.ts
- size: function
- cause: direct predicate evaluation bypasses the shared run gate
- confidence: sure

## A second in-page panel using a different protocol gets no mismatch reply
- where: packages/devtools/src/page/session.ts:142 (openSession receive)
- scenario: Connect a tagged panel and then open a second client built with a different protocol on the same in-page transport, the shared-transport setup documented in docs/devtools.md. Its tagged yo is ignored and the client waits for the handshake timeout. The same greeting over the window path receives the documented version-mismatch reply while the first panel stays connected.
- evidence: read
- severity: low
- fix:
- size: line
- cause: mismatch filtering treats a greeting as traffic for an existing session
- confidence: sure

## The string preview limit also truncates typed array type tags
- where: packages/devtools/src/page/serialize.ts:158 (Writer.walk)
- scenario: Call the exported serialize with { chars: 2 } to compact a mixed preview, as the FormData serializer test does. A Uint8Array and a Uint16Array of the same length both serialize to { $type: 'Ui…', length: n }. Readers cannot distinguish the two typed arrays even though the wire tag is specified as their constructor name.
- evidence: read
- severity: low
- fix:
- size: line
- cause: the text clipper is applied to a wire discriminant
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
