## Autosave retains a local-storage cache for every key it has ever saved
- where: packages/editor/src/useAutosave.ts:47 (useAutosave)
- scenario: A long-lived editor saves to a different document key each time it opens a document using default storage. The same SessionSlots keeps all previous keys' caches and cached document values alive until the editor unmounts, so memory grows with the number and size of documents visited. Saving to a new key should release the old caches when their writes are complete.
- evidence: read
- severity: medium
- fix: packages/editor/src/useAutosave.ts
- size: function
- cause: slot lifetime keyed only by RecordCache identity
- confidence: sure

## Removing the editor while machine outlines are enabled leaves the registrations held
- where: packages/editor/src/useMachineFontOutlines.ts:38 (useMachineFontOutlines)
- scenario: Enable local font outlines in an editor, then unmount it while the preference is still on. Cleanup only marks the enable request replaced. An already-completed request keeps its font holds, and a pending request completes and acquires holds after unmount because the last enabled value is still true. Repeated enabled mounts accumulate releases in font's module-level list until something explicitly disables outlines.
- evidence: read
- severity: medium
- fix: packages/editor/src/useMachineFontOutlines.ts, packages/font/src/machineFonts.ts
- size: design
- cause: no per-request release on teardown
- confidence: sure

## Chrome compensation keeps observing a detached strip when the ref target changes
- where: packages/editor/src/useHoldContentUnderChrome.ts:36 (useHoldContentUnderChrome)
- scenario: Mount the hook while the toolbar strip is absent, then render the strip with a row and resize the window so the row wraps. The observer effect never runs again because the ref object stayed the same. Changing rows afterward applies the intervening wrap height to the view as well as the row change. The observer should track the mounted strip so a wrap updates the baseline without panning.
- evidence: read
- severity: low
- fix: packages/editor/src/useHoldContentUnderChrome.ts
- size: function
- cause: observation keyed by ref identity instead of element identity
- confidence: sure

## Legacy page adoption runs registry upgrades twice
- where: packages/editor/src/snapshot.ts:102 (nodeSpecsFromSnapshot)
- scenario: Load a pre-pages save with fallback pages and a registry upgrade that records each upgraded node, like the mark upgrade in packages/core/src/core/scene/serialization.upgrade.test.ts. The initial loadScene runs the upgrade over the saved nodes, then specsFromSerialized runs it again over the converted nodes and also runs it on the newly minted page nodes. An upgrade that adjusts an old data value on each invocation would adjust it twice.
- evidence: read
- severity: medium
- fix: packages/editor/src/snapshot.ts
- size: function
- cause: conversion and final spec decoding both apply registry upgrades
- confidence: sure

## A guide being dragged remains a snap target at its old position
- where: packages/editor/src/useEditorRulers.ts:45 (useEditorRulers)
- scenario: Start moving an existing guide and leave the drag in progress. The guide layer excludes its original position through rulers.settled, but any concurrent snap query for scene content still sees the original stored guide through the unfiltered snap source and can align content to that invisible position.
- evidence: read
- severity: low
- fix: packages/editor/src/useEditorRulers.ts
- size: line
- cause: drawing and snapping read different guide lists
- confidence: sure

## Single-page settling mistakes a mirrored zoom-out for a zoom-in
- where: packages/editor/src/usePageSettle.ts:92 (usePageSettle)
- scenario: With a horizontally mirrored view at scale x = -0.5 and a page fit of x = -1, release the pointer. The comparison of signed scales treats the view as zoomed in and leaves it where it is. Conversely at x = -2 it can snap away from a deliberately zoomed-in view. The fit helper preserves the mirror, so the zoom test needs the scale magnitude.
- evidence: read
- severity: medium
- fix: packages/editor/src/usePageSettle.ts
- size: line
- cause: zoom comparison uses a signed axis scale
- confidence: sure

## A view mirrored on both axes repeatedly receives the same settle target
- where: packages/editor/src/usePageSettle.ts:28 (near)
- scenario: In a single-page editor, mirror both axes and pass React's view state setter as the sink. After settling to the fit, the positional tolerance is negative even when the target and the view have identical coordinates. Each later settle effect can send another equivalent view when another dependency changes, and an animated sink receives a needless animation even when the page is already fitted.
- evidence: read
- severity: low
- fix: packages/editor/src/usePageSettle.ts
- size: line
- cause: pixel tolerance divides by signed scales
- confidence: sure

