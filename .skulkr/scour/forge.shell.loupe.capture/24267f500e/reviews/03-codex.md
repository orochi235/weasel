## Compare enables DPR when Difference cannot take a capture
- where: packages/forge/src/shell/loupe/ForgeLoupe.tsx:81 (ForgeLoupe)
- scenario: Use a workshop served without a capture endpoint, choose Difference on a Live lens, and open Compare. Every DPR choice is enabled because the view is Difference, but selecting one leaves Difference unavailable and the comparison label says “Pixels only.” The menu should agree with the lens about whether Pixels can be shown, including when selecting a comparison activates the Difference view.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: view setting used as a proxy for capture availability
- confidence: sure

## An older withdrawal can delete a newer publication of the same inputs
- where: packages/forge/src/shell/loupe/captureContext.ts:55 (createCaptureTrials)
- scenario: Publish a trial's saved inputs, publish the same inputs object again for that trial, then call the first withdrawal. The current entry disappears and subscribers are notified even though the later publication is still active. The withdrawal contract promises to leave any later publication standing.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: input object identity used as publication identity
- confidence: sure

## A malformed capture status can escape as a non-string availability reason
- where: packages/forge/src/shell/loupe/captureClient.ts:73 (createCaptureClient)
- scenario: A proxy or restarting server returns HTTP 503 with JSON such as {"reason":{"code":"unavailable"}}. The client exposes that object as a source status even though consumers expect true or text. The GET path similarly accepts arbitrary non-null reasons from a JSON response. These responses should use the fallback text.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: response JSON cast without checking reason type
- confidence: sure

## Closing Compare leaves its menu-host subscription active
- where: packages/forge/src/shell/loupe/CompareMenu.tsx:166 (CompareMenu)
- scenario: Open and dismiss Compare, then keep using other workshop menus. ForgeLoupe keeps the last request and closing only unregisters the actions, so the old Compare listener stays attached and queues a no-op microtask on every later menu change until Compare is reopened or the effect is cleaned up. Dismissing Compare should also release its close listener.
- evidence: read
- severity: low
- fix:
- size: line
- cause: close handler releases only action registrations
- confidence: sure

## A whole-config write from a Live copy bypasses comparison ownership
- where: packages/forge/src/shell/loupe/LiveCopies.tsx:59 (covers)
- scenario: A story has an in-story reset that calls setConfig('', defaults), using the empty path documented by withConfigValueAt to replace the whole config. Open a Live comparison that owns the story's label arg and activate reset in the copy. The write passes through to the original trial even though it replaces the comparison-owned field along with everything else. The copy contract blocks writes that cover a compared path.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: dotted prefix test omits the empty root path
- confidence: sure

## Opposite mode is named from the toolbar even when the story overrides its mode
- where: packages/forge/src/shell/loupe/ForgeLoupe.tsx:93 (ForgeLoupe)
- scenario: A CSF story declares globals.mode = 'dark' and the toolbar has a custom 'sepia' mode with no opposite. The story renders dark because its declared globals override toolbar values, but the lens says “Opposite mode: no opposite for 'sepia'.” The mode shown in that message should come from the story's effective globals.
- evidence: read
- severity: low
- fix: packages/forge/src/shell/loupe/conditions.ts, packages/forge/src/shell/loupe/CaptureInputs.tsx, packages/forge/src/shell/loupe/captureContext.ts, packages/forge/src/shell/documentInstrument.tsx, packages/forge/src/shell/storyInstrument.tsx
- size: design
- cause: description omits story-declared globals
- confidence: sure

## Files read

packages/forge/src/shell/loupe/CaptureInputs.tsx
packages/forge/src/shell/loupe/CompareMenu.tsx
packages/forge/src/shell/loupe/ForgeLoupe.tsx
packages/forge/src/shell/loupe/LiveCopies.tsx
packages/forge/src/shell/loupe/captureClient.ts
packages/forge/src/shell/loupe/captureContext.ts

<!-- done: 6 findings, files read: 6 -->
