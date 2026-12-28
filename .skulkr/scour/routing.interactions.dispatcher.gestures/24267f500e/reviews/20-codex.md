## A missed release can start a drag that never crossed its threshold
- where: packages/routing/src/interactions/dispatcher/handOff.ts:32 (pumpDrag)
- scenario: Move far enough for the recognizer to open a drag, but stay short of its action's larger threshold. Leave the window, let go, and return with the button up far from the press. The pointer channel sends an unseen release using the return point. Although sampleRelease excludes it from the trail, pumpDrag uses it to start and feed the action. A drag that was still waiting should end without invoking start, as controlDrag handles the same sequence.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: threshold test uses the return point of an unseen release
- confidence: sure

## A drag watch can deliver an old pointer event to a replacement drag
- where: packages/routing/src/interactions/dispatcher/handOff.ts:25 (pumpDrag)
- scenario: A custom ongoing action's documented DragWatch.sampled callback synchronously dispatches a new press for the same pointer to switch interactions. sampleMove and sampleRelease call it before pumpDrag continues. The old move is then fed to the new handle, or the old release can commit it when the new handle has no pending threshold. The event should stop with the record whose trail was sampled.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no record identity check after the sampling callback
- confidence: sure

## A release can end a replacement drag while building the original drag's context
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:70 (endGesture)
- scenario: A host's clientToLocal callback synchronously tears down the current interaction while mapping a release, for example when it detects the surface has been removed and calls cancelAll. The drag has already ended by the time endCtxFor returns. endGesture then takes an empty slot and logs an onEnd error, or, if the host started a new drag on the same pointer, commits that replacement with the old drag's trail. The release should only end the original record once.
- evidence: read
- severity: low
- fix:
- size: function
- cause: gesture slot is looked up again after calling the host mapping
- confidence: sure

## An end-only drag loses its last mapped screen delta
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:108 (feedMove)
- scenario: An ongoing action implements only onEnd to commit its drag using drag.screenDelta, as permitted by OngoingHandle. It moves normally, then its surface becomes unmappable before release. The last world point is available, but feedMove never measured a screen delta because there was no onMove, so the null-mapping fallback at release has no delta. An otherwise identical handle with a no-op onMove gets the last mapped delta.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: screen-delta bookkeeping is conditional on a move callback
- confidence: sure

## A deferred handle can receive a later move before the move that started it
- where: packages/routing/src/interactions/dispatcher/deferredStart.ts:72 (onMove)
- scenario: A thresholded action returns a handle whose subscribe calls changed immediately. A dispatcher subscriber uses the documented HeldPointerFeed.repeat to repump a held pointer after scrolling the view. With inner already assigned, the nested move reaches onMove immediately. The original threshold-crossing move reaches it afterward and can overwrite the freshly remapped preview. The crossing move should be delivered before any move replayed by subscription setup.
- evidence: read
- severity: low
- fix:
- size: function
- cause: nested moves bypass deferred startup while subscriptions are being installed
- confidence: likely

## A held shortcut can swallow repeats typed into a field it cannot bind
- where: packages/routing/src/interactions/dispatcher/gestureRun.ts:124 (heldAgain)
- scenario: Hold a key with an ordinary held-key binding, then focus a text input while keeping the key down. On a repeat, the keyboard channel's quietRepeat asks explain whether the held action takes it before it checks the editable target. Even a caller that supplies keyReach.field explicitly gets 'handled' because heldAgain only tests over/held. The repeat is suppressed in the field despite the binding lacking inFields.
- evidence: read
- severity: medium
- fix: packages/routing/src/interactions/dispatcher/channels/keyboard.ts, packages/routing/src/interactions/dispatcher/inFlightGestures.ts, packages/routing/src/interactions/dispatcher/startGesture.ts
- size: design
- cause: repeated held-key admission omits text-field reach
- confidence: sure

## Files read

packages/routing/src/interactions/dispatcher/deferredStart.ts
packages/routing/src/interactions/dispatcher/dispatchCore.ts
packages/routing/src/interactions/dispatcher/dispatchRecord.ts
packages/routing/src/interactions/dispatcher/dispatchTrace.ts
packages/routing/src/interactions/dispatcher/dispatcher.ts
packages/routing/src/interactions/dispatcher/dispatcherApi.ts
packages/routing/src/interactions/dispatcher/dispatcherWatch.ts
packages/routing/src/interactions/dispatcher/firstSeen.ts
packages/routing/src/interactions/dispatcher/gestureDispatcherOptions.ts
packages/routing/src/interactions/dispatcher/gestureFacts.ts
packages/routing/src/interactions/dispatcher/gestureIds.ts
packages/routing/src/interactions/dispatcher/gestureRecord.ts
packages/routing/src/interactions/dispatcher/gestureRun.ts
packages/routing/src/interactions/dispatcher/handOff.ts

<!-- done: 6 findings, files read: 14 -->