## Resizing immediately after an explicit page fit leaves single-page mode zoomed in
- where: packages/editor/src/usePageSettle.ts:88 (usePageSettle)
- scenario: Open single-page mode with usePageFit and resize the workspace smaller within the first 150 ms after the initial fit. The resize cancels the initial settle timer before it records the old host size. The next timer sees a view above the new fit scale and leaves it zoomed in, although the view was fitted before the resize.
- evidence: read
- severity: medium
- fix: packages/editor/src/usePageSettle.ts
- size: function
- cause: previous fit size is recorded only after the settle delay
- confidence: sure

## Step can repeatedly target the same narrow page without advancing to it
- where: packages/editor/src/usePages.ts:115 (usePages)
- scenario: Place a 500 × 600 page immediately before a 100 × 600 page in the default row and use a 1200 × 600 workspace. Step forward from the first page. The fit centers the narrow page but shows more area of its neighbor than of the narrow page itself, so current and held stay on the first page. The next step targets the same narrow page again, and single-page settle can move the view back to the larger page. An explicit visit should establish the target for subsequent navigation.
- evidence: read
- severity: medium
- fix: packages/editor/src/usePages.ts, packages/editor/src/usePageSettle.ts
- size: design
- cause: overlap ranking overrides explicit page navigation
- confidence: sure

## Using one storage key for both session entries silently drops undo history
- where: packages/editor/src/useSessionPersistence.ts:111 (useSessionPersistence)
- scenario: Pass the same configured document key as both sceneKey and historyKey. The options accept this. The save writes the scene, then the dependent write requires an absent slot and silently skips the history because the scene now occupies that slot. onSaved reports success and reopening loses undo. Conflicting keys should be rejected before any writes.
- evidence: read
- severity: medium
- fix: packages/editor/src/useSessionPersistence.ts
- size: design
- cause: primary and dependent keys may alias
- confidence: sure

## A StrictMode effect replay restores and reports loaded history twice
- where: packages/editor/src/useSessionPersistence.ts:70 (useSessionPersistence)
- scenario: Mount ChartWorkspace under the StrictMode wrapper in apps/chart/src/main.tsx with a valid saved undo stack and a history restore callback. The development effect replay runs the restore setup twice with the same ref, and the setup never checks whether the restore already ran. The callback and the scene's history restore both run twice, although the hook promises one restore on mount.
- evidence: read
- severity: low
- fix: packages/editor/src/useSessionPersistence.ts
- size: line
- cause: restored flag gates saving but does not gate restore setup
- confidence: sure

## Page navigation discards a visit requested before the workspace is measured
- where: packages/editor/src/usePages.ts:114 (usePages)
- scenario: Mount a document with two pages in a hidden tab, then call goTo on the second page from a document or page picker while the workspace still reports zero width. The function returns before retaining the requested page. When the workspace becomes visible, shown and the view still default to the first page. The visit should survive the zero-size interval and fit when measurements arrive.
- evidence: read
- severity: low
- fix: packages/editor/src/usePages.ts
- size: function
- cause: zero-size guard discards the requested page
- confidence: sure

## A rejected custom history load can delete a different stored undo stack
- where: packages/editor/src/useSessionPersistence.ts:86 (useSessionPersistence)
- scenario: Use loadHistory to try a stack from a separately opened backup while historyKey already holds the valid local stack for the live scene. If the backup stack is paired with different content, restorePairedHistory rejects it and the hook deletes the local history record, even though it never read that record. The rejection should only discard the candidate it actually examined.
- evidence: read
- severity: medium
- fix: packages/editor/src/useSessionPersistence.ts
- size: line
- cause: deletion assumes the custom loader read the default slot
- confidence: sure

## Files read

packages/editor/src/snapshot.ts
packages/editor/src/useAutosave.ts
packages/editor/src/useDocClipboard.ts
packages/editor/src/useEditorRulers.ts
packages/editor/src/useHoldContentUnderChrome.ts
packages/editor/src/useMachineFontOutlines.ts
packages/editor/src/usePageFit.ts
packages/editor/src/usePageGrid.ts
packages/editor/src/usePageSettle.ts
packages/editor/src/usePages.ts
packages/editor/src/useSessionPersistence.ts

<!-- done: 13 findings, files read: 11 -->
